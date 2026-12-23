import { describe, expect, it } from "vitest";
import { verifyReportSignature, isValidDigest, safeSigningKeyMetadata } from "./signature";

describe("report signature", () => {
  describe("verifyReportSignature", () => {
    it("accepts matching digests", () =>
      expect(verifyReportSignature("abc", "abc", "RampSpec signer").valid).toBe(
        true
      ));

    it("rejects mismatches", () =>
      expect(verifyReportSignature("abc", "def", "RampSpec signer").valid).toBe(
        false
      ));

    it("rejects empty expected digest", () =>
      expect(
        verifyReportSignature("", "abc", "RampSpec signer").valid
      ).toBe(false));

    it("includes reason on failure", () => {
      const result = verifyReportSignature("abc", "def", "RampSpec signer");
      expect(result.reason).toBe("Digest does not match the signed report.");
    });

    it("omits reason on success", () => {
      const result = verifyReportSignature("abc", "abc", "RampSpec signer");
      expect(result.reason).toBeUndefined();
    });
  });

  describe("isValidDigest", () => {
    it("accepts valid hex digests", () => {
      expect(isValidDigest("abc123")).toBe(true);
      expect(isValidDigest("ABC123")).toBe(true);
      expect(isValidDigest(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
      )).toBe(true);
    });

    it("rejects empty digest", () => {
      expect(isValidDigest("")).toBe(false);
    });

    it("rejects non-hex characters", () => {
      expect(isValidDigest("gg1234")).toBe(false);
      expect(isValidDigest("abc-123")).toBe(false);
      expect(isValidDigest("abc 123")).toBe(false);
    });

    it("rejects special characters", () => {
      expect(isValidDigest("abc!123")).toBe(false);
    });
  });
  describe("safeSigningKeyMetadata", () => {
    it("accepts a safe key identifier and allowlisted algorithm", () => {
      expect(
        safeSigningKeyMetadata({
          keyId: "rampspec-report-signing-2026-09",
          algorithm: "Ed25519",
        }),
      ).toEqual({
        keyId: "rampspec-report-signing-2026-09",
        algorithm: "Ed25519",
      });
      for (const algorithm of ["ES256", "RS256", "PS256"]) {
        expect(
          safeSigningKeyMetadata({ keyId: "key-1", algorithm })?.algorithm,
        ).toBe(algorithm);
      }
    });

    it("strips secret material and every non-allowlisted field", () => {
      const metadata = safeSigningKeyMetadata({
        keyId: "key-1",
        algorithm: "Ed25519",
        privateKey: "super-secret-value",
        secret: "another-secret",
        signer: "RampSpec",
      });
      expect(metadata).toEqual({ keyId: "key-1", algorithm: "Ed25519" });
      expect(JSON.stringify(metadata)).not.toContain("secret");
    });

    it("rejects malformed, secret-looking, and unknown-algorithm metadata", () => {
      expect(safeSigningKeyMetadata(null)).toBeNull();
      expect(safeSigningKeyMetadata("key-1")).toBeNull();
      expect(safeSigningKeyMetadata({ algorithm: "Ed25519" })).toBeNull();
      expect(safeSigningKeyMetadata({ keyId: "key-1" })).toBeNull();
      expect(
        safeSigningKeyMetadata({ keyId: "key 1", algorithm: "Ed25519" }),
      ).toBeNull();
      expect(
        safeSigningKeyMetadata({
          keyId: "private-key-material",
          algorithm: "Ed25519",
        }),
      ).toBeNull();
      expect(
        safeSigningKeyMetadata({ keyId: "key-1", algorithm: "none" }),
      ).toBeNull();
      expect(
        safeSigningKeyMetadata({ keyId: "key-1", algorithm: "HS256" }),
      ).toBeNull();
    });

    it("enforces key identifier length boundaries", () => {
      expect(
        safeSigningKeyMetadata({ keyId: "ab", algorithm: "Ed25519" }),
      ).toBeNull();
      expect(
        safeSigningKeyMetadata({ keyId: "abc", algorithm: "Ed25519" }),
      ).not.toBeNull();
      expect(
        safeSigningKeyMetadata({
          keyId: "a".repeat(128),
          algorithm: "Ed25519",
        }),
      ).not.toBeNull();
      expect(
        safeSigningKeyMetadata({
          keyId: "a".repeat(129),
          algorithm: "Ed25519",
        }),
      ).toBeNull();
    });

    it("surfaces safe metadata through signature verification only", () => {
      const result = verifyReportSignature("abc", "abc", "RampSpec signer", {
        keyId: "key-1",
        algorithm: "ES256",
        privateKey: "super-secret-value",
      });
      expect(result).toMatchObject({
        valid: true,
        algorithm: "ES256",
        keyId: "key-1",
      });
      expect(JSON.stringify(result)).not.toContain("super-secret-value");

      const invalid = verifyReportSignature("abc", "abc", "RampSpec signer", {
        keyId: "bad key",
        algorithm: "none",
      });
      expect(invalid.algorithm).toBe("SHA-256");
      expect(invalid.keyId).toBeUndefined();
    });
  });
});
