export type SnapshotRequirement = { id: string; title: string; state: "added" | "changed" | "deprecated" | "removed" | "unchanged"; maturity: "draft" | "fcp" | "stable"; coverage: "covered" | "partial" | "missing" };
export const snapshot = { semanticVersion: "2026.09", upstreamCommit: "8d9f2a1", contentHash: "sha256:9b4...", rulePack: "ramp-3" };
export const requirements: SnapshotRequirement[] = [{ id: "SEP-01", title: "Ownership challenge", state: "changed", maturity: "fcp", coverage: "covered" }, { id: "SEP-02", title: "Signed report", state: "added", maturity: "stable", coverage: "covered" }, { id: "SEP-03", title: "Recovery notice", state: "deprecated", maturity: "draft", coverage: "partial" }];

export type SpecSnapshot = {
  semanticVersion: string;
  upstreamCommit: string;
  contentHash: string;
  rulePack: string;
};

export type CachedSpecSnapshot = {
  snapshot: SpecSnapshot;
  /** ISO time the snapshot was cached from the backend. */
  cachedAt: string;
  organizationId?: string;
};

/** Cached specs older than this are stale and revalidated when possible. */
export const SPEC_CACHE_TTL_MS = 60 * 60 * 1000;

const MAX_SNAPSHOT_FIELD_LENGTH = 256;

function boundedField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= MAX_SNAPSHOT_FIELD_LENGTH ? trimmed : null;
}

/**
 * Validate an untrusted backend payload before it replaces cached specs.
 * Anything malformed is rejected so reconnects never corrupt the cache.
 */
export function validateSpecSnapshot(value: unknown): SpecSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const semanticVersion = boundedField(record.semanticVersion);
  const upstreamCommit = boundedField(record.upstreamCommit);
  const contentHash = boundedField(record.contentHash);
  const rulePack = boundedField(record.rulePack);
  if (!semanticVersion || !upstreamCommit || !contentHash || !rulePack) {
    return null;
  }
  return { semanticVersion, upstreamCommit, contentHash, rulePack };
}

export function isSpecCacheStale(
  cachedAt: string,
  now: Date | number = Date.now(),
  ttlMs: number = SPEC_CACHE_TTL_MS,
): boolean {
  const cachedMs = new Date(cachedAt).getTime();
  const nowMs = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(cachedMs) || !Number.isFinite(nowMs)) return true;
  const ttl = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : SPEC_CACHE_TTL_MS;
  return nowMs - cachedMs >= ttl;
}

/**
 * Revalidate after a reconnect transition, or when the cache is stale and
 * the client is online. Staying offline never triggers a fetch.
 */
export function shouldRevalidateSpecs(input: {
  wasOnline: boolean;
  isOnline: boolean;
  cachedAt: string;
  now?: Date | number;
  ttlMs?: number;
}): boolean {
  if (!input.isOnline) return false;
  if (!input.wasOnline) return true;
  return isSpecCacheStale(input.cachedAt, input.now, input.ttlMs);
}

export type SpecReconciliation =
  | { outcome: "updated" | "unchanged"; cached: CachedSpecSnapshot }
  | { outcome: "rejected-invalid"; cached: CachedSpecSnapshot }
  | { outcome: "discarded-tenant"; cached: null };

/**
 * Reconcile a fetched snapshot with the cache. A cache belonging to another
 * organization is discarded outright; invalid payloads keep the existing
 * cache untouched rather than replacing it with partial data.
 */
export function reconcileCachedSpecs(input: {
  cached: CachedSpecSnapshot;
  fetched: unknown;
  organizationId?: string;
  now?: Date | number;
}): SpecReconciliation {
  if (
    input.organizationId !== undefined &&
    input.cached.organizationId !== undefined &&
    input.cached.organizationId !== input.organizationId
  ) {
    return { outcome: "discarded-tenant", cached: null };
  }
  const fetched = validateSpecSnapshot(input.fetched);
  if (!fetched) return { outcome: "rejected-invalid", cached: input.cached };
  const nowMs =
    input.now instanceof Date ? input.now.getTime() : (input.now ?? Date.now());
  const unchanged =
    fetched.semanticVersion === input.cached.snapshot.semanticVersion &&
    fetched.upstreamCommit === input.cached.snapshot.upstreamCommit &&
    fetched.contentHash === input.cached.snapshot.contentHash &&
    fetched.rulePack === input.cached.snapshot.rulePack;
  return {
    outcome: unchanged ? "unchanged" : "updated",
    cached: {
      snapshot: fetched,
      cachedAt: new Date(nowMs).toISOString(),
      organizationId: input.organizationId ?? input.cached.organizationId,
    },
  };
}
