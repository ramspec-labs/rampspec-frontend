"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";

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

export default function RunnersPage() {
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

      {/* Table view - hidden below md breakpoint */}
      <div className="mt-4 hidden overflow-hidden rounded-lg border border-line bg-surface md:block">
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

      {/* Compact list view - visible below md breakpoint */}
      <div className="mt-4 space-y-3 md:hidden">
        {runners.length === 0 ? (
          <div className="rounded-lg border border-line bg-surface px-4 py-8 text-center">
            <p className="text-sm text-muted">No runners registered</p>
          </div>
        ) : (
          runners.map((runner) => (
            <div
              key={runner.name}
              className="rounded-lg border border-line bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-ink">{runner.name}</h3>
                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted">Mode</span>
                      <span className="font-medium">{runner.mode}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted">Version</span>
                      <span className="font-medium">{runner.version}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted">Heartbeat</span>
                      <span className="font-medium text-muted">
                        {runner.heartbeat}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted">Health</span>
                      <StatusBadge
                        status={
                          runner.health === "healthy" ? "success" : "danger"
                        }
                      >
                        {runner.health}
                      </StatusBadge>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-muted">Lease</span>
                      <span className="font-medium">{runner.lease}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
