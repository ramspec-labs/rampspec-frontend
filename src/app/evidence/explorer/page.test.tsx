// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import EvidenceExplorerPage from "./page";

afterEach(cleanup);

describe("EvidenceExplorerPage search validation", () => {
  it("rejects malformed input with a linked alert and keeps the full list", () => {
    render(<EvidenceExplorerPage />);
    const input = screen.getByLabelText("Evidence search");
    fireEvent.change(input, { target: { value: "REP-12" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("report ID is malformed");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(alert.id);
    expect(screen.getByText("REP-2038")).toBeTruthy();
  });

  it("announces a valid search and filters to the matching record", () => {
    render(<EvidenceExplorerPage />);
    fireEvent.change(screen.getByLabelText("Evidence search"), {
      target: { value: " rep-2041 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("status").textContent).toContain("1 evidence record matching REP-2041");
    expect(screen.queryByText("REP-2038")).toBeNull();
  });

  it("announces an empty result for a valid but unknown identifier", () => {
    render(<EvidenceExplorerPage />);
    fireEvent.change(screen.getByLabelText("Evidence search"), {
      target: { value: "REP-9999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("status").textContent).toContain("No evidence matches REP-9999");
  });
});
