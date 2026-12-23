# Cached specification revalidation

The SEP snapshot page caches the backend specification snapshot with the time
it was cached. While offline it keeps showing that cached snapshot and says
so, including when it was cached. When connectivity returns, the snapshot is
revalidated against the backend: an unchanged snapshot is confirmed, a
changed one replaces the cached values, and either outcome is announced in a
polite live region. A cache older than one hour is also revalidated on load
when online, and reviewers can revalidate manually with the
**Revalidate now** button.

Fetched payloads are validated before they can replace the cache; malformed
payloads and network failures keep the cached snapshot with a warning.
In-flight revalidation is cancelled when connectivity drops again, the
organization changes, or the page unmounts, and late results are ignored.
If revalidation is refused (401/403) or the organization changes, the cached
snapshot is discarded rather than retained across tenants.
