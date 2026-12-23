import { describe, it, expect } from "vitest";
import {
  validatePublicationRequest,
  validateSimulationRequest,
  type TransactionSimulation,
} from "./policy";

describe("validatePublicationRequest", () => {
  const validContractId = "C" + "A".repeat(55);
  const validPayload = "report:REP-2041";

  it("validates valid publication requests", () => {
    const result = validatePublicationRequest("testnet", "testnet", validContractId, validPayload);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects mismatched networks", () => {
    const result = validatePublicationRequest("mainnet", "testnet", validContractId, validPayload);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Wallet network does not match the selected deployment.");
  });

  it("rejects invalid contract IDs", () => {
    const result = validatePublicationRequest("testnet", "testnet", "INVALID", validPayload);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Contract identifier is invalid.");
  });

  it("rejects empty payloads", () => {
    const result = validatePublicationRequest("testnet", "testnet", validContractId, "");
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Signing payload is empty.");
  });

  it("rejects whitespace-only payloads", () => {
    const result = validatePublicationRequest("testnet", "testnet", validContractId, "   ");
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Signing payload is empty.");
  });

  it("validates contract ID with valid characters", () => {
    const validId = "C" + "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".repeat(2);
    const result = validatePublicationRequest("testnet", "testnet", validId, validPayload);
    expect(result.valid).toBe(true);
  });

  it("rejects contract ID with invalid prefix", () => {
    const result = validatePublicationRequest("testnet", "testnet", "G" + "A".repeat(55), validPayload);
    expect(result.valid).toBe(false);
  });

  it("rejects contract ID with wrong length", () => {
    const result = validatePublicationRequest("testnet", "testnet", "C" + "A".repeat(54), validPayload);
    expect(result.valid).toBe(false);
  });

  it("collects multiple errors", () => {
    const result = validatePublicationRequest("mainnet", "testnet", "INVALID", "");
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(1);
  });
});

describe("validateSimulationRequest", () => {
  const validContractId = "C" + "A".repeat(55);
  const futureDate = new Date(Date.now() + 3600000).toISOString();

  const createSimulation = (overrides?: Partial<TransactionSimulation>): TransactionSimulation => ({
    id: "sim-123",
    contractId: validContractId,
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
    expiresAt: futureDate,
    ...overrides,
  });

  it("validates successful simulations", () => {
    const simulation = createSimulation();
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects null simulation", () => {
    const result = validateSimulationRequest(null, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("No simulation available for this transaction.");
  });

  it("rejects mismatched contract ID", () => {
    const simulation = createSimulation({ contractId: "C" + "B".repeat(55) });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Simulation contract does not match the transaction contract.");
  });

  it("rejects failed simulations", () => {
    const simulation = createSimulation({ status: "failed" });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      "Transaction simulation failed. Review the payload and try again."
    );
  });

  it("rejects pending simulations", () => {
    const simulation = createSimulation({ status: "pending" });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Transaction simulation is still processing.");
  });

  it("rejects expired simulations", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const simulation = createSimulation({ expiresAt: pastDate });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain("Simulation has expired. Generate a new simulation.");
  });

  it("rejects simulations expiring at boundary", () => {
    const justPastDate = new Date(Date.now() - 1).toISOString();
    const simulation = createSimulation({ expiresAt: justPastDate });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
  });

  it("accepts simulations expiring in future", () => {
    const justFutureDate = new Date(Date.now() + 1000).toISOString();
    const simulation = createSimulation({ expiresAt: justFutureDate });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(true);
  });

  it("collects multiple errors", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const simulation = createSimulation({
      contractId: "C" + "B".repeat(55),
      status: "failed",
      expiresAt: pastDate,
    });
    const result = validateSimulationRequest(simulation, validContractId);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(1);
  });
});
