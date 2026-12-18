# Report verification freshness

A verified report is only shown as current inside its verification freshness
window (24 hours by default). When the backend verification timestamp is
older than that window, the report export area shows an alert stating when
the report was last verified and asking the reviewer to re-verify before
relying on it as current. Exports remain available; the warning does not
change integrity gating.

Missing, malformed, or implausibly future timestamps are treated as unknown
and warned on the same way, never presented as fresh. A five-minute clock
skew allowance covers timestamps slightly ahead of the client. An age
exactly equal to the window is already stale.
