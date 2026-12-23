"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RevalidationNotice,
  type RevalidationState,
} from "@/components/feedback-state";
import { ApiClient, ApiError } from "@/lib/api";
import {
  isSpecCacheStale,
  reconcileCachedSpecs,
  shouldRevalidateSpecs,
  type CachedSpecSnapshot,
  type SpecSnapshot,
} from "@/lib/specs/snapshots";

export type SpecRevalidationProps = {
  initialSnapshot: SpecSnapshot;
  /** When the initial snapshot was cached; defaults to mount time. */
  cachedAt?: string;
  organizationId?: string;
  /** Injectable for tests; defaults to the backend snapshot endpoint. */
  fetchSnapshot?: (signal: AbortSignal) => Promise<unknown>;
  now?: () => number;
};

async function fetchSnapshotFromApi(signal: AbortSignal): Promise<unknown> {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
  const client = new ApiClient({
    baseUrl,
    fetcher: (input, init) => fetch(input, { ...init, signal }),
  });
  return client.get<unknown>("/v1/specs/snapshot");
}

function isUnauthorized(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.problem.status === 401 || error.problem.status === 403)
  );
}

export function SpecRevalidation({
  initialSnapshot,
  cachedAt,
  organizationId,
  fetchSnapshot = fetchSnapshotFromApi,
  now = Date.now,
}: SpecRevalidationProps) {
  const [cached, setCached] = useState<CachedSpecSnapshot | null>(() => ({
    snapshot: initialSnapshot,
    cachedAt: cachedAt ?? new Date(now()).toISOString(),
    organizationId,
  }));
  const [state, setState] = useState<RevalidationState>("current");
  const onlineRef = useRef(true);
  const generationRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const cachedRef = useRef(cached);
  cachedRef.current = cached;

  const revalidate = useCallback(async () => {
    const current = cachedRef.current;
    if (!current) return;
    const generation = ++generationRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState("revalidating");
    try {
      const fetched = await fetchSnapshot(controller.signal);
      if (generation !== generationRef.current) return; // superseded/unmounted
      const result = reconcileCachedSpecs({
        cached: current,
        fetched,
        organizationId,
        now: now(),
      });
      if (result.outcome === "discarded-tenant") {
        setCached(null);
        setState("unauthorized");
        return;
      }
      setCached(result.cached);
      setState(
        result.outcome === "updated"
          ? "updated"
          : result.outcome === "unchanged"
            ? "unchanged"
            : "error",
      );
    } catch (error) {
      if (generation !== generationRef.current || controller.signal.aborted) {
        return;
      }
      if (isUnauthorized(error)) {
        // Never retain cached tenant data after access is refused.
        setCached(null);
        setState("unauthorized");
      } else {
        setState("error");
      }
    }
  }, [fetchSnapshot, now, organizationId]);

  // Discard the previous organization's cache before showing anything.
  const previousOrgRef = useRef(organizationId);
  useEffect(() => {
    if (previousOrgRef.current === organizationId) return;
    previousOrgRef.current = organizationId;
    generationRef.current += 1;
    abortRef.current?.abort();
    setCached(null);
    setState("unauthorized");
  }, [organizationId]);

  useEffect(() => {
    onlineRef.current = navigator.onLine;
    if (!navigator.onLine) {
      setState("offline");
    } else if (
      cachedRef.current &&
      isSpecCacheStale(cachedRef.current.cachedAt, now())
    ) {
      void revalidate();
    }

    const onOffline = () => {
      onlineRef.current = false;
      generationRef.current += 1;
      abortRef.current?.abort();
      setState("offline");
    };
    const onOnline = () => {
      const wasOnline = onlineRef.current;
      onlineRef.current = true;
      const current = cachedRef.current;
      if (
        current &&
        shouldRevalidateSpecs({
          wasOnline,
          isOnline: true,
          cachedAt: current.cachedAt,
          now: now(),
        })
      ) {
        void revalidate();
      } else if (current) {
        setState("current");
      }
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      generationRef.current += 1;
      abortRef.current?.abort();
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
    // Mount-only wiring; revalidate identity changes are handled via refs.
  }, []);

  const messages: Record<RevalidationState, string> = {
    current: cached
      ? `Specification snapshot cached at ${cached.cachedAt}.`
      : "Specification snapshot unavailable.",
    offline: cached
      ? `You are offline. Showing the cached specification snapshot from ${cached.cachedAt}; it will be revalidated when connectivity returns.`
      : "You are offline and no specification snapshot is cached.",
    revalidating: "Revalidating the cached specification snapshot…",
    updated: "Specification snapshot updated after reconnecting.",
    unchanged: "Specification snapshot revalidated; it is unchanged.",
    error: cached
      ? `The specification snapshot could not be revalidated. Showing the cached snapshot from ${cached.cachedAt}.`
      : "The specification snapshot could not be revalidated.",
    unauthorized:
      "You do not have permission to view this specification snapshot.",
  };

  return (
    <div className="space-y-4">
      <RevalidationNotice
        state={state}
        message={messages[state]}
        action={
          cached && state !== "revalidating" && state !== "offline" ? (
            <button
              type="button"
              onClick={() => void revalidate()}
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Revalidate now
            </button>
          ) : undefined
        }
      />
      {cached && (
        <div className="grid gap-3 md:grid-cols-4">
          {(
            [
              ["Version", cached.snapshot.semanticVersion],
              ["Upstream", cached.snapshot.upstreamCommit],
              ["Content hash", cached.snapshot.contentHash],
              ["Rule pack", cached.snapshot.rulePack],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-line bg-surface p-4"
            >
              <p className="text-xs text-muted">{label}</p>
              <p className="mt-2 break-all font-semibold">{value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
