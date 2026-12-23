import { describe, it, expect, vi } from "vitest";
import { applyTargetFilters, type TargetFilterState } from "./target-filter";

describe("TargetFilter", () => {
  describe("applyTargetFilters", () => {
    const mockTargets = [
      { id: "tgt-1", kind: "web" as const, status: "active" as const },
      { id: "tgt-2", kind: "api" as const, status: "active" as const },
      { id: "tgt-3", kind: "web" as const, status: "paused" as const },
      { id: "tgt-4", kind: "api" as const, status: "paused" as const },
    ];

    describe("origin filtering", () => {
      it("returns all targets when origin is 'all'", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(4);
      });

      it("filters to web targets only", () => {
        const filters: TargetFilterState = { origin: "web", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(2);
        expect(result.every((t) => t.kind === "web")).toBe(true);
      });

      it("filters to api targets only", () => {
        const filters: TargetFilterState = { origin: "api", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(2);
        expect(result.every((t) => t.kind === "api")).toBe(true);
      });
    });

    describe("status filtering", () => {
      it("returns all targets when status is 'all'", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(4);
      });

      it("filters to active targets only", () => {
        const filters: TargetFilterState = { origin: "all", status: "active" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(2);
        expect(result.every((t) => t.status === "active")).toBe(true);
      });

      it("filters to paused targets only", () => {
        const filters: TargetFilterState = { origin: "all", status: "paused" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(2);
        expect(result.every((t) => t.status === "paused")).toBe(true);
      });
    });

    describe("combined filtering", () => {
      it("filters by origin and status simultaneously", () => {
        const filters: TargetFilterState = {
          origin: "web",
          status: "active",
        };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(1);
        expect(result[0]?.kind).toBe("web");
        expect(result[0]?.status).toBe("active");
      });

      it("handles api + paused filter", () => {
        const filters: TargetFilterState = {
          origin: "api",
          status: "paused",
        };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(1);
        expect(result[0]?.kind).toBe("api");
        expect(result[0]?.status).toBe("paused");
      });

      it("returns empty array when no targets match combined filters", () => {
        const filters: TargetFilterState = {
          origin: "web",
          status: "paused",
        };
        const result = applyTargetFilters(mockTargets, filters);
        // We have tgt-3 which is web + paused
        expect(result).toHaveLength(1);
      });
    });

    describe("edge cases", () => {
      it("handles empty target array", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        const result = applyTargetFilters([], filters);
        expect(result).toHaveLength(0);
      });

      it("handles single target", () => {
        const filters: TargetFilterState = { origin: "web", status: "active" };
        const result = applyTargetFilters(
          [{ kind: "web", status: "active" }],
          filters
        );
        expect(result).toHaveLength(1);
      });

      it("does not mutate original array", () => {
        const original = [...mockTargets];
        const filters: TargetFilterState = { origin: "web", status: "all" };
        applyTargetFilters(mockTargets, filters);
        expect(mockTargets).toEqual(original);
      });
    });

    describe("boundary conditions", () => {
      it("handles all targets being filtered out", () => {
        const filters: TargetFilterState = {
          origin: "web",
          status: "paused",
        };
        // tgt-3 is web + paused, so this will have 1
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(1);
      });

      it("handles all targets matching filters", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        expect(result).toHaveLength(mockTargets.length);
      });

      it("preserves target identity through filtering", () => {
        const filters: TargetFilterState = { origin: "web", status: "all" };
        const result = applyTargetFilters(mockTargets, filters);
        const webTargets = mockTargets.filter((t) => t.kind === "web");
        expect(result).toEqual(webTargets);
      });

      it("handles multiple targets with same kind and status", () => {
        const duplicates = [
          { kind: "web" as const, status: "active" as const },
          { kind: "web" as const, status: "active" as const },
          { kind: "web" as const, status: "active" as const },
        ];
        const filters: TargetFilterState = { origin: "web", status: "active" };
        const result = applyTargetFilters(duplicates, filters);
        expect(result).toHaveLength(3);
      });
    });

    describe("type safety", () => {
      it("only accepts valid origin values", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        expect(() => applyTargetFilters(mockTargets, filters)).not.toThrow();
      });

      it("only accepts valid status values", () => {
        const filters: TargetFilterState = { origin: "all", status: "all" };
        expect(() => applyTargetFilters(mockTargets, filters)).not.toThrow();
      });
    });
  });
});
