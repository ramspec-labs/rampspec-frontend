// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OnboardingPage from "./page";
import { OrganizationProvider, useOrganization } from "@/components/organization-context";
import { ONBOARDING_STEPS, onboardingStorageKey } from "@/lib/org/onboarding";
import type { Organization } from "@/lib/org/types";

const allSteps = ONBOARDING_STEPS.map((step) => step.id);
const orgs: Organization[] = [
  { id: "org-a", name: "Acme Labs", slug: "acme", role: "owner" },
  { id: "org-b", name: "Beta Works", slug: "beta", role: "operator" },
];

function Shell({ organizations = orgs, children }: { organizations?: Organization[]; children: React.ReactNode }) {
  return <OrganizationProvider organizations={organizations}>{children}</OrganizationProvider>;
}

function Switch() {
  const { select, switching } = useOrganization();
  return (
    <div>
      <button onClick={() => select("org-b")}>Switch to Beta</button>
      <output data-testid="switching">{String(switching)}</output>
    </div>
  );
}

function seed(organizationId: string, completed: unknown) {
  window.localStorage.setItem(
    onboardingStorageKey(organizationId),
    JSON.stringify({ v: 1, organizationId, completed }),
  );
}

function stored(organizationId: string) {
  const raw = window.localStorage.getItem(onboardingStorageKey(organizationId));
  return raw === null ? null : JSON.parse(raw);
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("OnboardingPage resume flow", () => {
  it("starts a fresh organization at the first step", () => {
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(screen.getByText("01").closest("li")?.getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("button", { name: "Back" }).hasAttribute("disabled")).toBe(true);
  });

  it("persists completed steps and resumes at the next incomplete step after remount", () => {
    const view = render(<Shell><OnboardingPage /></Shell>);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Configure target" })).toBeTruthy();
    expect(stored("org-a")).toEqual({ v: 1, organizationId: "org-a", completed: [allSteps[0]] });
    view.unmount();

    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Configure target" })).toBeTruthy();
    expect(screen.getByText("02").closest("li")?.getAttribute("aria-current")).toBe("step");
    expect(screen.getByText("01").closest("li")?.textContent).toContain("Complete");
  });

  it("completes onboarding on the final step boundary", () => {
    seed("org-a", [allSteps[0], allSteps[1], allSteps[2]]);
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Run readiness check" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByRole("heading", { name: "Onboarding complete" })).toBeTruthy();
    expect(stored("org-a")).toEqual({ v: 1, organizationId: "org-a", completed: allSteps });
  });

  it("lets the reviewer go back without losing completed steps", () => {
    seed("org-a", [allSteps[0], allSteps[1]]);
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Verify ownership" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Configure target" })).toBeTruthy();
    expect(screen.getByText("02").closest("li")?.textContent).toContain("Complete");
    expect(stored("org-a")).toEqual({ v: 1, organizationId: "org-a", completed: [allSteps[0], allSteps[1]] });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Verify ownership" })).toBeTruthy();
  });
});

describe("OnboardingPage safety boundaries", () => {
  it("cannot bypass required steps through a forged completion list", () => {
    seed("org-a", [allSteps[0], allSteps[3]]);
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Configure target" })).toBeTruthy();
    expect(screen.getByText("04").closest("li")?.textContent).toContain("Pending");
  });

  it("never transfers progress across organizations", () => {
    seed("org-a", [allSteps[0], allSteps[1]]);
    render(<Shell><Switch /><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Verify ownership" })).toBeTruthy();

    act(() => fireEvent.click(screen.getByRole("button", { name: "Switch to Beta" })));
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Verify ownership" })).toBeNull();
    expect(stored("org-b")).toBeNull();
    expect(screen.getByTestId("switching").textContent).toBe("false");
  });

  it("rejects a saved payload copied under another organization's key", () => {
    window.localStorage.setItem(
      onboardingStorageKey("org-b"),
      JSON.stringify({ v: 1, organizationId: "org-a", completed: [allSteps[0], allSteps[1]] }),
    );
    seed("org-a", [allSteps[0], allSteps[1]]);
    render(<Shell><Switch /><OnboardingPage /></Shell>);
    act(() => fireEvent.click(screen.getByRole("button", { name: "Switch to Beta" })));
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(screen.getByText(/could not be restored/).textContent).toContain("could not be restored");
  });

  it("denies onboarding to read-only members before restoring progress", () => {
    seed("org-viewer", [allSteps[0], allSteps[1]]);
    render(
      <Shell organizations={[{ id: "org-viewer", name: "Read only", slug: "ro", role: "viewer" }]}>
        <OnboardingPage />
      </Shell>,
    );
    expect(screen.getByRole("alert").textContent).toContain("Onboarding is unavailable");
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Verify ownership" })).toBeNull();
  });
});

describe("OnboardingPage failure states", () => {
  it("reports unreadable saved progress and lets the reviewer retry", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementationOnce(() => {
      throw new Error("storage disabled");
    });
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("alert").textContent).toContain("could not be loaded");
    spy.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not advance when progress cannot be written", () => {
    render(<Shell><OnboardingPage /></Shell>);
    vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("quota exceeded");
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert").textContent).toContain("could not be saved");
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(stored("org-a")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Configure target" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats corrupt storage as stale without crashing", () => {
    window.localStorage.setItem(onboardingStorageKey("org-a"), "{broken");
    render(<Shell><OnboardingPage /></Shell>);
    expect(screen.getByRole("heading", { name: "Create project" })).toBeTruthy();
    expect(screen.getByText(/could not be restored/).textContent).toContain("could not be restored");
  });
});

describe("OnboardingPage accessibility", () => {
  it("exposes an ordered step list with the current step announced", () => {
    render(<Shell><OnboardingPage /></Shell>);
    const list = screen.getByRole("list", { name: "Onboarding steps" });
    expect(list.tagName).toBe("OL");
    expect(screen.getAllByRole("listitem")).toHaveLength(ONBOARDING_STEPS.length);
    expect(list.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
  });
});
