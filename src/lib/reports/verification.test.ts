import { describe, expect, it } from "vitest";
import {
  assessVerificationFreshness,
  REPORT_VERIFICATION_FRESHNESS_MS,
} from "./verification";

const now = new Date("2026-12-18T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

describe("assessVerificationFreshness", () => {
  it("is fresh inside the window", () => {
    const result = assessVerificationFreshness(hoursAgo(1), now);
    expect(result.state).toBe("fresh");
    expect(result.ageMs).toBe(3600_000);
    expect(result.verifiedAt?.toISOString()).toBe(hoursAgo(1));
  });

  it("is stale after the window elapses", () => {
    expect(assessVerificationFreshness(hoursAgo(25), now).state).toBe("stale");
  });

  it("treats the exact boundary as stale", () => {
    const at = new Date(now.getTime() - REPORT_VERIFICATION_FRESHNESS_MS).toISOString();
    expect(assessVerificationFreshness(at, now).state).toBe("stale");
    const justInside = new Date(
      now.getTime() - REPORT_VERIFICATION_FRESHNESS_MS + 1,
    ).toISOString();
    expect(assessVerificationFreshness(justInside, now).state).toBe("fresh");
  });

  it("honours a custom bounded window and falls back on invalid windows", () => {
    expect(assessVerificationFreshness(hoursAgo(2), now, 3600_000).state).toBe("stale");
    expect(assessVerificationFreshness(hoursAgo(2), now, 0).state).toBe("fresh");
    expect(assessVerificationFreshness(hoursAgo(2), now, Number.NaN).state).toBe("fresh");
  });

  it("reports missing or malformed timestamps as unknown, never fresh", () => {
    for (const value of [undefined, null, "", "not-a-date", "2026-13-40T99:99:99Z"]) {
      const result = assessVerificationFreshness(value, now);
      expect(result.state).toBe("unknown");
      expect(result.ageMs).toBeNull();
    }
  });

  it("allows small clock skew but rejects implausible future timestamps", () => {
    const slightFuture = new Date(now.getTime() + 60_000).toISOString();
    expect(assessVerificationFreshness(slightFuture, now).state).toBe("fresh");
    const farFuture = new Date(now.getTime() + 3600_000).toISOString();
    const result = assessVerificationFreshness(farFuture, now);
    expect(result.state).toBe("unknown");
    expect(result.ageMs).toBeNull();
  });

  it("accepts epoch milliseconds for now and rejects invalid now", () => {
    expect(assessVerificationFreshness(hoursAgo(1), now.getTime()).state).toBe("fresh");
    expect(assessVerificationFreshness(hoursAgo(1), Number.NaN).state).toBe("unknown");
  });
});
