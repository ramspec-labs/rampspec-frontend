import { describe, expect, it } from "vitest";
import { recoveryLinksFor, safeCorrelationId } from "./recovery";

const allReads = ["projects:read", "runs:read", "reports:read"] as const;

describe("recoveryLinksFor", () => {
  it("links unknown runs, reports, and projects to their nearest collection", () => {
    expect(recoveryLinksFor("/runs/RUN-9999", [...allReads])).toEqual([
      { href: "/runs", label: "Go to runs" },
      { href: "/status", label: "Check service status" },
    ]);
    expect(
      recoveryLinksFor("/reports/REP-9999/findings/f-999", [...allReads])[0],
    ).toEqual({ href: "/reports", label: "Go to reports" });
    expect(
      recoveryLinksFor("/projects/prj-999/targets", [...allReads])[0],
    ).toEqual({ href: "/projects", label: "Go to projects" });
  });

  it("falls back to the overview when the capability is missing or unknown", () => {
    expect(recoveryLinksFor("/reports/REP-9999", ["runs:read"])[0].href).toBe("/");
    expect(recoveryLinksFor("/reports/REP-9999", [])[0].href).toBe("/");
    expect(recoveryLinksFor("/reports/REP-9999", null)[0].href).toBe("/");
  });

  it("never derives hrefs from hostile or malformed routes", () => {
    for (const pathname of [
      "//evil.example/reports",
      "https://evil.example/reports",
      "/\\evil.example",
      "/reports?next=https://evil.example",
      "",
      null,
      undefined,
      `/${"a".repeat(600)}`,
    ]) {
      const links = recoveryLinksFor(pathname, [...allReads]);
      for (const link of links) {
        expect(link.href.startsWith("/")).toBe(true);
        expect(link.href.startsWith("//")).toBe(false);
        expect(link.href).not.toContain("evil");
      }
    }
    // A query string cannot smuggle a different collection either.
    expect(recoveryLinksFor("/unknown?x=/reports", [...allReads])[0].href).toBe("/");
  });

  it("handles boundary pathnames", () => {
    expect(recoveryLinksFor("/", [...allReads])[0].href).toBe("/");
    expect(recoveryLinksFor("/REPORTS/REP-1", [...allReads])[0].href).toBe(
      "/reports",
    );
    expect(recoveryLinksFor("/reports", [...allReads])[0].href).toBe("/reports");
  });
});

describe("safeCorrelationId", () => {
  it("preserves bounded opaque identifiers", () => {
    expect(safeCorrelationId("abc123")).toBe("abc123");
    expect(safeCorrelationId("req_2026-12.17")).toBe("req_2026-12.17");
    expect(safeCorrelationId("a".repeat(64))).toBe("a".repeat(64));
  });

  it("redacts route data, markup, and over-long values", () => {
    expect(safeCorrelationId("/reports/REP-1")).toBeNull();
    expect(safeCorrelationId("id with spaces")).toBeNull();
    expect(safeCorrelationId("<script>")).toBeNull();
    expect(safeCorrelationId("-leading-dash")).toBeNull();
    expect(safeCorrelationId("a".repeat(65))).toBeNull();
    expect(safeCorrelationId("")).toBeNull();
    expect(safeCorrelationId(null)).toBeNull();
    expect(safeCorrelationId(undefined)).toBeNull();
  });
});
