"use client";

import { useEffect, useState, useRef } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { targets } from "@/lib/domain/fixtures";
import { formatDuration, calculateRemaining } from "@/lib/i18n/format";
import { Clock, AlertCircle, RotateCcw } from "lucide-react";

interface Challenge {
  id: string;
  expiresAt: string;
  status: "pending" | "completed" | "expired";
}

export default function OwnershipPage({ params }: { params: Promise<{ projectId: string }> }) {
  const [projectId, setProjectId] = useState<string>("");
  const [challenges, setChallenges] = useState<Map<string, Challenge>>(new Map());
  const [countdowns, setCountdowns] = useState<Map<string, string>>(new Map());
  const [restarting, setRestarting] = useState<Set<string>>(new Set());

  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    params.then(({ projectId }) => {
      setProjectId(projectId);
      // Initialize mock challenges for each target
      const newChallenges = new Map<string, Challenge>();
      targets.forEach((target) => {
        if (target.projectId === projectId && target.ownership === "pending") {
          newChallenges.set(target.id, {
            id: `challenge-${target.id}`,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 minutes from now
            status: "pending",
          });
        }
      });
      setChallenges(newChallenges);
    });
  }, [params]);

  // Update countdown every second
  useEffect(() => {
    const updateCountdowns = () => {
      const newCountdowns = new Map<string, string>();
      const expiredIds = new Set<string>();

      challenges.forEach((challenge, targetId) => {
        if (challenge.status !== "pending") {
          return;
        }

        const expiresAtMs = new Date(challenge.expiresAt).getTime();
        const clientNowMs = Date.now();
        const serverNowMs = clientNowMs; // In production, use server timestamp

        const remaining = calculateRemaining(expiresAtMs, serverNowMs, clientNowMs);

        if (remaining <= 0) {
          expiredIds.add(targetId);
          newCountdowns.set(targetId, "Expired");

          // Update challenge status
          setChallenges((prev) => {
            const updated = new Map(prev);
            const challenge = updated.get(targetId);
            if (challenge) {
              updated.set(targetId, { ...challenge, status: "expired" });
            }
            return updated;
          });
        } else {
          newCountdowns.set(targetId, formatDuration(remaining));
        }
      });

      setCountdowns(newCountdowns);
    };

    updateCountdowns();
    intervalRef.current = setInterval(updateCountdowns, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [challenges]);

  const handleRestart = async (targetId: string) => {
    setRestarting((prev) => new Set([...prev, targetId]));

    try {
      // In production, call the restart endpoint
      // const response = await fetch(`/api/projects/${projectId}/targets/${targetId}/challenge`, { method: 'POST' });

      // For now, just simulate restarting
      await new Promise((resolve) => setTimeout(resolve, 500));

      const newChallenge: Challenge = {
        id: `challenge-${targetId}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        status: "pending",
      };

      setChallenges((prev) => {
        const updated = new Map(prev);
        updated.set(targetId, newChallenge);
        return updated;
      });

      setCountdowns((prev) => {
        const updated = new Map(prev);
        updated.delete(targetId);
        return updated;
      });
    } finally {
      setRestarting((prev) => {
        const updated = new Set(prev);
        updated.delete(targetId);
        return updated;
      });
    }
  };

  const rows = targets.filter((target) => target.projectId === projectId);

  return (
    <AppShell title="Ownership verification" description="Confirm that the organization controls each configured target.">
      <div className="space-y-4">
        {rows.map((target) => {
          const challenge = challenges.get(target.id);
          const countdown = countdowns.get(target.id);
          const isExpired = challenge?.status === "expired";
          const isPending = target.ownership === "pending";
          const status = target.ownership === "verified" ? "success" : isPending ? "warning" : "danger";

          return (
            <article
              key={target.id}
              className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 shadow-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-semibold">{target.name}</h2>
                  <p className="mt-1 text-sm text-muted">Expected ownership proof for {target.url}</p>
                </div>
                <StatusBadge status={status}>{target.ownership}</StatusBadge>
              </div>

              {/* Expiry countdown for pending challenges */}
              {isPending && challenge && countdown && (
                <div
                  className={`flex items-center gap-2 rounded-md p-3 ${
                    isExpired ? "bg-red-50" : "bg-blue-50"
                  }`}
                >
                  {isExpired ? (
                    <AlertCircle className="text-red-600" size={18} aria-hidden="true" />
                  ) : (
                    <Clock className="text-blue-600" size={18} aria-hidden="true" />
                  )}
                  <span
                    className={`text-sm font-medium ${
                      isExpired ? "text-red-700" : "text-blue-700"
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    {countdown}
                  </span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex flex-wrap gap-3">
                {!isExpired && isPending && (
                  <button className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent/90">
                    Verify
                  </button>
                )}

                {isExpired && (
                  <button
                    onClick={() => handleRestart(target.id)}
                    disabled={restarting.has(target.id)}
                    className="inline-flex items-center gap-2 rounded-md bg-warning px-3 py-2 text-sm font-semibold text-white hover:bg-warning/90 disabled:opacity-50"
                    aria-label="Start new challenge"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    {restarting.has(target.id) ? "Restarting..." : "Start new challenge"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </AppShell>
  );
}
