// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyValue } from "./copy-value";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("CopyValue", () => {
  it("copies the exact value with visible and announced success feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(<CopyValue value="12408112" label="ledger identifier" writeText={writeText} />);
    const button = screen.getByRole("button", { name: "Copy ledger identifier" });
    expect(button.getAttribute("title")).toBe("Copy ledger identifier");
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied"));
    // Exact backend value: no thousands separators or surrounding text.
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith("12408112");
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
  });

  it("is keyboard operable as a native button", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(<CopyValue value="sha256:abc" label="code hash identifier" writeText={writeText} />);
    const button = screen.getByRole("button", { name: "Copy code hash identifier" });
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("sha256:abc"));
  });

  it("announces clipboard failure without exposing the value", async () => {
    const secret = "contract-secret-value";
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    render(<CopyValue value={secret} label="contract identifier" writeText={writeText} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy contract identifier" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Copy failed"),
    );
    expect(screen.getByRole("status").textContent).not.toContain(secret);
  });

  it("announces failure when the Clipboard API is unavailable", async () => {
    vi.stubGlobal("navigator", {});
    render(<CopyValue value="tx-1" label="transaction identifier" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy transaction identifier" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Copy failed"),
    );
  });

  it("disables copying for empty values and when disabled", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(
      <>
        <CopyValue value="" label="empty identifier" writeText={writeText} />
        <CopyValue value="x" label="blocked identifier" disabled writeText={writeText} />
      </>,
    );
    const empty = screen.getByRole("button", { name: "Copy empty identifier" }) as HTMLButtonElement;
    const blocked = screen.getByRole("button", { name: "Copy blocked identifier" }) as HTMLButtonElement;
    expect(empty.disabled).toBe(true);
    expect(blocked.disabled).toBe(true);
    fireEvent.click(empty);
    fireEvent.click(blocked);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("clears success feedback after the feedback window", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(<CopyValue value="id-1" label="evidence identifier" writeText={writeText} feedbackMs={1000} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy evidence identifier" }));
    await vi.waitFor(() => expect(screen.getByRole("status").textContent).toBe("Copied"));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("preserves whitespace and casing in long identifiers verbatim", async () => {
    const value = "C" + "Ab".repeat(100);
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(<CopyValue value={value} label="contract identifier" writeText={writeText} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy contract identifier" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(value));
  });
});
