import { describe, expect, it } from "vitest";
import {
  evaluateWalletAction,
  normalizeWalletNetwork,
  validatePublicationRequest,
} from "./policy";

describe("normalizeWalletNetwork", () => {
  it.each([
    ["testnet", "testnet"],
    [" Testnet ", "testnet"],
    ["Stellar Testnet", "testnet"],
    ["mainnet", "mainnet"],
    ["public", "mainnet"],
    ["Stellar Public", "mainnet"],
    ["futurenet", null],
    ["", null],
    [undefined, null],
    [null, null],
    [42, null],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizeWalletNetwork(input)).toBe(expected);
  });
});

describe("evaluateWalletAction", () => {
  it("allows the action when networks match, including aliases", () => {
    expect(
      evaluateWalletAction({ connected: true, connectedNetwork: "public", selectedNetwork: "mainnet" }),
    ).toEqual({ allowed: true, reason: null, message: null });
    expect(
      evaluateWalletAction({ connected: true, connectedNetwork: "TESTNET", selectedNetwork: "testnet" }).allowed,
    ).toBe(true);
  });

  it("blocks on network mismatch with a recovery message", () => {
    const gate = evaluateWalletAction({
      connected: true,
      connectedNetwork: "mainnet",
      selectedNetwork: "testnet",
    });
    expect(gate.allowed).toBe(false);
    if (!gate.allowed) {
      expect(gate.reason).toBe("network-mismatch");
      expect(gate.message).toContain("does not match");
      expect(gate.message).toContain("testnet");
    }
  });

  it.each([
    [{ connected: false, connectedNetwork: "testnet", selectedNetwork: "testnet" }, "disconnected"],
    [{ connected: true, connectedNetwork: undefined, selectedNetwork: "testnet" }, "unknown-network"],
    [{ connected: true, connectedNetwork: "futurenet", selectedNetwork: "testnet" }, "unknown-network"],
    [{ connected: true, connectedNetwork: "testnet", selectedNetwork: "unknown" }, "unknown-network"],
    [{ connected: true, connectedNetwork: null, selectedNetwork: null }, "unknown-network"],
  ])("fails closed for %j", (input, reason) => {
    const gate = evaluateWalletAction(input);
    expect(gate.allowed).toBe(false);
    if (!gate.allowed) expect(gate.reason).toBe(reason);
  });
});

describe("validatePublicationRequest", () => {
  const contract = "C" + "A".repeat(55);
  it("accepts a matching network request", () => {
    expect(validatePublicationRequest("testnet", "testnet", contract, "report:REP-2041")).toEqual({
      valid: true,
      errors: [],
    });
  });
  it("rejects a mismatched or unknown network", () => {
    expect(validatePublicationRequest("mainnet", "testnet", contract, "x").valid).toBe(false);
    expect(validatePublicationRequest("???", "testnet", contract, "x").errors[0]).toContain(
      "could not be verified",
    );
  });
  it("keeps contract and payload validation", () => {
    const result = validatePublicationRequest("testnet", "testnet", "bad", "  ");
    expect(result.errors).toEqual(["Contract identifier is invalid.", "Signing payload is empty."]);
  });
});
