import { describe, expect, it } from "vitest";
import { can } from "./capabilities";

describe("capabilities", () => {
  it("allows operators to run suites", () => expect(can(["operator"], "runs:create")).toBe(true));

  it("keeps settings restricted", () => expect(can(["viewer"], "settings:write")).toBe(false));

  describe("settings:write capability", () => {
    it("grants settings:write to owner", () => {
      expect(can(["owner"], "settings:write")).toBe(true);
    });

    it("grants settings:write to admin", () => {
      expect(can(["admin"], "settings:write")).toBe(true);
    });

    it("denies settings:write to operator", () => {
      expect(can(["operator"], "settings:write")).toBe(false);
    });

    it("denies settings:write to viewer", () => {
      expect(can(["viewer"], "settings:write")).toBe(false);
    });

    it("grants settings:write with multiple roles including owner", () => {
      expect(can(["operator", "owner"], "settings:write")).toBe(true);
    });

    it("denies settings:write with multiple non-privileged roles", () => {
      expect(can(["operator", "viewer"], "settings:write")).toBe(false);
    });

    it("denies settings:write with empty roles", () => {
      expect(can([], "settings:write")).toBe(false);
    });
  });

  describe("other capabilities by role", () => {
    it("allows owner all capabilities", () => {
      const ownerRoles = ["owner"];
      expect(can(ownerRoles, "projects:read")).toBe(true);
      expect(can(ownerRoles, "projects:write")).toBe(true);
      expect(can(ownerRoles, "runs:create")).toBe(true);
      expect(can(ownerRoles, "runs:read")).toBe(true);
      expect(can(ownerRoles, "reports:read")).toBe(true);
      expect(can(ownerRoles, "reports:triage")).toBe(true);
      expect(can(ownerRoles, "settings:write")).toBe(true);
    });

    it("allows admin all capabilities", () => {
      const adminRoles = ["admin"];
      expect(can(adminRoles, "projects:read")).toBe(true);
      expect(can(adminRoles, "projects:write")).toBe(true);
      expect(can(adminRoles, "runs:create")).toBe(true);
      expect(can(adminRoles, "runs:read")).toBe(true);
      expect(can(adminRoles, "reports:read")).toBe(true);
      expect(can(adminRoles, "reports:triage")).toBe(true);
      expect(can(adminRoles, "settings:write")).toBe(true);
    });

    it("denies operator write capabilities", () => {
      const operatorRoles = ["operator"];
      expect(can(operatorRoles, "projects:write")).toBe(false);
      expect(can(operatorRoles, "reports:triage")).toBe(false);
      expect(can(operatorRoles, "settings:write")).toBe(false);
    });

    it("allows operator read and create capabilities", () => {
      const operatorRoles = ["operator"];
      expect(can(operatorRoles, "projects:read")).toBe(true);
      expect(can(operatorRoles, "runs:create")).toBe(true);
      expect(can(operatorRoles, "runs:read")).toBe(true);
      expect(can(operatorRoles, "reports:read")).toBe(true);
    });

    it("denies viewer write and create capabilities", () => {
      const viewerRoles = ["viewer"];
      expect(can(viewerRoles, "projects:write")).toBe(false);
      expect(can(viewerRoles, "runs:create")).toBe(false);
      expect(can(viewerRoles, "reports:triage")).toBe(false);
      expect(can(viewerRoles, "settings:write")).toBe(false);
    });

    it("allows viewer read capabilities", () => {
      const viewerRoles = ["viewer"];
      expect(can(viewerRoles, "projects:read")).toBe(true);
      expect(can(viewerRoles, "runs:read")).toBe(true);
      expect(can(viewerRoles, "reports:read")).toBe(true);
    });
  });
});
