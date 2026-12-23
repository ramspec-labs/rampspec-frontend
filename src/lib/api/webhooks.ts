import type { ApiClient } from "./client";
import { ApiError } from "./types";

/** Safe, whitelisted fields from a webhook test attempt. */
export type SafeWebhookSummary = {
  deliveryId?: string;
  event?: string;
  attempt?: number;
  /** Hostname only; credentials, paths, queries and fragments are stripped. */
  endpointHost?: string;
  statusCode?: number;
  durationMs?: number;
  signatureVerified: boolean;
  delivered: boolean;
};

export type WebhookTestTerminalState = "delivered" | "signature_rejected" | "timeout" | "unavailable";

export type WebhookTestOutcome =
  | { state: "idle" }
  | { state: "testing"; message: string }
  | { state: WebhookTestTerminalState; summary?: SafeWebhookSummary; message: string }
  | { state: "unauthorized"; message: string }
  | { state: "error"; message: string };

export const WEBHOOK_TEST_MESSAGES = {
  idle: "No webhook test has been run for this organization yet.",
  testing: "Sending a signed test delivery…",
  delivered: "Test delivery succeeded and the signature was accepted.",
  signature_rejected: "The endpoint rejected the delivery signature. Check the signing secret configured for this integration.",
  timeout: "The webhook test timed out before the endpoint responded.",
  unavailable: "The webhook test could not reach the endpoint or the integration service is unavailable.",
  unauthorized: "You do not have permission to test webhooks for this organization.",
  error: "The webhook test returned an unrecognised outcome.",
} as const;

function readString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // Identifiers and labels only; never long free-form content that could
  // echo a payload body back into the UI.
  return trimmed.length > maxLength ? undefined : trimmed;
}

function readFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/**
 * Reduce an endpoint URL to its hostname. Userinfo, port, path, query string
 * and fragment are dropped so secrets embedded in webhook URLs never reach
 * the DOM.
 */
export function redactEndpointHost(endpoint: unknown): string | undefined {
  if (typeof endpoint !== "string" || !endpoint.trim()) return undefined;
  try {
    const url = new URL(endpoint.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.hostname.toLowerCase() || undefined;
  } catch {
    return undefined;
  }
}

type ServerShape = Record<string, unknown>;

function serverOutcome(payload: ServerShape): WebhookTestTerminalState | undefined {
  const candidate = payload.outcome ?? payload.result ?? payload.state ?? payload.status;
  if (typeof candidate !== "string") return undefined;
  switch (candidate.trim().toLowerCase().replace(/[\s-]+/g, "_")) {
    case "delivered":
    case "success":
    case "succeeded":
      return "delivered";
    case "signature_rejected":
    case "rejected_signature":
    case "invalid_signature":
      return "signature_rejected";
    case "timeout":
    case "timed_out":
      return "timeout";
    case "unavailable":
    case "unreachable":
      return "unavailable";
    default:
      return undefined;
  }
}

/**
 * Whitelist the safe fields of a server response. Payload bodies, signing
 * secrets, headers and full endpoint URLs are never copied into the summary.
 */
export function summarizeWebhookTest(payload: unknown): SafeWebhookSummary | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as ServerShape;
  const source = record.delivery && typeof record.delivery === "object"
    ? (record.delivery as ServerShape)
    : record;
  const signature = source.signature ?? source.signatureStatus ?? source.signature_status;
  const delivered = source.delivered === true;
  const summary: SafeWebhookSummary = {
    signatureVerified:
      signature === true ||
      (typeof signature === "string" && ["verified", "valid", "accepted"].includes(signature.toLowerCase())),
    delivered,
  };
  const deliveryId = readString(source.deliveryId ?? source.delivery_id ?? source.id, 128);
  if (deliveryId) summary.deliveryId = deliveryId;
  const event = readString(source.event ?? source.eventType ?? source.event_type, 64);
  if (event) summary.event = event;
  const attempt = readFiniteNumber(source.attempt ?? source.attemptNumber ?? source.attempt_number);
  if (attempt !== undefined) summary.attempt = Math.floor(attempt);
  const endpointHost = redactEndpointHost(source.endpointHost ?? source.endpointUrl ?? source.endpoint_url ?? source.endpoint);
  if (endpointHost) summary.endpointHost = endpointHost;
  const statusCode = readFiniteNumber(source.statusCode ?? source.status_code ?? source.responseStatus ?? source.response_status);
  if (statusCode !== undefined && statusCode <= 599) summary.statusCode = Math.floor(statusCode);
  const durationMs = readFiniteNumber(source.durationMs ?? source.duration_ms ?? source.latencyMs);
  if (durationMs !== undefined) summary.durationMs = Math.round(durationMs);
  return summary;
}

/** Map a successful (2xx) webhook test response to an outcome. */
export function classifyWebhookTestResponse(payload: unknown): WebhookTestOutcome {
  if (!payload || typeof payload !== "object") {
    return { state: "error", message: WEBHOOK_TEST_MESSAGES.error };
  }
  const payloadOutcome = serverOutcome(payload as ServerShape);
  if (!payloadOutcome) {
    return { state: "error", message: WEBHOOK_TEST_MESSAGES.error };
  }
  const summary = summarizeWebhookTest(payload);
  if (payloadOutcome === "delivered") {
    return { state: "delivered", summary, message: WEBHOOK_TEST_MESSAGES.delivered };
  }
  return { state: payloadOutcome, summary, message: WEBHOOK_TEST_MESSAGES[payloadOutcome] };
}

export function classifyWebhookTestError(error: unknown): WebhookTestOutcome {
  if (error instanceof ApiError) {
    const status = error.problem.status;
    if (status === 401 || status === 403) {
      return { state: "unauthorized", message: WEBHOOK_TEST_MESSAGES.unauthorized };
    }
    if (status === 408 || status === 504) {
      return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
    }
    if (status === 502 || status === 503) {
      return { state: "unavailable", message: WEBHOOK_TEST_MESSAGES.unavailable };
    }
    const code = `${error.problem.code ?? ""} ${error.problem.type ?? ""}`.toLowerCase();
    if (status === 400 || status === 422 || status === 409) {
      if (code.includes("signature")) {
        return { state: "signature_rejected", message: WEBHOOK_TEST_MESSAGES.signature_rejected };
      }
      if (code.includes("timeout")) {
        return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
      }
    }
    return { state: "error", message: WEBHOOK_TEST_MESSAGES.error };
  }
  if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
  }
  return { state: "unavailable", message: WEBHOOK_TEST_MESSAGES.unavailable };
}

export type WebhookTestRequest = {
  integrationId: string;
  organizationId: string;
  idempotencyKey: string;
  timeoutMs?: number;
  signal?: AbortSignal;
};

export const WEBHOOK_TEST_TIMEOUT_MS = 15_000;

/**
 * Run a webhook test against the integration endpoint. The request is scoped
 * to the organization through the API client's organization header, and the
 * returned outcome is built from a strict whitelist of response fields.
 */
export async function runWebhookTest(
  client: Pick<ApiClient, "post">,
  request: WebhookTestRequest,
): Promise<WebhookTestOutcome> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, request.timeoutMs ?? WEBHOOK_TEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  if (request.signal) {
    if (request.signal.aborted) controller.abort();
    else request.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const requestPost = client
      .post<unknown>(
        `/v1/integrations/${encodeURIComponent(request.integrationId)}/webhook-test`,
        { organizationId: request.organizationId },
        request.idempotencyKey,
        { signal: controller.signal },
      )
      .then(
        (payload) => ({ kind: "payload" as const, payload }),
        (error: unknown) => ({ kind: "error" as const, error }),
      );
    const aborted = new Promise<{ kind: "aborted" }>((resolve) => {
      if (controller.signal.aborted) {
        resolve({ kind: "aborted" });
        return;
      }
      controller.signal.addEventListener("abort", () => resolve({ kind: "aborted" }), { once: true });
    });
    const settled = await Promise.race([requestPost, aborted]);
    if (settled.kind === "aborted") {
      return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
    }
    if (settled.kind === "payload") {
      return classifyWebhookTestResponse(settled.payload);
    }
    if (timedOut) return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
    if (request.signal?.aborted || (settled.error instanceof DOMException && settled.error.name === "AbortError")) {
      return { state: "timeout", message: WEBHOOK_TEST_MESSAGES.timeout };
    }
    return classifyWebhookTestError(settled.error);
  } finally {
    clearTimeout(timeout);
    request.signal?.removeEventListener("abort", onExternalAbort);
  }
}
