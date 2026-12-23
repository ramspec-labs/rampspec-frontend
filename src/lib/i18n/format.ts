export function formatDate(value: string, locale = "en-NG", timeZone = "Africa/Lagos") {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(
    new Date(value)
  );
}

export function formatNumber(value: number, locale = "en-NG") {
  return new Intl.NumberFormat(locale).format(value);
}

/**
 * Format remaining time in a human-readable countdown format.
 * Returns string like "2 hours remaining" or "5 minutes left"
 */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return "Expired";

  if (seconds < 60) {
    return `${seconds} second${seconds === 1 ? "" : "s"} remaining`;
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} remaining`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} remaining`;
  }

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} remaining`;
}

/**
 * Calculate remaining seconds accounting for clock drift.
 * Uses server timestamp to prevent client clock manipulation.
 */
export function calculateRemaining(
  expiresAtMs: number,
  serverNowMs: number,
  clientNowMs: number
): number {
  // Calculate offset: how much is client clock behind/ahead
  const clockOffset = serverNowMs - clientNowMs;

  // Adjusted now = current client time + offset
  const adjustedNow = clientNowMs + clockOffset;

  // Remaining milliseconds
  const remainingMs = Math.max(0, expiresAtMs - adjustedNow);

  // Convert to seconds
  return Math.floor(remainingMs / 1000);
}
