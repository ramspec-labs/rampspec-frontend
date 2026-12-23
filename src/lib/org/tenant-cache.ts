/**
 * Central registry for browser cache keys that hold organization-scoped
 * (tenant) data.
 *
 * Clearing is deliberately allowlist-based: only keys this module knows
 * belong to the previous organization are removed. Storage is never wiped
 * wholesale, so tenant-neutral public metadata, another organization's
 * entries, unrelated application keys, and secret storage all survive a
 * switch. Callers pass tab-scoped `sessionStorage`, so clearing cannot
 * erase another active browser context either.
 */

/** Prefix for tenant-scoped cache entries created through this module. */
export const TENANT_CACHE_PREFIX = "rampspec.tenant.";

/** Prefix for scoped run-wizard drafts (`rampspec.run-draft.<org>.<id>`). */
export const RUN_DRAFT_CACHE_PREFIX = "rampspec.run-draft.";

/** Legacy unscoped run-draft key; its payload carries an organization id. */
export const LEGACY_RUN_DRAFT_KEY = "rampspec:run-draft";

/**
 * The only explicitly tenant-neutral key retained across organization
 * changes: public release metadata that contains no organization data.
 */
export const PUBLIC_RELEASE_METADATA_KEY = "rampspec.public.release-metadata";

export const TENANT_NEUTRAL_KEYS: ReadonlySet<string> = new Set([
  PUBLIC_RELEASE_METADATA_KEY,
]);

const MAX_ORGANIZATION_ID_LENGTH = 128;
const MAX_RESOURCE_LENGTH = 256;

export type TenantCacheStorage = Pick<
  Storage,
  "length" | "key" | "removeItem"
>;

export type TenantCacheClearer = (previousOrganizationId: string) => void;

const inMemoryClearers = new Set<TenantCacheClearer>();

/**
 * Registers an in-memory cache (for example an API client response cache)
 * to be cleared for the previous organization on a confirmed switch.
 * Returns an unregister function.
 */
export function registerTenantCacheClearer(
  clearer: TenantCacheClearer,
): () => void {
  inMemoryClearers.add(clearer);
  return () => {
    inMemoryClearers.delete(clearer);
  };
}

function isBounded(value: string, maxLength: number): boolean {
  return value.length > 0 && value.length <= maxLength;
}

/**
 * Builds the central tenant cache key for a resource, or returns null for
 * empty or over-long identifiers so callers fail safely instead of writing
 * an unbounded or unscoped key.
 */
export function tenantCacheKey(
  organizationId: string,
  resource: string,
): string | null {
  if (
    !isBounded(organizationId, MAX_ORGANIZATION_ID_LENGTH) ||
    !isBounded(resource, MAX_RESOURCE_LENGTH)
  ) {
    return null;
  }
  return `${TENANT_CACHE_PREFIX}${encodeURIComponent(organizationId)}.${encodeURIComponent(resource)}`;
}

/** Scoped key prefix for an organization, or null for invalid ids. */
export function tenantCachePrefix(organizationId: string): string | null {
  if (!isBounded(organizationId, MAX_ORGANIZATION_ID_LENGTH)) return null;
  return `${TENANT_CACHE_PREFIX}${encodeURIComponent(organizationId)}.`;
}

function scopedPrefixes(organizationId: string): string[] {
  const encoded = encodeURIComponent(organizationId);
  return [
    `${TENANT_CACHE_PREFIX}${encoded}.`,
    `${RUN_DRAFT_CACHE_PREFIX}${encoded}.`,
  ];
}

/** True only for known tenant keys that belong to the given organization. */
export function isTenantCacheKeyFor(
  key: string,
  organizationId: string,
): boolean {
  if (!isBounded(organizationId, MAX_ORGANIZATION_ID_LENGTH)) return false;
  if (TENANT_NEUTRAL_KEYS.has(key)) return false;
  if (key === LEGACY_RUN_DRAFT_KEY) return true;
  return scopedPrefixes(organizationId).some((prefix) =>
    key.startsWith(prefix),
  );
}

/**
 * Removes every known tenant cache entry for the previous organization
 * from the supplied (tab-scoped) storage and notifies registered
 * in-memory caches. Returns the storage keys that were removed.
 *
 * Storage failures are contained per key: a throwing storage backend
 * must not block the organization switch itself, and entries that could
 * not be removed are simply not reported as removed.
 */
export function clearTenantCaches(
  storage: TenantCacheStorage | null | undefined,
  previousOrganizationId: string,
): string[] {
  const removed: string[] = [];
  if (!isBounded(previousOrganizationId, MAX_ORGANIZATION_ID_LENGTH)) {
    return removed;
  }

  for (const clearer of inMemoryClearers) {
    try {
      clearer(previousOrganizationId);
    } catch {
      // One broken in-memory cache must not stop the remaining clearing.
    }
  }

  if (!storage) return removed;
  let keys: string[] = [];
  try {
    keys = Array.from({ length: storage.length }, (_, index) =>
      storage.key(index),
    ).filter((key): key is string => typeof key === "string");
  } catch {
    return removed;
  }

  for (const key of keys) {
    if (!isTenantCacheKeyFor(key, previousOrganizationId)) continue;
    try {
      storage.removeItem(key);
      removed.push(key);
    } catch {
      // Leave the entry in place rather than failing the switch.
    }
  }
  return removed;
}
