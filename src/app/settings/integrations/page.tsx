"use client";

import { AppShell } from "@/components/app-shell";
import { SettingsGuard } from "@/components/settings-guard";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrganization } from "@/components/organization-context";

function IntegrationsPageContent() {
  return (
    <AppShell
      title="Integrations and policies"
      description="Configure delivery, retention, signing, and release-gate behavior."
    >
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">GitHub connection</h2>
          <p className="mt-2 text-sm text-muted">
            RampSpec Labs installation · acme/checkout
          </p>
          <StatusBadge status="success">Connected</StatusBadge>
          <button className="mt-5 rounded-md border border-line px-3 py-2 text-sm font-semibold">
            Test webhook
          </button>
        </article>
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">Delivery history</h2>
          <p className="mt-2 text-sm text-muted">
            Last delivery succeeded 6 minutes ago.
          </p>
          <StatusBadge status="success">Healthy</StatusBadge>
        </article>
      </section>
      <section className="mt-5 rounded-lg border border-line bg-surface p-5 shadow-panel">
        <h2 className="font-semibold">Organization policies</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            ["Evidence retention", "90 days"],
            ["Report signing", "Required"],
            ["Release gate", "Enabled"],
          ].map(([label, value]) => (
            <label key={label} className="text-sm">
              <span className="text-muted">{label}</span>
              <input
                value={value}
                readOnly
                className="mt-2 w-full rounded-md border border-line bg-canvas px-3 py-2"
              />
            </label>
          ))}
        </div>
        <button className="mt-5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">
          Save policies
        </button>
      </section>
    </AppShell>
  );
}

export default function IntegrationsPage() {
  const { current } = useOrganization();

  return (
    <SettingsGuard roles={[current.role]}>
      <IntegrationsPageContent />
    </SettingsGuard>
  );
}
