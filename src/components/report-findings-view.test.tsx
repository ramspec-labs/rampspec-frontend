// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportFindingsView } from "./report-findings-view";
import { FindingDetail } from "./finding-detail";
import type { Finding } from "@/lib/domain/types";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/reports/REP-2041",
}));

const findings: Finding[] = [
  {
    id: "f-101",
    title: "Refund webhook retries are not bounded",
    severity: "high",
    status: "open",
    evidenceCount: 4,
  },
  {
    id: "f-102",
    title: "Ownership header missing on API target",
    severity: "medium",
    status: "open",
    evidenceCount: 2,
  },
];

afterEach(cleanup);

describe("report summary finding deep links", () => {
  it("links each finding directly with a stable anchor and accessible name", () => {
    const { container } = render(
      <ReportFindingsView reportId="REP-2041" findings={findings} />,
    );

    const link = screen.getByRole("link", {
      name: "Open finding f-101: Refund webhook retries are not bounded",
    });
    expect(link.getAttribute("href")).toBe(
      "/reports/REP-2041/findings/f-101",
    );
    expect(container.querySelector("#finding-f-101")).toBeTruthy();
    expect(
      screen
        .getByRole("link", {
          name: "Open finding f-102: Ownership header missing on API target",
        })
        .getAttribute("href"),
    ).toBe("/reports/REP-2041/findings/f-102");
  });

  it("renders unsafe and duplicate ids as plain text without broken links", () => {
    render(
      <ReportFindingsView
        reportId="REP-2041"
        findings={[
          { ...findings[0], id: "../escape", title: "Unsafe finding" },
          findings[0],
          { ...findings[0], title: "Duplicate finding" },
        ]}
      />,
    );

    expect(screen.getByText("Unsafe finding")).toBeTruthy();
    expect(screen.getByText("Duplicate finding")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Unsafe finding/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Duplicate finding/ })).toBeNull();
    expect(
      screen.getAllByRole("link", { name: /Open finding f-101/ }),
    ).toHaveLength(1);
  });

  it("shows the empty state without links", () => {
    render(<ReportFindingsView reportId="REP-2041" findings={[]} />);
    expect(screen.getByText("No findings in this report.")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("finding detail deep link target", () => {
  it("renders the linked finding and a back link to its summary row", () => {
    render(
      <FindingDetail
        reportId="REP-2041"
        findingId="f-102"
        findings={findings}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Ownership header missing on API target",
      }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Back to report summary" })
        .getAttribute("href"),
    ).toBe("/reports/REP-2041#finding-f-102");
    expect(screen.getByLabelText(/Reviewer note/)).toBeTruthy();
  });

  it("fails safely for unknown or malformed findings without echoing ids", () => {
    render(
      <FindingDetail
        reportId="REP-2041"
        findingId="f-999-secret"
        findings={findings}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Finding not found" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Go to reports" }).getAttribute("href"),
    ).toBe("/reports");
    expect(screen.queryByText(/f-999-secret/)).toBeNull();
  });
});
