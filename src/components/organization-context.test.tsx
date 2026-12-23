// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OrganizationProvider, useOrganization } from "./organization-context";
import { OrganizationSwitcher } from "./organization-switcher";
import {
  LEGACY_RUN_DRAFT_KEY,
  PUBLIC_RELEASE_METADATA_KEY,
} from "@/lib/org/tenant-cache";

const organizations = [
  { id: "org-1", name: "Synthetic one", slug: "one", role: "operator" as const },
  { id: "org-2", name: "Synthetic two", slug: "two", role: "viewer" as const },
];

function Probe() {
  const { current, select, cacheGeneration } = useOrganization();
  return (
    <div>
      <p>
        Current: {current.name} generation {cacheGeneration}
      </p>
      <button onClick={() => select("org-2")}>Switch to two</button>
      <button onClick={() => select("org-1")}>Select current</button>
      <button onClick={() => select("org-unknown")}>Select unknown</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <OrganizationProvider organizations={organizations}>
      <OrganizationSwitcher />
      <Probe />
    </OrganizationProvider>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

describe("OrganizationProvider tenant cache clearing", () => {
  it("clears prior tenant session data on a confirmed switch and retains neutral metadata", () => {
    sessionStorage.setItem("rampspec.tenant.org-1.reports", "old");
    sessionStorage.setItem("rampspec.run-draft.org-1.draft-1", "old");
    sessionStorage.setItem(LEGACY_RUN_DRAFT_KEY, "old");
    sessionStorage.setItem(PUBLIC_RELEASE_METADATA_KEY, "release");
    sessionStorage.setItem("rampspec.tenant.org-2.reports", "other");
    sessionStorage.setItem("rampspec.secret.token", "secret");
    localStorage.setItem("rampspec.tenant.org-1.reports", "other-context");

    renderProvider();
    fireEvent.click(screen.getByRole("button", { name: "Switch to two" }));

    expect(screen.getByText("Current: Synthetic two generation 1")).toBeTruthy();
    expect(sessionStorage.getItem("rampspec.tenant.org-1.reports")).toBeNull();
    expect(sessionStorage.getItem("rampspec.run-draft.org-1.draft-1")).toBeNull();
    expect(sessionStorage.getItem(LEGACY_RUN_DRAFT_KEY)).toBeNull();
    expect(sessionStorage.getItem(PUBLIC_RELEASE_METADATA_KEY)).toBe("release");
    expect(sessionStorage.getItem("rampspec.tenant.org-2.reports")).toBe("other");
    expect(sessionStorage.getItem("rampspec.secret.token")).toBe("secret");
    // Another browser context's storage is never touched.
    expect(localStorage.getItem("rampspec.tenant.org-1.reports")).toBe(
      "other-context",
    );
  });

  it("does not clear or switch for the current or an unknown organization", () => {
    sessionStorage.setItem("rampspec.tenant.org-1.reports", "keep");
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Select current" }));
    fireEvent.click(screen.getByRole("button", { name: "Select unknown" }));

    expect(screen.getByText("Current: Synthetic one generation 0")).toBeTruthy();
    expect(sessionStorage.getItem("rampspec.tenant.org-1.reports")).toBe("keep");
  });

  it("switches through the labelled organization select", () => {
    sessionStorage.setItem("rampspec.tenant.org-1.reports", "old");
    renderProvider();

    fireEvent.change(screen.getByLabelText("Organization"), {
      target: { value: "org-2" },
    });

    expect(screen.getByText("Current: Synthetic two generation 1")).toBeTruthy();
    expect(sessionStorage.getItem("rampspec.tenant.org-1.reports")).toBeNull();
  });
});
