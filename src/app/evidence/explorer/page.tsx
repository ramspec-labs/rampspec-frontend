"use client";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui/status-badge";
import { validateEvidenceQuery } from "@/lib/evidence/query";

const evidence = [
  { id: "REP-2041", hash: "sha256:9b4...", mode: "public", status: "verified" },
  { id: "REP-2038", hash: "sha256:81a...", mode: "partner", status: "superseded" },
  { id: "REP-2022", hash: "sha256:11c...", mode: "private", status: "revoked" },
];

export default function EvidenceExplorerPage() {
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState<string | null>(null);
  const results =
    searched === null
      ? evidence
      : evidence.filter((item) => item.id === searched || item.hash === searched);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    // Malformed input is rejected here, before any navigation or request.
    const result = validateEvidenceQuery(query);
    if (!result.valid) {
      setError(result.error);
      setSearched(null);
      return;
    }
    setError(null);
    setSearched(result.value);
  }

  return (
    <AppShell
      title="Evidence explorer"
      description="Locate signed evidence by report, hash, target commitment, or suite hash."
    >
      <form
        onSubmit={onSearch}
        noValidate
        className="flex flex-wrap gap-2 rounded-lg border border-line bg-surface p-4 shadow-panel"
      >
        <input
          aria-label="Evidence search"
          aria-invalid={error !== null}
          aria-describedby={error ? "evidence-search-error" : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setError(null);
          }}
          placeholder="Report ID, sha256 hash, or contract identifier"
          className="min-w-64 flex-1 rounded-md border border-line px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          Search
        </button>
        {error && (
          <p id="evidence-search-error" role="alert" className="w-full text-sm text-red-700">
            {error}
          </p>
        )}
      </form>
      {searched !== null && (
        <p role="status" aria-live="polite" className="mt-4 text-sm text-muted">
          {results.length === 0
            ? `No evidence matches ${searched}.`
            : `${results.length} evidence ${results.length === 1 ? "record" : "records"} matching ${searched}.`}
        </p>
      )}
      <div className="mt-5 space-y-3">
        {results.map((item) => (
          <article
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-5 shadow-panel"
          >
            <div>
              <h2 className="font-semibold">{item.id}</h2>
              <p className="mt-1 font-mono text-xs text-muted">{item.hash}</p>
            </div>
            <span className="capitalize text-sm text-muted">{item.mode} evidence</span>
            <StatusBadge
              status={
                item.status === "verified"
                  ? "success"
                  : item.status === "superseded"
                    ? "warning"
                    : "danger"
              }
            >
              {item.status}
            </StatusBadge>
          </article>
        ))}
      </div>
    </AppShell>
  );
}
