"use client";

import { useState, useEffect } from "react";
import type { TransactionSimulation } from "@/lib/wallet/policy";
import {
  type SimulationState,
  getSimulationErrorMessage,
  isSimulationLoading,
  isSimulationReady,
} from "@/lib/wallet/simulation";

type WalletSimulationPreviewProps = {
  simulation: TransactionSimulation | null;
  state: SimulationState;
  onRetry?: () => void;
};

export function WalletSimulationPreview({
  simulation,
  state,
  onRetry,
}: WalletSimulationPreviewProps) {
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    if (simulation) {
      const expiresAt = new Date(simulation.expiresAt);
      const now = new Date();
      setIsExpired(expiresAt < now);
    }
  }, [simulation]);

  if (state.status === "idle") {
    return null;
  }

  return (
    <div className="mt-6 rounded-lg border border-line bg-surface p-4">
      <h3 className="font-semibold">Transaction Preview</h3>

      {isSimulationLoading(state) && (
        <div className="mt-3">
          <div className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-primary"></div>
          <p className="ml-2 inline text-sm text-muted">Simulating transaction...</p>
        </div>
      )}

      {state.status === "error" && (
        <div className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
          <p className="font-medium">Simulation failed</p>
          <p className="mt-1">{getSimulationErrorMessage(state)}</p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 inline-block rounded px-3 py-1 text-xs font-medium hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {state.status === "unauthorized" && (
        <div className="mt-3 rounded-md bg-yellow-50 p-3 text-sm text-yellow-700">
          <p className="font-medium">Not authorized</p>
          <p className="mt-1">{getSimulationErrorMessage(state)}</p>
        </div>
      )}

      {isSimulationReady(state) && simulation && (
        <div className="mt-3 space-y-3">
          {isExpired && (
            <div className="rounded-md bg-yellow-50 p-3 text-sm text-yellow-700">
              <p className="font-medium">Simulation expired</p>
              <p className="mt-1">Generate a new simulation to proceed.</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="mt-2 inline-block rounded px-3 py-1 text-xs font-medium hover:bg-yellow-100"
                >
                  Regenerate
                </button>
              )}
            </div>
          )}

          {simulation.status === "pending" && (
            <div className="rounded-md bg-blue-50 p-3 text-sm text-blue-700">
              <p className="font-medium">Still processing...</p>
              <p className="mt-1">The simulation is being prepared. Check back shortly.</p>
            </div>
          )}

          {simulation.status === "failed" && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
              <p className="font-medium">Simulation error</p>
              <p className="mt-1">
                The transaction cannot be executed. Review the payload and try again.
              </p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  className="mt-2 inline-block rounded px-3 py-1 text-xs font-medium hover:bg-red-100"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {simulation.status === "simulated" && !isExpired && (
            <>
              <div className="rounded-md bg-green-50 p-3 text-sm text-green-700">
                <p className="font-medium">✓ Simulation successful</p>
                <p className="mt-1">Review the transaction details below before signing.</p>
              </div>

              <div className="border-t border-line pt-3">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-muted">Operation</dt>
                    <dd className="font-medium">{simulation.operationType}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Network</dt>
                    <dd className="font-medium capitalize">{simulation.network}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Cost</dt>
                    <dd className="font-medium">
                      {simulation.estimatedCost.amount}{" "}
                      {simulation.estimatedCost.asset}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Expires</dt>
                    <dd className="font-medium">
                      {new Date(simulation.expiresAt).toLocaleTimeString()}
                    </dd>
                  </div>
                </dl>
              </div>

              {simulation.effects.length > 0 && (
                <div className="border-t border-line pt-3">
                  <h4 className="text-xs font-semibold uppercase text-muted">
                    Effects
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {simulation.effects.map((effect, index) => (
                      <li
                        key={index}
                        className="flex gap-2 rounded-md bg-canvas p-2 text-xs"
                      >
                        <span className="font-medium text-primary">
                          {effect.type}
                        </span>
                        <span className="text-muted">{effect.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
