// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationProvider, useOrganization } from "./organization-context";
import { OrganizationSwitcher } from "./organization-switcher";
import type { Organization } from "@/lib/org/types";

const orgs: Organization[] = [
  { id: "org-a", name: "Acme Labs", slug: "acme", role: "owner" },
  { id: "org-b", name: "Beta Works", slug: "beta", role: "operator" },
  { id: "org-c", name: "Gamma Co", slug: "gamma", role: "viewer" },
];

function Shell({ organizations = orgs, children }: { organizations?: Organization[]; children: React.ReactNode }) {
  return <OrganizationProvider organizations={organizations}>{children}</OrganizationProvider>;
}

let selectOrg: (id: string) => void = () => {};
let snapshot: ReturnType<typeof useOrganization> | undefined;

function Probe() {
  const value = useOrganization();
  selectOrg = value.select;
  snapshot = value;
  return (
    <div>
      <span data-testid="org">{value.current.id}</span>
      <span data-testid="switching">{String(value.switching)}</span>
      <span data-testid="generation">{value.generation}</span>
      <OrganizationSwitcher />
    </div>
  );
}

beforeEach(() => {
  snapshot = undefined;
  selectOrg = () => {};
});

afterEach(cleanup);

describe("OrganizationProvider switching guard", () => {
  it("shows a stable switching state until the new tenant is authoritative", () => {
    render(<Shell><Probe /></Shell>);
    expect(screen.getByTestId("switching").textContent).toBe("false");
    const select = screen.getByLabelText("Organization") as HTMLSelectElement;
    expect(select.disabled).toBe(false);

    act(() => fireEvent.change(select, { target: { value: "org-b" } }));

    expect(screen.getByTestId("org").textContent).toBe("org-b");
    expect(screen.getByTestId("switching").textContent).toBe("true");
    expect(screen.getByTestId("generation").textContent).toBe("1");
    expect(screen.getByRole("status").textContent).toContain("Switching organization");
    expect((screen.getByLabelText("Organization") as HTMLSelectElement).disabled).toBe(true);

    act(() => snapshot!.markAuthoritative(1));
    expect(screen.getByTestId("switching").textContent).toBe("false");
    expect(screen.getByRole("status").textContent).toBe("");
    expect((screen.getByLabelText("Organization") as HTMLSelectElement).disabled).toBe(false);
  });

  it("aborts in-flight requests and rejects stale results after a switch", () => {
    render(<Shell><Probe /></Shell>);
    const guardA = snapshot!.beginRequest();
    expect(snapshot!.remember(guardA, "deliveries", ["org-a-data"])).toBe(true);
    expect(snapshot!.recall("deliveries")).toEqual(["org-a-data"]);

    act(() => selectOrg("org-b"));

    expect(guardA.signal.aborted).toBe(true);
    expect(snapshot!.isCurrentRequest(guardA)).toBe(false);
    expect(snapshot!.remember(guardA, "deliveries", ["late-a"])).toBe(false);
    expect(snapshot!.recall("deliveries")).toBeUndefined();
  });

  it("ignores authoritative marks from a superseded generation", () => {
    render(<Shell><Probe /></Shell>);
    const oldGeneration = snapshot!.generation;
    act(() => selectOrg("org-b"));
    act(() => snapshot!.markAuthoritative(oldGeneration));
    expect(screen.getByTestId("switching").textContent).toBe("true");
    expect(snapshot!.isCurrentRequest(snapshot!.beginRequest())).toBe(true);
  });

  it("supports rapid consecutive switches without reviving earlier tenants", () => {
    render(<Shell><Probe /></Shell>);
    const guardA = snapshot!.beginRequest();
    act(() => selectOrg("org-b"));
    const guardB = snapshot!.beginRequest();
    act(() => selectOrg("org-c"));
    const guardC = snapshot!.beginRequest();

    expect(guardA.signal.aborted).toBe(true);
    expect(guardB.signal.aborted).toBe(true);
    expect(guardC.signal.aborted).toBe(false);
    expect(snapshot!.current.id).toBe("org-c");
    expect(snapshot!.generation).toBe(2);
    expect(snapshot!.isCurrentRequest(guardC)).toBe(true);

    act(() => snapshot!.markAuthoritative(1));
    expect(screen.getByTestId("switching").textContent).toBe("true");
    act(() => snapshot!.markAuthoritative(2));
    expect(screen.getByTestId("switching").textContent).toBe("false");
  });

  it("treats selecting the active organization as a no-op", () => {
    render(<Shell><Probe /></Shell>);
    const guard = snapshot!.beginRequest();
    act(() => selectOrg("org-a"));
    expect(guard.signal.aborted).toBe(false);
    expect(screen.getByTestId("switching").textContent).toBe("false");
    expect(screen.getByTestId("generation").textContent).toBe("0");
  });

  it("ignores organization ids that are not in the membership list", () => {
    render(<Shell><Probe /></Shell>);
    act(() => selectOrg("org-unknown"));
    expect(snapshot!.current.id).toBe("org-a");
    expect(screen.getByTestId("switching").textContent).toBe("false");
    expect(screen.getByTestId("generation").textContent).toBe("0");
  });

  it("follows the membership fallback when the active organization is removed", () => {
    const { rerender } = render(<Shell><Probe /></Shell>);
    const guardA = snapshot!.beginRequest();
    rerender(
      <Shell organizations={orgs.filter((org) => org.id !== "org-a")}>
        <Probe />
      </Shell>,
    );
    expect(snapshot!.current.id).toBe("org-b");
    expect(guardA.signal.aborted).toBe(true);
    expect(screen.getByTestId("switching").textContent).toBe("true");
    act(() => snapshot!.markAuthoritative(snapshot!.generation));
    expect(screen.getByTestId("switching").textContent).toBe("false");
  });

  it("exposes an accessible organization selector and live switching status", () => {
    render(<Shell><Probe /></Shell>);
    const select = screen.getByRole("combobox", { name: "Organization" });
    expect(select.getAttribute("aria-busy")).toBe("false");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Acme Labs",
      "Beta Works",
      "Gamma Co",
    ]);
    act(() => selectOrg("org-b"));
    expect(screen.getByRole("combobox", { name: "Organization" }).getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
  });

  it("requires a provider for consumers", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => render(<Probe />)).toThrow(/within OrganizationProvider/);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
