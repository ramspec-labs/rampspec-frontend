import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/feedback-state";
import { reports } from "@/lib/domain/fixtures";

/**
 * Runs collection, the recovery destination for unknown run resources.
 * Lists the runs behind the canonical reports until a backend run list
 * is wired in.
 */
export default function RunsPage() {
  return (
    <AppShell
      title="Runs"
      description="Verification runs for the current organization."
    >
      {reports.length === 0 ? (
        <EmptyState
          title="No runs yet"
          description="Runs will appear here once a verification run has been submitted."
        />
      ) : (
        <section
          aria-label="Run collection"
          className="rounded-lg border border-line bg-surface shadow-panel"
        >
          <ul className="divide-y divide-line">
            {reports.map((report) => (
              <li
                key={report.runId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
              >
                <div>
                  <a
                    href={`/runs/${encodeURIComponent(report.runId)}`}
                    className="font-medium text-accent hover:underline"
                  >
                    {report.runId}
                  </a>
                  <p className="mt-1 text-xs text-muted">{report.title}</p>
                </div>
                <span className="text-sm text-muted">{report.generated}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
