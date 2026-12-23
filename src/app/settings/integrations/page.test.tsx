import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import IntegrationsPage from "./page";

// Mock the organization context
const mockOrganization = { id: "org-1", name: "Acme Labs", slug: "acme-labs", role: "owner" };
const mockOrganizationViewer = { ...mockOrganization, role: "viewer" };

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

describe("IntegrationsPage", () => {
  it("renders integrations page content for owner role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<IntegrationsPage />);

    expect(screen.getByTestId("app-shell")).toBeInTheDocument();
    expect(screen.getByText("Integrations and policies")).toBeInTheDocument();
    expect(screen.getByText("GitHub connection")).toBeInTheDocument();
  });

  it("renders integrations page content for admin role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({
      current: { ...mockOrganization, role: "admin" },
    });

    render(<IntegrationsPage />);

    expect(screen.getByTestId("app-shell")).toBeInTheDocument();
    expect(screen.getByText("Integrations and policies")).toBeInTheDocument();
  });

  it("renders denied state for operator role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({
      current: { ...mockOrganization, role: "operator" },
    });

    render(<IntegrationsPage />);

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByText("Integrations and policies")).not.toBeInTheDocument();
  });

  it("renders denied state for viewer role", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganizationViewer });

    render(<IntegrationsPage />);

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByText("GitHub connection")).not.toBeInTheDocument();
  });

  it("displays GitHub integration status", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<IntegrationsPage />);

    expect(screen.getByText("RampSpec Labs installation · acme/checkout")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Test webhook/ })).toBeInTheDocument();
  });

  it("displays delivery history", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<IntegrationsPage />);

    expect(screen.getByText("Delivery history")).toBeInTheDocument();
    expect(screen.getByText("Last delivery succeeded 6 minutes ago.")).toBeInTheDocument();
  });

  it("displays organization policies", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<IntegrationsPage />);

    expect(screen.getByText("Organization policies")).toBeInTheDocument();
    expect(screen.getByDisplayValue("90 days")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Required")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Enabled")).toBeInTheDocument();
  });

  it("renders save policies button for authorized users", () => {
    const { useOrganization } = require("@/components/organization-context");
    useOrganization.mockReturnValue({ current: mockOrganization });

    render(<IntegrationsPage />);

    expect(screen.getByRole("button", { name: /Save policies/ })).toBeInTheDocument();
  });
});
