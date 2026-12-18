import type { EvidenceProvenance } from "@/lib/domain/types";

const VALID_NETWORKS = new Set(["mainnet", "testnet", "sandbox"]);
const STALE_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export function validateNetwork(network: unknown): string | null {
  if (typeof network !== "string" || !VALID_NETWORKS.has(network)) return null;
  return network;
}

export function validateManifestVersion(version: unknown): string | null {
  if (typeof version !== "string") return null;
  if (!/^\d+\.\d+\.\d+/.test(version)) return null;
  return version;
}

export function validateTimestamp(timestamp: unknown): string | null {
  if (typeof timestamp !== "string") return null;
  try {
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return null;
    return date.toISOString();
  } catch {
    return null;
  }
}

export function validateSourceIdentifier(identifier: unknown): string | null {
  if (typeof identifier !== "string" || identifier.trim().length === 0) return null;
  if (identifier.length > 255) return null;
  return identifier.trim();
}

export function validateProvenance(provenance: unknown): EvidenceProvenance | null {
  if (!provenance || typeof provenance !== "object") return null;
  const p = provenance as Record<string, unknown>;

  const network = validateNetwork(p.network);
  if (!network) return null;

  const manifestVersion = validateManifestVersion(p.manifestVersion);
  if (!manifestVersion) return null;

  const verificationTime = validateTimestamp(p.verificationTime);
  if (!verificationTime) return null;

  const sourceIdentifier = validateSourceIdentifier(p.sourceIdentifier);
  if (!sourceIdentifier) return null;

  return { network, manifestVersion, verificationTime, sourceIdentifier };
}

export function isVerificationStale(verificationTime: string, nowTime: string = new Date().toISOString()): boolean {
  try {
    const verifyDate = new Date(verificationTime);
    const nowDate = new Date(nowTime);
    if (isNaN(verifyDate.getTime()) || isNaN(nowDate.getTime())) return false;
    const diffMs = nowDate.getTime() - verifyDate.getTime();
    return diffMs > STALE_THRESHOLD_MS;
  } catch {
    return false;
  }
}

export function formatNetworkDisplay(network: string): string {
  return network.charAt(0).toUpperCase() + network.slice(1);
}
