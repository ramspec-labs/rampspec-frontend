"use client";

import { useEffect, useState, useCallback } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { PolicyForm } from "@/components/policy-form";
import type { OrganizationPolicy } from "@/lib/org/types";
import { getPolicies } from "@/lib/org/api";
import { ApiClient } from "@/lib/api/client";
import type { ApiError } from "@/lib/api/types";

const POLICIES_CONFIG = [
  { label: "Evidence retention", type: "retention" },
  { label: "Report signing", type: "signing" },
  { label: "Release gate", type: "release-gate" },
] as const;

type LoadingState = "idle" | "loading" | "error";

export default function IntegrationsPage() {
  const [policies, setPolicies] = useState<Map<string, OrganizationPolicy>>(new Map());
  const [loadingState, setLoadingState] = useState<LoadingState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [apiClient, setApiClient] = useState<ApiClient | null>(null);

  // Initialize API client
  useEffect(() => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.example.test";
    const client = new ApiClient({
      baseUrl,
      getToken: () => {
        // In a real app, get from auth context/session
        return undefined;
      },
      getOrganizationId: () => {
        // In a real app, get from org context
        return undefined;
      },
    });
    setApiClient(client);
  }, []);

  // Load policies
  useEffect(() => {
    if (!apiClient) return;

    const loadPolicies = async () => {
      try {
        setLoadingState("loading");
        setError(null);
        const data = await getPolicies(apiClient);
        const policyMap = new Map(data.map((p) => [p.type, p]));
        setPolicies(policyMap);
        setLoadingState("idle");
      } catch (err) {
        const apiError = err as ApiError;
        setError(apiError?.problem?.detail || "Failed to load policies");
        setLoadingState("error");
      }
    };

    loadPolicies();
  }, [apiClient]);

  const handlePolicySaved = useCallback((policy: OrganizationPolicy) => {
    setPolicies((prev) => new Map(prev).set(policy.type, policy));
  }, []);

  return (
    <AppShell title="Integrations and policies" description="Configure delivery, retention, signing, and release-gate behavior.">
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">GitHub connection</h2>
          <p className="mt-2 text-sm text-muted">RampSpec Labs installation · acme/checkout</p>
          <StatusBadge status="success">Connected</StatusBadge>
          <button className="mt-5 rounded-md border border-line px-3 py-2 text-sm font-semibold">Test webhook</button>
        </article>
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">Delivery history</h2>
          <p className="mt-2 text-sm text-muted">Last delivery succeeded 6 minutes ago.</p>
          <StatusBadge status="success">Healthy</StatusBadge>
        </article>
      </section>

      <section className="mt-5 rounded-lg border border-line bg-surface p-5 shadow-panel">
        <h2 className="font-semibold">Organization policies</h2>

        {loadingState === "loading" && (
          <div className="mt-4 text-sm text-muted">Loading policies...</div>
        )}

        {loadingState === "error" && (
          <div className="mt-4 rounded-md border border-red-300 bg-red-50 p-3">
            <p className="text-sm text-red-800">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 rounded-md bg-red-100 hover:bg-red-200 text-red-900 px-3 py-2 text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {loadingState === "idle" && (
          <div className="mt-4 grid gap-6 md:grid-cols-3">
            {POLICIES_CONFIG.map(({ label, type }) => (
              <PolicyForm
                key={type}
                label={label}
                type={type}
                policy={policies.get(type) || null}
                isLoading={false}
                onSaved={handlePolicySaved}
                apiClient={apiClient!}
              />
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
