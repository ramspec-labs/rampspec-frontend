export type WalletValidation = { valid: boolean; errors: string[] };

export type WalletNetwork = "testnet" | "mainnet";

const NETWORK_ALIASES: Record<string, WalletNetwork> = {
  testnet: "testnet",
  "stellar testnet": "testnet",
  mainnet: "mainnet",
  public: "mainnet",
  "stellar public": "mainnet",
};

/** Normalize a wallet or selected network name; unknown values stay unknown. */
export function normalizeWalletNetwork(network: unknown): WalletNetwork | null {
  if (typeof network !== "string") return null;
  return NETWORK_ALIASES[network.trim().toLowerCase()] ?? null;
}

export type WalletActionGate =
  | { allowed: true; reason: null; message: null }
  | {
      allowed: false;
      reason: "disconnected" | "unknown-network" | "network-mismatch";
      message: string;
    };

/**
 * Decide whether a wallet action may be offered. Actions fail closed: a
 * disconnected wallet, an unrecognized network on either side, or a mismatch
 * between the connected wallet network and the selected RampSpec network all
 * block the action.
 */
export function evaluateWalletAction(input: {
  connected: boolean;
  connectedNetwork: unknown;
  selectedNetwork: unknown;
}): WalletActionGate {
  if (!input.connected) {
    return {
      allowed: false,
      reason: "disconnected",
      message: "Connect a wallet before performing this action.",
    };
  }
  const connectedNetwork = normalizeWalletNetwork(input.connectedNetwork);
  const selectedNetwork = normalizeWalletNetwork(input.selectedNetwork);
  if (!connectedNetwork || !selectedNetwork) {
    return {
      allowed: false,
      reason: "unknown-network",
      message:
        "The wallet network could not be verified against the selected network, so this action is blocked.",
    };
  }
  if (connectedNetwork !== selectedNetwork) {
    return {
      allowed: false,
      reason: "network-mismatch",
      message: `Wallet network does not match the selected deployment. Switch the wallet to ${selectedNetwork} or change the selected network before continuing.`,
    };
  }
  return { allowed: true, reason: null, message: null };
}

export function validatePublicationRequest(
  network: string,
  expectedNetwork: string,
  contractId: string,
  payload: string,
): WalletValidation {
  const errors: string[] = [];
  const gate = evaluateWalletAction({
    connected: true,
    connectedNetwork: network,
    selectedNetwork: expectedNetwork,
  });
  if (!gate.allowed) errors.push(gate.message);
  if (!/^C[A-Z0-9]{55}$/.test(contractId)) errors.push("Contract identifier is invalid.");
  if (!payload.trim()) errors.push("Signing payload is empty.");
  return { valid: errors.length === 0, errors };
}
