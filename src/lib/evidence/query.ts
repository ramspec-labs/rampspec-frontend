export type EvidenceQueryKind = "report" | "hash" | "contract";

export type EvidenceQuery =
  | { valid: true; kind: EvidenceQueryKind; value: string }
  | { valid: false; error: string };

const REPORT_ID = /^REP-\d{4,10}$/i;
const SHA256 = /^(?:sha256:)?[0-9a-f]{64}$/i;
// Stellar contract identifiers are 56 character base32 strings starting with C.
const CONTRACT_ID = /^C[A-Z2-7]{55}$/;
const MAX_QUERY_LENGTH = 128;

const FORMAT_HINT =
  "Enter a report ID like REP-2041, a full sha256 hash, or a contract identifier.";

/**
 * Validate an evidence search query before it reaches navigation, logging or
 * a backend request. Only the three recognized identifier formats are
 * accepted; anything ambiguous or malformed is rejected with a message that
 * names the format that was attempted.
 */
export function validateEvidenceQuery(input: string): EvidenceQuery {
  const value = input.trim();
  if (!value) return { valid: false, error: `Enter a search query. ${FORMAT_HINT}` };
  if (value.length > MAX_QUERY_LENGTH) {
    return { valid: false, error: "That query is too long to be an evidence identifier." };
  }
  if (/\s/.test(value)) {
    return { valid: false, error: `Evidence identifiers do not contain spaces. ${FORMAT_HINT}` };
  }
  if (REPORT_ID.test(value)) {
    return { valid: true, kind: "report", value: value.toUpperCase() };
  }
  if (SHA256.test(value)) {
    const hex = value.toLowerCase().replace(/^sha256:/, "");
    return { valid: true, kind: "hash", value: `sha256:${hex}` };
  }
  if (CONTRACT_ID.test(value)) {
    return { valid: true, kind: "contract", value };
  }
  if (/^rep/i.test(value)) {
    return {
      valid: false,
      error: "That report ID is malformed. Use REP- followed by 4 to 10 digits, like REP-2041.",
    };
  }
  if (/^C[A-Z0-9]{20,}$/.test(value)) {
    return {
      valid: false,
      error:
        "That contract identifier is malformed. Contract identifiers are 56 characters, start with C, and use only A to Z and 2 to 7.",
    };
  }
  if (/^sha256:/i.test(value) || /^[0-9a-f]+$/i.test(value)) {
    return {
      valid: false,
      error: "That hash is malformed. Use sha256: followed by exactly 64 hexadecimal characters.",
    };
  }
  return { valid: false, error: `That query format is not recognized. ${FORMAT_HINT}` };
}

/**
 * Map an evidence search failure to a distinct accessible message. Raw error
 * detail is never surfaced, so unauthorized or malformed input cannot leak
 * protected information through the message.
 */
export function evidenceSearchErrorMessage(error: unknown): string {
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status: unknown }).status)
      : undefined;
  if (status === 400 || status === 422) {
    return "The search query was rejected as malformed. Check the identifier and try again.";
  }
  if (status === 401 || status === 403) {
    return "You do not have access to that evidence. Sign in with an authorized account to continue.";
  }
  if (status === 404) {
    return "No evidence matches that identifier.";
  }
  if (status === 429) {
    return "Too many evidence searches. Wait a moment and try again.";
  }
  if (status !== undefined && status >= 500) {
    return "Evidence search is unavailable right now. Try again later.";
  }
  return "Evidence search could not be completed. Check your connection and try again.";
}
