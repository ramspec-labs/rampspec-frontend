import { describe, expect, it } from "vitest";
import type { Organization } from "@/lib/org/types";
import {
  ONBOARDING_STEPS,
  clearOnboardingProgress,
  canCompleteOnboarding,
  emptyProgress,
  loadOnboardingProgress,
  normalizeCompletedSteps,
  onboardingStorageKey,
  progressFromCompleted,
  restoreOnboardingProgress,
  saveOnboardingProgress,
  type OnboardingStorage,
} from "./onboarding";

function memoryStorage(initial: Record<string, string> = {}): OnboardingStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const allSteps = ONBOARDING_STEPS.map((step) => step.id);
const orgs: Organization[] = [
  { id: "org-a", name: "Acme Labs", slug: "acme", role: "owner" },
  { id: "org-b", name: "Beta Works", slug: "beta", role: "viewer" },
];

describe("onboarding progress normalization", () => {
  it("accepts a contiguous prefix in step order", () => {
    expect(normalizeCompletedSteps([allSteps[0], allSteps[1]])).toEqual([allSteps[0], allSteps[1]]);
  });

  it("rejects forged, out-of-order, duplicate and unknown step identifiers", () => {
    expect(normalizeCompletedSteps([allSteps[3]])).toEqual([]);
    expect(normalizeCompletedSteps([allSteps[0], allSteps[2]])).toEqual([allSteps[0]]);
    expect(normalizeCompletedSteps([allSteps[1], allSteps[0]])).toEqual([allSteps[0], allSteps[1]]);
    expect(normalizeCompletedSteps([allSteps[0], allSteps[0], allSteps[1]])).toEqual([allSteps[0], allSteps[1]]);
    expect(normalizeCompletedSteps([allSteps[0], "admin-override", { id: allSteps[1] }])).toEqual([allSteps[0]]);
    expect(normalizeCompletedSteps("create-project")).toEqual([]);
    expect(normalizeCompletedSteps(null)).toEqual([]);
  });

  it("resumes at the next incomplete step", () => {
    expect(progressFromCompleted([]).stepIndex).toBe(0);
    expect(progressFromCompleted([allSteps[0]]).stepIndex).toBe(1);
    expect(progressFromCompleted([allSteps[0], allSteps[1]]).stepIndex).toBe(2);
    expect(progressFromCompleted([allSteps[0], allSteps[1], allSteps[2]]).stepIndex).toBe(3);
    expect(progressFromCompleted([allSteps[0], allSteps[1], allSteps[2]]).complete).toBe(false);
  });

  it("marks onboarding complete only when every step is finished", () => {
    const complete = progressFromCompleted([...allSteps]);
    expect(complete.complete).toBe(true);
    expect(complete.stepIndex).toBe(ONBOARDING_STEPS.length - 1);
    expect(complete.completed).toEqual(allSteps);
  });

  it("builds an empty progress at the first step", () => {
    expect(emptyProgress()).toEqual({ completed: [], stepIndex: 0, complete: false });
  });
});

describe("onboarding persistence", () => {
  it("stores only the schema version, organization id and step identifiers", () => {
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org-a", [allSteps[0], { secret: "0xdeadbeef" }, "not-a-step"]);
    const raw = storage.data.get(onboardingStorageKey("org-a"));
    expect(raw).toBeDefined();
    const parsed = JSON.parse(raw!);
    expect(parsed).toEqual({ v: 1, organizationId: "org-a", completed: [allSteps[0]] });
    expect(Object.keys(parsed).sort()).toEqual(["completed", "organizationId", "v"]);
    expect(raw).not.toContain("0xdeadbeef");
    expect(raw).not.toContain("not-a-step");
  });

  it("round-trips saved progress and reports an empty state when nothing is stored", () => {
    const storage = memoryStorage();
    expect(loadOnboardingProgress(storage, "org-a")).toEqual({ status: "empty", progress: emptyProgress() });
    saveOnboardingProgress(storage, "org-a", [allSteps[0], allSteps[1]]);
    expect(loadOnboardingProgress(storage, "org-a")).toEqual({
      status: "ready",
      progress: { completed: [allSteps[0], allSteps[1]], stepIndex: 2, complete: false },
    });
  });

  it("keeps progress for different organizations isolated", () => {
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org-a", [allSteps[0], allSteps[1]]);
    expect(onboardingStorageKey("org-a")).not.toBe(onboardingStorageKey("org-b"));
    expect(loadOnboardingProgress(storage, "org-b")).toEqual({ status: "empty", progress: emptyProgress() });

    saveOnboardingProgress(storage, "org-b", [allSteps[0]]);
    expect(loadOnboardingProgress(storage, "org-a").status).toBe("ready");
    saveOnboardingProgress(storage, "org-b", []);
    expect(loadOnboardingProgress(storage, "org-a")).toMatchObject({
      status: "ready",
      progress: { completed: [allSteps[0], allSteps[1]] },
    });
    expect(loadOnboardingProgress(storage, "org-b")).toMatchObject({
      status: "ready",
      progress: { completed: [] },
    });
  });

  it("marks malformed, stale-version and cross-organization payloads as stale", () => {
    const key = onboardingStorageKey("org-a");
    const cases = [
      "{not json",
      JSON.stringify({ v: 1, organizationId: "org-b", completed: [allSteps[0]] }),
      JSON.stringify({ v: 0, organizationId: "org-a", completed: [allSteps[0]] }),
      JSON.stringify({ v: 1, organizationId: "org-a", completed: "create-project" }),
      JSON.stringify("just a string"),
    ];
    for (const raw of cases) {
      const storage = memoryStorage({ [key]: raw });
      expect(loadOnboardingProgress(storage, "org-a")).toEqual({ status: "stale", progress: emptyProgress() });
    }
  });

  it("normalizes forged completion while loading", () => {
    const storage = memoryStorage({
      [onboardingStorageKey("org-a")]: JSON.stringify({
        v: 1,
        organizationId: "org-a",
        completed: [allSteps[0], allSteps[3]],
      }),
    });
    expect(loadOnboardingProgress(storage, "org-a")).toEqual({
      status: "ready",
      progress: { completed: [allSteps[0]], stepIndex: 1, complete: false },
    });
  });

  it("reports read failures as an error state instead of throwing", () => {
    const storage: OnboardingStorage = {
      getItem: () => { throw new Error("storage disabled"); },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(loadOnboardingProgress(storage, "org-a")).toEqual({ status: "error" });
  });

  it("encodes organization ids in storage keys", () => {
    expect(onboardingStorageKey("org/with:chars")).not.toContain("org/with:chars");
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org/with:chars", [allSteps[0]]);
    expect(loadOnboardingProgress(storage, "org/with:chars").status).toBe("ready");
  });

  it("clears only the requested organization's progress", () => {
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org-a", [allSteps[0]]);
    saveOnboardingProgress(storage, "org-b", [allSteps[0]]);
    clearOnboardingProgress(storage, "org-a");
    expect(loadOnboardingProgress(storage, "org-a").status).toBe("empty");
    expect(loadOnboardingProgress(storage, "org-b").status).toBe("ready");
  });
});

describe("onboarding membership revalidation", () => {
  it("allows owner, admin and operator roles", () => {
    expect(canCompleteOnboarding({ role: "owner" })).toBe(true);
    expect(canCompleteOnboarding({ role: "admin" })).toBe(true);
    expect(canCompleteOnboarding({ role: "operator" })).toBe(true);
  });

  it("rejects viewers and missing memberships", () => {
    expect(canCompleteOnboarding({ role: "viewer" })).toBe(false);
    expect(canCompleteOnboarding(null)).toBe(false);
    expect(canCompleteOnboarding(undefined)).toBe(false);
  });

  it("refuses to restore progress for removed organizations or read-only roles", () => {
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org-b", [allSteps[0], allSteps[1]]);
    saveOnboardingProgress(storage, "org-removed", [allSteps[0]]);
    expect(restoreOnboardingProgress(storage, orgs, "org-b")).toEqual({ status: "unauthorized" });
    expect(restoreOnboardingProgress(storage, orgs, "org-removed")).toEqual({ status: "unauthorized" });
  });

  it("restores progress once membership is confirmed", () => {
    const storage = memoryStorage();
    saveOnboardingProgress(storage, "org-a", [allSteps[0]]);
    expect(restoreOnboardingProgress(storage, orgs, "org-a")).toEqual({
      status: "ready",
      progress: { completed: [allSteps[0]], stepIndex: 1, complete: false },
    });
  });
});
