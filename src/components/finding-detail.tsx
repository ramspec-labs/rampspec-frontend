"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorState } from "@/components/feedback-state";
import { StatusBadge } from "@/components/ui/status-badge";
import type { Finding } from "@/lib/domain/types";
import {
  findingSummaryHref,
  isSafeResourceId,
} from "@/lib/reports/finding-links";

const severityTone: Record<
  Finding["severity"],
  "danger" | "warning" | "success"
> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "success",
};

/**
 * One finding reached through a stable deep link from the report summary.
 * Unknown or malformed identifiers fail safely with a recovery link to
 * the reports collection and never echo the requested identifiers.
 */
export function FindingDetail({
  reportId,
  findingId,
  findings,
}: {
  reportId: string;
  findingId: string;
  findings: Finding[];
}) {
  const [status, setStatus] = useState<Finding["status"] | null>(null);
  const finding =
    isSafeResourceId(reportId) && isSafeResourceId(findingId)
      ? findings.find((entry) => entry.id === findingId)
      : undefined;

  if (!finding) {
    return (
      <AppShell
        title="Finding detail"
        description="Review evidence and record a triage decision."
      >
        <ErrorState
          title="Finding not found"
          description="This finding does not exist in the report or is not available to your organization."
          action={
            <a
              href="/reports"
              className="font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Go to reports
            </a>
          }
        />
      </AppShell>
    );
  }

  const currentStatus = status ?? finding.status;
  const summaryHref = findingSummaryHref(reportId, finding.id);

  return (
    <AppShell
      title="Finding detail"
      description="Review evidence and record a triage decision."
    >
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <a
          href="/reports"
          className="text-muted hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Reports
        </a>
        <span aria-hidden="true" className="mx-2 text-muted">
          /
        </span>
        {summaryHref && (
          <a
            href={summaryHref}
            className="font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Back to report summary
          </a>
        )}
      </nav>
      <article className="max-w-3xl rounded-lg border border-line bg-surface p-6 shadow-panel">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">
              {finding.id} · {finding.severity} severity
            </p>
            <h2 className="mt-1 text-xl font-bold">{finding.title}</h2>
          </div>
          <StatusBadge
            status={
              currentStatus === "resolved"
                ? "success"
                : currentStatus === "accepted"
                  ? "warning"
                  : severityTone[finding.severity]
            }
          >
            {currentStatus}
          </StatusBadge>
        </div>
        <dl className="mt-6 grid gap-4 border-y border-line py-5 text-sm md:grid-cols-3">
          <div>
            <dt className="text-muted">Report</dt>
            <dd className="mt-1 font-medium">{reportId}</dd>
          </div>
          <div>
            <dt className="text-muted">Evidence</dt>
            <dd className="mt-1 font-medium">
              {finding.evidenceCount} artifacts
            </dd>
          </div>
          <div>
            <dt className="text-muted">Status</dt>
            <dd className="mt-1 font-medium capitalize">{currentStatus}</dd>
          </div>
        </dl>
        <div className="mt-6">
          <label className="block text-sm font-semibold">
            Reviewer note
            <textarea
              className="mt-2 min-h-28 w-full rounded-md border border-line p-3 font-normal"
              placeholder="Record context for the next reviewer"
            />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            onClick={() => setStatus("accepted")}
            className="rounded-md border border-line px-3 py-2 text-sm font-semibold"
          >
            Accept risk
          </button>
          <button
            onClick={() => setStatus("resolved")}
            className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white"
          >
            Mark resolved
          </button>
        </div>
      </article>
    </AppShell>
  );
}
