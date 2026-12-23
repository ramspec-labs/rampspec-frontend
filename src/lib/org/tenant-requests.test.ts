import { describe, expect, it } from "vitest";
import { TenantRequestCoordinator } from "./tenant-requests";

describe("TenantRequestCoordinator", () => {
  it("binds requests to the active organization and generation", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const guard = coordinator.begin();
    expect(guard.organizationId).toBe("org-a");
    expect(guard.generation).toBe(0);
    expect(coordinator.isCurrent(guard)).toBe(true);
  });

  it("aborts in-flight requests and invalidates old guards on switch", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const oldGuard = coordinator.begin();
    expect(coordinator.switchTo("org-b")).toBe(true);
    expect(oldGuard.signal.aborted).toBe(true);
    expect(coordinator.isCurrent(oldGuard)).toBe(false);
    expect(coordinator.currentOrganizationId).toBe("org-b");
    expect(coordinator.currentGeneration).toBe(1);

    const newGuard = coordinator.begin();
    expect(newGuard.organizationId).toBe("org-b");
    expect(newGuard.signal.aborted).toBe(false);
    expect(newGuard.signal).not.toBe(oldGuard.signal);
    expect(coordinator.isCurrent(newGuard)).toBe(true);
  });

  it("treats switching to the active organization as a no-op", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const guard = coordinator.begin();
    expect(coordinator.switchTo("org-a")).toBe(false);
    expect(coordinator.switchTo("")).toBe(false);
    expect(guard.signal.aborted).toBe(false);
    expect(coordinator.currentGeneration).toBe(0);
    expect(coordinator.isCurrent(guard)).toBe(true);
  });

  it("increments the generation on every switch so ABA switches stay stale", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const original = coordinator.begin();
    coordinator.switchTo("org-b");
    coordinator.switchTo("org-a");
    expect(coordinator.currentOrganizationId).toBe("org-a");
    expect(coordinator.currentGeneration).toBe(2);
    expect(coordinator.isCurrent(original)).toBe(false);
  });

  it("drops cached responses produced for a previous tenant", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const guardA = coordinator.begin();
    expect(coordinator.remember(guardA, "deliveries", ["a"])).toBe(true);
    expect(coordinator.recall<string[]>("deliveries")).toEqual(["a"]);

    coordinator.switchTo("org-b");
    expect(coordinator.recall("deliveries")).toBeUndefined();
    // A late response for org-a is rejected even if the coordinator returns.
    expect(coordinator.remember(guardA, "deliveries", ["late-a"])).toBe(false);
    coordinator.switchTo("org-a");
    expect(coordinator.recall("deliveries")).toBeUndefined();
  });

  it("aborts every pending request on dispose", () => {
    const coordinator = new TenantRequestCoordinator("org-a");
    const guard = coordinator.begin();
    coordinator.dispose();
    expect(guard.signal.aborted).toBe(true);
    expect(coordinator.isCurrent(guard)).toBe(false);
  });
});
