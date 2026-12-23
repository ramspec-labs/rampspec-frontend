import type { Finding, Project, Report, Suite, Target, OwnershipChallenge, OwnershipChallengeHistory } from "./types";
import type { ReportVersionMetadata } from "@/lib/reports/types";
import type { SigningKeyMetadata } from "@/lib/reports/signature";
export const projects: Project[] = [{ id: "prj-1", name: "Acme Checkout", slug: "acme-checkout", environment: "production", targetCount: 3, lastRun: "18 minutes ago", readiness: "ready" }, { id: "prj-2", name: "Acme Wallet", slug: "acme-wallet", environment: "sandbox", targetCount: 2, lastRun: "Yesterday", readiness: "attention" }];
export const targets: Target[] = [{ id: "tgt-1", projectId: "prj-1", name: "Checkout web", url: "https://checkout.acme.test", kind: "web", ownership: "verified", status: "active" }, { id: "tgt-2", projectId: "prj-1", name: "Checkout API", url: "https://api.acme.test", kind: "api", ownership: "pending", status: "active" }, { id: "tgt-3", projectId: "prj-2", name: "Wallet sandbox", url: "https://wallet.acme.test", kind: "web", ownership: "failed", status: "paused" }];
export const ownershipChallengeHistory: OwnershipChallengeHistory[] = [
  {
    targetId: "tgt-1",
    challenges: [
      { id: "ch-1-001", targetId: "tgt-1", status: "pending", timestamp: "2026-09-10T14:00:00Z", transitionReason: "Challenge initiated" },
      { id: "ch-1-002", targetId: "tgt-1", status: "verified", timestamp: "2026-09-10T14:15:00Z", transitionReason: "Ownership proof validated" },
    ],
  },
  {
    targetId: "tgt-2",
    challenges: [
      { id: "ch-2-001", targetId: "tgt-2", status: "pending", timestamp: "2026-09-10T13:00:00Z", transitionReason: "Challenge initiated" },
      { id: "ch-2-002", targetId: "tgt-2", status: "failed", timestamp: "2026-09-10T13:30:00Z", transitionReason: "Proof validation failed" },
      { id: "ch-2-003", targetId: "tgt-2", status: "pending", timestamp: "2026-09-10T14:00:00Z", transitionReason: "Retry initiated" },
    ],
  },
  {
    targetId: "tgt-3",
    challenges: [
      { id: "ch-3-001", targetId: "tgt-3", status: "pending", timestamp: "2026-09-05T10:00:00Z", transitionReason: "Challenge initiated" },
      { id: "ch-3-002", targetId: "tgt-3", status: "failed", timestamp: "2026-09-05T10:45:00Z", transitionReason: "Proof validation failed" },
    ],
  },
];
export const suites: Suite[] = [{ id: "suite-smoke", name: "Checkout smoke", description: "Critical purchase and refund paths", risk: "medium", testCount: 18 }, { id: "suite-identity", name: "Identity handoff", description: "Authentication and account recovery controls", risk: "high", testCount: 12 }, { id: "suite-wallet", name: "Wallet recovery", description: "Balance, withdrawal, and recovery paths", risk: "high", testCount: 21 }];
export const findings: Finding[] = [{ id: "f-101", title: "Refund webhook retries are not bounded", severity: "high", status: "open", evidenceCount: 4 }, { id: "f-102", title: "Ownership header missing on API target", severity: "medium", status: "open", evidenceCount: 2 }, { id: "f-103", title: "Recovery email copy approved", severity: "low", status: "resolved", evidenceCount: 1 }];
export const reportVersionMetadata: Record<string, ReportVersionMetadata> = {
  "report-current": { suiteVersion: "2026.09", schemaVersion: "ramp-3", createdAt: "2026-11-20T10:00:00Z", verifiedAt: "2026-11-20T10:05:00Z" },
  "report-stale": { suiteVersion: "2026.08", schemaVersion: "ramp-2", createdAt: "2026-11-10T10:00:00Z", verifiedAt: "2026-11-10T10:05:00Z" },
};
/** Safe public signing key metadata per report; never secret material. */
export const reportSigningKeyMetadata: Record<string, SigningKeyMetadata> = {
  "REP-2041": { keyId: "rampspec-report-signing-2026-09", algorithm: "Ed25519" },
  "REP-2040": { keyId: "rampspec-report-signing-2026-09", algorithm: "Ed25519" },
  "REP-2039": { keyId: "rampspec-report-signing-2026-08", algorithm: "Ed25519" },
};
export const reports: Report[] = [{ id: "REP-2041", title: "Acme Checkout release report", outcome: "ready", checks: 18, findings: 2, coverage: 94, generated: "14 Sep 2026", runId: "RUN-1204", signed: true }, { id: "REP-2040", title: "Wallet recovery controls report", outcome: "attention", checks: 15, findings: 3, coverage: 91, generated: "13 Sep 2026", runId: "RUN-1203", signed: true }, { id: "REP-2039", title: "Identity handoff report", outcome: "ready", checks: 12, findings: 0, coverage: 100, generated: "12 Sep 2026", runId: "RUN-1202", signed: true }];
