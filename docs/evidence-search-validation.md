# Evidence search validation

The evidence explorer accepts only recognized identifier formats: a report ID
(`REP-` followed by 4 to 10 digits), a full sha256 hash (with or without the
`sha256:` prefix, normalized to lowercase with the prefix), or a 56 character
contract identifier starting with `C` using only `A` to `Z` and `2` to `7`.

Validation runs before any navigation or backend request, so malformed input
never reaches logs or the API. Each attempted format gets a distinct message
linked to the field with `aria-describedby` and announced with `role="alert"`;
valid searches announce their result count, including the empty state, through
a polite live region. Editing the field clears stale validation feedback.

Search failures map to distinct messages for malformed queries, unauthorized
access, missing evidence, rate limiting and service unavailability. Raw error
detail is never shown, so protected information cannot leak through messages.
