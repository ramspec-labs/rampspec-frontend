import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TeamPage from "./page";

// Mock the organization context
const mockOrganization = { id: "org-1", name: "Acme Labs", slug: "acme-labs", role: "owner" };
const mockOrganizationOperator = { ...mockOrganization, role: "operator" };

vi.mock("@/components/organization-context", () => ({
  useOrganization: vi.fn(),
}));

vi.mock("@/components/app-shell", () => ({
  AppShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div data-testid="app-shell" data-title={title}>
      {children}
    </div>
  ),
}));

vi.mock("@/components/feedback-state", () => ({
  DeniedState: ({ title, description }: { title: string; description: string }) => (
    <div data-testid="denied-state" data-title={title} data-description={description} />
  ),
}));

describe("TeamPage", () => {
  it("renders team page content for owner role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<TeamPage />);

    expect(screen.getByTestId("app-shell")).toBeInTheDocument();
    expect(screen.getByText("Team and service accounts")).toBeInTheDocument();
    expect(screen.getByText(/Ada Lovelace/)).toBeInTheDocument();
    expect(screen.getByText(/Grace Hopper/)).toBeInTheDocument();
  });

  it("renders team page content for admin role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({
      current: { ...mockOrganization, role: "admin" },
    });

    render(<TeamPage />);

    expect(screen.getByTestId("app-shell")).toBeInTheDocument();
    expect(screen.getByText("Team and service accounts")).toBeInTheDocument();
  });

  it("renders denied state for operator role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganizationOperator });

    render(<TeamPage />);

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByText("Team and service accounts")).not.toBeInTheDocument();
    expect(screen.queryByText(/Ada Lovelace/)).not.toBeInTheDocument();
  });

  it("renders denied state for viewer role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({
      current: { ...mockOrganization, role: "viewer" },
    });

    render(<TeamPage />);

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByText(/Grace Hopper/)).not.toBeInTheDocument();
  });

  it("renders invite member button for authorized users", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<TeamPage />);

    expect(screen.getByRole("button", { name: /Invite member/ })).toBeInTheDocument();
  });

  it("displays member list with all details", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<TeamPage />);

    expect(screen.getByText("ada@acme.test")).toBeInTheDocument();
    expect(screen.getByText("grace@acme.test")).toBeInTheDocument();
    expect(screen.getByText("sam@acme.test")).toBeInTheDocument();
  });

  it("displays ownership warning", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<TeamPage />);

    expect(
      screen.getByText("The last organization owner cannot be removed or downgraded.")
    ).toBeInTheDocument();
  });
});
