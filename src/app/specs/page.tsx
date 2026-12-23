"use client";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { SpecRevalidation } from "@/components/spec-revalidation";
import { StatusBadge } from "@/components/ui/status-badge";
import { requirements, snapshot } from "@/lib/specs/snapshots";

export default function SpecsPage() {
  return (
    <AppShell
      title="SEP snapshot"
      description="Inspect the exact upstream specification snapshot used by the rule pack."
    >
      <SpecRevalidation initialSnapshot={snapshot} />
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
            {requirements.map((item) => (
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
