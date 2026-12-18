export type SignatureResult = {
  valid: boolean;
  algorithm: string;
  signer: string;
  /** Safe public key identifier, when valid metadata was supplied. */
  keyId?: string;
  reason?: string;
};

/** Signing algorithms a reviewer may be shown for verification. */
export const SIGNING_ALGORITHMS = ["Ed25519", "ES256", "RS256", "PS256"] as const;
export type SigningAlgorithm = (typeof SIGNING_ALGORITHMS)[number];

/**
 * Safe, public signing key metadata for reviewer verification. This is an
 * allowlist shape: it can never carry private key or other secret
 * material, because only these two fields survive sanitization.
 */
export type SigningKeyMetadata = {
  keyId: string;
  algorithm: SigningAlgorithm;
};

const MAX_KEY_ID_LENGTH = 128;
const MIN_KEY_ID_LENGTH = 3;
const SAFE_KEY_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const SECRET_MARKERS = /private|secret|password|credential/i;

/**
 * Extracts safe signing key metadata from an untrusted payload, or null
 * when the identifier or algorithm is missing, malformed, over-long, or
 * looks like secret material. Extra fields are always stripped.
 */
export function safeSigningKeyMetadata(
  input: unknown,
): SigningKeyMetadata | null {
  if (!input || typeof input !== "object") return null;
  const value = input as { keyId?: unknown; algorithm?: unknown };
  if (typeof value.keyId !== "string" || typeof value.algorithm !== "string") {
    return null;
  }
  const keyId = value.keyId.trim();
  if (
    keyId.length < MIN_KEY_ID_LENGTH ||
    keyId.length > MAX_KEY_ID_LENGTH ||
    !SAFE_KEY_ID.test(keyId) ||
    SECRET_MARKERS.test(keyId)
  ) {
    return null;
  }
  if (!(SIGNING_ALGORITHMS as readonly string[]).includes(value.algorithm)) {
    return null;
  }
  return { keyId, algorithm: value.algorithm as SigningAlgorithm };
}

export function verifyReportSignature(
  expectedDigest: string,
  actualDigest: string,
  signer: string,
  keyMetadata?: unknown
): SignatureResult {
  const valid = expectedDigest.length > 0 && expectedDigest === actualDigest;
  const metadata = safeSigningKeyMetadata(keyMetadata);
  return {
    valid,
    algorithm: metadata?.algorithm ?? "SHA-256",
    signer,
    ...(metadata ? { keyId: metadata.keyId } : {}),
    ...(valid ? {} : { reason: "Digest does not match the signed report." })
  };
}

export function isValidDigest(digest: string): boolean {
  return digest.length > 0 && /^[a-f0-9]+$/i.test(digest);
}
