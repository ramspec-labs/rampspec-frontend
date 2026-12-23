"use client";
import { useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { WalletConnectionNotice } from "@/components/feedback-state";
import { Button } from "@/components/ui/button";
import { walletConnectionFailure, type WalletConnectionFailure } from "@/lib/ui/states";
import {
  evaluateWalletAction,
  validatePublicationRequest,
  type WalletNetwork,
} from "@/lib/wallet/policy";

type ConnectionState = "disconnected" | "connecting" | "connected";

/**
 * Connect seam: resolves when the wallet approves the connection and rejects
 * (for example with code 4001) when the user declines it in the wallet. The
 * default keeps the current simulated connection until a provider is wired.
 */
async function defaultConnectWallet(): Promise<void> {}

export function WalletPageView({
  connectWallet = defaultConnectWallet,
}: {
  connectWallet?: () => Promise<void>;
}) {
  const [state, setState] = useState<ConnectionState>("disconnected");
  const [selectedNetwork, setSelectedNetwork] = useState<WalletNetwork>("testnet");
  const [walletNetwork, setWalletNetwork] = useState<WalletNetwork>("testnet");
  const [failure, setFailure] = useState<WalletConnectionFailure | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const attempt = useRef(0);

  const gate = evaluateWalletAction({
    connected: state === "connected",
    connectedNetwork: walletNetwork,
    selectedNetwork,
  });
  const check = validatePublicationRequest(
    walletNetwork,
    selectedNetwork,
    "C" + "A".repeat(55),
    "report:REP-2041",
  );
  const otherErrors = check.errors.filter((error) => gate.allowed || error !== gate.message);

  async function connect() {
    const current = ++attempt.current;
    setState("connecting");
    setFailure(null);
    try {
      await connectWallet();
      if (attempt.current !== current) return;
      setState("connected");
    } catch (error) {
      if (attempt.current !== current) return;
      setState("disconnected");
      setFailure(walletConnectionFailure(error));
    }
  }

  function publish() {
    // Defense in depth: re-check at action time, not only when rendering.
    const current = evaluateWalletAction({
      connected: state === "connected",
      connectedNetwork: walletNetwork,
      selectedNetwork,
    });
    if (!current.allowed) {
      setNotice(current.message);
      return;
    }
    setNotice("Payload ready for signing on the selected network.");
  }

  return (
    <AppShell
      title="Wallet ownership"
      description="Connect a browser wallet only for an explicitly approved publication action."
    >
      <section className="max-w-xl rounded-lg border border-line bg-surface p-6 shadow-panel">
        <p className="text-sm text-muted">
          Runner identities and secret keys never enter the browser.
        </p>
        <div className="mt-5 grid gap-4 rounded-md bg-canvas p-4 text-sm">
          <label className="grid gap-1">
            <span className="font-medium">Selected network</span>
            <select
              value={selectedNetwork}
              onChange={(event) => {
                setSelectedNetwork(event.target.value as WalletNetwork);
                setNotice(null);
              }}
              className="rounded border border-line bg-surface px-2 py-1"
            >
              <option value="testnet">Testnet</option>
              <option value="mainnet">Mainnet</option>
            </select>
          </label>
          <label className="grid gap-1">
            <span className="font-medium">Wallet network</span>
            <select
              value={walletNetwork}
              onChange={(event) => {
                setWalletNetwork(event.target.value as WalletNetwork);
                setNotice(null);
              }}
              className="rounded border border-line bg-surface px-2 py-1"
            >
              <option value="testnet">Testnet</option>
              <option value="mainnet">Mainnet</option>
            </select>
          </label>
          <p>
            Operation: <strong>Publish report commitment</strong>
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            onClick={connect}
            disabled={state === "connecting" || state === "connected"}
            aria-live="polite"
          >
            {state === "connected"
              ? "Wallet connected"
              : state === "connecting"
                ? "Connecting wallet…"
                : "Connect wallet"}
          </Button>
          <Button
            variant="secondary"
            onClick={publish}
            disabled={!gate.allowed}
            aria-describedby={!gate.allowed && state === "connected" ? "wallet-action-blocked" : undefined}
          >
            Publish report commitment
          </Button>
        </div>
        {failure && <WalletConnectionNotice failure={failure} onRetry={connect} />}
        {state === "connected" && gate.allowed && (
          <p role="status" aria-live="polite" className="mt-4 text-sm text-emerald-700">
            Address ownership verified. Review the payload before signing.
          </p>
        )}
        {!gate.allowed && state === "connected" && (
          <p id="wallet-action-blocked" role="alert" className="mt-4 text-sm text-red-700">
            {gate.message}
          </p>
        )}
        {notice && (
          <p role="status" aria-live="polite" className="mt-4 text-sm text-muted">
            {notice}
          </p>
        )}
        {otherErrors.length > 0 && (
          <ul className="mt-4 text-sm text-red-700">
            {otherErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}

export default function WalletPage() {
  return <WalletPageView />;
}
