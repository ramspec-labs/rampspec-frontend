import { describe, it, expect } from "vitest";
import { parseSpecsFilterParams, buildSpecsFilterParams, filterRequirements } from "@/lib/specs/filters";
import type { SnapshotRequirement } from "@/lib/specs/snapshots";

const mockRequirements: SnapshotRequirement[] = [
  { id: "SEP-01", title: "Test", state: "added", maturity: "stable", coverage: "covered" },
  { id: "SEP-02", title: "Test", state: "changed", maturity: "draft", coverage: "partial" },
];

describe("parseSpecsFilterParams", () => {
  it("parses filter params", () => {
    const result = parseSpecsFilterParams({ state: "added" });
    expect(result.state).toEqual(["added"]);
  });

  it("ignores invalid values", () => {
    const result = parseSpecsFilterParams({ state: "added,invalid" });
    expect(result.state).toEqual(["added"]);
  });
});

describe("buildSpecsFilterParams", () => {
  it("builds filter params", () => {
    const result = buildSpecsFilterParams({ state: ["added"], maturity: [], coverage: [] });
    expect(result).toEqual({ state: "added" });
  });
});

describe("filterRequirements", () => {
  it("filters by state", () => {
    const result = filterRequirements(mockRequirements, { state: ["added"], maturity: [], coverage: [] });
    expect(result).toHaveLength(1);
  });

  it("returns all when no filters", () => {
    const result = filterRequirements(mockRequirements, { state: [], maturity: [], coverage: [] });
    expect(result).toHaveLength(2);
  });
});
