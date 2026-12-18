import { describe, expect, it, vi } from "vitest";
import {
  buildEvidenceReceipt,
  downloadEvidenceReceipt,
  evidenceReceiptFilename,
  MAX_RECEIPT_ARTIFACTS,
  serializeEvidenceReceipt,
  type EvidenceReceiptArtifact,
} from "./receipt";

const artifact = (id: string): EvidenceReceiptArtifact => ({
  id,
  name: `${id}.json`,
  kind: "request",
  sealedAt: "2026-12-18T10:44:00Z",
  digest: "sha256:abc",
});
const input = {
  runId: "RUN-1204",
  generatedAt: "2026-12-18T10:45:00Z",
  bundleDigest: "sha256:bundle",
  artifacts: [artifact("ev-1"), artifact("ev-2")],
};

describe("buildEvidenceReceipt", () => {
  it("builds a compact receipt with identifiers and metadata only", () => {
    const result = buildEvidenceReceipt(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.receipt).toMatchObject({
      receiptVersion: 1,
      runId: "RUN-1204",
      artifactCount: 2,
      bundleDigest: "sha256:bundle",
    });
    expect(result.receipt.artifacts[0]).toEqual({
      id: "ev-1",
      name: "ev-1.json",
      kind: "request",
      sealedAt: "2026-12-18T10:44:00.000Z",
      digest: "sha256:abc",
    });
    expect(serializeEvidenceReceipt(result.receipt)).not.toContain("content");
  });

  it("serializes deterministically", () => {
    const a = buildEvidenceReceipt(input);
    const b = buildEvidenceReceipt(input);
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(serializeEvidenceReceipt(a.receipt)).toBe(serializeEvidenceReceipt(b.receipt));
    expect(serializeEvidenceReceipt(a.receipt).endsWith("\n")).toBe(true);
    expect(JSON.parse(serializeEvidenceReceipt(a.receipt))).toEqual(a.receipt);
  });

  it("rejects empty, duplicate, malformed, and oversized input", () => {
    expect(buildEvidenceReceipt({ ...input, artifacts: [] }).ok).toBe(false);
    expect(
      buildEvidenceReceipt({ ...input, artifacts: [artifact("ev-1"), artifact("ev-1")] }).ok,
    ).toBe(false);
    expect(buildEvidenceReceipt({ ...input, runId: "  " }).ok).toBe(false);
    expect(buildEvidenceReceipt({ ...input, generatedAt: "nope" }).ok).toBe(false);
    expect(
      buildEvidenceReceipt({
        ...input,
        artifacts: [{ ...artifact("ev-1"), sealedAt: "nope" }],
      }).ok,
    ).toBe(false);
    const many = Array.from({ length: MAX_RECEIPT_ARTIFACTS + 1 }, (_, i) =>
      artifact(`ev-${i}`),
    );
    const oversized = buildEvidenceReceipt({ ...input, artifacts: many });
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.reason).toContain("full bundle");
    const atLimit = buildEvidenceReceipt({
      ...input,
      artifacts: many.slice(0, MAX_RECEIPT_ARTIFACTS),
    });
    expect(atLimit.ok).toBe(true);
  });

  it("omits blank optional digests instead of exporting empty values", () => {
    const result = buildEvidenceReceipt({
      ...input,
      bundleDigest: " ",
      artifacts: [{ ...artifact("ev-1"), digest: "" }],
    });
    if (!result.ok) throw new Error("expected ok");
    expect(result.receipt.bundleDigest).toBeUndefined();
    expect(result.receipt.artifacts[0].digest).toBeUndefined();
  });
});

describe("evidenceReceiptFilename", () => {
  it("sanitizes and bounds the filename", () => {
    expect(evidenceReceiptFilename("RUN-1204")).toBe("evidence-receipt-RUN-1204.json");
    expect(evidenceReceiptFilename("../../etc/passwd")).toBe(
      "evidence-receipt-etc-passwd.json",
    );
    expect(evidenceReceiptFilename("run id/with spaces")).toBe(
      "evidence-receipt-run-id-with-spaces.json",
    );
    expect(evidenceReceiptFilename("")).toBe("evidence-receipt.json");
    expect(evidenceReceiptFilename("x".repeat(200)).length).toBeLessThanOrEqual(105);
  });
});

describe("downloadEvidenceReceipt", () => {
  it("downloads the serialized receipt and always revokes the blob URL", () => {
    const built = buildEvidenceReceipt(input);
    if (!built.ok) throw new Error("expected ok");
    const createObjectURL = vi.fn((_blob: Blob) => "blob:receipt");
    const revokeObjectURL = vi.fn();
    const triggerDownload = vi.fn();
    downloadEvidenceReceipt(built.receipt, {
      createObjectURL,
      revokeObjectURL,
      triggerDownload,
    });
    expect(triggerDownload).toHaveBeenCalledWith(
      "blob:receipt",
      "evidence-receipt-RUN-1204.json",
    );
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:receipt");
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe("application/json");
  });

  it("revokes the blob URL even when triggering fails", () => {
    const built = buildEvidenceReceipt(input);
    if (!built.ok) throw new Error("expected ok");
    const revokeObjectURL = vi.fn();
    expect(() =>
      downloadEvidenceReceipt(built.receipt, {
        createObjectURL: () => "blob:receipt",
        revokeObjectURL,
        triggerDownload: () => {
          throw new Error("blocked");
        },
      }),
    ).toThrow("blocked");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:receipt");
  });
});
