"use client";

import { AppShell } from "@/components/app-shell";
import { SettingsGuard } from "@/components/settings-guard";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrganization } from "@/components/organization-context";

const refs = [
  {
    name: "checkout-webhook",
    provider: "Vault",
    scope: "Acme Checkout",
    rotation: "18 days",
    lastUse: "2 hours ago",
    state: "active",
  },
  {
    name: "sep-signing-key",
    provider: "KMS",
    scope: "Organization",
    rotation: "64 days",
    lastUse: "Never",
    state: "active",
  },
];

function SecretReferencesPageContent() {
  return (
    <AppShell
      title="Secret references"
      description="Manage metadata and bindings without reading secret values."
    >
      <div className="flex justify-end">
        <button className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">
          Add reference
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {refs.map((ref) => (
          <article
            key={ref.name}
            className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-5 shadow-panel"
          >
            <div>
              <h2 className="font-semibold">{ref.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {ref.provider} · {ref.scope}
              </p>
            </div>
            <div className="text-sm">
              <p>
                Rotate in <strong>{ref.rotation}</strong>
              </p>
              <p className="mt-1 text-xs text-muted">Last used {ref.lastUse}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status="success">{ref.state}</StatusBadge>
              <button className="rounded-md border border-line px-3 py-2 text-sm font-semibold">
                Rotate
              </button>
            </div>
          </article>
        ))}
      </div>
    </AppShell>
  );
}

export default function SecretReferencesPage() {
  const { current } = useOrganization();

  return (
    <SettingsGuard roles={[current.role]}>
      <SecretReferencesPageContent />
    </SettingsGuard>
  );
}
