"use client";

import { Download, Filter, Flag, ReceiptText } from "lucide-react";
import { useState } from "react";
import {
  downloadEvidenceReceipt,
  type EvidenceReceipt,
} from "@/lib/evidence/receipt";

export type EvidenceReceiptState =
  | "ready"
  | "loading"
  | "empty"
  | "unauthorized"
  | "error";

const receiptUnavailableReasons: Record<
  Exclude<EvidenceReceiptState, "ready">,
  string
> = {
  loading: "Evidence is still loading.",
  empty: "There is no evidence to receipt yet.",
  unauthorized: "You do not have permission to download this receipt.",
  error: "The evidence receipt could not be prepared.",
};

export function EvidenceControls({
  receipt = null,
  receiptState,
  onDownloadReceipt,
}: {
  receipt?: EvidenceReceipt | null;
  receiptState?: EvidenceReceiptState;
  /** Injectable for tests; defaults to a browser JSON download. */
  onDownloadReceipt?: (receipt: EvidenceReceipt) => void | Promise<void>;
} = {}) {
  const [kind, setKind] = useState("all");
  const [feedback, setFeedback] = useState<
    { kind: "success" | "error"; message: string } | null
  >(null);
  const state: EvidenceReceiptState =
    receiptState ?? (receipt ? "ready" : "empty");
  const receiptReady = state === "ready" && receipt !== null;
  const unavailableReason = receiptReady
    ? undefined
    : receiptUnavailableReasons[state === "ready" ? "empty" : state];

  async function downloadReceipt() {
    if (!receiptReady || !receipt) return;
    try {
      await (onDownloadReceipt ?? downloadEvidenceReceipt)(receipt);
      setFeedback({ kind: "success", message: "Evidence receipt downloaded." });
    } catch {
      setFeedback({
        kind: "error",
        message: "Receipt download failed. Please try again.",
      });
    }
  }

  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <Filter size={15} aria-hidden="true" />
          <span className="sr-only">Evidence type</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
            className="rounded border border-line bg-surface px-2 py-1"
          >
            <option value="all">All evidence</option>
            <option value="request">Requests</option>
            <option value="response">Responses</option>
            <option value="screenshot">Screenshots</option>
          </select>
        </label>
        <button
          type="button"
          onClick={downloadReceipt}
          disabled={!receiptReady}
          title={unavailableReason ?? "Download a compact verification receipt"}
          aria-label={
            unavailableReason
              ? `Download receipt (${unavailableReason})`
              : "Download receipt"
          }
          className="ml-auto inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ReceiptText size={15} aria-hidden="true" />
          Download receipt
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold hover:bg-canvas"
        >
          <Download size={15} aria-hidden="true" />
          Export bundle
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold hover:bg-canvas"
        >
          <Flag size={15} aria-hidden="true" />
          Report issue
        </button>
      </div>
      {unavailableReason && (
        <p className="mt-2 text-xs text-muted">{unavailableReason}</p>
      )}
      {feedback && (
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={
            feedback.kind === "error"
              ? "mt-2 text-sm text-red-700"
              : "mt-2 text-sm text-emerald-700"
          }
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
