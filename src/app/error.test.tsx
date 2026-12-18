// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";
import NotFound from "./not-found";
import { OrganizationProvider } from "@/components/organization-context";

const pathname = vi.hoisted(() => ({ current: "/reports/REP-9999" }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

const organizations = [
  { id: "org-1", name: "Synthetic one", slug: "one", role: "viewer" as const },
];

afterEach(cleanup);

describe("error recovery links", () => {
  it("offers the nearest authorized collection and status page with the reference", () => {
    pathname.current = "/reports/REP-9999";
    const reset = vi.fn();
    render(
      <OrganizationProvider organizations={organizations}>
        <ErrorPage
          error={Object.assign(new Error("secret route detail"), {
            digest: "digest-123",
          })}
          reset={reset}
        />
      </OrganizationProvider>,
    );

    const nav = screen.getByRole("navigation", { name: "Recovery options" });
    expect(nav).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Go to reports" }).getAttribute("href"),
    ).toBe("/reports");
    expect(
      screen
        .getByRole("link", { name: "Check service status" })
        .getAttribute("href"),
    ).toBe("/status");
    expect(screen.getByText("digest-123")).toBeTruthy();
    // Route data and the raw error message are redacted.
    expect(screen.queryByText(/REP-9999/)).toBeNull();
    expect(screen.queryByText(/secret route detail/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("redacts an unsafe digest and falls back without an organization", () => {
    pathname.current = "/runs/RUN-9999";
    render(
      <ErrorPage
        error={Object.assign(new Error("boom"), {
          digest: "/runs/RUN-9999?token=abc",
        })}
        reset={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Return to overview" }).getAttribute("href"),
    ).toBe("/");
    expect(screen.queryByText(/Reference:/)).toBeNull();
    expect(screen.queryByText(/RUN-9999/)).toBeNull();
  });
});

describe("not-found recovery links", () => {
  it("links an unknown project to the projects collection", () => {
    pathname.current = "/projects/prj-999/targets";
    render(
      <OrganizationProvider organizations={organizations}>
        <NotFound />
      </OrganizationProvider>,
    );

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Go to projects" }).getAttribute("href"),
    ).toBe("/projects");
    expect(
      screen
        .getByRole("link", { name: "Check service status" })
        .getAttribute("href"),
    ).toBe("/status");
    expect(screen.queryByText(/prj-999/)).toBeNull();
  });

  it("links an unknown run to the runs collection", () => {
    pathname.current = "/runs/RUN-9999";
    render(
      <OrganizationProvider organizations={organizations}>
        <NotFound />
      </OrganizationProvider>,
    );
    expect(
      screen.getByRole("link", { name: "Go to runs" }).getAttribute("href"),
    ).toBe("/runs");
  });
});
