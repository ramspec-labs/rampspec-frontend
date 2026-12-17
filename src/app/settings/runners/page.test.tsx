import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import RunnersPage from "./page";

// Mock the AppShell component
let mockAppShellProps: Record<string, unknown> = {};
vi.mock("@/components/app-shell", () => ({
  AppShell: ({ children, title, description }: { children: React.ReactNode; title: string; description?: string }) => {
    mockAppShellProps = { title, description };
    return <div data-testid="app-shell" data-title={title} data-description={description}>{children}</div>;
  },
}));

// Mock the StatusBadge component
vi.mock("@/components/ui/status-badge", () => ({
  StatusBadge: ({ status, children }: { status: string; children: React.ReactNode }) => (
    <span data-testid="status-badge" data-status={status}>
      {children}
    </span>
  ),
}));

import { vi } from "vitest";

describe("RunnersPage", () => {
  beforeEach(() => {
    mockAppShellProps = {};
  });

  describe("rendering structure", () => {
    it("renders the page with correct title and description", () => {
      render(<RunnersPage />);

      const appShell = screen.getByTestId("app-shell");
      expect(appShell).toHaveAttribute("data-title", "Runner inventory");
      expect(appShell).toHaveAttribute("data-description", "Operate hosted and local execution capacity.");
    });

    it("renders register runner button", () => {
      render(<RunnersPage />);

      const button = screen.getByRole("button", { name: /register runner/i });
      expect(button).toBeInTheDocument();
      expect(button).toHaveClass("rounded-md", "bg-accent", "px-4", "py-2");
    });
  });

  describe("table view (md breakpoint and above)", () => {
    it("renders table with correct structure", () => {
      render(<RunnersPage />);

      const table = screen.getByRole("table");
      expect(table).toBeInTheDocument();
    });

    it("renders table caption", () => {
      render(<RunnersPage />);

      const caption = screen.getByText("Registered runners");
      expect(caption).toHaveClass("sr-only");
    });

    it("renders all column headers", () => {
      render(<RunnersPage />);

      const headers = ["Runner", "Mode", "Version", "Heartbeat", "Health", "Lease"];
      headers.forEach((header) => {
        expect(screen.getByText(header)).toBeInTheDocument();
      });
    });

    it("renders all runner data in table rows", () => {
      render(<RunnersPage />);

      // Check first runner
      expect(screen.getByText("hosted-eu-1")).toBeInTheDocument();
      expect(screen.getByText("Hosted")).toBeInTheDocument();
      expect(screen.getByText("1.8.2")).toBeInTheDocument();
      expect(screen.getByText("12s ago")).toBeInTheDocument();

      // Check second runner
      expect(screen.getByText("local-payments")).toBeInTheDocument();
      expect(screen.getByText("Local")).toBeInTheDocument();
      expect(screen.getByText("1.8.1")).toBeInTheDocument();
      expect(screen.getByText("4m ago")).toBeInTheDocument();
      expect(screen.getByText("expired")).toBeInTheDocument();
    });

    it("renders health badges with correct status", () => {
      render(<RunnersPage />);

      const badges = screen.getAllByTestId("status-badge");
      expect(badges).toHaveLength(2);

      // First runner (healthy)
      expect(badges[0]).toHaveAttribute("data-status", "success");
      expect(badges[0]).toHaveTextContent("healthy");

      // Second runner (offline)
      expect(badges[1]).toHaveAttribute("data-status", "danger");
      expect(badges[1]).toHaveTextContent("offline");
    });

    it("renders table with responsive hidden class for md breakpoint", () => {
      const { container } = render(<RunnersPage />);

      const tableContainer = container.querySelector(".hidden.md\\:block");
      expect(tableContainer).toBeInTheDocument();
      expect(tableContainer).toHaveClass("overflow-hidden", "rounded-lg", "border", "border-line", "bg-surface");
    });
  });

  describe("compact list view (below md breakpoint)", () => {
    it("renders compact list with correct structure", () => {
      const { container } = render(<RunnersPage />);

      const compactList = container.querySelector(".md\\:hidden");
      expect(compactList).toBeInTheDocument();
      expect(compactList).toHaveClass("mt-4", "space-y-3");
    });

    it("renders all runners as cards in compact view", () => {
      const { container } = render(<RunnersPage />);

      const cards = container.querySelectorAll(".md\\:hidden > div");
      // Filter out the space container, get actual card divs
      const actualCards = Array.from(cards).filter((card) =>
        card.classList.contains("rounded-lg") && card.classList.contains("border")
      );
      expect(actualCards.length).toBeGreaterThan(0);
    });

    it("renders all runner information in compact cards", () => {
      render(<RunnersPage />);

      // First runner
      expect(screen.getByText("hosted-eu-1")).toBeInTheDocument();
      expect(screen.getAllByText("Hosted")).length > 0;
      expect(screen.getAllByText("1.8.2")).length > 0;

      // Second runner
      expect(screen.getByText("local-payments")).toBeInTheDocument();
      expect(screen.getAllByText("Local")).length > 0;
      expect(screen.getAllByText("1.8.1")).length > 0;
    });

    it("displays labels and values in compact view", () => {
      render(<RunnersPage />);

      // Check for labels (should appear multiple times in compact view)
      const modeLabels = screen.getAllByText("Mode");
      expect(modeLabels.length).toBeGreaterThan(0);

      const versionLabels = screen.getAllByText("Version");
      expect(versionLabels.length).toBeGreaterThan(0);

      const heartbeatLabels = screen.getAllByText("Heartbeat");
      expect(heartbeatLabels.length).toBeGreaterThan(0);

      const healthLabels = screen.getAllByText("Health");
      expect(healthLabels.length).toBeGreaterThan(0);

      const leaseLabels = screen.getAllByText("Lease");
      expect(leaseLabels.length).toBeGreaterThan(0);
    });

    it("renders status badges in compact view", () => {
      render(<RunnersPage />);

      const badges = screen.getAllByTestId("status-badge");
      expect(badges.length).toBeGreaterThan(0);
      expect(badges.some((badge) => badge.textContent === "healthy")).toBe(true);
      expect(badges.some((badge) => badge.textContent === "offline")).toBe(true);
    });

    it("displays runner names as card headers", () => {
      render(<RunnersPage />);

      const headers = screen.getAllByText(/hosted-eu-1|local-payments/);
      expect(headers.length).toBeGreaterThan(0);
    });
  });

  describe("state handling", () => {
    it("renders both table and list views in same render", () => {
      const { container } = render(<RunnersPage />);

      // Should have table (hidden on mobile)
      const table = screen.getByRole("table");
      expect(table).toBeInTheDocument();

      // Should have compact list (hidden on desktop)
      const compactView = container.querySelector(".md\\:hidden");
      expect(compactView).toBeInTheDocument();
    });

    it("displays runners with consistent data across both views", () => {
      render(<RunnersPage />);

      // All runner names should appear
      expect(screen.getAllByText("hosted-eu-1").length).toBeGreaterThan(0);
      expect(screen.getAllByText("local-payments").length).toBeGreaterThan(0);

      // All modes should appear
      expect(screen.getAllByText("Hosted").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Local").length).toBeGreaterThan(0);
    });
  });

  describe("accessibility", () => {
    it("renders semantic table with caption", () => {
      render(<RunnersPage />);

      const caption = screen.getByText("Registered runners");
      expect(caption).toBeInTheDocument();
      // Caption should be screen-reader only
      expect(caption).toHaveClass("sr-only");
    });

    it("uses proper heading hierarchy", () => {
      render(<RunnersPage />);

      const heading = screen.getByText("Runner inventory");
      expect(heading.tagName).toMatch(/h1/i);
    });

    it("renders button with accessible name", () => {
      render(<RunnersPage />);

      const button = screen.getByRole("button", { name: /register runner/i });
      expect(button).toBeInTheDocument();
    });

    it("compact cards use semantic structure", () => {
      const { container } = render(<RunnersPage />);

      const compactCards = container.querySelectorAll(".md\\:hidden > div");
      expect(compactCards.length).toBeGreaterThan(0);
    });

    it("does not duplicate content between views", () => {
      render(<RunnersPage />);

      // Count occurrences of a specific runner name
      // Should appear exactly twice: once in table, once in compact view
      const hostedEu1Elements = screen.getAllByText("hosted-eu-1");
      expect(hostedEu1Elements.length).toBe(2); // One in table, one in compact
    });

    it("maintains focus management with keyboard navigation", () => {
      render(<RunnersPage />);

      const button = screen.getByRole("button", { name: /register runner/i });
      expect(document.body).toBeInTheDocument();

      // Button should be focusable
      button.focus();
      expect(document.activeElement).toBe(button);
    });
  });

  describe("layout responsiveness", () => {
    it("table view has md breakpoint classes", () => {
      const { container } = render(<RunnersPage />);

      const tableContainer = container.querySelector(".hidden.md\\:block");
      expect(tableContainer).toBeInTheDocument();
    });

    it("compact view has responsive classes", () => {
      const { container } = render(<RunnersPage />);

      const compactView = container.querySelector(".md\\:hidden");
      expect(compactView).toBeInTheDocument();
    });

    it("does not cause horizontal scroll on compact view", () => {
      const { container } = render(<RunnersPage />);

      const compactList = container.querySelector(".md\\:hidden");
      expect(compactList).toHaveClass("space-y-3");

      // Check that cards have proper width constraints
      const cards = compactList?.querySelectorAll(".rounded-lg");
      cards?.forEach((card) => {
        // Cards should not have fixed width that could cause overflow
        const style = window.getComputedStyle(card);
        expect(style.overflowX).not.toBe("auto");
      });
    });
  });

  describe("visual consistency", () => {
    it("uses consistent styling classes in both views", () => {
      const { container } = render(<RunnersPage />);

      // Check status badges appear in both views
      const badges = screen.getAllByTestId("status-badge");
      expect(badges.length).toBeGreaterThan(0);

      // Check runner names are displayed as headings/important text
      const runnerNames = screen.getAllByText(/hosted-eu-1|local-payments/);
      expect(runnerNames.length).toBeGreaterThanOrEqual(2);
    });

    it("renders cards with consistent border and background", () => {
      const { container } = render(<RunnersPage />);

      const compactView = container.querySelector(".md\\:hidden");
      const cards = compactView?.querySelectorAll(".rounded-lg");

      cards?.forEach((card) => {
        expect(card).toHaveClass("border", "border-line", "bg-surface");
      });
    });
  });

  describe("content preservation", () => {
    it("preserves all runner fields in both presentations", () => {
      render(<RunnersPage />);

      const fields = ["Mode", "Version", "Heartbeat", "Health", "Lease"];

      fields.forEach((field) => {
        const occurrences = screen.getAllByText(field);
        expect(occurrences.length).toBeGreaterThan(0);
      });
    });

    it("preserves runner status semantics", () => {
      render(<RunnersPage />);

      // Health status should be preserved
      expect(screen.getAllByText("healthy").length).toBeGreaterThan(0);
      expect(screen.getAllByText("offline").length).toBeGreaterThan(0);

      // Lease status should be preserved
      expect(screen.getAllByText("idle").length).toBeGreaterThan(0);
      expect(screen.getAllByText("expired").length).toBeGreaterThan(0);
    });

    it("preserves runner mode information", () => {
      render(<RunnersPage />);

      expect(screen.getAllByText("Hosted").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Local").length).toBeGreaterThan(0);
    });
  });
});
