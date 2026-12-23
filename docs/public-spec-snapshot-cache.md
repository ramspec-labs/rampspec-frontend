# Public spec snapshot cache

After a successful load, the specs page caches the public specification
snapshot and its requirement matrix in `localStorage` under
`rampspec:public-spec-snapshot:v1`, so the page remains usable during a
temporary network outage.

Only snapshots explicitly marked `visibility: "public"` are cached or read
back; private, corrupt, oversized (over 256 KB or 500 requirements) or
malformed entries are discarded and removed instead of being exposed. Cache
failures (unavailable or full storage) never break the page.

Entries older than seven days, or with a future timestamp, are labelled stale
in the offline notice rather than presented as current. The offline state is
announced through a polite live region, and the cached copy can be cleared
from the page while online. No tenant or authenticated data is stored.
