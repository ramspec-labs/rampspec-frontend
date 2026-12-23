// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import WalletPage, { WalletPageView } from "./page";

afterEach(cleanup);

describe("WalletPage network mismatch", () => {
  it("blocks publishing while disconnected", () => {
    render(<WalletPage />);
    expect(
      (screen.getByRole("button", { name: "Publish report commitment" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("announces the mismatch, disables publishing, and unblocks when networks match", async () => {
    render(<WalletPage />);
    fireEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
    const publish = screen.getByRole("button", {
      name: "Publish report commitment",
    }) as HTMLButtonElement;
    await waitFor(() => expect(publish.disabled).toBe(false));

    fireEvent.change(screen.getByLabelText("Wallet network"), { target: { value: "mainnet" } });
    expect(publish.disabled).toBe(true);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("does not match the selected deployment");
    expect(publish.getAttribute("aria-describedby")).toBe(alert.id);

    fireEvent.change(screen.getByLabelText("Selected network"), { target: { value: "mainnet" } });
    expect(publish.disabled).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(publish);
    expect(
      screen.getAllByRole("status").some((el) => el.textContent?.includes("ready for signing")),
    ).toBe(true);
  });
});

describe("WalletPage connection rejection", () => {
  it("announces a rejected connection and recovers on retry", async () => {
    const connectWallet = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("User rejected"), { code: 4001 }))
      .mockResolvedValueOnce(undefined);
    render(<WalletPageView connectWallet={connectWallet} />);
    fireEvent.click(screen.getByRole("button", { name: "Connect wallet" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Wallet connection rejected");
    expect(screen.queryByText(/Address ownership verified/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try connecting again" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Address ownership verified"),
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(connectWallet).toHaveBeenCalledTimes(2);
  });

  it("blocks duplicate connection attempts while connecting", async () => {
    let resolveConnect: () => void = () => {};
    const connectWallet = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConnect = resolve;
        }),
    );
    render(<WalletPageView connectWallet={connectWallet} />);
    const button = screen.getByRole("button", { name: "Connect wallet" }) as HTMLButtonElement;
    fireEvent.click(button);
    await waitFor(() => expect(button.disabled).toBe(true));
    expect(button.textContent).toContain("Connecting wallet");
    resolveConnect();
    await waitFor(() => expect(button.textContent).toContain("Wallet connected"));
    expect(connectWallet).toHaveBeenCalledOnce();
  });
});
