import { ApiClient, type ApiClientOptions } from "@/lib/api/client";
import type { TransactionSimulation, SimulationRequest } from "./policy";

export type SimulationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; simulation: TransactionSimulation }
  | { status: "error"; error: string }
  | { status: "unauthorized" };

export class WalletSimulationService {
  private apiClient: ApiClient;

  constructor(options: ApiClientOptions) {
    this.apiClient = new ApiClient(options);
  }

  async requestSimulation(
    request: SimulationRequest,
    tenantId?: string
  ): Promise<TransactionSimulation> {
    const path = `/wallet/simulations`;
    const payload = {
      contractId: request.contractId,
      network: request.network,
      operationType: request.operationType,
      ...(tenantId ? { tenantId } : {}),
    };
    return this.apiClient.post<TransactionSimulation>(
      path,
      payload,
      `sim-${Date.now()}-${Math.random()}`
    );
  }

  isSimulationStale(simulation: TransactionSimulation): boolean {
    const expiresAt = new Date(simulation.expiresAt);
    return expiresAt < new Date();
  }

  isSimulationPending(simulation: TransactionSimulation): boolean {
    return simulation.status === "pending";
  }

  isSimulationFailed(simulation: TransactionSimulation): boolean {
    return simulation.status === "failed";
  }
}

export function createSimulationService(
  options: ApiClientOptions
): WalletSimulationService {
  return new WalletSimulationService(options);
}

export function getSimulationErrorMessage(state: SimulationState): string | null {
  if (state.status === "error") {
    return state.error;
  }
  if (state.status === "unauthorized") {
    return "You are not authorized to simulate this transaction.";
  }
  return null;
}

export function isSimulationLoading(state: SimulationState): boolean {
  return state.status === "loading";
}

export function isSimulationReady(state: SimulationState): boolean {
  return state.status === "success";
}
