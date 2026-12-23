import { describe, it, expect } from "vitest";
import { validateNetwork, validateManifestVersion, validateTimestamp, validateSourceIdentifier, validateProvenance, isVerificationStale, formatNetworkDisplay } from "./provenance";

describe("validateNetwork", () => {
  it("accepts valid networks", () => {
    expect(validateNetwork("mainnet")).toBe("mainnet");
    expect(validateNetwork("testnet")).toBe("testnet");
    expect(validateNetwork("sandbox")).toBe("sandbox");
  });

  it("rejects invalid networks", () => {
    expect(validateNetwork("invalid")).toBeNull();
    expect(validateNetwork("production")).toBeNull();
  });
});

describe("validateManifestVersion", () => {
  it("accepts semantic versions", () => {
    expect(validateManifestVersion("1.0.0")).toBe("1.0.0");
    expect(validateManifestVersion("2.5.3")).toBe("2.5.3");
  });

  it("rejects invalid versions", () => {
    expect(validateManifestVersion("1.0")).toBeNull();
    expect(validateManifestVersion("v1.0.0")).toBeNull();
  });
});

describe("validateTimestamp", () => {
  it("accepts ISO 8601 timestamps", () => {
    const result = validateTimestamp("2026-09-14T10:44:00Z");
    expect(result).toBeTruthy();
  });

  it("rejects invalid timestamps", () => {
    expect(validateTimestamp("not-a-date")).toBeNull();
  });
});

describe("validateSourceIdentifier", () => {
  it("accepts valid identifiers", () => {
    expect(validateSourceIdentifier("src-abc123")).toBe("src-abc123");
  });

  it("rejects empty strings", () => {
    expect(validateSourceIdentifier("")).toBeNull();
  });

  it("rejects oversized identifiers", () => {
    expect(validateSourceIdentifier("a".repeat(256))).toBeNull();
  });
});

describe("validateProvenance", () => {
  const valid = {
    network: "mainnet",
    manifestVersion: "1.0.0",
    verificationTime: "2026-09-14T10:44:00Z",
    sourceIdentifier: "src-abc123",
  };

  it("accepts valid provenance", () => {
    expect(validateProvenance(valid)).toEqual(valid);
  });

  it("rejects incomplete provenance", () => {
    expect(validateProvenance({ network: "mainnet" })).toBeNull();
  });
});

describe("isVerificationStale", () => {
  it("returns false for recent dates", () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 1000 * 60);
    expect(isVerificationStale(recent.toISOString(), now.toISOString())).toBe(false);
  });

  it("returns true for old dates", () => {
    const now = new Date();
    const old = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000);
    expect(isVerificationStale(old.toISOString(), now.toISOString())).toBe(true);
  });
});

describe("formatNetworkDisplay", () => {
  it("capitalizes network names", () => {
    expect(formatNetworkDisplay("mainnet")).toBe("Mainnet");
    expect(formatNetworkDisplay("testnet")).toBe("Testnet");
  });
});
