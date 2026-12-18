# Evidence identifier copy controls

Evidence and Soroban evidence pages provide an icon copy button beside each
identifier (artifact ID, contract, code hash, transaction, ledger and
attestor). The button copies the exact backend value with no display
formatting added: a ledger shown as `12,408,112` is copied as `12408112`.

The control is a native button, so it is reachable and operable by keyboard,
and it carries a tooltip and an accessible label naming the identifier.
Success shows visible "Copied" feedback; clipboard failures are announced in
a polite live region with manual-copy guidance and never include the value
or other page data. Empty or disabled identifiers cannot be copied.
