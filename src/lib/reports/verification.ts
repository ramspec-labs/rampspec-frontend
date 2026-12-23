/** How long a report verification stays fresh before it must be re-checked. */
export const REPORT_VERIFICATION_FRESHNESS_MS = 24 * 60 * 60 * 1000;

/** Small clock-skew allowance for timestamps slightly ahead of the client. */
export const VERIFICATION_CLOCK_SKEW_MS = 5 * 60 * 1000;

export type VerificationFreshnessState = "fresh" | "stale" | "unknown";

export type VerificationFreshness = {
  state: VerificationFreshnessState;
  /** Parsed verification time, or null when missing/invalid. */
  verifiedAt: Date | null;
  /** Age in ms at `now`; negative within the skew allowance, else null. */
  ageMs: number | null;
  freshnessWindowMs: number;
};

/**
 * Assess whether a report verification timestamp is still within its
 * freshness window. Missing, malformed, or implausibly future timestamps
 * are "unknown" and must never be presented as current. The boundary is
 * exclusive: an age exactly equal to the window is already stale.
 */
export function assessVerificationFreshness(
  verifiedAt: string | null | undefined,
  now: Date | number = Date.now(),
  freshnessWindowMs: number = REPORT_VERIFICATION_FRESHNESS_MS,
): VerificationFreshness {
  const windowMs =
    Number.isFinite(freshnessWindowMs) && freshnessWindowMs > 0
      ? freshnessWindowMs
      : REPORT_VERIFICATION_FRESHNESS_MS;
  const parsed = verifiedAt ? new Date(verifiedAt) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return { state: "unknown", verifiedAt: null, ageMs: null, freshnessWindowMs: windowMs };
  }
  const nowMs = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(nowMs)) {
    return { state: "unknown", verifiedAt: parsed, ageMs: null, freshnessWindowMs: windowMs };
  }
  const ageMs = nowMs - parsed.getTime();
  if (ageMs < -VERIFICATION_CLOCK_SKEW_MS) {
    return { state: "unknown", verifiedAt: parsed, ageMs: null, freshnessWindowMs: windowMs };
  }
  return {
    state: ageMs >= windowMs ? "stale" : "fresh",
    verifiedAt: parsed,
    ageMs,
    freshnessWindowMs: windowMs,
  };
}
