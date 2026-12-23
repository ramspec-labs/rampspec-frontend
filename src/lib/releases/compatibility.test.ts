import { afterEach, describe, expect, it, vi } from "vitest";
import { compareReleaseCompatibility, loadReleaseCompatibility } from "./compatibility";

describe("release compatibility", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("matches exact supported API versions", () => {
    expect(compareReleaseCompatibility({ api: "v1", version: "1.2.0" }).state).toBe("compatible");
    expect(compareReleaseCompatibility({ api: "v10", version: "1.2.0" }).state).toBe("incompatible");
  });

  it("does not treat missing or malformed manifests as compatible", () => {
    for (const value of [null, {}, { api: "v1" }, { api: "", version: "1" }]) {
      expect(compareReleaseCompatibility(value).state).toBe("unavailable");
    }
  });

  it("reports unavailable when the version endpoint fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(loadReleaseCompatibility()).resolves.toEqual({ state: "unavailable" });
  });

  it("uses the deployed API version during initialization", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ api: "v2", version: "2" })));
    vi.stubGlobal("fetch", fetcher);
    await expect(loadReleaseCompatibility()).resolves.toEqual({
      state: "incompatible", api: "v2", version: "2",
    });
    expect(String(fetcher.mock.calls[0]?.[0])).toBe("http://localhost:4000/version");
  });
});
