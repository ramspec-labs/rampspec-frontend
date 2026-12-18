import { describe, expect, it } from "vitest";
import { supportedStates, walletConnectionFailure } from "./states";

it("keeps the supported state vocabulary explicit", () => expect(supportedStates).toHaveLength(7));

describe("walletConnectionFailure", () => {
  it.each([
    Object.assign(new Error("User rejected the request"), { code: 4001 }),
    { code: "4001" },
    new Error("Connection denied by user"),
    Object.assign(new Error("cancelled"), { name: "UserRejectedRequestError" }),
    "request declined",
  ])("classifies rejection %j", (error) => {
    const failure = walletConnectionFailure(error);
    expect(failure.kind).toBe("rejected");
    expect(failure.title).toBe("Wallet connection rejected");
    expect(failure.recoveryLabel).toBe("Try connecting again");
  });

  it.each([new Error("Wallet not installed"), "no wallet detected", { message: "provider unavailable" }])(
    "classifies unavailable wallet %j",
    (error) => {
      expect(walletConnectionFailure(error).kind).toBe("unavailable");
    },
  );

  it.each([new Error("socket exploded with secret detail"), undefined, null, 42, {}])(
    "falls back safely for %j without leaking detail",
    (error) => {
      const failure = walletConnectionFailure(error);
      expect(failure.kind).toBe("unknown");
      expect(failure.message).not.toContain("secret");
      expect(failure.recoveryLabel.length).toBeGreaterThan(0);
    },
  );

  it("gives each kind a distinct title and message", () => {
    const failures = [
      walletConnectionFailure({ code: 4001 }),
      walletConnectionFailure(new Error("not installed")),
      walletConnectionFailure(new Error("boom")),
    ];
    expect(new Set(failures.map((f) => f.title)).size).toBe(3);
    expect(new Set(failures.map((f) => f.message)).size).toBe(3);
  });
});
