export const supportedStates = [
  "loading",
  "empty",
  "partial",
  "error",
  "blocked",
  "permission",
  "terminal",
] as const;

export type WalletConnectionFailureKind = "rejected" | "unavailable" | "unknown";

export type WalletConnectionFailure = {
  kind: WalletConnectionFailureKind;
  title: string;
  message: string;
  recoveryLabel: string;
};

const REJECTION = /reject|denied|declin|cancel|user refused/i;
const UNAVAILABLE = /not installed|not found|no wallet|unavailable|not detected/i;

/**
 * Classify a wallet connection failure for announcement. User rejection,
 * a missing wallet and other failures get distinct messages with a recovery
 * action; raw provider error detail is never surfaced.
 */
export function walletConnectionFailure(error: unknown): WalletConnectionFailure {
  const record =
    typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const code = record.code;
  const name = typeof record.name === "string" ? record.name : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof record.message === "string"
        ? record.message
        : typeof error === "string"
          ? error
          : "";

  // 4001 is the conventional user-rejection code across wallet providers.
  if (code === 4001 || code === "4001" || REJECTION.test(name) || REJECTION.test(message)) {
    return {
      kind: "rejected",
      title: "Wallet connection rejected",
      message:
        "The connection request was rejected in your wallet, so no wallet is connected. Approve the request in your wallet to continue.",
      recoveryLabel: "Try connecting again",
    };
  }
  if (UNAVAILABLE.test(name) || UNAVAILABLE.test(message)) {
    return {
      kind: "unavailable",
      title: "Wallet not available",
      message:
        "No compatible wallet was detected in this browser. Install or unlock a wallet, then try connecting again.",
      recoveryLabel: "Try connecting again",
    };
  }
  return {
    kind: "unknown",
    title: "Wallet connection failed",
    message: "The wallet connection could not be completed. Check your wallet and try again.",
    recoveryLabel: "Try connecting again",
  };
}
