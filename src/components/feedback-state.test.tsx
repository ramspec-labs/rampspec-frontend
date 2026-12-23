// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WalletConnectionNotice } from "./feedback-state";
import { walletConnectionFailure } from "@/lib/ui/states";

afterEach(cleanup);

describe("WalletConnectionNotice", () => {
  it("announces rejection assertively, takes focus, and offers recovery", () => {
    const onRetry = vi.fn();
    render(
      <WalletConnectionNotice
        failure={walletConnectionFailure({ code: 4001 })}
        onRetry={onRetry}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("aria-live")).toBe("assertive");
    expect(alert.getAttribute("aria-atomic")).toBe("true");
    expect(alert.textContent).toContain("Wallet connection rejected");
    expect(alert.textContent).toContain("no wallet is connected");
    expect(document.activeElement).toBe(alert);
    fireEvent.click(screen.getByRole("button", { name: "Try connecting again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("announces an unavailable wallet distinctly", () => {
    render(
      <WalletConnectionNotice
        failure={walletConnectionFailure(new Error("Wallet not installed"))}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Wallet not available");
  });
});
