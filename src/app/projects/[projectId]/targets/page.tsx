"use client";

import { useState, use } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { TargetFilter, applyTargetFilters, type TargetFilterState } from "@/components/ui/target-filter";
import { targets } from "@/lib/domain/fixtures";

export default function TargetsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params);
  const rows = targets.filter((target) => target.projectId === projectId);
  
  const [filters, setFilters] = useState<TargetFilterState>({
    origin: "all",
    status: "all",
  });

  const filteredRows = applyTargetFilters(rows, filters);

  return (
    <AppShell title="Target configuration" description="Review endpoints and their verification readiness.">
      <div className="mb-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted">{filteredRows.length} of {rows.length} configured targets</p>
          <button className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">
            Add target
          </button>
        </div>
        
        <div className="border-t border-line pt-4">
          <TargetFilter value={filters} onChange={setFilters} />
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center">
          <p className="text-sm text-muted">No targets match the selected filters.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredRows.map((target) => (
            <article key={target.id} className="rounded-lg border border-line bg-surface p-5 shadow-panel">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{target.name}</h2>
                  <p className="mt-1 break-all text-sm text-muted">{target.url}</p>
                </div>
                <StatusBadge status={target.status === "active" ? "success" : "neutral"}>
                  {target.status}
                </StatusBadge>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted">Kind</dt>
                  <dd className="mt-1 capitalize font-medium">{target.kind}</dd>
                </div>
                <div>
                  <dt className="text-muted">Ownership</dt>
                  <dd className="mt-1 capitalize font-medium">{target.ownership}</dd>
                </div>
              </dl>
              <div className="mt-5 flex gap-2">
                <button className="rounded-md border border-line px-3 py-2 text-sm font-semibold hover:bg-canvas">
                  Edit
                </button>
                <a className="rounded-md border border-line px-3 py-2 text-sm font-semibold hover:bg-canvas" href={`/projects/${projectId}/discovery?target=${target.id}`}>
                  Discover
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
