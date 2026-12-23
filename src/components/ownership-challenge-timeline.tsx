"use client";
import { AlertTriangle, CheckCircle, Clock, Inbox, LockKeyhole } from "lucide-react";
import type { OwnershipChallenge } from "@/lib/domain/types";
import { StatusBadge } from "./ui/status-badge";

type TimelineProps = {
  challenges: OwnershipChallenge[];
  isLoading?: boolean;
  error?: string | null;
  isUnauthorized?: boolean;
  isStale?: boolean;
};

function getStatusIcon(status: OwnershipChallenge["status"]) {
  switch (status) {
    case "verified":
      return <CheckCircle className="size-5 text-success" />;
    case "failed":
      return <AlertTriangle className="size-5 text-danger" />;
    case "pending":
      return <Clock className="size-5 text-warning" />;
  }
}

function getStatusColor(status: OwnershipChallenge["status"]) {
  switch (status) {
    case "verified":
      return "success";
    case "failed":
      return "danger";
    case "pending":
      return "warning";
  }
}

function formatTimestamp(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return timestamp;
  }
}

export function OwnershipChallengeTimeline({
  challenges,
  isLoading,
  error,
  isUnauthorized,
  isStale,
}: TimelineProps) {
  if (isLoading) {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface px-6 py-10">
        <div className="mb-3 text-muted">
          <div className="inline-block animate-spin">
            <Clock className="size-5" />
          </div>
        </div>
        <h3 className="font-semibold">Loading challenge history</h3>
        <p className="mt-1 max-w-md text-sm text-muted">
          Challenge history is being retrieved from the backend.
        </p>
      </div>
    );
  }

  if (isUnauthorized) {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface px-6 py-10">
        <div className="mb-3 text-muted">
          <LockKeyhole className="size-5" />
        </div>
        <h3 className="font-semibold">Access denied</h3>
        <p className="mt-1 max-w-md text-sm text-muted">
          You do not have permission to view the challenge history for this target.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface px-6 py-10">
        <div className="mb-3 text-muted">
          <AlertTriangle className="size-5" />
        </div>
        <h3 className="font-semibold">Error loading history</h3>
        <p className="mt-1 max-w-md text-sm text-muted">{error}</p>
      </div>
    );
  }

  if (challenges.length === 0) {
    return (
      <div className="flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface px-6 py-10">
        <div className="mb-3 text-muted">
          <Inbox className="size-5" />
        </div>
        <h3 className="font-semibold">No challenge history</h3>
        <p className="mt-1 max-w-md text-sm text-muted">
          No ownership challenges have been initiated for this target yet.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-line bg-surface p-5 shadow-panel">
      {isStale && (
        <div className="mb-4 rounded-md border border-warning/30 bg-warning/5 p-3">
          <p className="text-xs text-warning">
            This history may be stale. Refresh to see the latest status.
          </p>
        </div>
      )}
      <ol className="space-y-4">
        {challenges.map((challenge, index) => (
          <li
            key={challenge.id}
            className="flex gap-4 pb-4 last:pb-0"
            style={{
              borderBottom:
                index < challenges.length - 1
                  ? "1px solid var(--color-line)"
                  : "none",
            }}
          >
            <div className="mt-1 shrink-0">{getStatusIcon(challenge.status)}</div>
            <div className="flex-grow">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={getStatusColor(challenge.status)}>
                  {challenge.status}
                </StatusBadge>
                <time className="text-xs text-muted">
                  {formatTimestamp(challenge.timestamp)}
                </time>
              </div>
              {challenge.transitionReason && (
                <p className="mt-1 text-sm text-muted">
                  {challenge.transitionReason}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
