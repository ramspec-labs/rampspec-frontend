import type { Organization } from "@/lib/org/types";

/** Ordered onboarding steps. Identifiers are safe to persist; form content is not. */
export const ONBOARDING_STEPS = [
  { id: "create-project", title: "Create project" },
  { id: "configure-target", title: "Configure target" },
  { id: "verify-ownership", title: "Verify ownership" },
  { id: "readiness-check", title: "Run readiness check" },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

export type OnboardingStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type OnboardingProgress = {
  completed: OnboardingStepId[];
  stepIndex: number;
  complete: boolean;
};

export type OnboardingLoadResult =
  | { status: "ready"; progress: OnboardingProgress }
  | { status: "empty"; progress: OnboardingProgress }
  | { status: "stale"; progress: OnboardingProgress }
  | { status: "unauthorized" }
  | { status: "error" };

const STORAGE_PREFIX = "rampspec:onboarding";
const STORAGE_VERSION = 1;

/** Roles that are allowed to complete workspace onboarding. */
const ONBOARDING_ROLES: ReadonlyArray<Organization["role"]> = ["owner", "admin", "operator"];

export function onboardingStorageKey(organizationId: string): string {
  return `${STORAGE_PREFIX}:v${STORAGE_VERSION}:${encodeURIComponent(organizationId)}`;
}

/** Whether a fresh membership record may complete onboarding. */
export function canCompleteOnboarding(
  organization: Pick<Organization, "role"> | null | undefined,
): boolean {
  return Boolean(organization && ONBOARDING_ROLES.includes(organization.role));
}

/**
 * Keep only a contiguous prefix of known step identifiers in step order.
 * Forged or out-of-order entries can never mark a later step complete before
 * the required steps before it.
 */
export function normalizeCompletedSteps(value: unknown): OnboardingStepId[] {
  const raw = Array.isArray(value) ? value : [];
  const completed: OnboardingStepId[] = [];
  for (const step of ONBOARDING_STEPS) {
    if (!raw.includes(step.id)) break;
    completed.push(step.id);
  }
  return completed;
}

export function progressFromCompleted(completed: unknown): OnboardingProgress {
  const normalized = normalizeCompletedSteps(completed);
  const complete = normalized.length === ONBOARDING_STEPS.length;
  const firstIncomplete = ONBOARDING_STEPS.findIndex((step) => !normalized.includes(step.id));
  return {
    completed: normalized,
    stepIndex: complete ? ONBOARDING_STEPS.length - 1 : Math.max(0, firstIncomplete),
    complete,
  };
}

export function emptyProgress(): OnboardingProgress {
  return progressFromCompleted([]);
}

/**
 * Persist completed step identifiers for one organization. Only the
 * organization id and normalized step ids are written; no form fields or
 * other user content ever reach storage.
 */
export function saveOnboardingProgress(
  storage: OnboardingStorage,
  organizationId: string,
  completed: unknown,
): OnboardingProgress {
  const progress = progressFromCompleted(completed);
  storage.setItem(
    onboardingStorageKey(organizationId),
    JSON.stringify({
      v: STORAGE_VERSION,
      organizationId,
      completed: progress.completed,
    }),
  );
  return progress;
}

/**
 * Restore progress saved for exactly this organization. Entries written for a
 * different organization, an older schema, or with a malformed shape are
 * reported as `stale` and never applied.
 */
export function loadOnboardingProgress(
  storage: OnboardingStorage,
  organizationId: string,
): OnboardingLoadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(onboardingStorageKey(organizationId));
  } catch {
    return { status: "error" };
  }
  if (raw === null) return { status: "empty", progress: emptyProgress() };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "stale", progress: emptyProgress() };
  }
  if (!parsed || typeof parsed !== "object") {
    return { status: "stale", progress: emptyProgress() };
  }
  const record = parsed as Record<string, unknown>;
  if (record.v !== STORAGE_VERSION || record.organizationId !== organizationId || !Array.isArray(record.completed)) {
    return { status: "stale", progress: emptyProgress() };
  }
  return { status: "ready", progress: progressFromCompleted(record.completed) };
}

export function clearOnboardingProgress(storage: OnboardingStorage, organizationId: string): void {
  storage.removeItem(onboardingStorageKey(organizationId));
}

/**
 * Revalidate membership against the freshly loaded organizations before
 * restoring saved progress. Removed organizations and read-only roles fail
 * closed as `unauthorized`.
 */
export function restoreOnboardingProgress(
  storage: OnboardingStorage,
  organizations: ReadonlyArray<Organization>,
  organizationId: string,
): OnboardingLoadResult {
  const membership = organizations.find((org) => org.id === organizationId);
  if (!membership || !canCompleteOnboarding(membership)) return { status: "unauthorized" };
  return loadOnboardingProgress(storage, organizationId);
}
