// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportExports } from "./report-exports";

afterEach(cleanup);
const now = new Date("2026-12-18T12:00:00Z");

describe("ReportExports verification freshness warning", () => {
  it("warns when the verification timestamp is stale", () => {
    render(
      <ReportExports
        reportId="rpt-1"
        integrityState="verified"
        verifiedAt="2026-12-10T12:00:00Z"
        now={now}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Verification may be stale");
    expect(alert.textContent).toContain("Re-verify before relying");
    expect(alert.querySelector("time")?.getAttribute("datetime")).toBe(
      "2026-12-10T12:00:00.000Z",
    );
    // Warning only: exports stay available for the verified report.
    expect(
      (screen.getByRole("button", { name: /Export as JSON/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("does not warn for a fresh verification", () => {
    render(
      <ReportExports
        reportId="rpt-1"
        integrityState="verified"
        verifiedAt="2026-12-18T11:00:00Z"
        now={now}
      />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Report digest verified")).toBeTruthy();
  });

  it("warns instead of claiming currency when the timestamp is invalid", () => {
    render(
      <ReportExports
        reportId="rpt-1"
        integrityState="verified"
        verifiedAt="not-a-date"
        now={now}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Verification time unavailable",
    );
  });

  it("warns when the timestamp is explicitly missing", () => {
    render(
      <ReportExports reportId="rpt-1" integrityState="verified" verifiedAt={null} now={now} />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Verification time unavailable",
    );
  });

  it("keeps the previous behaviour when no timestamp is supplied", () => {
    render(<ReportExports reportId="rpt-1" integrityState="verified" now={now} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("still disables exports while verification is pending, stale or not", () => {
    render(
      <ReportExports
        reportId="rpt-1"
        integrityState="pending"
        verifiedAt="2026-12-10T12:00:00Z"
        now={now}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("may be stale");
    expect(
      (screen.getByRole("button", { name: /Export as JSON/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
