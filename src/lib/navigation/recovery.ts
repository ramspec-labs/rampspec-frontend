import type { Capability } from "@/lib/auth/capabilities";

export type RecoveryLink = {
  href: string;
  label: string;
};

/**
 * Fixed same-origin recovery destinations. Hrefs are never derived from
 * the requested route, so an unknown or hostile path cannot turn a
 * recovery link into an open redirect or leak route data back to the
 * reviewer.
 */
const COLLECTIONS: ReadonlyArray<{
  segment: string;
  capability: Capability;
  link: RecoveryLink;
}> = [
  {
    segment: "runs",
    capability: "runs:read",
    link: { href: "/runs", label: "Go to runs" },
  },
  {
    segment: "reports",
    capability: "reports:read",
    link: { href: "/reports", label: "Go to reports" },
  },
  {
    segment: "projects",
    capability: "projects:read",
    link: { href: "/projects", label: "Go to projects" },
  },
];

export const OVERVIEW_RECOVERY_LINK: RecoveryLink = {
  href: "/",
  label: "Return to overview",
};

export const STATUS_RECOVERY_LINK: RecoveryLink = {
  href: "/status",
  label: "Check service status",
};

const MAX_PATHNAME_LENGTH = 512;
const MAX_CORRELATION_ID_LENGTH = 64;

/**
 * Returns capability-aware recovery links for an unknown resource: the
 * nearest authorized collection for the requested area (when the
 * reviewer's capabilities allow it), plus the status page. When
 * capabilities are unknown (`null`) or do not cover the collection, only
 * the overview and status links are offered.
 */
export function recoveryLinksFor(
  pathname: string | null | undefined,
  capabilities: readonly Capability[] | null,
): RecoveryLink[] {
  const segment = firstSegment(pathname);
  const collection = COLLECTIONS.find((entry) => entry.segment === segment);
  const links: RecoveryLink[] = [];
  if (collection && capabilities?.includes(collection.capability)) {
    links.push(collection.link);
  } else {
    links.push(OVERVIEW_RECOVERY_LINK);
  }
  links.push(STATUS_RECOVERY_LINK);
  return links;
}

function firstSegment(pathname: string | null | undefined): string | null {
  if (!pathname || pathname.length > MAX_PATHNAME_LENGTH) return null;
  // Only plain same-origin absolute paths are considered; anything else
  // (protocol-relative, absolute URLs, backslashes) falls back safely.
  if (!pathname.startsWith("/") || pathname.startsWith("//")) return null;
  if (pathname.includes("\\") || pathname.includes("://")) return null;
  const pathOnly = pathname.split(/[?#]/, 1)[0];
  const segment = pathOnly.split("/").filter(Boolean)[0];
  return segment?.toLowerCase() ?? null;
}

/**
 * Validates a correlation identifier (for example an error digest) for
 * display. Only bounded, opaque identifiers are preserved; anything that
 * could carry route data, whitespace, or markup is redacted to null.
 */
export function safeCorrelationId(
  value: string | null | undefined,
): string | null {
  if (!value || value.length > MAX_CORRELATION_ID_LENGTH) return null;
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value) ? value : null;
}
