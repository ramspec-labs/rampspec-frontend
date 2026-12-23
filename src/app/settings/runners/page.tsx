"use client";

import { AppShell } from "@/components/app-shell";
import { SettingsGuard } from "@/components/settings-guard";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrganization } from "@/components/organization-context";

const runners = [
  {
    name: "hosted-eu-1",
    mode: "Hosted",
    version: "1.8.2",
    heartbeat: "12s ago",
    health: "healthy",
    lease: "idle",
  },
  {
    name: "local-payments",
    mode: "Local",
    version: "1.8.1",
    heartbeat: "4m ago",
    health: "offline",
    lease: "expired",
  },
];

function RunnersPageContent() {
  return (
    <AppShell
      title="Runner inventory"
      description="Operate hosted and local execution capacity."
    >
      <div className="flex justify-end">
        <button className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">
          Register runner
        </button>
      </div>
      <div className="mt-4 overflow-hidden rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Registered runners</caption>
          <thead className="border-b border-line bg-canvas text-xs uppercase text-muted">
            <tr>
              {["Runner", "Mode", "Version", "Heartbeat", "Health", "Lease"].map(
                (head) => (
                  <th key={head} className="px-4 py-3">
                    {head}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {runners.map((runner) => (
              <tr key={runner.name}>
                <td className="px-4 py-3 font-semibold">{runner.name}</td>
                <td className="px-4 py-3">{runner.mode}</td>
                <td className="px-4 py-3">{runner.version}</td>
                <td className="px-4 py-3 text-muted">{runner.heartbeat}</td>
                <td className="px-4 py-3">
                  <StatusBadge
                    status={runner.health === "healthy" ? "success" : "danger"}
                  >
                    {runner.health}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3">{runner.lease}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}

export default function RunnersPage() {
  const { current } = useOrganization();

  return (
    <SettingsGuard roles={[current.role]}>
      <RunnersPageContent />
    </SettingsGuard>
  );
}
