// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpecRevalidation } from "./spec-revalidation";
import { ApiError } from "@/lib/api";
import { snapshot } from "@/lib/specs/snapshots";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const now = () => new Date("2026-12-18T12:00:00Z").getTime();
const freshCachedAt = "2026-12-18T11:30:00Z";

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    value,
    configurable: true,
  });
}

describe("SpecRevalidation", () => {
  it("shows the cached snapshot without fetching while it is fresh", () => {
    setOnline(true);
    const fetchSnapshot = vi.fn();
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    expect(screen.getByText(snapshot.semanticVersion)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("cached at");
    expect(fetchSnapshot).not.toHaveBeenCalled();
  });

  it("revalidates after reconnect and applies an updated snapshot", async () => {
    setOnline(true);
    const updated = { ...snapshot, semanticVersion: "2026.10", contentHash: "sha256:new" };
    const fetchSnapshot = vi.fn().mockResolvedValue(updated);
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    act(() => window.dispatchEvent(new Event("offline")));
    expect(screen.getByRole("status").textContent).toContain("offline");
    expect(screen.getByRole("status").textContent).toContain("revalidated when");
    act(() => window.dispatchEvent(new Event("online")));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("updated"),
    );
    expect(fetchSnapshot).toHaveBeenCalledTimes(1);
    expect(screen.getByText("2026.10")).toBeTruthy();
    expect(screen.queryByText(snapshot.semanticVersion)).toBeNull();
  });

  it("reports an unchanged snapshot after reconnect", async () => {
    setOnline(true);
    const fetchSnapshot = vi.fn().mockResolvedValue({ ...snapshot });
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    act(() => window.dispatchEvent(new Event("offline")));
    act(() => window.dispatchEvent(new Event("online")));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("unchanged"),
    );
  });

  it("keeps the cached snapshot and warns when revalidation fails or is invalid", async () => {
    setOnline(true);
    const fetchSnapshot = vi
      .fn()
      .mockResolvedValueOnce({ semanticVersion: "broken" })
      .mockRejectedValueOnce(new Error("network"));
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Revalidate now" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("could not be revalidated"),
    );
    expect(screen.getByText(snapshot.semanticVersion)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Revalidate now" }));
    await waitFor(() => expect(fetchSnapshot).toHaveBeenCalledTimes(2));
    expect(screen.getByText(snapshot.semanticVersion)).toBeTruthy();
  });

  it("discards cached data when revalidation is unauthorized", async () => {
    setOnline(true);
    const fetchSnapshot = vi.fn().mockRejectedValue(
      new ApiError({ type: "about:blank", title: "Forbidden", status: 403 }),
    );
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        organizationId="org-1"
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Revalidate now" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("permission"),
    );
    expect(screen.queryByText(snapshot.semanticVersion)).toBeNull();
    expect(screen.queryByText(snapshot.contentHash)).toBeNull();
  });

  it("discards the previous organization's cache on organization change", async () => {
    setOnline(true);
    const fetchSnapshot = vi.fn();
    const view = render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        organizationId="org-1"
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    expect(screen.getByText(snapshot.semanticVersion)).toBeTruthy();
    view.rerender(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        organizationId="org-2"
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    await waitFor(() =>
      expect(screen.queryByText(snapshot.semanticVersion)).toBeNull(),
    );
    expect(screen.getByRole("status").textContent).toContain("permission");
  });

  it("revalidates a stale cache on mount when online", async () => {
    setOnline(true);
    const fetchSnapshot = vi.fn().mockResolvedValue({ ...snapshot });
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt="2026-12-18T09:00:00Z"
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    await waitFor(() => expect(fetchSnapshot).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("unchanged"),
    );
  });

  it("ignores a late result after going offline again", async () => {
    setOnline(true);
    let resolveFetch: (value: unknown) => void = () => {};
    const fetchSnapshot = vi.fn(
      () => new Promise<unknown>((resolve) => { resolveFetch = resolve; }),
    );
    render(
      <SpecRevalidation
        initialSnapshot={snapshot}
        cachedAt={freshCachedAt}
        fetchSnapshot={fetchSnapshot}
        now={now}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Revalidate now" }));
    act(() => window.dispatchEvent(new Event("offline")));
    await act(async () => {
      resolveFetch({ ...snapshot, semanticVersion: "2026.10" });
    });
    expect(screen.getByRole("status").textContent).toContain("offline");
    expect(screen.queryByText("2026.10")).toBeNull();
    expect(screen.getByText(snapshot.semanticVersion)).toBeTruthy();
  });
});
