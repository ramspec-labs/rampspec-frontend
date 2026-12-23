import { describe, expect, it, vi } from "vitest";
import { ApiError, type ProblemDetails } from "./types";
import {
  WEBHOOK_TEST_MESSAGES,
  classifyWebhookTestError,
  classifyWebhookTestResponse,
  redactEndpointHost,
  runWebhookTest,
  summarizeWebhookTest,
} from "./webhooks";

function apiError(problem: Partial<ProblemDetails>): ApiError {
  return new ApiError({ type: "about:blank", title: "Error", status: 500, ...problem });
}

describe("redactEndpointHost", () => {
  it("keeps only the hostname of a webhook endpoint", () => {
    expect(redactEndpointHost("https://user:super-secret@hooks.example.test:8443/deliver/abc?token=secret#frag")).toBe(
      "hooks.example.test",
    );
    expect(redactEndpointHost("https://HOOKS.Example.Test/path")).toBe("hooks.example.test");
  });

  it("rejects invalid, empty and non-http endpoints", () => {
    expect(redactEndpointHost("not a url")).toBeUndefined();
    expect(redactEndpointHost("")).toBeUndefined();
    expect(redactEndpointHost(null)).toBeUndefined();
    expect(redactEndpointHost("javascript:alert(1)")).toBeUndefined();
    expect(redactEndpointHost("ftp://hooks.example.test")).toBeUndefined();
  });
});

describe("summarizeWebhookTest", () => {
  it("whitelists safe delivery fields and never echoes secrets or payload bodies", () => {
    const summary = summarizeWebhookTest({
      outcome: "delivered",
      delivery_id: "dlv_123",
      event_type: "evidence.verified",
      attempt: 2,
      endpointUrl: "https://user:secret@hooks.example.test/private?token=abc",
      status_code: 202,
      duration_ms: 143.6,
      delivered: true,
      signatureStatus: "verified",
      secret: "whsec_x",
      payload: { body: "private proof data" },
      headers: { authorization: "Bearer secret" },
    });
    expect(summary).toEqual({
      deliveryId: "dlv_123",
      event: "evidence.verified",
      attempt: 2,
      endpointHost: "hooks.example.test",
      statusCode: 202,
      durationMs: 144,
      signatureVerified: true,
      delivered: true,
    });
    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain("topsecret");
    expect(serialized).not.toContain("private proof data");
    expect(serialized).not.toContain("token=abc");
    expect(serialized).not.toContain("Bearer");
  });

  it("reads nested delivery objects and drops oversized or malformed values", () => {
    const summary = summarizeWebhookTest({
      delivery: {
        id: "x".repeat(200),
        event: "invoice.paid",
        attempt: -1,
        statusCode: 9999,
        durationMs: "fast",
        signature: true,
        delivered: false,
      },
    });
    expect(summary).toEqual({
      event: "invoice.paid",
      signatureVerified: true,
      delivered: false,
    });
  });

  it("returns undefined for non-object payloads", () => {
    expect(summarizeWebhookTest("delivered")).toBeUndefined();
    expect(summarizeWebhookTest(null)).toBeUndefined();
  });
});

describe("classifyWebhookTestResponse", () => {
  it.each([
    ["delivered", "delivered"],
    ["success", "delivered"],
    ["succeeded", "delivered"],
    ["signature_rejected", "signature_rejected"],
    ["rejected-signature", "signature_rejected"],
    ["invalid_signature", "signature_rejected"],
    ["timeout", "timeout"],
    ["timed_out", "timeout"],
    ["unavailable", "unavailable"],
    ["unreachable", "unavailable"],
  ])("maps server outcome %s to %s", (serverOutcome, expected) => {
    const result = classifyWebhookTestResponse({ outcome: serverOutcome, delivered: expected === "delivered", signature: expected === "delivered" });
    expect(result).toMatchObject({
      state: expected,
      message: WEBHOOK_TEST_MESSAGES[expected as keyof typeof WEBHOOK_TEST_MESSAGES],
    });
  });

  it("fails closed on unknown or missing outcomes", () => {
    expect(classifyWebhookTestResponse({ outcome: "maybe" })).toEqual({
      state: "error",
      message: WEBHOOK_TEST_MESSAGES.error,
    });
    expect(classifyWebhookTestResponse({})).toEqual({ state: "error", message: WEBHOOK_TEST_MESSAGES.error });
    expect(classifyWebhookTestResponse("delivered")).toEqual({ state: "error", message: WEBHOOK_TEST_MESSAGES.error });
  });

  it("attaches the safe summary for terminal responses", () => {
    const result = classifyWebhookTestResponse({
      status: "signature_rejected",
      delivered: false,
      signature: "rejected",
      endpoint: "https://hooks.example.test/secret-path",
      statusCode: 401,
    });
    expect(result).toMatchObject({
      state: "signature_rejected",
      summary: { endpointHost: "hooks.example.test", statusCode: 401, signatureVerified: false, delivered: false },
    });
  });
});

describe("classifyWebhookTestError", () => {
  it("maps auth failures to unauthorized", () => {
    expect(classifyWebhookTestError(apiError({ status: 401 })).state).toBe("unauthorized");
    expect(classifyWebhookTestError(apiError({ status: 403 })).state).toBe("unauthorized");
  });

  it("maps gateway timeouts and timeouts to timeout", () => {
    expect(classifyWebhookTestError(apiError({ status: 408 })).state).toBe("timeout");
    expect(classifyWebhookTestError(apiError({ status: 504 })).state).toBe("timeout");
    expect(classifyWebhookTestError(apiError({ status: 400, code: "delivery_timeout" })).state).toBe("timeout");
  });

  it("maps upstream unavailability to unavailable", () => {
    expect(classifyWebhookTestError(apiError({ status: 502 })).state).toBe("unavailable");
    expect(classifyWebhookTestError(apiError({ status: 503 })).state).toBe("unavailable");
    expect(classifyWebhookTestError(new TypeError("network down")).state).toBe("unavailable");
  });

  it("maps signature rejections without echoing server detail", () => {
    const outcome = classifyWebhookTestError(
      apiError({ status: 422, code: "invalid_signature", detail: "secret=whsec_leak" }),
    );
    expect(outcome.state).toBe("signature_rejected");
    expect(JSON.stringify(outcome)).not.toContain("whsec_leak");
  });

  it("fails closed on unexpected server errors", () => {
    const outcome = classifyWebhookTestError(apiError({ status: 500, detail: "stack trace with token" }));
    expect(outcome).toEqual({ state: "error", message: WEBHOOK_TEST_MESSAGES.error });
    expect(JSON.stringify(outcome)).not.toContain("token");
  });
});

describe("runWebhookTest", () => {
  it("posts an organization-scoped request and classifies the response", async () => {
    const post = vi.fn().mockResolvedValue({
      outcome: "delivered",
      delivered: true,
      signature: "verified",
      endpointUrl: "https://hooks.example.test/path",
    });
    const outcome = await runWebhookTest({ post }, {
      integrationId: "github",
      organizationId: "org-a",
      idempotencyKey: "key-1",
    });
    expect(post).toHaveBeenCalledWith(
      "/v1/integrations/github/webhook-test",
      { organizationId: "org-a" },
      "key-1",
      { signal: expect.any(AbortSignal) },
    );
    expect(outcome).toMatchObject({ state: "delivered", summary: { endpointHost: "hooks.example.test" } });
  });

  it("encodes untrusted integration identifiers", async () => {
    const post = vi.fn().mockResolvedValue({ outcome: "delivered", delivered: true });
    await runWebhookTest({ post }, {
      integrationId: "../admin?x=1",
      organizationId: "org-a",
      idempotencyKey: "key-1",
    });
    expect(post.mock.calls[0][0]).toBe("/v1/integrations/..%2Fadmin%3Fx%3D1/webhook-test");
  });

  it("reports a timeout when the request does not settle in time", async () => {
    const post = vi.fn().mockImplementation(() => new Promise(() => {}));
    const outcome = await runWebhookTest({ post }, {
      integrationId: "github",
      organizationId: "org-a",
      idempotencyKey: "key-1",
      timeoutMs: 10,
    });
    expect(outcome).toMatchObject({
      state: "timeout",
      message: WEBHOOK_TEST_MESSAGES.timeout,
    });
  });

  it("reports a timeout when the caller aborts the attempt", async () => {
    const controller = new AbortController();
    const post = vi.fn().mockImplementation((_path: string, _body: unknown, _key: string) => new Promise(() => {}));
    const pending = runWebhookTest({ post }, {
      integrationId: "github",
      organizationId: "org-a",
      idempotencyKey: "key-1",
      signal: controller.signal,
    });
    controller.abort();
    expect((await pending).state).toBe("timeout");
  });

  it("classifies ApiError responses from the API client", async () => {
    const post = vi.fn().mockRejectedValue(apiError({ status: 503 }));
    const outcome = await runWebhookTest({ post }, {
      integrationId: "github",
      organizationId: "org-a",
      idempotencyKey: "key-1",
    });
    expect(outcome.state).toBe("unavailable");
  });
});
