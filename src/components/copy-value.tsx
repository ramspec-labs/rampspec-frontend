"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type CopyValueProps = {
  /** Exact backend value. It is copied verbatim, with no formatting added. */
  value: string;
  /** Human-readable name of the identifier, used in labels and feedback. */
  label: string;
  disabled?: boolean;
  /** Injectable for tests; defaults to the async Clipboard API. */
  writeText?: (value: string) => Promise<void>;
  feedbackMs?: number;
};

type CopyState = "idle" | "copied" | "failed";

export function CopyValue({
  value,
  label,
  disabled = false,
  writeText,
  feedbackMs = 2000,
}: CopyValueProps) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unavailable = disabled || value.length === 0;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    if (unavailable) return;
    if (timer.current) clearTimeout(timer.current);
    try {
      const write =
        writeText ??
        ((text: string) => {
          if (!navigator.clipboard?.writeText) {
            return Promise.reject(new Error("Clipboard unavailable"));
          }
          return navigator.clipboard.writeText(text);
        });
      // Copy the exact value only: never surrounding page text or a
      // display-formatted variant of the identifier.
      await write(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    timer.current = setTimeout(() => setState("idle"), feedbackMs);
  }

  const tooltip = unavailable
    ? `Copy ${label} unavailable`
    : state === "copied"
      ? `${label} copied`
      : `Copy ${label}`;

  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={copy}
        disabled={unavailable}
        title={tooltip}
        aria-label={`Copy ${label}`}
        className="inline-flex shrink-0 items-center justify-center rounded-md border border-line p-1.5 text-muted hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        {state === "copied" ? (
          <Check size={14} aria-hidden="true" />
        ) : (
          <Copy size={14} aria-hidden="true" />
        )}
      </button>
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={
          state === "failed"
            ? "text-xs font-medium text-red-700"
            : "text-xs font-medium text-emerald-700"
        }
      >
        {state === "copied"
          ? "Copied"
          : state === "failed"
            ? `Copy failed. Select the ${label} and copy it manually.`
            : ""}
      </span>
    </span>
  );
}
