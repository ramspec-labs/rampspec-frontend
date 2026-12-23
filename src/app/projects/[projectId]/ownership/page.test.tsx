import { describe, it, expect, beforeEach, vi } from "vitest";
import { formatDuration, calculateRemaining } from "@/lib/i18n/format";

describe("formatDuration", () => {
  it("formats seconds", () => {
    expect(formatDuration(30)).toBe("30 seconds remaining");
    expect(formatDuration(1)).toBe("1 second remaining");
  });

  it("formats minutes", () => {
    expect(formatDuration(300)).toBe("5 minutes remaining");
    expect(formatDuration(60)).toBe("1 minute remaining");
  });

  it("formats hours", () => {
    expect(formatDuration(3600)).toBe("1 hour remaining");
    expect(formatDuration(7200)).toBe("2 hours remaining");
  });

  it("formats days", () => {
    expect(formatDuration(86400)).toBe("1 day remaining");
    expect(formatDuration(172800)).toBe("2 days remaining");
  });

  it("returns 'Expired' for zero or negative seconds", () => {
    expect(formatDuration(0)).toBe("Expired");
    expect(formatDuration(-10)).toBe("Expired");
  });

  it("handles boundary values", () => {
    expect(formatDuration(59)).toBe("59 seconds remaining");
    expect(formatDuration(3599)).toBe("59 minutes remaining");
    expect(formatDuration(86399)).toBe("23 hours remaining");
  });
});

describe("calculateRemaining", () => {
  it("calculates remaining time accurately when clocks match", () => {
    const now = Date.now();
    const expiresAt = now + 60000; // 60 seconds from now
    const remaining = calculateRemaining(expiresAt, now, now);
    expect(remaining).toBeGreaterThanOrEqual(59);
    expect(remaining).toBeLessThanOrEqual(60);
  });

  it("handles client clock ahead of server", () => {
    const now = Date.now();
    const expiresAt = now + 60000;
    const clientNow = now + 10000; // Client is 10 seconds ahead
    const remaining = calculateRemaining(expiresAt, now, clientNow);
    // Should account for clock drift
    expect(remaining).toBeGreaterThanOrEqual(49);
    expect(remaining).toBeLessThanOrEqual(60);
  });

  it("handles client clock behind server", () => {
    const now = Date.now();
    const expiresAt = now + 60000;
    const clientNow = now - 10000; // Client is 10 seconds behind
    const remaining = calculateRemaining(expiresAt, now, clientNow);
    // Should account for clock drift
    expect(remaining).toBeGreaterThanOrEqual(60);
    expect(remaining).toBeLessThanOrEqual(70);
  });

  it("returns zero for expired time", () => {
    const now = Date.now();
    const expiresAt = now - 10000; // Already expired
    const remaining = calculateRemaining(expiresAt, now, now);
    expect(remaining).toBe(0);
  });

  it("never goes negative", () => {
    const now = Date.now();
    const expiresAt = now - 100000;
    const clientNow = now + 50000;
    const remaining = calculateRemaining(expiresAt, now, clientNow);
    expect(remaining).toBeGreaterThanOrEqual(0);
  });
});

describe("Challenge expiry states", () => {
  it("valid challenge shows countdown", () => {
    const remaining = formatDuration(600);
    expect(remaining).toContain("remaining");
    expect(remaining).not.toBe("Expired");
  });

  it("expired challenge shows expired status", () => {
    const remaining = formatDuration(0);
    expect(remaining).toBe("Expired");
  });

  it("threshold announcements", () => {
    expect(formatDuration(600)).toContain("10 minutes");
    expect(formatDuration(600)).toBe("10 minutes remaining");
  });
});
