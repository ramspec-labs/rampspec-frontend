"use client";

import { useEffect, useState, useRef } from "react";
import { Download, FileJson, Table2, AlertCircle, CheckCircle, Clock, X } from "lucide-react";
import { verifyReportSignature, isValidDigest } from "@/lib/reports/signature";

export type IntegrityState = "pending" | "verified" | "rejected" | "loading" | "error";
export type ExportStatus = "idle" | "pending" | "success" | "canceled" | "error";

interface ReportData {
  digest: string;
  signer?: string;
}

export function ReportExports({
  reportId,
  integrityState = "verified",
}: {
  reportId: string;
  integrityState?: IntegrityState;
}) {
  const [verificationState, setVerificationState] = useState<IntegrityState>(integrityState);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatus>("idle");
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportMessage, setExportMessage] = useState<string>("");

  const abortControllerRef = useRef<AbortController | null>(null);
  const triggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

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

  // Cleanup on unmount: abort any in-flight download and revoke blob URLs
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const handleExport = async (format: "json" | "csv" | "bundle") => {
    if (exportStatus === "pending") return;

    // Abort any previous in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    setExportStatus("pending");
    setExportProgress(0);
    setExportMessage("");

    try {
      const endpoint =
        format === "bundle"
          ? `/api/reports/${reportId}/download`
          : `/api/reports/${reportId}/export?format=${format}`;

      const response = await fetch(endpoint, {
        method: "GET",
        headers: { "Accept": format === "bundle" ? "application/zip" : "text/csv" },
        signal: abortControllerRef.current.signal,
      });

      // Check if aborted
      if (abortControllerRef.current?.signal.aborted) {
        setExportStatus("canceled");
        setExportMessage("Export canceled");
        return;
      }

      if (response.status === 401) {
        setExportStatus("error");
        setExportMessage("Permission denied");
        return;
      }

      if (!response.ok) {
        setExportStatus("error");
        setExportMessage("Export failed");
        return;
      }

      const blob = await response.blob();

      // Check if aborted before setting state
      if (abortControllerRef.current?.signal.aborted) {
        setExportStatus("canceled");
        setExportMessage("Export canceled");
        return;
      }

      // Create blob URL and trigger download
      const url = URL.createObjectURL(blob);
      blobUrlRef.current = url;

      const link = document.createElement("a");
      link.href = url;
      const fileName = `report-${reportId}-${format}.${format === "bundle" ? "zip" : "csv"}`;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Revoke URL after download
      setTimeout(() => {
        if (blobUrlRef.current) {
          URL.revokeObjectURL(blobUrlRef.current);
          blobUrlRef.current = null;
        }
      }, 100);

      setExportStatus("success");
      setExportMessage("Export completed");
      setTimeout(() => {
        setExportStatus("idle");
        setExportMessage("");
      }, 2000);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setExportStatus("canceled");
        setExportMessage("Export canceled");
      } else {
        setExportStatus("error");
        setExportMessage("Export failed");
      }
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setExportStatus("canceled");
      setExportMessage("Export canceled");
      if (triggerButtonRef.current) {
        triggerButtonRef.current.focus();
      }
      setTimeout(() => {
        setExportStatus("idle");
        setExportMessage("");
      }, 2000);
    }
  };

  const isDisabled = verificationState === "pending" || verificationState === "loading";
  const isRejected = verificationState === "rejected" || verificationState === "error";
  const isExporting = exportStatus === "pending";

  const baseButtonClasses =
    "inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold";
  const enabledClasses =
    "bg-surface hover:bg-canvas cursor-pointer transition-colors";
  const disabledClasses =
    "bg-surface opacity-50 cursor-not-allowed" +
    (isRejected ? " border-red-300" : "");

  const jsonButtonClasses = `${baseButtonClasses} ${
    isDisabled || isRejected || isExporting ? disabledClasses : enabledClasses
  }`;
  const csvButtonClasses = `${baseButtonClasses} ${
    isDisabled || isRejected || isExporting ? disabledClasses : enabledClasses
  }`;

  const bundleButtonClasses = `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-white ${
    isDisabled || isRejected || isExporting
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
      <div className="flex flex-wrap gap-2">
        <button
          ref={triggerButtonRef}
          className={jsonButtonClasses}
          disabled={isDisabled || isRejected || isExporting}
          aria-disabled={isDisabled || isRejected || isExporting}
          title={
            isDisabled || isRejected ? disabledReason : isExporting ? "Export in progress" : undefined
          }
          aria-label={`Export as JSON${isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""}`}
          onClick={() => handleExport("json")}
        >
          <FileJson size={15} aria-hidden="true" />
          JSON
        </button>

        <button
          className={csvButtonClasses}
          disabled={isDisabled || isRejected || isExporting}
          aria-disabled={isDisabled || isRejected || isExporting}
          title={
            isDisabled || isRejected ? disabledReason : isExporting ? "Export in progress" : undefined
          }
          aria-label={`Export as CSV${isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""}`}
          onClick={() => handleExport("csv")}
        >
          <Table2 size={15} aria-hidden="true" />
          CSV
        </button>

        {!isExporting && (
          <button
            className={bundleButtonClasses}
            disabled={isDisabled || isRejected}
            aria-disabled={isDisabled || isRejected}
            title={isDisabled || isRejected ? disabledReason : undefined}
            aria-label={`Download signed bundle${
              isDisabled || isRejected ? ` (${disabledAriaLabel})` : ""
            }`}
            onClick={() => handleExport("bundle")}
          >
            <Download size={15} aria-hidden="true" />
            Download signed bundle
          </button>
        )}

        {isExporting && (
          <button
            className="inline-flex items-center gap-2 rounded-md bg-warning px-3 py-2 text-sm font-semibold text-white hover:bg-warning/90"
            onClick={handleCancel}
            aria-label="Cancel export"
          >
            <X size={15} aria-hidden="true" />
            Cancel
          </button>
        )}
      </div>

      {/* Progress bar for export */}
      {isExporting && (
        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full w-full bg-accent transition-all"
              style={{ width: exportProgress === 0 ? "30%" : `${exportProgress}%` }}
              role="progressbar"
              aria-valuenow={exportProgress}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
          <p className="text-xs text-muted">Export in progress...</p>
        </div>
      )}

      {/* Status messages */}
      {exportStatus === "canceled" && exportMessage && (
        <div
          className="flex items-center gap-2 text-sm text-orange-600"
          role="status"
          aria-live="polite"
        >
          <AlertCircle size={16} />
          <span>{exportMessage}</span>
        </div>
      )}

      {exportStatus === "success" && exportMessage && (
        <div
          className="flex items-center gap-2 text-sm text-green-600"
          role="status"
          aria-live="polite"
        >
          <CheckCircle size={16} />
          <span>{exportMessage}</span>
        </div>
      )}

      {exportStatus === "error" && exportMessage && (
        <div
          className="flex items-center gap-2 text-sm text-red-600"
          role="status"
          aria-live="polite"
        >
          <AlertCircle size={16} />
          <span>{exportMessage}</span>
        </div>
      )}

      {/* Verification status indicators */}
      {verificationState === "loading" && (
        <div className="flex items-center gap-2 text-sm text-blue-600">
          <Clock size={16} className="animate-spin" />
          Verifying report digest...
        </div>
      )}

      {verificationState === "verified" && !isExporting && (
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
