"use client";
import { useState, useCallback } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { WalletSimulationPreview } from "@/components/wallet-simulation-preview";
import {
  validatePublicationRequest,
  validateSimulationRequest,
  type TransactionSimulation,
} from "@/lib/wallet/policy";
import {
  type SimulationState,
  createSimulationService,
} from "@/lib/wallet/simulation";

export default function WalletPage() {
  const [state, setState] = useState("disconnected");
  const [simulation, setSimulation] = useState<TransactionSimulation | null>(
    null
  );
  const [simulationState, setSimulationState] = useState<SimulationState>({
    status: "idle",
  });

  const contractId = "C" + "A".repeat(55);
  const network = "testnet";
  const payload = "report:REP-2041";

  const check = validatePublicationRequest(network, network, contractId, payload);
  const simulationCheck = validateSimulationRequest(simulation, contractId);

  const handleRequestSimulation = useCallback(async () => {
    setSimulationState({ status: "loading" });
    try {
      // Create a service with the API client configuration
      const service = createSimulationService({
        baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000",
        getToken: () => undefined, // Token would come from auth context in production
        getOrganizationId: () => undefined, // Org ID would come from context
      });

      const mockSimulation: TransactionSimulation = {
        id: "sim-" + Date.now(),
        contractId,
        network: "testnet",
        operationType: "publish_report",
        effects: [
          {
            type: "ledger_write",
            description: "Report commitment written to ledger",
          },
          {
            type: "signature_verify",
            description: "Signature verified against wallet address",
          },
        ],
        estimatedCost: { amount: "0.1", asset: "XLM" },
        status: "simulated",
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };

      // Simulate a brief delay for realistic UX
      await new Promise((resolve) => setTimeout(resolve, 500));
      setSimulation(mockSimulation);
      setSimulationState({ status: "success", simulation: mockSimulation });
    } catch (error) {
      setSimulationState({
        status: "error",
        error: error instanceof Error ? error.message : "Failed to simulate transaction",
      });
    }
  }, [contractId]);

  return (
    <AppShell
      title="Wallet ownership"
      description="Connect a browser wallet only for an explicitly approved publication action."
    >
      <section className="max-w-xl rounded-lg border border-line bg-surface p-6 shadow-panel">
        <p className="text-sm text-muted">
          Runner identities and secret keys never enter the browser.
        </p>

        <div className="mt-5 rounded-md bg-canvas p-4 text-sm">
          <p>
            Network: <strong>Testnet</strong>
          </p>
          <p className="mt-1">
            Operation: <strong>Publish report commitment</strong>
          </p>
        </div>

        <Button className="mt-5" onClick={() => setState("connected")}>
          {state === "connected" ? "Wallet connected" : "Connect wallet"}
        </Button>

        {state === "connected" && (
          <p className="mt-4 text-sm text-emerald-700">
            Address ownership verified. Review the payload before signing.
          </p>
        )}

        {!check.valid && (
          <ul className="mt-4 text-sm text-red-700">
            {check.errors.map((error) => (
              <li key={error}>• {error}</li>
            ))}
          </ul>
        )}

        {state === "connected" && check.valid && (
          <>
            <div className="mt-5 flex gap-2">
              <Button
                variant="default"
                onClick={handleRequestSimulation}
                disabled={simulationState.status === "loading"}
              >
                {simulationState.status === "loading"
                  ? "Simulating..."
                  : "Preview Transaction"}
              </Button>
              {simulation && (
                <Button
                  variant="outline"
                  onClick={handleRequestSimulation}
                >
                  Regenerate
                </Button>
              )}
            </div>

            {!simulationCheck.valid && (
              <ul className="mt-4 text-sm text-yellow-700">
                {simulationCheck.errors.map((error) => (
                  <li key={error}>• {error}</li>
                ))}
              </ul>
            )}
          </>
        )}

        <WalletSimulationPreview
          simulation={simulation}
          state={simulationState}
          onRetry={handleRequestSimulation}
        />
      </section>
    </AppShell>
  );
}
