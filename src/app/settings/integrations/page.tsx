"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrganizationSwitcher } from "@/components/organization-switcher";
import { useOrganization } from "@/components/organization-context";
import { ApiClient } from "@/lib/api/client";
import {
  WEBHOOK_TEST_MESSAGES,
  runWebhookTest,
  type WebhookTestOutcome,
} from "@/lib/api/webhooks";

const GITHUB_INTEGRATION_ID = "github";

const badgeFor: Record<WebhookTestOutcome["state"], "neutral" | "info" | "success" | "warning" | "danger"> = {
  idle: "neutral",
  testing: "info",
  delivered: "success",
  signature_rejected: "danger",
  timeout: "warning",
  unavailable: "warning",
  unauthorized: "danger",
  error: "danger",
};

const attemptLabel: Record<WebhookTestOutcome["state"], string> = {
  idle: "Not run",
  testing: "In progress",
  delivered: "Delivered",
  signature_rejected: "Signature rejected",
  timeout: "Timed out",
  unavailable: "Unavailable",
  unauthorized: "Unauthorized",
  error: "Failed",
};

export default function IntegrationsPage() {
  const { current, switching } = useOrganization();
  const currentRef = useRef(current);
  currentRef.current = current;

  const [outcome, setOutcome] = useState<WebhookTestOutcome>({ state: "idle" });
  const [outcomeOrganizationId, setOutcomeOrganizationId] = useState(current.id);
  const abortRef = useRef<AbortController | null>(null);

  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000",
        getOrganizationId: () => currentRef.current.id,
      }),
    [],
  );

  const cancelTest = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  // A tenant switch cancels in-flight tests and drops any previous-tenant
  // outcome so the new organization never sees stale delivery evidence.
  useEffect(() => {
    cancelTest();
    setOutcome({ state: "idle" });
    setOutcomeOrganizationId(current.id);
  }, [current.id, cancelTest]);

  useEffect(() => cancelTest, [cancelTest]);

  const testWebhook = useCallback(async () => {
    if (switching) return;
    const organizationId = currentRef.current.id;
    cancelTest();
    const controller = new AbortController();
    abortRef.current = controller;
    setOutcomeOrganizationId(organizationId);
    setOutcome({ state: "testing", message: WEBHOOK_TEST_MESSAGES.testing });
    const result = await runWebhookTest(client, {
      integrationId: GITHUB_INTEGRATION_ID,
      organizationId,
      idempotencyKey: `webhook-test-${organizationId}-${crypto.randomUUID()}`,
      signal: controller.signal,
    });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    if (currentRef.current.id !== organizationId) return;
    setOutcome(result);
  }, [cancelTest, client, switching]);

  const visibleOutcome: WebhookTestOutcome =
    outcomeOrganizationId === current.id && !switching ? outcome : { state: "idle" };
  const testing = visibleOutcome.state === "testing";
  const visibleMessage = "message" in visibleOutcome ? visibleOutcome.message : WEBHOOK_TEST_MESSAGES.idle;
  const summary = "summary" in visibleOutcome ? visibleOutcome.summary : undefined;

  return (
    <AppShell title="Integrations and policies" description="Configure delivery, retention, signing, and release-gate behavior.">
      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">GitHub connection</h2>
          <p className="mt-2 text-sm text-muted">RampSpec Labs installation · acme/checkout</p>
          <StatusBadge status="success">Connected</StatusBadge>
          <div className="mt-5 flex items-center gap-3">
            <Button onClick={testWebhook} disabled={testing || switching} aria-describedby="webhook-test-status">
              {testing ? "Testing webhook…" : "Test webhook"}
            </Button>
            <span id="webhook-test-status" className="text-xs text-muted">
              Attempt: {attemptLabel[visibleOutcome.state]}
            </span>
          </div>
          <div role="status" aria-live="polite" className="mt-4 rounded-md border border-line bg-canvas p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">Webhook test outcome</p>
              <StatusBadge status={badgeFor[visibleOutcome.state]}>{attemptLabel[visibleOutcome.state]}</StatusBadge>
            </div>
            <p className="mt-2 text-muted">{visibleMessage}</p>
            {visibleOutcome.state === "testing" && (
              <p className="mt-1 text-xs text-muted">Attempt in progress for {current.name}. This can take a few seconds.</p>
            )}
            {summary && (
              <dl aria-label="Safe delivery summary" className="mt-3 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                {summary.deliveryId && (
                  <div><dt className="font-semibold text-muted">Delivery ID</dt><dd>{summary.deliveryId}</dd></div>
                )}
                {summary.event && (
                  <div><dt className="font-semibold text-muted">Event</dt><dd>{summary.event}</dd></div>
                )}
                {summary.attempt !== undefined && (
                  <div><dt className="font-semibold text-muted">Attempt</dt><dd>{summary.attempt}</dd></div>
                )}
                {summary.endpointHost && (
                  <div><dt className="font-semibold text-muted">Endpoint host</dt><dd>{summary.endpointHost}</dd></div>
                )}
                {summary.statusCode !== undefined && (
                  <div><dt className="font-semibold text-muted">Response status</dt><dd>{summary.statusCode}</dd></div>
                )}
                {summary.durationMs !== undefined && (
                  <div><dt className="font-semibold text-muted">Duration</dt><dd>{summary.durationMs} ms</dd></div>
                )}
                <div>
                  <dt className="font-semibold text-muted">Signature</dt>
                  <dd>{summary.signatureVerified ? "Verified" : "Not verified"}</dd>
                </div>
              </dl>
            )}
            <p className="mt-3 text-xs text-muted">Endpoint secrets and payload bodies are never shown.</p>
          </div>
        </article>
        <article className="rounded-lg border border-line bg-surface p-5 shadow-panel">
          <h2 className="font-semibold">Delivery history</h2>
          <p className="mt-2 text-sm text-muted">Last delivery succeeded 6 minutes ago.</p>
          <StatusBadge status="success">Healthy</StatusBadge>
        </article>
      </section>
      <section className="mt-5 rounded-lg border border-line bg-surface p-5 shadow-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Organization policies</h2>
          <OrganizationSwitcher />
        </div>
        <p className="mt-1 text-sm text-muted">Policies apply to {current.name}.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {[["Evidence retention", "90 days"], ["Report signing", "Required"], ["Release gate", "Enabled"]].map(([label, value]) => (
            <label key={label} className="text-sm">
              <span className="text-muted">{label}</span>
              <input value={value} readOnly className="mt-2 w-full rounded-md border border-line bg-canvas px-3 py-2" />
            </label>
          ))}
        </div>
        <button className="mt-5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">Save policies</button>
      </section>
    </AppShell>
  );
}
