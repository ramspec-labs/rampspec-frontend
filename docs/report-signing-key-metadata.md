# Report signing key metadata

Signed report pages show the safe public signing key identifier and
algorithm a reviewer needs for verification, in a labelled "Report
signing key" section above the findings.

Metadata passes through the allowlist sanitizer in
`src/lib/reports/signature.ts`: only a bounded, URL-safe key identifier
and an allowlisted algorithm (`Ed25519`, `ES256`, `RS256`, `PS256`)
survive. Every other field, including any private key or secret material
present in a payload, is stripped and never rendered. Missing or invalid
metadata shows an explicit unavailable state instead of partial data.
Signature verification results carry the same sanitized key identifier
and algorithm when valid metadata is supplied.
