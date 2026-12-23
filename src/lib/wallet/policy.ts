export type WalletValidation = { valid: boolean; errors: string[] };

export type TransactionSimulation = {
  id: string;
  contractId: string;
  network: "testnet" | "public";
  operationType: string;
  effects: TransactionEffect[];
  estimatedCost: { amount: string; asset: string };
  status: "pending" | "simulated" | "failed";
  expiresAt: string;
};

export type TransactionEffect = {
  type: string;
  description: string;
  metadata?: Record<string, unknown>;
};

export type SimulationRequest = {
  contractId: string;
  network: "testnet" | "public";
  operationType: string;
};

export type SimulationResponse = {
  simulation: TransactionSimulation;
  valid: boolean;
  errors: string[];
};

export function validatePublicationRequest(
  network: string,
  expectedNetwork: string,
  contractId: string,
  payload: string,
): WalletValidation {
  const errors: string[] = [];
  if (network !== expectedNetwork)
    errors.push("Wallet network does not match the selected deployment.");
  if (!/^C[A-Z0-9]{55}$/.test(contractId))
    errors.push("Contract identifier is invalid.");
  if (!payload.trim()) errors.push("Signing payload is empty.");
  return { valid: errors.length === 0, errors };
}

export function validateSimulationRequest(
  simulation: TransactionSimulation | null,
  contractId: string,
): WalletValidation {
  const errors: string[] = [];

  if (!simulation) {
    errors.push("No simulation available for this transaction.");
    return { valid: false, errors };
  }

  if (simulation.contractId !== contractId) {
    errors.push("Simulation contract does not match the transaction contract.");
  }

  if (simulation.status === "failed") {
    errors.push("Transaction simulation failed. Review the payload and try again.");
  }

  if (simulation.status === "pending") {
    errors.push("Transaction simulation is still processing.");
  }

  const expiresAt = new Date(simulation.expiresAt);
  if (expiresAt < new Date()) {
    errors.push("Simulation has expired. Generate a new simulation.");
  }

  return { valid: errors.length === 0, errors };
}
