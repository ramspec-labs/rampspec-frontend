# Wallet connection rejection

Rejected wallet connections are announced consistently: the failure appears in
an assertive `role="alert"` live region, focus moves to the notice so keyboard
users land on it, and a "Try connecting again" recovery action is always
offered. A successful retry clears the notice and announces the verified
connection through a polite status region.

Failures are classified before display. User rejection (including provider
code 4001), a missing or unavailable wallet, and other failures each get a
distinct title and message; raw provider error detail is never shown.
Duplicate connection attempts are blocked while a connection is pending, and
late results from superseded attempts are ignored.
