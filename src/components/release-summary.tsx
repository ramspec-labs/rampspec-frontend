import { CheckCircle2, CircleAlert, LockKeyhole } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { loadReleaseCompatibility } from "@/lib/releases/compatibility";

const gates = [
  { name: "Target ownership", state: "Ready", status: "success" as const, icon: CheckCircle2 },
  { name: "Required evidence", state: "2 notes", status: "warning" as const, icon: CircleAlert },
  { name: "Release lock", state: "Clear", status: "success" as const, icon: LockKeyhole },
];

export async function ReleaseSummary() {
  const compatibility = await loadReleaseCompatibility();
  const compatible = compatibility.state === "compatible";
  return (
    <section className="rounded-lg border border-line bg-surface p-5 shadow-panel">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Release gate summary</h2>
          <p className="mt-1 text-sm text-muted">Review deployment compatibility before starting a run.</p>
        </div>
        <StatusBadge status={compatible ? "success" : "warning"}>
          {compatible ? "Compatible" : "Review required"}
        </StatusBadge>
      </div>
      {!compatible && (
        <div role="status" className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            {compatibility.state === "incompatible" ? "Deployment versions are incompatible." : "Deployment compatibility could not be confirmed."}
          </p>
          <p className="mt-1">Release compatibility remains unconfirmed until the API reports a supported version.</p>
          <a className="mt-2 inline-block font-semibold underline" href="/release-compatibility">View upgrade guidance</a>
        </div>
      )}
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {gates.map(({ name, state, status, icon: Icon }) => (
          <div key={name} className="flex items-center gap-3 rounded-md border border-line p-3">
            <Icon size={17} className="text-muted" />
            <div><p className="text-sm font-medium">{name}</p><p className="text-xs text-muted">{state}</p></div>
            <StatusBadge status={status}>{status}</StatusBadge>
          </div>
        ))}
      </div>
    </section>
  );
}
