export type EvidenceReceiptArtifact = {
  id: string;
  name: string;
  kind: string;
  sealedAt: string;
  digest?: string;
};

/**
 * Compact verification receipt: identifiers and sealing metadata only.
 * Artifact contents are never included, unlike the full evidence bundle.
 */
export type EvidenceReceipt = {
  receiptVersion: 1;
  runId: string;
  generatedAt: string;
  artifactCount: number;
  bundleDigest?: string;
  artifacts: EvidenceReceiptArtifact[];
};

export const MAX_RECEIPT_ARTIFACTS = 100;

export type BuildReceiptResult =
  | { ok: true; receipt: EvidenceReceipt }
  | { ok: false; reason: string };

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * Validate and build a receipt from backend evidence metadata. Invalid,
 * duplicate, or oversized input is rejected rather than partially exported,
 * so a downloaded receipt never silently omits or invents artifacts.
 */
export function buildEvidenceReceipt(input: {
  runId: string;
  generatedAt: string;
  bundleDigest?: string;
  artifacts: EvidenceReceiptArtifact[];
}): BuildReceiptResult {
  const runId = clean(input.runId);
  if (!runId) return { ok: false, reason: "A run identifier is required." };
  const generatedAt = new Date(input.generatedAt);
  if (Number.isNaN(generatedAt.getTime())) {
    return { ok: false, reason: "The receipt generation time is invalid." };
  }
  if (!Array.isArray(input.artifacts) || input.artifacts.length === 0) {
    return { ok: false, reason: "There is no evidence to receipt yet." };
  }
  if (input.artifacts.length > MAX_RECEIPT_ARTIFACTS) {
    return {
      ok: false,
      reason: `Receipts are limited to ${MAX_RECEIPT_ARTIFACTS} artifacts; download the full bundle instead.`,
    };
  }
  const seen = new Set<string>();
  const artifacts: EvidenceReceiptArtifact[] = [];
  for (const artifact of input.artifacts) {
    const id = clean(artifact.id);
    const name = clean(artifact.name);
    const kind = clean(artifact.kind);
    const sealedAt = new Date(artifact.sealedAt);
    if (!id || !name || !kind || Number.isNaN(sealedAt.getTime())) {
      return { ok: false, reason: "An evidence artifact is missing required metadata." };
    }
    if (seen.has(id)) {
      return { ok: false, reason: "Evidence artifacts contain a duplicate identifier." };
    }
    seen.add(id);
    const digest = clean(artifact.digest);
    artifacts.push({
      id,
      name,
      kind,
      sealedAt: sealedAt.toISOString(),
      ...(digest ? { digest } : {}),
    });
  }
  const bundleDigest = clean(input.bundleDigest);
  return {
    ok: true,
    receipt: {
      receiptVersion: 1,
      runId,
      generatedAt: generatedAt.toISOString(),
      artifactCount: artifacts.length,
      ...(bundleDigest ? { bundleDigest } : {}),
      artifacts,
    },
  };
}

/** Deterministic serialization: same receipt, same bytes. */
export function serializeEvidenceReceipt(receipt: EvidenceReceipt): string {
  return `${JSON.stringify(receipt, null, 2)}\n`;
}

/** Bounded, filesystem-safe filename derived from the run identifier. */
export function evidenceReceiptFilename(runId: string): string {
  const safe = clean(runId)
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 80);
  return safe ? `evidence-receipt-${safe}.json` : "evidence-receipt.json";
}

export type ReceiptDownloadDeps = {
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
  triggerDownload?: (url: string, filename: string) => void;
};

/** Download the serialized receipt as a JSON file and release the blob URL. */
export function downloadEvidenceReceipt(
  receipt: EvidenceReceipt,
  deps: ReceiptDownloadDeps = {},
): void {
  const blob = new Blob([serializeEvidenceReceipt(receipt)], {
    type: "application/json",
  });
  const create = deps.createObjectURL ?? ((b: Blob) => URL.createObjectURL(b));
  const revoke = deps.revokeObjectURL ?? ((url: string) => URL.revokeObjectURL(url));
  const trigger =
    deps.triggerDownload ??
    ((url: string, filename: string) => {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    });
  const url = create(blob);
  try {
    trigger(url, evidenceReceiptFilename(receipt.runId));
  } finally {
    revoke(url);
  }
}
