import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { OwnershipChallengeTimeline } from "@/components/ownership-challenge-timeline";
import { targets, ownershipChallengeHistory } from "@/lib/domain/fixtures";

export default async function OwnershipPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const rows = targets.filter((target) => target.projectId === projectId);

  return (
    <AppShell title="Ownership verification" description="Confirm that the organization controls each configured target.">
      <div className="space-y-4">
        {rows.map((target) => {
          const status = target.ownership === "verified" ? "success" : target.ownership === "pending" ? "warning" : "danger";
          const history = ownershipChallengeHistory.find((h) => h.targetId === target.id);

          return (
            <div key={target.id} className="space-y-3">
              <article className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-5 shadow-panel">
                <div>
                  <h2 className="font-semibold">{target.name}</h2>
                  <p className="mt-1 text-sm text-muted">Expected ownership proof for {target.url}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={status}>{target.ownership}</StatusBadge>
                  {target.ownership !== "verified" && <button className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white">Verify</button>}
                </div>
              </article>
              {history && (
                <div className="ml-0">
                  <p className="mb-2 text-xs font-semibold text-muted uppercase tracking-wide">Challenge History</p>
                  <OwnershipChallengeTimeline challenges={history.challenges} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
