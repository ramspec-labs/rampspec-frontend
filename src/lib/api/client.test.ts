import { describe, expect, it, vi } from "vitest";
import { ApiClient, ApiError } from "./index";
import { clearTenantCaches } from "@/lib/org/tenant-cache";

describe("ApiClient", () => {
  it("sends auth and idempotency headers", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    const client = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
      getOrganizationId: () => "organization_1",
      getToken: () => "token",
    });
    await client.post("/v1/runs", { suiteId: "suite" }, "key-1");
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      headers: expect.objectContaining({
        authorization: "Bearer token",
        "Idempotency-Key": "key-1",
        "X-RampSpec-Organization": "organization_1",
      }),
    });
  });
  it("normalizes RFC problem details", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ type: "https://example.test/problem", title: "Denied", status: 403 }), { status: 403 }));
    await expect(new ApiClient({ baseUrl: "https://api.example.test", fetcher }).get("/v1/projects")).rejects.toBeInstanceOf(ApiError);
  });
  it("captures idempotency replay headers in postWithMetadata", async () => {
    const responseHeaders = new Headers({
      "Idempotency-Replay-Key": "key-1-replay",
    });
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "run_1", state: "completed" }), { status: 200, headers: responseHeaders }));
    const client = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
    });
    const response = await client.postWithMetadata("/v1/runs", { suiteId: "suite" }, "key-1");
    expect(response.headers.idempotencyReplayKey).toBe("key-1-replay");
    expect(response.data).toEqual({ id: "run_1", state: "completed" });
  });
  it("handles missing idempotency replay headers", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "run_1", state: "completed" }), { status: 201 }));
    const client = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
    });
    const response = await client.postWithMetadata("/v1/runs", { suiteId: "suite" }, "key-1");
    expect(response.headers.idempotencyReplayKey).toBeUndefined();
    expect(response.data).toEqual({ id: "run_1", state: "completed" });
  });
  it("caches GET responses per organization and clears them on switch", async () => {
    let organizationId = "org-1";
    const fetcher = vi
      .fn()
      .mockImplementation(async () =>
        new Response(JSON.stringify({ organizationId }), { status: 200 }),
      );
    const client = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
      getOrganizationId: () => organizationId,
      cacheTtlMs: 60_000,
    });

    await expect(client.get("/v1/reports")).resolves.toEqual({
      organizationId: "org-1",
    });
    await client.get("/v1/reports");
    expect(fetcher).toHaveBeenCalledTimes(1);

    // A confirmed organization switch clears the prior tenant cache.
    organizationId = "org-2";
    clearTenantCaches(null, "org-1");
    await expect(client.get("/v1/reports")).resolves.toEqual({
      organizationId: "org-2",
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Clearing another organization leaves this tenant's cache intact.
    clearTenantCaches(null, "org-1");
    await client.get("/v1/reports");
    expect(fetcher).toHaveBeenCalledTimes(2);

    client.clearTenantCache("org-2");
    await client.get("/v1/reports");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("does not cache by default or without an organization", async () => {
    const fetcher = vi
      .fn()
      .mockImplementation(async () =>
        new Response(JSON.stringify({ ok: true }), { status: 200 }),
      );
    const uncached = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
      getOrganizationId: () => "org-1",
    });
    await uncached.get("/v1/reports");
    await uncached.get("/v1/reports");
    expect(fetcher).toHaveBeenCalledTimes(2);

    const anonymous = new ApiClient({
      baseUrl: "https://api.example.test",
      fetcher,
      cacheTtlMs: 60_000,
    });
    await anonymous.get("/v1/reports");
    await anonymous.get("/v1/reports");
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});
