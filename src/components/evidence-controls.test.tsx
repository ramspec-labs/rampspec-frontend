// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EvidenceControls } from "./evidence-controls";
import { buildEvidenceReceipt } from "@/lib/evidence/receipt";

afterEach(cleanup);

const built = buildEvidenceReceipt({
  runId: "RUN-1204",
  generatedAt: "2026-12-18T10:45:00Z",
  artifacts: [
    { id: "ev-1", name: "request-001.json", kind: "request", sealedAt: "2026-12-18T10:44:00Z" },
  ],
});
if (!built.ok) throw new Error("fixture receipt must build");
const receipt = built.receipt;

describe("EvidenceControls receipt download", () => {
  it("downloads the receipt and announces success", async () => {
    const onDownloadReceipt = vi.fn().mockResolvedValue(undefined);
    render(<EvidenceControls receipt={receipt} onDownloadReceipt={onDownloadReceipt} />);
    const button = screen.getByRole("button", { name: "Download receipt" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("downloaded"),
    );
    expect(onDownloadReceipt).toHaveBeenCalledWith(receipt);
    // The full bundle export remains a separate control.
    expect(screen.getByRole("button", { name: /Export bundle/ })).toBeTruthy();
  });

  it("announces download failure without exposing receipt data", async () => {
    const onDownloadReceipt = vi.fn().mockRejectedValue(new Error("blocked"));
    render(<EvidenceControls receipt={receipt} onDownloadReceipt={onDownloadReceipt} />);
    fireEvent.click(screen.getByRole("button", { name: "Download receipt" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("failed"),
    );
    expect(screen.getByRole("status").textContent).not.toContain("RUN-1204");
  });

  it.each([
    ["loading", "still loading"],
    ["empty", "no evidence"],
    ["unauthorized", "permission"],
    ["error", "could not be prepared"],
  ] as const)("disables the receipt download in the %s state", (state, text) => {
    const onDownloadReceipt = vi.fn();
    render(
      <EvidenceControls
        receipt={receipt}
        receiptState={state}
        onDownloadReceipt={onDownloadReceipt}
      />,
    );
    const button = screen.getByRole("button", {
      name: new RegExp(`Download receipt \\(.*${text}`, "i"),
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onDownloadReceipt).not.toHaveBeenCalled();
  });

  it("defaults to the empty state with no receipt", () => {
    render(<EvidenceControls />);
    const button = screen.getByRole("button", {
      name: /Download receipt \(There is no evidence/,
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
