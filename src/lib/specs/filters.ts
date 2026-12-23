import type { SnapshotRequirement } from "./snapshots";

export type SpecsFilterState = {
  state: SnapshotRequirement["state"][];
  maturity: SnapshotRequirement["maturity"][];
  coverage: SnapshotRequirement["coverage"][];
};

const VALID_STATES: Set<SnapshotRequirement["state"]> = new Set(["added", "changed", "deprecated", "removed", "unchanged"]);
const VALID_MATURITIES: Set<SnapshotRequirement["maturity"]> = new Set(["draft", "fcp", "stable"]);
const VALID_COVERAGES: Set<SnapshotRequirement["coverage"]> = new Set(["covered", "partial", "missing"]);

export function parseSpecsFilterParams(params: Record<string, string | string[] | undefined>): SpecsFilterState {
  const filters: SpecsFilterState = { state: [], maturity: [], coverage: [] };

  const stateParam = params.state;
  if (stateParam) {
    const states = Array.isArray(stateParam) ? stateParam : [stateParam];
    filters.state = states.flatMap((s) => s.split(",")).filter((s): s is SnapshotRequirement["state"] => VALID_STATES.has(s as any));
  }

  const maturityParam = params.maturity;
  if (maturityParam) {
    const maturities = Array.isArray(maturityParam) ? maturityParam : [maturityParam];
    filters.maturity = maturities.flatMap((m) => m.split(",")).filter((m): m is SnapshotRequirement["maturity"] => VALID_MATURITIES.has(m as any));
  }

  const coverageParam = params.coverage;
  if (coverageParam) {
    const coverages = Array.isArray(coverageParam) ? coverageParam : [coverageParam];
    filters.coverage = coverages.flatMap((c) => c.split(",")).filter((c): c is SnapshotRequirement["coverage"] => VALID_COVERAGES.has(c as any));
  }

  return filters;
}

export function buildSpecsFilterParams(filters: SpecsFilterState): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.state.length > 0) params.state = filters.state.join(",");
  if (filters.maturity.length > 0) params.maturity = filters.maturity.join(",");
  if (filters.coverage.length > 0) params.coverage = filters.coverage.join(",");
  return params;
}

export function filterRequirements(requirements: SnapshotRequirement[], filters: SpecsFilterState): SnapshotRequirement[] {
  return requirements.filter((req) => {
    if (filters.state.length > 0 && !filters.state.includes(req.state)) return false;
    if (filters.maturity.length > 0 && !filters.maturity.includes(req.maturity)) return false;
    if (filters.coverage.length > 0 && !filters.coverage.includes(req.coverage)) return false;
    return true;
  });
}

export function mergeSpecsFilters(currentFilters: SpecsFilterState, updates: Partial<SpecsFilterState>): SpecsFilterState {
  return {
    state: updates.state !== undefined ? updates.state : currentFilters.state,
    maturity: updates.maturity !== undefined ? updates.maturity : currentFilters.maturity,
    coverage: updates.coverage !== undefined ? updates.coverage : currentFilters.coverage,
  };
}
