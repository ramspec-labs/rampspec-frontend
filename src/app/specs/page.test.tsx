// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SpecsPage from "./page";
import { SPEC_SNAPSHOT_CACHE_KEY } from "@/lib/specs/snapshots";

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { value, configurable: true });
}

beforeEach(() => {
  window.localStorage.clear();
  setOnline(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SpecsPage offline cache", () => {
  it("caches the public snapshot after a successful load and can clear it", () => {
    render(<SpecsPage />);
    expect(window.localStorage.getItem(SPEC_SNAPSHOT_CACHE_KEY)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("cached for offline viewing");
    fireEvent.click(screen.getByRole("button", { name: "Clear cached snapshot" }));
    expect(window.localStorage.getItem(SPEC_SNAPSHOT_CACHE_KEY)).toBeNull();
  });

  it("announces offline viewing from the cached snapshot", () => {
    const savedAt = new Date().toISOString();
    window.localStorage.setItem(
      SPEC_SNAPSHOT_CACHE_KEY,
      JSON.stringify({
        version: 1,
        savedAt,
        snapshot: {
          semanticVersion: "2026.08",
          upstreamCommit: "abc1234",
          contentHash: "sha256:cached",
          rulePack: "ramp-2",
          visibility: "public",
        },
        requirements: [
          { id: "SEP-09", title: "Cached requirement", state: "added", maturity: "stable", coverage: "covered" },
        ],
      }),
    );
    setOnline(false);
    render(<SpecsPage />);
    expect(screen.getByRole("status").textContent).toContain("You are offline");
    expect(screen.getByText("2026.08")).toBeTruthy();
    expect(screen.getByText(/Cached requirement/)).toBeTruthy();
  });

  it("does not expose a corrupt or private cache entry while offline", () => {
    window.localStorage.setItem(SPEC_SNAPSHOT_CACHE_KEY, "not json {");
    setOnline(false);
    render(<SpecsPage />);
    expect(screen.getByRole("status").textContent).toContain("no cached public spec snapshot");
    expect(window.localStorage.getItem(SPEC_SNAPSHOT_CACHE_KEY)).toBeNull();
  });
});
