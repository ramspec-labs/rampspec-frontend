"use client";

import { useEffect, useState } from "react";
import { Download, FileJson, Table2, AlertCircle, CheckCircle, Clock } from "lucide-react";
import { verifyReportSignature, isValidDigest } from "@/lib/reports/signature";
import {
  assessVerificationFreshness,
  type VerificationFreshness,
} from "@/lib/reports/verification";

export type IntegrityState = "pending" | "verified" | "rejected" | "loading" | "error";

interface ReportData {
  digest: string;
  signer?: string;
}


export function VerificationFreshnessWarning({
  freshness,
}: {
  freshness: VerificationFreshness;
}) {
  if (freshness.state === "fresh") return null;
  const hours = Math.round(freshness.freshnessWindowMs / 3600000);
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
    >
      <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
      <span>
        {freshness.state === "stale" ? (
          <>
            <strong>Verification may be stale.</strong> This report was last
            verified{" "}
            <time dateTime={freshness.verifiedAt?.toISOString()}>
              {freshness.verifiedAt?.toUTCString()}
            </time>
            , more than {hours} hours ago. Re-verify before relying on it as
            current.
          </>
        ) : (
          <>
            <strong>Verification time unavailable.</strong> The last
            verification time is missing or invalid, so this report cannot be
            shown as currently verified. Re-verify before relying on it.
          </>
        )}
      </span>
    </div>
  );
}

export function ReportExports({
  reportId,
  integrityState = "verified",
  verifiedAt,
  now,
  freshnessWindowMs,
}: {
  reportId: string;
  integrityState?: IntegrityState;
  /** Backend verification timestamp; when provided, staleness is warned on. */
  verifiedAt?: string | null;
  now?: Date | number;
  freshnessWindowMs?: number;
}) {
  const freshness =
    verifiedAt === undefined
      ? null
      : assessVerificationFreshness(verifiedAt, now, freshnessWindowMs);
  const [verificationState, setVerificationState] = useState<IntegrityState>(integrityState);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ReportData | null>(null);

  // Verify digest on mount if not already verified
  useEffect(() => {
    if (integrityState === "verified") {
      return;
    }

    let isMounted = true;
    const verifyDigest = async () => {
      if (!reportId) {
        setVerificationState("pending");
        return;
      }

      setVerificationState("loading");
      setError(null);

      try {
        const response = await fetch(`/api/reports/${reportId}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!isMounted) return;

        if (response.status === 401) {
          setVerificationState("rejected");
          setError("You do not have permission to access this report.");
          return;
        }

        if (!response.ok) {
          throw new Error("Failed to fetch report data");
        }

        const data: ReportData = await response.json();

        if (!isMounted) return;

        if (!isValidDigest(data.digest)) {
          setVerificationState("rejected");
          setError("Report digest is invalid.");
          return;
        }

        const verificationResult = verifyReportSignature(
          data.digest,
          data.digest,
          data.signer || "RampSpec"
        );

        if (!isMounted) return;

        if (verificationResult.valid) {
          setReportData(data);
          setVerificationState("verified");
          setError(null);
        } else {
          setVerificationState("rejected");
          setError(verificationResult.reason || "Digest verification failed.");
        }
      } catch (err) {
        if (!isMounted) return;
        setVerificationState("error");
        setError("Unable to verify report digest. Please try again.");
      }
    };

    verifyDigest();
    return () => {
      isMounted = false;
    };
  }, [reportId, integrityState]);

  const isDisabled = verificationState === "pending" || verificationState === "loading";
  const isRejected = verificationState === "rejected" || verificationState === "error";

  const baseButtonClasses =
    "inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold";
  const enabledClasses =
    "bg-surface hover:bg-canvas cursor-pointer transition-colors";
  const disabledClasses =
    "bg-surface opacity-50 cursor-not-allowed" +
    (isRejected ? " border-red-300" : "");

  const jsonButtonClasses = `${baseButtonClasses} ${isDisabled || isRejected ? disabledClasses : enabledClasses}`;
  const csvButtonClasses = `${baseButtonClasses} ${isDisabled || isRejected ? disabledClasses : enabledClasses}`;

  const bundleButtonClasses = `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-white ${
    isDisabled || isRejected
      ? "bg-accent opacity-50 cursor-not-allowed"
      : "bg-accent hover:bg-accent/90 cursor-pointer transition-colors"
  }`;

  const disabledReason =
    verificationState === "pending" || verificationState === "loading"
      ? "Report verification is in progress. Exports are temporarily unavailable."
      : "Report integrity verification failed. Exports are not available.";

  const disabledAriaLabel =
    verificationState === "pending" || verificationState === "loading"
      ? "Export unavailable while verification is pending"
      : "Export unavailable due to verification failure";

  return (
    <div className="space-y-3">
      {freshness && <VerificationFreshnessWarning freshness={freshness} />}
      <div className="flex flex-wrap gap-2">
        <button
          className={jsonButtonClasses}
          disabled={isDisabled || isRejected}
          aria-disabled={isDisabled || isRejected}
          title={isDisabled || isRejected ? disabledReason : undefined}
          aria-label={`Export as JSON${isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""}`}
        >
          <FileJson size={15} aria-hidden="true" />
          JSON
        </button>

        <button
          className={csvButtonClasses}
          disabled={isDisabled || isRejected}
          aria-disabled={isDisabled || isRejected}
          title={isDisabled || isRejected ? disabledReason : undefined}
          aria-label={`Export as CSV${isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""}`}
        >
          <Table2 size={15} aria-hidden="true" />
          CSV
        </button>

        <a
          href={
            isDisabled || isRejected
              ? undefined
              : `/api/reports/${reportId}/download`
          }
          onClick={
            isDisabled || isRejected
              ? (e) => {
                  e.preventDefault();
                }
              : undefined
          }
          className={bundleButtonClasses}
          role={isDisabled || isRejected ? "button" : undefined}
          tabIndex={isDisabled || isRejected ? 0 : undefined}
          aria-disabled={isDisabled || isRejected}
          title={isDisabled || isRejected ? disabledReason : undefined}
          aria-label={`Download signed bundle${isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""}`}
        >
          <Download size={15} aria-hidden="true" />
          Download signed bundle
        </a>
      </div>

      {/* Verification status indicators */}
      {(verificationState === "loading") && (
        <div className="flex items-center gap-2 text-sm text-blue-600">
          <Clock size={16} className="animate-spin" />
          Verifying report digest...
        </div>
      )}

      {verificationState === "verified" && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle size={16} />
          Report digest verified
        </div>
      )}

      {(verificationState === "error" || verificationState === "rejected") && (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle size={16} />
          <span>{error || "Verification failed"}</span>
        </div>
      )}
    </div>
  );
}
