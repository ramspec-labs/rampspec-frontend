import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { WalletSimulationPreview } from "./wallet-simulation-preview";
import type { TransactionSimulation } from "@/lib/wallet/policy";
import type { SimulationState } from "@/lib/wallet/simulation";

const createMockSimulation = (
  overrides?: Partial<TransactionSimulation>
): TransactionSimulation => ({
  id: "sim-123",
  contractId: "C" + "A".repeat(55),
  network: "testnet",
  operationType: "publish_report",
  effects: [
    {
      type: "ledger_write",
      description: "Report commitment written to ledger",
    },
  ],
  estimatedCost: { amount: "0.1", asset: "XLM" },
  status: "simulated",
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
  ...overrides,
});

describe("WalletSimulationPreview", () => {
  it("renders nothing when state is idle", () => {
    const { container } = render(
      <WalletSimulationPreview
        simulation={null}
        state={{ status: "idle" }}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders loading state", () => {
    render(
      <WalletSimulationPreview
        simulation={null}
        state={{ status: "loading" }}
      />
    );
    expect(screen.getByText(/Simulating transaction/i)).toBeInTheDocument();
  });

  it("renders error state", () => {
    const onRetry = vi.fn();
    render(
      <WalletSimulationPreview
        simulation={null}
        state={{
          status: "error",
          error: "Contract not found",
        }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByText("Simulation failed")).toBeInTheDocument();
    expect(screen.getByText("Contract not found")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Retry/i })).toBeInTheDocument();
  });

  it("renders unauthorized state", () => {
    render(
      <WalletSimulationPreview
        simulation={null}
        state={{ status: "unauthorized" }}
      />
    );
    expect(screen.getByText("Not authorized")).toBeInTheDocument();
    expect(
      screen.getByText(/You are not authorized to simulate/i)
    ).toBeInTheDocument();
  });

  it("renders successful simulation", () => {
    const simulation = createMockSimulation();
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
      />
    );
    expect(screen.getByText(/Simulation successful/i)).toBeInTheDocument();
    expect(screen.getByText("publish_report")).toBeInTheDocument();
    expect(screen.getByText("testnet")).toBeInTheDocument();
    expect(screen.getByText(/0.1 XLM/)).toBeInTheDocument();
  });

  it("displays effects from simulation", () => {
    const simulation = createMockSimulation({
      effects: [
        {
          type: "ledger_write",
          description: "Report commitment written to ledger",
        },
        {
          type: "account_update",
          description: "Account balance updated",
        },
      ],
    });
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
      />
    );
    expect(screen.getByText("ledger_write")).toBeInTheDocument();
    expect(screen.getByText("account_update")).toBeInTheDocument();
  });

  it("renders expired simulation warning", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const simulation = createMockSimulation({ expiresAt: pastDate });
    const onRetry = vi.fn();
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByText("Simulation expired")).toBeInTheDocument();
  });

  it("renders pending simulation state", () => {
    const simulation = createMockSimulation({ status: "pending" });
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
      />
    );
    expect(screen.getByText(/Still processing/i)).toBeInTheDocument();
  });

  it("renders failed simulation state", () => {
    const simulation = createMockSimulation({ status: "failed" });
    const onRetry = vi.fn();
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
        onRetry={onRetry}
      />
    );
    expect(screen.getByText("Simulation error")).toBeInTheDocument();
    expect(
      screen.getByText(/transaction cannot be executed/i)
    ).toBeInTheDocument();
  });

  it("calls onRetry when retry button is clicked", () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <WalletSimulationPreview
        simulation={null}
        state={{
          status: "error",
          error: "Test error",
        }}
        onRetry={onRetry}
      />
    );
    const retryButton = screen.getByRole("button", { name: /Retry/i });
    retryButton.click();
    expect(onRetry).toHaveBeenCalled();
  });

  it("hides effects section when empty", () => {
    const simulation = createMockSimulation({ effects: [] });
    render(
      <WalletSimulationPreview
        simulation={simulation}
        state={{
          status: "success",
          simulation,
        }}
      />
    );
    expect(screen.queryByText("Effects")).not.toBeInTheDocument();
  });

  it("displays transaction preview header", () => {
    render(
      <WalletSimulationPreview
        simulation={null}
        state={{ status: "loading" }}
      />
    );
    expect(screen.getByText("Transaction Preview")).toBeInTheDocument();
  });

  it("handles no onRetry callback gracefully", () => {
    const { container } = render(
      <WalletSimulationPreview
        simulation={null}
        state={{
          status: "error",
          error: "Test error",
        }}
      />
    );
    // Should render without buttons when onRetry is not provided
    expect(container.querySelector("button")).not.toBeInTheDocument();
  });
});
