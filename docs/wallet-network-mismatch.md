# Wallet network mismatch

Wallet actions such as publishing a report commitment are blocked whenever
the connected wallet network differs from the selected RampSpec network.
Network names are normalized (`public` and `Stellar Public` mean mainnet;
case and surrounding spaces are ignored), and the gate fails closed: a
disconnected wallet or an unrecognized network on either side also blocks the
action instead of guessing.

While blocked, the publish action is disabled, linked to the explanation with
`aria-describedby`, and the mismatch is announced with `role="alert"` together
with the recovery step (switch the wallet network or change the selected
network). The gate is re-checked when the action is invoked, not only when it
is rendered, and publication request validation applies the same check.
Connecting a wallet stays available so the user can correct the network.
