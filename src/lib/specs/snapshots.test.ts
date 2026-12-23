import { describe, expect, it } from "vitest";
import {
  isSpecCacheStale,
  reconcileCachedSpecs,
  shouldRevalidateSpecs,
  snapshot,
  SPEC_CACHE_TTL_MS,
  validateSpecSnapshot,
  type CachedSpecSnapshot,
} from "./snapshots";

const now = new Date("2026-12-18T12:00:00Z");
const cached: CachedSpecSnapshot = {
  snapshot: { ...snapshot },
  cachedAt: "2026-12-18T11:30:00Z",
  organizationId: "org-1",
};

describe("validateSpecSnapshot", () => {
  it("accepts a well-formed snapshot and trims fields", () => {
    expect(validateSpecSnapshot({ ...snapshot, rulePack: " ramp-3 " })).toEqual(snapshot);
  });

  it("rejects malformed, partial, and oversized payloads", () => {
    expect(validateSpecSnapshot(null)).toBeNull();
    expect(validateSpecSnapshot("snapshot")).toBeNull();
    expect(validateSpecSnapshot({ semanticVersion: "2026.09" })).toBeNull();
    expect(validateSpecSnapshot({ ...snapshot, contentHash: "" })).toBeNull();
    expect(validateSpecSnapshot({ ...snapshot, contentHash: 42 })).toBeNull();
    expect(
      validateSpecSnapshot({ ...snapshot, contentHash: "x".repeat(257) }),
    ).toBeNull();
  });
});

describe("spec cache staleness and reconnect policy", () => {
  it("is fresh inside the TTL and stale at the boundary", () => {
    expect(isSpecCacheStale("2026-12-18T11:30:00Z", now)).toBe(false);
    const boundary = new Date(now.getTime() - SPEC_CACHE_TTL_MS).toISOString();
    expect(isSpecCacheStale(boundary, now)).toBe(true);
    expect(isSpecCacheStale("not-a-date", now)).toBe(true);
  });

  it("revalidates on reconnect even when the cache is fresh", () => {
    expect(
      shouldRevalidateSpecs({
        wasOnline: false,
        isOnline: true,
        cachedAt: cached.cachedAt,
        now,
      }),
    ).toBe(true);
  });

  it("does not fetch while offline or when online with a fresh cache", () => {
    expect(
      shouldRevalidateSpecs({
        wasOnline: true,
        isOnline: false,
        cachedAt: "2026-12-01T00:00:00Z",
        now,
      }),
    ).toBe(false);
    expect(
      shouldRevalidateSpecs({
        wasOnline: true,
        isOnline: true,
        cachedAt: cached.cachedAt,
        now,
      }),
    ).toBe(false);
    expect(
      shouldRevalidateSpecs({
        wasOnline: true,
        isOnline: true,
        cachedAt: "2026-12-18T10:00:00Z",
        now,
      }),
    ).toBe(true);
  });
});

describe("reconcileCachedSpecs", () => {
  it("reports unchanged and refreshes the cache time", () => {
    const result = reconcileCachedSpecs({
      cached,
      fetched: { ...snapshot },
      organizationId: "org-1",
      now,
    });
    expect(result.outcome).toBe("unchanged");
    expect(result.cached?.cachedAt).toBe(now.toISOString());
  });

  it("reports updated when any field changes", () => {
    const result = reconcileCachedSpecs({
      cached,
      fetched: { ...snapshot, semanticVersion: "2026.10", contentHash: "sha256:new" },
      organizationId: "org-1",
      now,
    });
    expect(result.outcome).toBe("updated");
    expect(result.cached?.snapshot.semanticVersion).toBe("2026.10");
  });

  it("keeps the cache untouched for invalid payloads", () => {
    const result = reconcileCachedSpecs({
      cached,
      fetched: { semanticVersion: "2026.10" },
      organizationId: "org-1",
      now,
    });
    expect(result.outcome).toBe("rejected-invalid");
    expect(result.cached).toBe(cached);
  });

  it("discards another organization's cache instead of reconciling it", () => {
    const result = reconcileCachedSpecs({
      cached,
      fetched: { ...snapshot },
      organizationId: "org-2",
      now,
    });
    expect(result.outcome).toBe("discarded-tenant");
    expect(result.cached).toBeNull();
  });
});
