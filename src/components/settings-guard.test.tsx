import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SettingsGuard } from "./settings-guard";
import { AppShell } from "./app-shell";

// Mock the app-shell and feedback-state components
vi.mock("./app-shell", () => ({
  AppShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div data-testid="app-shell" data-title={title}>
      {children}
    </div>
  ),
}));

vi.mock("./feedback-state", () => ({
  DeniedState: ({ title, description }: { title: string; description: string }) => (
    <div data-testid="denied-state" data-title={title} data-description={description} />
  ),
}));

describe("SettingsGuard", () => {
  it("renders protected content for owner role", () => {
    render(
      <SettingsGuard roles={["owner"]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
    expect(screen.getByTestId("protected-content")).toHaveTextContent("Protected Content");
  });

  it("renders protected content for admin role", () => {
    render(
      <SettingsGuard roles={["admin"]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.getByTestId("protected-content")).toBeInTheDocument();
  });

  it("renders DeniedState for operator role", () => {
    render(
      <SettingsGuard roles={["operator"]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });

  it("renders DeniedState for viewer role", () => {
    render(
      <SettingsGuard roles={["viewer"]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });

  it("displays appropriate denied state message", () => {
    render(
      <SettingsGuard roles={["viewer"]}>
        <div>Protected Content</div>
      </SettingsGuard>
    );

    const deniedState = screen.getByTestId("denied-state");
    expect(deniedState).toHaveAttribute("data-title", "Access restricted");
    expect(deniedState).toHaveAttribute(
      "data-description",
      "Your organization role does not allow access to settings. Only owners and admins can manage settings."
    );
  });

  it("renders AppShell when access is denied", () => {
    render(
      <SettingsGuard roles={["viewer"]}>
        <div>Protected Content</div>
      </SettingsGuard>
    );

    const appShell = screen.getByTestId("app-shell");
    expect(appShell).toBeInTheDocument();
    expect(appShell).toHaveAttribute("data-title", "Settings");
  });

  it("does not render AppShell when access is granted", () => {
    render(
      <SettingsGuard roles={["owner"]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.queryByTestId("app-shell")).not.toBeInTheDocument();
  });

  it("handles empty roles array as denied access", () => {
    render(
      <SettingsGuard roles={[]}>
        <div data-testid="protected-content">Protected Content</div>
      </SettingsGuard>
    );

    expect(screen.getByTestId("denied-state")).toBeInTheDocument();
    expect(screen.queryByTestId("protected-content")).not.toBeInTheDocument();
  });
});
