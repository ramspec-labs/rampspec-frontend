import { describe, expect, it } from "vitest";
import {
  SPEC_SNAPSHOT_CACHE_KEY,
  SPEC_SNAPSHOT_MAX_AGE_MS,
  cachePublicSpecSnapshot,
  clearCachedSpecSnapshot,
  readCachedSpecSnapshot,
  requirements,
  snapshot,
  type SpecSnapshotStorage,
} from "./snapshots";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const storage: SpecSnapshotStorage = {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
  return { data, storage };
}

const NOW = new Date("2026-12-17T12:00:00Z");

describe("public spec snapshot cache", () => {
  it("round-trips a public snapshot for offline viewing", () => {
    const { storage } = memoryStorage();
    expect(cachePublicSpecSnapshot(storage, snapshot, requirements, NOW)).toBe(true);
    const read = readCachedSpecSnapshot(storage, NOW);
    expect(read.status).toBe("hit");
    if (read.status === "hit") {
      expect(read.cached.snapshot).toEqual(snapshot);
      expect(read.cached.requirements).toEqual(requirements);
      expect(read.cached.savedAt).toBe(NOW.toISOString());
    }
  });

  it("reports a miss when nothing is cached", () => {
    expect(readCachedSpecSnapshot(memoryStorage().storage, NOW)).toEqual({ status: "miss" });
  });

  it("labels entries past the maximum age, and future entries, as stale", () => {
    const { storage } = memoryStorage();
    cachePublicSpecSnapshot(storage, snapshot, requirements, NOW);
    const later = new Date(NOW.getTime() + SPEC_SNAPSHOT_MAX_AGE_MS + 1);
    expect(readCachedSpecSnapshot(storage, later).status).toBe("stale");
    expect(readCachedSpecSnapshot(storage, new Date(NOW.getTime() - 1000)).status).toBe("stale");
    const boundary = new Date(NOW.getTime() + SPEC_SNAPSHOT_MAX_AGE_MS);
    expect(readCachedSpecSnapshot(storage, boundary).status).toBe("hit");
  });

  it.each([
    "not json {",
    JSON.stringify({ version: 2, savedAt: NOW.toISOString(), snapshot, requirements }),
    JSON.stringify({
      version: 1,
      savedAt: NOW.toISOString(),
      snapshot: { ...snapshot, visibility: "private" },
      requirements,
    }),
    JSON.stringify({
      version: 1,
      savedAt: NOW.toISOString(),
      snapshot,
      requirements: [{ id: "SEP-01", title: "x", state: "bogus", maturity: "fcp", coverage: "covered" }],
    }),
    JSON.stringify({ version: 1, savedAt: "not-a-date", snapshot, requirements }),
    JSON.stringify({ version: 1, savedAt: NOW.toISOString(), snapshot: { ...snapshot, rulePack: "" }, requirements }),
  ])("discards corrupt or non-public entries: %s", (raw) => {
    const { data, storage } = memoryStorage({ [SPEC_SNAPSHOT_CACHE_KEY]: raw });
    expect(readCachedSpecSnapshot(storage, NOW)).toEqual({ status: "invalid" });
    expect(data[SPEC_SNAPSHOT_CACHE_KEY]).toBeUndefined();
  });

  it("refuses to cache non-public, oversized or unbounded payloads", () => {
    const { data, storage } = memoryStorage();
    expect(
      cachePublicSpecSnapshot(
        storage,
        { ...snapshot, visibility: "private" as never },
        requirements,
        NOW,
      ),
    ).toBe(false);
    const many = Array.from({ length: 501 }, (_, i) => ({ ...requirements[0], id: `SEP-${i}` }));
    expect(cachePublicSpecSnapshot(storage, snapshot, many, NOW)).toBe(false);
    const huge = [{ ...requirements[0], title: "x".repeat(300_000) }];
    expect(cachePublicSpecSnapshot(storage, snapshot, huge, NOW)).toBe(false);
    expect(data[SPEC_SNAPSHOT_CACHE_KEY]).toBeUndefined();
  });

  it("never throws when storage is unavailable or full", () => {
    const broken: SpecSnapshotStorage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(cachePublicSpecSnapshot(broken, snapshot, requirements, NOW)).toBe(false);
    expect(readCachedSpecSnapshot(broken, NOW)).toEqual({ status: "miss" });
    expect(() => clearCachedSpecSnapshot(broken)).not.toThrow();
  });

  it("clears the cached snapshot", () => {
    const { storage } = memoryStorage();
    cachePublicSpecSnapshot(storage, snapshot, requirements, NOW);
    clearCachedSpecSnapshot(storage);
    expect(readCachedSpecSnapshot(storage, NOW)).toEqual({ status: "miss" });
  });
});
