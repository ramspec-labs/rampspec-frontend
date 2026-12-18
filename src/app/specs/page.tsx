"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  cachePublicSpecSnapshot,
  clearCachedSpecSnapshot,
  readCachedSpecSnapshot,
  requirements,
  snapshot,
  type CachedSpecSnapshot,
} from "@/lib/specs/snapshots";

export default function SpecsPage() {
  const [online, setOnline] = useState(true);
  const [cached, setCached] = useState<CachedSpecSnapshot | null>(null);
  const [cacheStale, setCacheStale] = useState(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    try {
      const read = readCachedSpecSnapshot(window.localStorage);
      if (read.status === "hit" || read.status === "stale") {
        setCached(read.cached);
        setCacheStale(read.status === "stale");
      }
      // A successful load refreshes the offline copy of the public snapshot.
      if (navigator.onLine && cachePublicSpecSnapshot(window.localStorage, snapshot, requirements)) {
        setCached({ snapshot, requirements, savedAt: new Date().toISOString() });
        setCacheStale(false);
      }
    } catch {
      // Storage can be unavailable; the bundled snapshot still renders.
    }
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const shown = !online && cached ? cached : { snapshot, requirements, savedAt: cached?.savedAt };

  return (
    <AppShell
      title="SEP snapshot"
      description="Inspect the exact upstream specification snapshot used by the rule pack."
    >
      {!online && (
        <p role="status" aria-live="polite" className="mb-5 rounded-md bg-amber-50 p-4 text-sm text-amber-800">
          {cached
            ? `You are offline. Showing the cached public spec snapshot saved ${cached.savedAt}${cacheStale ? " (stale: it may no longer be current)" : ""}.`
            : "You are offline and no cached public spec snapshot is available yet."}
        </p>
      )}
      {online && cached && (
        <p role="status" aria-live="polite" className="mb-5 text-sm text-muted">
          Public spec snapshot cached for offline viewing (saved {cached.savedAt}).
          <button
            type="button"
            className="ml-2 underline"
            onClick={() => {
              clearCachedSpecSnapshot(window.localStorage);
              setCached(null);
            }}
          >
            Clear cached snapshot
          </button>
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-4">
        {(
          [
            ["Version", shown.snapshot.semanticVersion],
            ["Upstream", shown.snapshot.upstreamCommit],
            ["Content hash", shown.snapshot.contentHash],
            ["Rule pack", shown.snapshot.rulePack],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-2 break-all font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 overflow-hidden rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">SEP coverage matrix</caption>
          <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
            <tr>
              <th className="px-4 py-3">Requirement</th>
              <th className="px-4 py-3">Diff</th>
              <th className="px-4 py-3">Maturity</th>
              <th className="px-4 py-3">Coverage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.requirements.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <code>{item.id}</code> {item.title}
                </td>
                <td className="px-4 py-3 capitalize">{item.state}</td>
                <td className="px-4 py-3 uppercase">{item.maturity}</td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={
                      item.coverage === "covered"
                        ? "success"
                        : item.coverage === "partial"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {item.coverage}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
