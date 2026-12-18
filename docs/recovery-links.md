# Recovery links for unknown resources

Not-found and route-error pages offer capability-aware recovery links:
the nearest authorized collection for the requested area (`/runs`,
`/reports`, or `/projects`, gated on the matching read capability of the
current organization role) plus the service status page. Without an
organization context, or without the collection capability, the links
fall back to the overview and status page. A minimal runs collection
page backs the runs recovery destination.

Every href is a fixed same-origin destination from
`src/lib/navigation/recovery.ts`; hrefs are never derived from the
requested route, so unknown or hostile paths cannot become open
redirects. The requested route and raw error message are never rendered.
A validated, bounded correlation reference (the error digest) is shown
for support when it matches the opaque identifier pattern; anything else
is redacted. Retry remains available on the error page.
