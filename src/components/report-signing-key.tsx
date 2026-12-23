import {
  safeSigningKeyMetadata,
  type SigningKeyMetadata,
} from "@/lib/reports/signature";

/**
 * Shows the safe signing key identifier and algorithm a reviewer needs to
 * verify a signed report. Input is sanitized through the allowlist in
 * `safeSigningKeyMetadata`, so secret material in the payload can never
 * be rendered; missing or invalid metadata shows an unavailable state.
 */
export function ReportSigningKey({
  metadata,
}: {
  metadata: SigningKeyMetadata | unknown;
}) {
  const safe = safeSigningKeyMetadata(metadata);

  return (
    <section
      aria-labelledby="report-signing-key-heading"
      className="rounded-lg border border-line bg-surface p-6 shadow-panel"
    >
      <h2 id="report-signing-key-heading" className="font-semibold">
        Report signing key
      </h2>
      <p className="mt-1 text-sm text-muted">
        Use this public key identifier and algorithm to verify the report
        signature. Secret key material is never shown.
      </p>
      {safe ? (
        <dl className="mt-4 grid gap-4 text-sm md:grid-cols-2">
          <div>
            <dt className="text-muted">Key identifier</dt>
            <dd className="mt-1 break-all font-mono font-medium">
              {safe.keyId}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Algorithm</dt>
            <dd className="mt-1 font-medium">{safe.algorithm}</dd>
          </div>
        </dl>
      ) : (
        <p role="status" className="mt-4 text-sm text-muted">
          Signing key metadata is unavailable for this report.
        </p>
      )}
    </section>
  );
}
