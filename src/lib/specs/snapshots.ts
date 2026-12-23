export type SnapshotRequirement = {
  id: string;
  title: string;
  state: "added" | "changed" | "deprecated" | "removed" | "unchanged";
  maturity: "draft" | "fcp" | "stable";
  coverage: "covered" | "partial" | "missing";
};

export type PublicSpecSnapshot = {
  semanticVersion: string;
  upstreamCommit: string;
  contentHash: string;
  rulePack: string;
  visibility: "public";
};

export const snapshot: PublicSpecSnapshot = {
  semanticVersion: "2026.09",
  upstreamCommit: "8d9f2a1",
  contentHash: "sha256:9b4...",
  rulePack: "ramp-3",
  visibility: "public",
};

export const requirements: SnapshotRequirement[] = [
  { id: "SEP-01", title: "Ownership challenge", state: "changed", maturity: "fcp", coverage: "covered" },
  { id: "SEP-02", title: "Signed report", state: "added", maturity: "stable", coverage: "covered" },
  { id: "SEP-03", title: "Recovery notice", state: "deprecated", maturity: "draft", coverage: "partial" },
];

export const SPEC_SNAPSHOT_CACHE_KEY = "rampspec:public-spec-snapshot:v1";
/** Cached snapshots older than this are reported as stale, never as current. */
export const SPEC_SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SERIALIZED_BYTES = 256 * 1024;
const MAX_REQUIREMENTS = 500;
const MAX_FIELD_LENGTH = 256;

export type SpecSnapshotStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type CachedSpecSnapshot = {
  snapshot: PublicSpecSnapshot;
  requirements: SnapshotRequirement[];
  savedAt: string;
};

export type SpecSnapshotCacheRead =
  | { status: "hit" | "stale"; cached: CachedSpecSnapshot }
  | { status: "miss" | "invalid" };

const STATES = new Set(["added", "changed", "deprecated", "removed", "unchanged"]);
const MATURITIES = new Set(["draft", "fcp", "stable"]);
const COVERAGES = new Set(["covered", "partial", "missing"]);

function isBoundedString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_FIELD_LENGTH;
}

function parseCached(value: unknown): CachedSpecSnapshot | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record.version !== 1 || !isBoundedString(record.savedAt)) return null;
  if (Number.isNaN(Date.parse(record.savedAt))) return null;
  const snap = record.snapshot as Record<string, unknown> | null;
  if (typeof snap !== "object" || snap === null) return null;
  // Only explicitly public snapshots may be retained for offline viewing;
  // anything else is treated as corrupt rather than exposed from cache.
  if (snap.visibility !== "public") return null;
  if (
    !isBoundedString(snap.semanticVersion) ||
    !isBoundedString(snap.upstreamCommit) ||
    !isBoundedString(snap.contentHash) ||
    !isBoundedString(snap.rulePack)
  ) {
    return null;
  }
  if (!Array.isArray(record.requirements) || record.requirements.length > MAX_REQUIREMENTS) {
    return null;
  }
  const parsedRequirements: SnapshotRequirement[] = [];
  for (const item of record.requirements) {
    if (typeof item !== "object" || item === null) return null;
    const req = item as Record<string, unknown>;
    if (
      !isBoundedString(req.id) ||
      !isBoundedString(req.title) ||
      !STATES.has(req.state as string) ||
      !MATURITIES.has(req.maturity as string) ||
      !COVERAGES.has(req.coverage as string)
    ) {
      return null;
    }
    parsedRequirements.push({
      id: req.id,
      title: req.title,
      state: req.state as SnapshotRequirement["state"],
      maturity: req.maturity as SnapshotRequirement["maturity"],
      coverage: req.coverage as SnapshotRequirement["coverage"],
    });
  }
  return {
    snapshot: {
      semanticVersion: snap.semanticVersion,
      upstreamCommit: snap.upstreamCommit,
      contentHash: snap.contentHash,
      rulePack: snap.rulePack,
      visibility: "public",
    },
    requirements: parsedRequirements,
    savedAt: record.savedAt,
  };
}

/**
 * Cache a public spec snapshot for offline viewing. Returns false instead of
 * throwing when storage is unavailable, full, or the payload is oversized or
 * not explicitly public, so a cache failure never breaks the page.
 */
export function cachePublicSpecSnapshot(
  storage: SpecSnapshotStorage,
  snap: PublicSpecSnapshot,
  reqs: SnapshotRequirement[],
  now: Date = new Date(),
): boolean {
  if (snap.visibility !== "public" || reqs.length > MAX_REQUIREMENTS) return false;
  const payload = JSON.stringify({ version: 1, savedAt: now.toISOString(), snapshot: snap, requirements: reqs });
  if (payload.length > MAX_SERIALIZED_BYTES) return false;
  try {
    storage.setItem(SPEC_SNAPSHOT_CACHE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read the cached snapshot. Corrupt or non-public entries are removed and
 * reported as invalid; entries past the maximum age are returned as stale so
 * the UI can label them instead of presenting them as current.
 */
export function readCachedSpecSnapshot(
  storage: SpecSnapshotStorage,
  now: Date = new Date(),
): SpecSnapshotCacheRead {
  let raw: string | null;
  try {
    raw = storage.getItem(SPEC_SNAPSHOT_CACHE_KEY);
  } catch {
    return { status: "miss" };
  }
  if (raw === null) return { status: "miss" };
  let parsed: CachedSpecSnapshot | null = null;
  try {
    parsed = raw.length <= MAX_SERIALIZED_BYTES ? parseCached(JSON.parse(raw)) : null;
  } catch {
    parsed = null;
  }
  if (!parsed) {
    clearCachedSpecSnapshot(storage);
    return { status: "invalid" };
  }
  const age = now.getTime() - Date.parse(parsed.savedAt);
  // A savedAt in the future cannot be trusted as fresh.
  return { status: age < 0 || age > SPEC_SNAPSHOT_MAX_AGE_MS ? "stale" : "hit", cached: parsed };
}

export function clearCachedSpecSnapshot(storage: SpecSnapshotStorage): void {
  try {
    storage.removeItem(SPEC_SNAPSHOT_CACHE_KEY);
  } catch {
    // Storage may be unavailable; there is nothing else to clean up.
  }
}
