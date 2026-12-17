import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PolicyForm } from "./policy-form";
import type { OrganizationPolicy, PolicyConflict } from "@/lib/org/types";
import type { ApiClient } from "@/lib/api/client";

describe("PolicyForm component", () => {
  let mockApiClient: Partial<ApiClient>;
  const mockPolicy: OrganizationPolicy = {
    type: "retention",
    value: "90 days",
    version: "v1",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  beforeEach(() => {
    mockApiClient = {
      postWithMetadata: vi.fn(),
    };
  });

  describe("rendering", () => {
    it("renders policy form with label", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByText("Evidence retention")).toBeInTheDocument();
    });

    it("displays current policy value in input", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days");
      expect(input).toBeInTheDocument();
    });

    it("renders save button", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByRole("button", { name: /save/i })).toBeInTheDocument();
    });

    it("disables save button when value hasn't changed", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).toBeDisabled();
    });

    it("renders with null policy gracefully", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={null}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByText("Evidence retention")).toBeInTheDocument();
    });
  });

  describe("loading state", () => {
    it("shows loading indicator when isLoading is true", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          isLoading={true}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByText("Loading...")).toBeInTheDocument();
    });

    it("disables save button during loading", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          isLoading={true}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).toBeDisabled();
    });

    it("disables input during loading", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          isLoading={true}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      expect(input).toBeDisabled();
    });
  });

  describe("error state", () => {
    it("displays error message", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          error="Failed to save policy"
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByText("Failed to save policy")).toBeInTheDocument();
    });

    it("shows error status badge", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          error="Network error"
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByText("Network error")).toBeInTheDocument();
    });
  });

  describe("success state", () => {
    it("shows success message after save", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "120 days", version: "v2", updatedAt: "2026-01-02T00:00:00Z" },
        headers: { status: 200 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText("Saved successfully")).toBeInTheDocument();
      });
    });

    it("calls onSaved callback after successful save", async () => {
      const onSaved = vi.fn();
      const updatedPolicy: OrganizationPolicy = {
        type: "retention",
        value: "120 days",
        version: "v2",
        updatedAt: "2026-01-02T00:00:00Z",
      };

      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: updatedPolicy,
        headers: { status: 200 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          onSaved={onSaved}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(onSaved).toHaveBeenCalledWith(updatedPolicy);
      });
    });
  });

  describe("conflict state", () => {
    it("displays conflict alert when conflict occurs", async () => {
      const conflict: PolicyConflict = {
        type: "retention",
        currentValue: "180 days",
        currentVersion: "v3",
        staleValue: "120 days",
        staleVersion: "v2",
        conflictedAt: new Date().toISOString(),
      };

      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText("Newer version exists")).toBeInTheDocument();
      });
    });

    it("shows current and unsaved values in conflict details", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        const chevron = screen.getByRole("button", { name: "" });
        fireEvent.click(chevron);
      });

      await waitFor(() => {
        // After expanding details, should show both values
        expect(screen.getByText("180 days")).toBeInTheDocument();
      });
    });

    it("preserves unsaved input during conflict", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      const userValue = "120 days";
      await userEvent.clear(input);
      await userEvent.type(input, userValue);

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        // Input should still contain user's value
        expect(screen.getByDisplayValue(userValue)).toBeInTheDocument();
      });
    });

    it("shows reload action to fetch current version", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /reload current/i })).toBeInTheDocument();
      });
    });

    it("reloads current value when reload button is clicked", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={{
            type: "retention",
            value: "180 days",
            version: "v3",
            updatedAt: "2026-01-03T00:00:00Z",
          }}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("180 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        const reloadButton = screen.getByRole("button", { name: /reload current/i });
        fireEvent.click(reloadButton);
      });

      await waitFor(() => {
        // Should revert to current server value
        expect(screen.getByDisplayValue("180 days")).toBeInTheDocument();
      });
    });

    it("shows retry save button in conflict state", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /retry save/i })).toBeInTheDocument();
      });
    });
  });

  describe("unauthorized state", () => {
    it("shows unauthorized message when lacking permission", async () => {
      (mockApiClient.postWithMetadata as any).mockRejectedValue(
        new Error("403 Forbidden"),
      );

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText(/don't have permission/i)).toBeInTheDocument();
      });
    });
  });

  describe("input validation", () => {
    it("enables save button when value changes", async () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      let saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).toBeDisabled();

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).not.toBeDisabled();
    });

    it("disables save button when reverted to original value", async () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      let saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).not.toBeDisabled();

      await userEvent.clear(input);
      await userEvent.type(input, "90 days");

      saveButton = screen.getByRole("button", { name: /save/i });
      expect(saveButton).toBeDisabled();
    });
  });

  describe("accessibility", () => {
    it("provides aria-invalid for error state", async () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          error="Network error"
          apiClient={mockApiClient as ApiClient}
        />,
      );

      // Error state should mark input as invalid
      const input = screen.getByDisplayValue("90 days");
      expect(input).toHaveAttribute("aria-invalid", "true");
    });

    it("provides aria-describedby for error messages", async () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          error="Network error"
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days");
      expect(input).toHaveAttribute("aria-describedby", "retention-error");
    });

    it("provides aria-expanded for collapsible conflict details", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "180 days", version: "v3", updatedAt: "2026-01-03T00:00:00Z" },
        headers: { status: 409 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });
      fireEvent.click(saveButton);

      await waitFor(() => {
        const chevron = screen.getAllByRole("button")[screen.getAllByRole("button").length - 3];
        expect(chevron).toHaveAttribute("aria-expanded");
      });
    });

    it("disables input field when in loading state", () => {
      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          isLoading={true}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      expect(input).toBeDisabled();
    });
  });

  describe("edge cases", () => {
    it("handles very long policy values", async () => {
      const longValue = "a".repeat(1000);
      const longPolicy: OrganizationPolicy = {
        ...mockPolicy,
        value: longValue,
      };

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={longPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      expect(screen.getByDisplayValue(longValue)).toBeInTheDocument();
    });

    it("handles empty policy value", () => {
      const emptyPolicy: OrganizationPolicy = {
        type: "retention",
        value: "",
        version: "v1",
        updatedAt: "2026-01-01T00:00:00Z",
      };

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={emptyPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("") as HTMLInputElement;
      expect(input).toBeInTheDocument();
    });

    it("handles multiple rapid save attempts", async () => {
      (mockApiClient.postWithMetadata as any).mockResolvedValue({
        data: { type: "retention", value: "120 days", version: "v2", updatedAt: "2026-01-02T00:00:00Z" },
        headers: { status: 200 },
      });

      render(
        <PolicyForm
          label="Evidence retention"
          type="retention"
          policy={mockPolicy}
          apiClient={mockApiClient as ApiClient}
        />,
      );

      const input = screen.getByDisplayValue("90 days") as HTMLInputElement;
      await userEvent.clear(input);
      await userEvent.type(input, "120 days");

      const saveButton = screen.getByRole("button", { name: /save/i });

      // Click save multiple times rapidly
      fireEvent.click(saveButton);
      fireEvent.click(saveButton);

      await waitFor(() => {
        // Should handle gracefully
        expect(mockApiClient.postWithMetadata).toHaveBeenCalled();
      });
    });
  });
});
