/**
 * Stable deep links from a report summary to one finding.
 *
 * Identifiers are validated before they enter an href: only bounded,
 * URL-safe ids produce a link, so malformed, stale, or hostile ids fail
 * safely as plain text instead of producing a broken or escaping route.
 */

const MAX_ID_LENGTH = 128;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function isSafeResourceId(id: string): boolean {
  return (
    id.length > 0 &&
    id.length <= MAX_ID_LENGTH &&
    SAFE_ID.test(id) &&
    !id.includes("..")
  );
}

/** Direct link to one finding, or null when either id is unsafe. */
export function findingHref(
  reportId: string,
  findingId: string,
): string | null {
  if (!isSafeResourceId(reportId) || !isSafeResourceId(findingId)) {
    return null;
  }
  return `/reports/${encodeURIComponent(reportId)}/findings/${encodeURIComponent(findingId)}`;
}

/**
 * Stable in-page anchor for a finding in the report summary, so a copied
 * summary link lands on the same finding row. Null for unsafe ids.
 */
export function findingAnchorId(findingId: string): string | null {
  if (!isSafeResourceId(findingId)) return null;
  return `finding-${findingId}`;
}

/** Link back to a finding's row in the report summary. */
export function findingSummaryHref(
  reportId: string,
  findingId: string,
): string | null {
  const anchor = findingAnchorId(findingId);
  if (!anchor || !isSafeResourceId(reportId)) return null;
  return `/reports/${encodeURIComponent(reportId)}#${anchor}`;
}
