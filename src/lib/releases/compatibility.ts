import matrix from "../../../compatibility-matrix.json";
import release from "../../../release-manifest.json";

export type Compatibility =
  | { state: "compatible"; api: string; version: string }
  | { state: "incompatible"; api: string; version: string }
  | { state: "unavailable" };

export function compareReleaseCompatibility(value: unknown): Compatibility {
  if (!value || typeof value !== "object") return { state: "unavailable" };
  const { api, version } = value as Record<string, unknown>;
  if (typeof api !== "string" || !api.trim() ||
      typeof version !== "string" || !version.trim()) {
    return { state: "unavailable" };
  }
  const supported = release.version === matrix.frontend &&
    release.backendApi.includes(api) &&
    matrix.backend.some((entry) => entry.version === api && entry.status === "supported");
  return { state: supported ? "compatible" : "incompatible", api, version };
}

export async function loadReleaseCompatibility(): Promise<Compatibility> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) return { state: "unavailable" };
  try {
    const response = await fetch(new URL("/version", baseUrl), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return { state: "unavailable" };
    return compareReleaseCompatibility(await response.json());
  } catch {
    return { state: "unavailable" };
  }
}
