import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  WalletSimulationService,
  createSimulationService,
  getSimulationErrorMessage,
  isSimulationLoading,
  isSimulationReady,
  type SimulationState,
} from "./simulation";
import type { TransactionSimulation } from "./policy";

describe("WalletSimulationService", () => {
  let service: WalletSimulationService;
  let fetchMock: ReturnType<typeof vi.fn>;

  const mockOptions = {
    baseUrl: "http://localhost:3000",
    fetcher: undefined as any,
    getOrganizationId: () => "org-123",
    getToken: () => "token-123",
  };

  const createMockSimulation = (
    overrides?: Partial<TransactionSimulation>
  ): TransactionSimulation => ({
    id: "sim-123",
    contractId: "C" + "A".repeat(55),
    network: "testnet" as const,
    operationType: "publish_report",
    effects: [
      {
        type: "ledger_write",
        description: "Report commitment written to ledger",
      },
    ],
    estimatedCost: { amount: "0.1", asset: "XLM" },
    status: "simulated" as const,
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    ...overrides,
  });

  beforeEach(() => {
    fetchMock = vi.fn();
    mockOptions.fetcher = fetchMock;
    service = createSimulationService(mockOptions);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("requestSimulation", () => {
    it("successfully requests a simulation", async () => {
      const mockSimulation = createMockSimulation();
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSimulation,
        headers: new Map([["Idempotency-Replay-Key", ""]]),
      });

      const result = await service.requestSimulation({
        contractId: "C" + "A".repeat(55),
        network: "testnet",
        operationType: "publish_report",
      });

      expect(result).toEqual(mockSimulation);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/wallet/simulations"),
        expect.any(Object)
      );
    });

    it("includes tenant ID in request when provided", async () => {
      const mockSimulation = createMockSimulation();
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSimulation,
        headers: new Map([["Idempotency-Replay-Key", ""]]),
      });

      await service.requestSimulation(
        {
          contractId: "C" + "A".repeat(55),
          network: "testnet",
          operationType: "publish_report",
        },
        "tenant-456"
      );

      expect(fetchMock).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining("tenant-456"),
        })
      );
    });

    it("throws ApiError on failed request", async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: "Not Found",
        json: async () => ({
          type: "about:blank",
          title: "Not Found",
          status: 404,
        }),
      });

      await expect(
        service.requestSimulation({
          contractId: "C" + "A".repeat(55),
          network: "testnet",
          operationType: "publish_report",
        })
      ).rejects.toThrow();
    });

    it("throws on network error", async () => {
      fetchMock.mockRejectedValueOnce(new Error("Network error"));

      await expect(
        service.requestSimulation({
          contractId: "C" + "A".repeat(55),
          network: "testnet",
          operationType: "publish_report",
        })
      ).rejects.toThrow("Network error");
    });
  });

  describe("isSimulationStale", () => {
    it("returns true for expired simulations", () => {
      const pastDate = new Date(Date.now() - 1000).toISOString();
      const simulation = createMockSimulation({ expiresAt: pastDate });
      expect(service.isSimulationStale(simulation)).toBe(true);
    });

    it("returns false for valid simulations", () => {
      const futureDate = new Date(Date.now() + 3600000).toISOString();
      const simulation = createMockSimulation({ expiresAt: futureDate });
      expect(service.isSimulationStale(simulation)).toBe(false);
    });

    it("handles boundary case at expiration", () => {
      const justPastDate = new Date(Date.now() - 1).toISOString();
      const simulation = createMockSimulation({ expiresAt: justPastDate });
      expect(service.isSimulationStale(simulation)).toBe(true);
    });
  });

  describe("isSimulationPending", () => {
    it("returns true for pending simulations", () => {
      const simulation = createMockSimulation({ status: "pending" });
      expect(service.isSimulationPending(simulation)).toBe(true);
    });

    it("returns false for completed simulations", () => {
      const simulation = createMockSimulation({ status: "simulated" });
      expect(service.isSimulationPending(simulation)).toBe(false);
    });

    it("returns false for failed simulations", () => {
      const simulation = createMockSimulation({ status: "failed" });
      expect(service.isSimulationPending(simulation)).toBe(false);
    });
  });

  describe("isSimulationFailed", () => {
    it("returns true for failed simulations", () => {
      const simulation = createMockSimulation({ status: "failed" });
      expect(service.isSimulationFailed(simulation)).toBe(true);
    });

    it("returns false for successful simulations", () => {
      const simulation = createMockSimulation({ status: "simulated" });
      expect(service.isSimulationFailed(simulation)).toBe(false);
    });

    it("returns false for pending simulations", () => {
      const simulation = createMockSimulation({ status: "pending" });
      expect(service.isSimulationFailed(simulation)).toBe(false);
    });
  });
});

describe("getSimulationErrorMessage", () => {
  it("returns error message for error state", () => {
    const state: SimulationState = {
      status: "error",
      error: "Contract not found",
    };
    expect(getSimulationErrorMessage(state)).toBe("Contract not found");
  });

  it("returns authorization message for unauthorized state", () => {
    const state: SimulationState = { status: "unauthorized" };
    expect(getSimulationErrorMessage(state)).toBe(
      "You are not authorized to simulate this transaction."
    );
  });

  it("returns null for other states", () => {
    expect(getSimulationErrorMessage({ status: "idle" })).toBeNull();
    expect(getSimulationErrorMessage({ status: "loading" })).toBeNull();
    expect(
      getSimulationErrorMessage({
        status: "success",
        simulation: {} as any,
      })
    ).toBeNull();
  });
});

describe("isSimulationLoading", () => {
  it("returns true for loading state", () => {
    const state: SimulationState = { status: "loading" };
    expect(isSimulationLoading(state)).toBe(true);
  });

  it("returns false for other states", () => {
    expect(isSimulationLoading({ status: "idle" })).toBe(false);
    expect(
      isSimulationLoading({
        status: "success",
        simulation: {} as any,
      })
    ).toBe(false);
    expect(
      isSimulationLoading({
        status: "error",
        error: "test",
      })
    ).toBe(false);
  });
});

describe("isSimulationReady", () => {
  it("returns true for success state", () => {
    const state: SimulationState = {
      status: "success",
      simulation: {} as any,
    };
    expect(isSimulationReady(state)).toBe(true);
  });

  it("returns false for other states", () => {
    expect(isSimulationReady({ status: "idle" })).toBe(false);
    expect(isSimulationReady({ status: "loading" })).toBe(false);
    expect(
      isSimulationReady({
        status: "error",
        error: "test",
      })
    ).toBe(false);
  });
});

describe("createSimulationService", () => {
  it("creates a service instance", () => {
    const service = createSimulationService({
      baseUrl: "http://localhost",
    });
    expect(service).toBeInstanceOf(WalletSimulationService);
  });
});
