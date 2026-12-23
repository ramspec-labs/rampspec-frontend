# Tenant cache clearing on organization change

Tenant cache keys are centralized in `src/lib/org/tenant-cache.ts`. Scoped
entries use `rampspec.tenant.<organization>.<resource>`, run-wizard drafts
keep `rampspec.run-draft.<organization>.<id>`, and the legacy unscoped
run-draft key is treated as tenant data.

Selecting a different organization the user belongs to is a confirmed
switch: before the new organization becomes current, the previous
organization's known tenant entries are removed from tab-scoped
`sessionStorage`, registered in-memory caches (such as opt-in API client
GET caches) are cleared for that organization, and the context cache
generation increments so visible state can be discarded. Selecting the
current organization or an unknown organization changes and clears
nothing.

Clearing is allowlist-based and never wipes storage wholesale. Only
explicitly tenant-neutral public release metadata
(`rampspec.public.release-metadata`) is retained by design; other
organizations' entries, unrelated keys, and secret storage are untouched.
Because only the current tab's `sessionStorage` is cleared, another
active browser context keeps its own data. Storage failures are contained
so they cannot block the switch itself.
