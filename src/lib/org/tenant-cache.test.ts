import { describe, expect, it, vi } from "vitest";
import {
  clearTenantCaches,
  isTenantCacheKeyFor,
  LEGACY_RUN_DRAFT_KEY,
  PUBLIC_RELEASE_METADATA_KEY,
  registerTenantCacheClearer,
  tenantCacheKey,
  tenantCachePrefix,
  type TenantCacheStorage,
} from "./tenant-cache";

function fakeStorage(initial: Record<string, string>) {
  const entries = new Map(Object.entries(initial));
  const storage: TenantCacheStorage = {
    get length() {
      return entries.size;
    },
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => {
      entries.delete(key);
    },
  };
  return { entries, storage };
}

describe("tenant cache keys", () => {
  it("builds a scoped, encoded key", () => {
    expect(tenantCacheKey("org/1", "reports list")).toBe(
      "rampspec.tenant.org%2F1.reports%20list",
    );
    expect(tenantCachePrefix("org/1")).toBe("rampspec.tenant.org%2F1.");
  });

  it("rejects empty and over-long identifiers at the boundary", () => {
    expect(tenantCacheKey("", "reports")).toBeNull();
    expect(tenantCacheKey("org-1", "")).toBeNull();
    expect(tenantCacheKey("o".repeat(128), "reports")).not.toBeNull();
    expect(tenantCacheKey("o".repeat(129), "reports")).toBeNull();
    expect(tenantCacheKey("org-1", "r".repeat(257))).toBeNull();
    expect(tenantCachePrefix("")).toBeNull();
  });

  it("recognizes only the previous organization's known tenant keys", () => {
    expect(isTenantCacheKeyFor("rampspec.tenant.org-1.reports", "org-1")).toBe(true);
    expect(isTenantCacheKeyFor("rampspec.run-draft.org-1.draft-1", "org-1")).toBe(true);
    expect(isTenantCacheKeyFor(LEGACY_RUN_DRAFT_KEY, "org-1")).toBe(true);
    expect(isTenantCacheKeyFor("rampspec.tenant.org-2.reports", "org-1")).toBe(false);
    expect(isTenantCacheKeyFor("rampspec.tenant.org-10.reports", "org-1")).toBe(false);
    expect(isTenantCacheKeyFor(PUBLIC_RELEASE_METADATA_KEY, "org-1")).toBe(false);
    expect(isTenantCacheKeyFor("rampspec.secret.token", "org-1")).toBe(false);
    expect(isTenantCacheKeyFor("unrelated", "org-1")).toBe(false);
    expect(isTenantCacheKeyFor("rampspec.tenant.org-1.reports", "")).toBe(false);
  });
});

describe("clearTenantCaches", () => {
  it("removes prior tenant data and retains neutral, other-tenant, and secret keys", () => {
    const { entries, storage } = fakeStorage({
      "rampspec.tenant.org-1.reports": "old",
      "rampspec.run-draft.org-1.draft-1": "old",
      [LEGACY_RUN_DRAFT_KEY]: "old",
      [PUBLIC_RELEASE_METADATA_KEY]: "release",
      "rampspec.tenant.org-2.reports": "other",
      "rampspec.secret.token": "secret",
      unrelated: "keep",
    });

    const removed = clearTenantCaches(storage, "org-1");

    expect(removed.sort()).toEqual(
      [
        LEGACY_RUN_DRAFT_KEY,
        "rampspec.run-draft.org-1.draft-1",
        "rampspec.tenant.org-1.reports",
      ].sort(),
    );
    expect([...entries.keys()].sort()).toEqual([
      PUBLIC_RELEASE_METADATA_KEY,
      "rampspec.secret.token",
      "rampspec.tenant.org-2.reports",
      "unrelated",
    ]);
  });

  it("notifies registered in-memory caches and survives a broken clearer", () => {
    const clearer = vi.fn();
    const unregisterBroken = registerTenantCacheClearer(() => {
      throw new Error("broken cache");
    });
    const unregister = registerTenantCacheClearer(clearer);
    try {
      expect(clearTenantCaches(null, "org-1")).toEqual([]);
      expect(clearer).toHaveBeenCalledWith("org-1");
    } finally {
      unregister();
      unregisterBroken();
    }
    clearer.mockClear();
    clearTenantCaches(null, "org-1");
    expect(clearer).not.toHaveBeenCalled();
  });

  it("does nothing for an empty organization id", () => {
    const { entries, storage } = fakeStorage({
      "rampspec.tenant.org-1.reports": "old",
    });
    expect(clearTenantCaches(storage, "")).toEqual([]);
    expect(entries.size).toBe(1);
  });

  it("contains storage failures instead of throwing", () => {
    const throwing: TenantCacheStorage = {
      length: 1,
      key: () => "rampspec.tenant.org-1.reports",
      removeItem: () => {
        throw new Error("storage unavailable");
      },
    };
    expect(clearTenantCaches(throwing, "org-1")).toEqual([]);
    const unreadable: TenantCacheStorage = {
      get length(): number {
        throw new Error("storage unavailable");
      },
      key: () => null,
      removeItem: () => undefined,
    };
    expect(clearTenantCaches(unreadable, "org-1")).toEqual([]);
  });
});
