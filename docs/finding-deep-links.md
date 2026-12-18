# Finding deep links in report summaries

Each finding in a report summary links directly to its stable finding
location, `/reports/<reportId>/findings/<findingId>`, with an accessible
name that includes the finding id and title. The summary row also carries
a stable `finding-<findingId>` anchor, and the finding page links back to
that exact row, so a copied link lands on the same finding in both
directions.

Identifiers are validated in `src/lib/reports/finding-links.ts` before
they enter an href: only bounded, URL-safe ids produce links. Malformed
or duplicate ids render as plain text, and an unknown finding reached by
a stale link shows a safe not-found state with a link to the reports
collection, without echoing the requested identifiers.
