import { AppShell } from "@/components/app-shell";
import { CopyValue } from "@/components/copy-value";
import { EvidenceControls } from "@/components/evidence-controls";
import { buildEvidenceReceipt } from "@/lib/evidence/receipt";

const artifacts = [
  { id: "ev-request-001", name: "request-001.json", kind: "request", sealedAt: "2026-12-18T10:44:00Z" },
  { id: "ev-response-001", name: "response-001.json", kind: "response", sealedAt: "2026-12-18T10:44:00Z" },
  { id: "ev-screenshot-001", name: "checkout-screen.png", kind: "screenshot", sealedAt: "2026-12-18T10:44:00Z" },
];

export default function EvidencePage() {
  const built = buildEvidenceReceipt({
    runId: "RUN-1204",
    generatedAt: "2026-12-18T10:45:00Z",
    artifacts,
  });
  return (
    <AppShell
      title="Evidence"
      description="Inspect immutable artifacts attached to backend verification runs."
    >
      <EvidenceControls
        receipt={built.ok ? built.receipt : null}
        receiptState={built.ok ? "ready" : "error"}
      />
      <div className="mt-5 rounded-lg border border-line bg-surface p-5 shadow-panel">
        <p className="text-sm text-muted">12 artifacts in the current run</p>
        <ul className="mt-4 divide-y divide-line">
          {artifacts.map((artifact) => (
            <li
              key={artifact.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2">
                <code className="break-all">{artifact.name}</code>
                <CopyValue
                  value={artifact.id}
                  label={`evidence identifier for ${artifact.name}`}
                />
              </span>
              <span className="text-xs text-muted">Sealed · 10:44 UTC</span>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
