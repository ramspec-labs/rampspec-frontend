"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrganization } from "@/components/organization-context";
import {
  ONBOARDING_STEPS,
  emptyProgress,
  restoreOnboardingProgress,
  saveOnboardingProgress,
  type OnboardingProgress,
  type OnboardingStepId,
} from "@/lib/org/onboarding";

type ProgressStatus = "loading" | "ready" | "empty" | "stale" | "error" | "unauthorized";

type ViewState = {
  organizationId: string;
  status: ProgressStatus;
  progress: OnboardingProgress;
};

export default function OnboardingPage() {
  const { organizations, current, switching, generation, markAuthoritative } = useOrganization();
  const [view, setView] = useState<ViewState>({
    organizationId: "",
    status: "loading",
    progress: emptyProgress(),
  });
  const [cursor, setCursor] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const result = restoreOnboardingProgress(window.localStorage, organizations, current.id);
    setSaveError(undefined);
    setCursor(null);
    setView({
      organizationId: current.id,
      status: result.status,
      progress: "progress" in result ? result.progress : emptyProgress(),
    });
    // The revalidated membership and restored progress are authoritative for
    // this generation, so any switching state can end.
    markAuthoritative(generation);
  }, [organizations, current.id, generation, attempt, markAuthoritative]);

  const staleTenant = view.organizationId !== current.id;
  const status: ProgressStatus = staleTenant || switching ? "loading" : view.status;
  const { progress } = view;
  const stepIndex = cursor ?? progress.stepIndex;
  const step = ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0];

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const continueOnboarding = useCallback(() => {
    if (status !== "ready" && status !== "empty") return;
    if (progress.complete) return;
    if (stepIndex > progress.stepIndex && !progress.completed.includes(ONBOARDING_STEPS[stepIndex].id)) {
      // Never allow skipping past the next required step.
      setCursor(progress.stepIndex);
      return;
    }
    const completed: OnboardingStepId[] = ONBOARDING_STEPS
      .slice(0, stepIndex + 1)
      .map((entry) => entry.id);
    try {
      const saved = saveOnboardingProgress(window.localStorage, current.id, completed);
      setSaveError(undefined);
      setCursor(null);
      setView({ organizationId: current.id, status: "ready", progress: saved });
    } catch {
      setSaveError("Progress could not be saved in this browser. Check your storage settings and try again.");
    }
  }, [status, progress, stepIndex, current.id]);

  if (status === "unauthorized") {
    return (
      <AppShell title="Workspace onboarding" description="Complete the required setup checks before your first run.">
        <section role="alert" className="max-w-2xl rounded-lg border border-line bg-surface p-6 shadow-panel">
          <h2 className="text-lg font-bold">Onboarding is unavailable for this organization</h2>
          <p className="mt-2 text-sm text-muted">
            Your membership could not be confirmed or your role does not allow workspace setup. Ask an organization owner or admin to review your access.
          </p>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell title="Workspace onboarding" description="Complete the required setup checks before your first run.">
      {status === "loading" && (
        <p role="status" aria-live="polite" className="text-sm text-muted">Loading onboarding progress…</p>
      )}

      {status === "error" && (
        <section role="alert" className="max-w-2xl rounded-lg border border-line bg-surface p-6 shadow-panel">
          <h2 className="text-lg font-bold">Saved onboarding progress could not be loaded</h2>
          <p className="mt-2 text-sm text-muted">Nothing was restored. Try again, or continue after storage is available.</p>
          <Button className="mt-4" onClick={retry}>Try again</Button>
        </section>
      )}

      {(status === "ready" || status === "empty" || status === "stale") && (
        <>
          {status === "stale" && (
            <p role="status" className="mb-4 max-w-2xl rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Saved onboarding progress could not be restored for this organization. Starting from the first step.
            </p>
          )}
          {progress.complete ? (
            <section role="status" className="max-w-2xl rounded-lg border border-line bg-surface p-6 shadow-panel">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold">Onboarding complete</h2>
                <StatusBadge status="success">Complete</StatusBadge>
              </div>
              <p className="mt-2 text-sm text-muted">Every required setup check has been confirmed for {current.name}.</p>
            </section>
          ) : (
            <>
              <ol aria-label="Onboarding steps" className="grid gap-3 md:grid-cols-4">
                {ONBOARDING_STEPS.map((entry, index) => {
                  const done = progress.completed.includes(entry.id);
                  return (
                    <li
                      key={entry.id}
                      aria-current={index === stepIndex ? "step" : undefined}
                      className={`rounded-lg border p-4 ${index === stepIndex ? "border-accent bg-cyan-50" : "border-line bg-surface"}`}
                    >
                      <span className="text-xs font-bold text-muted">{String(index + 1).padStart(2, "0")}</span>
                      <p className="mt-2 font-semibold">{entry.title}</p>
                      <p className="mt-1 text-xs text-muted">{done ? "Complete" : index === stepIndex ? "In progress" : "Pending"}</p>
                    </li>
                  );
                })}
              </ol>
              <section className="mt-8 max-w-2xl rounded-lg border border-line bg-surface p-6 shadow-panel">
                <h2 className="text-lg font-bold">{step.title}</h2>
                <p className="mt-2 text-sm text-muted">
                  Complete each required setup check in order. Progress is stored per organization without any form content.
                </p>
                {saveError && (
                  <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">{saveError}</p>
                )}
                <div className="mt-6 flex justify-between">
                  <Button
                    variant="secondary"
                    onClick={() => setCursor(Math.max(0, stepIndex - 1))}
                    disabled={stepIndex === 0}
                  >
                    Back
                  </Button>
                  <Button onClick={continueOnboarding}>
                    {stepIndex === ONBOARDING_STEPS.length - 1 ? "Finish" : "Continue"}
                  </Button>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
