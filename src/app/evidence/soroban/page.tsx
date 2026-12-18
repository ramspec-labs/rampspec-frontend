import { AppShell } from "@/components/app-shell";
import { CopyValue } from "@/components/copy-value";
import { StatusBadge } from "@/components/ui/status-badge";

// `value` is the exact backend identifier copied to the clipboard;
// `display` may add grouping for readability and is never copied.
const fields: { label: string; value: string; display?: string }[] = [
  { label: "Contract", value: "C" + "A".repeat(55) },
  { label: "Code hash", value: "sha256:contract..." },
  { label: "Transaction", value: "tx-8f2..." },
  { label: "Ledger", value: "12408112", display: "12,408,112" },
  { label: "Attestor", value: "RampSpec signer" },
];
const status = "active";

export default function SorobanEvidencePage() {
  return (
    <AppShell
      title="Soroban evidence lookup"
      description="Compare an off-chain report with its pinned on-chain commitment."
    >
      <div className="rounded-lg border border-line bg-surface p-6 shadow-panel">
        <div className="flex justify-between">
          <h2 className="font-semibold">REP-2041 commitment</h2>
          <StatusBadge status="success">{status}</StatusBadge>
        </div>
        <dl className="mt-5 grid gap-4 text-sm md:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label}>
              <dt className="text-muted">{field.label}</dt>
              <dd className="mt-1 flex items-start gap-2">
                <span className="min-w-0 break-all font-mono text-xs">
                  {field.display ?? field.value}
                </span>
                <CopyValue
                  value={field.value}
                  label={`${field.label.toLowerCase()} identifier`}
                />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 rounded-md bg-emerald-50 p-4 text-sm text-emerald-800">
          Code hash matches the pinned deployment manifest. Publication may
          proceed only after backend confirmation.
        </p>
      </div>
    </AppShell>
  );
}
