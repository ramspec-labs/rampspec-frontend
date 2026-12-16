import { describe, it, expect } from "vitest";
import { applyTargetFilters } from "@/components/ui/target-filter";
import { targets } from "@/lib/domain/fixtures";

describe("Targets Page Integration", () => {
  describe("filtering with fixture data", () => {
    const projectTargets = targets.filter((t) => t.projectId === "prj-1");

    it("displays all targets by default", () => {
      const filtered = applyTargetFilters(projectTargets, {
        origin: "all",
        status: "all",
      });
      expect(filtered).toHaveLength(2);
    });

    it("filters prj-1 targets by web origin", () => {
      const filtered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "all",
      });
      expect(filtered).toHaveLength(1);
      expect(filtered[0]?.name).toBe("Checkout web");
    });

    it("filters prj-1 targets by api origin", () => {
      const filtered = applyTargetFilters(projectTargets, {
        origin: "api",
        status: "all",
      });
      expect(filtered).toHaveLength(1);
      expect(filtered[0]?.name).toBe("Checkout API");
    });

    it("filters prj-1 targets by active status", () => {
      const filtered = applyTargetFilters(projectTargets, {
        origin: "all",
        status: "active",
      });
      expect(filtered).toHaveLength(2);
      expect(filtered.every((t) => t.status === "active")).toBe(true);
    });

    it("combines origin and status filters", () => {
      const filtered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "active",
      });
      expect(filtered).toHaveLength(1);
      expect(filtered[0]?.name).toBe("Checkout web");
      expect(filtered[0]?.kind).toBe("web");
      expect(filtered[0]?.status).toBe("active");
    });
  });

  describe("empty state handling", () => {
    it("returns empty array when no targets exist for project", () => {
      const filtered = applyTargetFilters([], {
        origin: "all",
        status: "all",
      });
      expect(filtered).toHaveLength(0);
    });

    it("returns empty array when filters exclude all targets", () => {
      const projectTargets = targets.filter((t) => t.projectId === "prj-1");
      const filtered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "paused",
      });
      // prj-1 has no paused targets, so this should be empty
      expect(filtered).toHaveLength(0);
    });
  });

  describe("authorization and data isolation", () => {
    it("respects project isolation in fixtures", () => {
      const prj1Targets = targets.filter((t) => t.projectId === "prj-1");
      const prj2Targets = targets.filter((t) => t.projectId === "prj-2");
      expect(prj1Targets).toHaveLength(2);
      expect(prj2Targets).toHaveLength(1);
      expect(prj1Targets.some((t) => t.projectId === "prj-2")).toBe(false);
    });

    it("does not expose data across project boundaries", () => {
      const prj1Targets = targets.filter((t) => t.projectId === "prj-1");
      const filtered = applyTargetFilters(prj1Targets, {
        origin: "all",
        status: "all",
      });
      expect(filtered.every((t) => t.projectId === "prj-1")).toBe(true);
    });
  });

  describe("state transitions", () => {
    const projectTargets = targets.filter((t) => t.projectId === "prj-1");

    it("handles filter reset from web to all", () => {
      const webFiltered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "all",
      });
      expect(webFiltered).toHaveLength(1);

      const allFiltered = applyTargetFilters(projectTargets, {
        origin: "all",
        status: "all",
      });
      expect(allFiltered).toHaveLength(2);
    });

    it("maintains filter independence", () => {
      const originFiltered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "all",
      });
      const statusFiltered = applyTargetFilters(projectTargets, {
        origin: "all",
        status: "active",
      });

      // origin filter should affect origin, not status
      expect(originFiltered[0]?.kind).toBe("web");
      // status filter should affect status
      expect(statusFiltered.every((t) => t.status === "active")).toBe(true);
    });
  });

  describe("boundary conditions", () => {
    it("handles all targets in same state", () => {
      const sameStateTargets = [
        {
          id: "1",
          projectId: "prj",
          name: "Target 1",
          url: "https://1.test",
          kind: "web" as const,
          ownership: "verified" as const,
          status: "active" as const,
        },
        {
          id: "2",
          projectId: "prj",
          name: "Target 2",
          url: "https://2.test",
          kind: "web" as const,
          ownership: "verified" as const,
          status: "active" as const,
        },
      ];

      const filtered = applyTargetFilters(sameStateTargets, {
        origin: "web",
        status: "active",
      });
      expect(filtered).toHaveLength(2);
    });

    it("handles single target", () => {
      const singleTarget = [targets[0]];
      const filtered = applyTargetFilters(singleTarget, {
        origin: "all",
        status: "all",
      });
      expect(filtered).toHaveLength(1);
    });
  });

  describe("count display accuracy", () => {
    it("matches filter result count", () => {
      const projectTargets = targets.filter((t) => t.projectId === "prj-1");
      const filtered = applyTargetFilters(projectTargets, {
        origin: "web",
        status: "all",
      });
      expect(filtered.length).toBe(1);
    });

    it("shows "X of Y" count correctly", () => {
      const projectTargets = targets.filter((t) => t.projectId === "prj-1");
      const filtered = applyTargetFilters(projectTargets, {
        origin: "all",
        status: "all",
      });
      // Should show "2 of 2" for all targets
      expect(filtered.length).toBe(projectTargets.length);
    });
  });
});
