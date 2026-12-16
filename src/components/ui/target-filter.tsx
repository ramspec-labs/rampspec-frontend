import { cn } from "@/lib/utils";
import { Button } from "./button";

export type OriginFilter = "all" | "web" | "api";
export type StatusFilter = "all" | "active" | "paused";

export interface TargetFilterState {
  origin: OriginFilter;
  status: StatusFilter;
}

interface TargetFilterProps {
  value: TargetFilterState;
  onChange: (state: TargetFilterState) => void;
  disabled?: boolean;
}

export function TargetFilter({ value, onChange, disabled }: TargetFilterProps) {
  const handleOriginChange = (origin: OriginFilter) => {
    onChange({ ...value, origin });
  };

  const handleStatusChange = (status: StatusFilter) => {
    onChange({ ...value, status });
  };

  const originOptions: Array<{ value: OriginFilter; label: string }> = [
    { value: "all", label: "All origins" },
    { value: "web", label: "Web" },
    { value: "api", label: "API" },
  ];

  const statusOptions: Array<{ value: StatusFilter; label: string }> = [
    { value: "all", label: "All statuses" },
    { value: "active", label: "Active" },
    { value: "paused", label: "Paused" },
  ];

  return (
    <div className="flex flex-wrap gap-3">
      <fieldset disabled={disabled} className="flex items-center gap-2">
        <legend className="sr-only">Filter by origin</legend>
        <label htmlFor="origin-filter" className="text-sm font-medium text-muted">
          Origin:
        </label>
        <select
          id="origin-filter"
          value={value.origin}
          onChange={(e) => handleOriginChange(e.target.value as OriginFilter)}
          className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent"
          aria-label="Filter targets by origin"
        >
          {originOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </fieldset>

      <fieldset disabled={disabled} className="flex items-center gap-2">
        <legend className="sr-only">Filter by status</legend>
        <label htmlFor="status-filter" className="text-sm font-medium text-muted">
          Status:
        </label>
        <select
          id="status-filter"
          value={value.status}
          onChange={(e) => handleStatusChange(e.target.value as StatusFilter)}
          className="rounded-md border border-line bg-surface px-3 py-2 text-sm font-medium text-ink hover:bg-canvas focus:outline-none focus:ring-2 focus:ring-accent"
          aria-label="Filter targets by status"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </fieldset>
    </div>
  );
}

export function applyTargetFilters(
  targets: Array<{ kind: "web" | "api"; status: "active" | "paused" }>,
  filters: TargetFilterState,
): Array<{ kind: "web" | "api"; status: "active" | "paused" }> {
  return targets.filter((target) => {
    if (filters.origin !== "all" && target.kind !== filters.origin) {
      return false;
    }
    if (filters.status !== "all" && target.status !== filters.status) {
      return false;
    }
    return true;
  });
}
