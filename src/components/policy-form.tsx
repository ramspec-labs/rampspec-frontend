"use client";

import { useState, useCallback } from "react";
import type { OrganizationPolicy, PolicyConflict } from "@/lib/org/types";
import type { ApiClient } from "@/lib/api/client";
import { updatePolicy } from "@/lib/org/api";
import { StatusBadge } from "./ui/status-badge";
import { AlertCircle, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type PolicyFormProps = {
  label: string;
  type: string;
  policy: OrganizationPolicy | null;
  isLoading?: boolean;
  error?: string | null;
  onSaved?: (policy: OrganizationPolicy) => void;
  apiClient: ApiClient;
};

type FormState = "idle" | "loading" | "success" | "error" | "conflict" | "unauthorized";

export function PolicyForm({ label, type, policy, isLoading = false, error: initialError, onSaved, apiClient }: PolicyFormProps) {
  const [localValue, setLocalValue] = useState(policy?.value ?? "");
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [conflict, setConflict] = useState<PolicyConflict | null>(null);
  const [showConflictDetails, setShowConflictDetails] = useState(false);

  const handleSave = useCallback(async () => {
    if (!policy) return;

    setState("loading");
    setError(null);
    setConflict(null);

    try {
      const idempotencyKey = `policy-${type}-${Date.now()}`;
      const result = await updatePolicy(apiClient, type, localValue, policy.version, idempotencyKey);

      if (result.conflict) {
        setState("conflict");
        setConflict(result.conflict);
        // Preserve unsaved input - don't revert localValue
      } else {
        setState("success");
        onSaved?.(result.data);
        // Schedule state reset
        setTimeout(() => setState("idle"), 2000);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to save policy";

      if (errorMessage.includes("401") || errorMessage.includes("403")) {
        setState("unauthorized");
        setError("You don't have permission to update policies");
      } else {
        setState("error");
        setError(errorMessage);
      }
    }
  }, [policy, type, localValue, apiClient, onSaved]);

  const handleReload = useCallback(() => {
    if (policy) {
      setLocalValue(policy.value);
      setConflict(null);
      setState("idle");
    }
  }, [policy]);

  const isDisabled = isLoading || !policy || (state !== "idle" && state !== "conflict" && state !== "error");
  const isSaveDisabled = isDisabled || localValue === policy?.value;

  return (
    <div className="space-y-3">
      <label className="text-sm">
        <span className="text-muted">{label}</span>
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            readOnly={isDisabled && state !== "conflict"}
            disabled={isDisabled && state !== "conflict"}
            className={cn(
              "flex-1 rounded-md border border-line bg-canvas px-3 py-2 text-sm",
              "disabled:bg-surface disabled:text-muted cursor-not-allowed",
              state === "conflict" && "border-amber-300 bg-amber-50",
              state === "error" && "border-red-300 bg-red-50",
            )}
            aria-invalid={state === "error" || state === "conflict"}
            aria-describedby={state === "conflict" ? `${type}-conflict` : state === "error" ? `${type}-error` : undefined}
          />
        </div>
      </label>

      {/* Status indicators */}
      <div className="flex items-center gap-2 text-xs">
        {isLoading && (
          <>
            <div className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-muted">Loading...</span>
          </>
        )}
        {state === "success" && (
          <>
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-emerald-700">Saved successfully</span>
          </>
        )}
        {state === "error" && (
          <>
            <div className="h-2 w-2 rounded-full bg-red-500" />
            <span className="text-red-700">{error || "Save failed"}</span>
          </>
        )}
        {state === "unauthorized" && (
          <>
            <div className="h-2 w-2 rounded-full bg-red-500" />
            <span className="text-red-700">Unauthorized</span>
          </>
        )}
      </div>

      {/* Conflict view */}
      {state === "conflict" && conflict && (
        <div id={`${type}-conflict`} className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-amber-900">Newer version exists</p>
              <p className="text-xs text-amber-800 mt-1">
                Another user updated this policy. Your unsaved changes are preserved below.
              </p>
            </div>
            <button
              onClick={() => setShowConflictDetails(!showConflictDetails)}
              className="text-amber-700 hover:text-amber-900 p-1"
              aria-expanded={showConflictDetails}
            >
              <ChevronDown size={16} className={cn("transition-transform", showConflictDetails && "rotate-180")} />
            </button>
          </div>

          {showConflictDetails && (
            <div className="mt-2 space-y-2 text-xs border-t border-amber-200 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="font-semibold text-amber-900">Current value:</p>
                  <p className="text-amber-800 break-words">{conflict.currentValue}</p>
                  <p className="text-amber-700 text-xs mt-1">Updated: {new Date(conflict.conflictedAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="font-semibold text-amber-900">Your unsaved value:</p>
                  <p className="text-amber-800 break-words">{localValue}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-2 mt-2">
            <button
              onClick={handleReload}
              className="flex-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-2 text-sm font-semibold transition-colors"
            >
              Reload current
            </button>
            <button
              onClick={handleSave}
              className="flex-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 text-sm font-semibold transition-colors"
              disabled={localValue === conflict.currentValue}
            >
              Retry save
            </button>
          </div>
        </div>
      )}

      {/* Error view */}
      {state === "error" && (
        <div id={`${type}-error`} className="rounded-md border border-red-300 bg-red-50 p-3">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Save button */}
      {state !== "conflict" && (
        <button
          onClick={handleSave}
          disabled={isSaveDisabled}
          className={cn(
            "rounded-md px-3 py-2 text-sm font-semibold transition-colors",
            isSaveDisabled
              ? "bg-slate-100 text-slate-400 cursor-not-allowed"
              : "bg-accent hover:bg-accent/90 text-white",
          )}
        >
          {state === "loading" ? "Saving..." : "Save"}
        </button>
      )}
    </div>
  );
}
