// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReleaseSummary } from "./release-summary";

describe("release summary compatibility", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps an incompatible deployment warning visible with upgrade guidance", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:4000");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ api: "v2", version: "2.0" })),
    ));
    render(await ReleaseSummary());
    expect(screen.getByRole("status").textContent).toContain("incompatible");
    expect(screen.getByRole("link", { name: "View upgrade guidance" }).getAttribute("href"))
      .toBe("/release-compatibility");
    expect(screen.queryByText("Compatible")).toBeNull();
  });
});
