import { describe, expect, it } from "vitest";
import {
  findingAnchorId,
  findingHref,
  findingSummaryHref,
  isSafeResourceId,
} from "./finding-links";

describe("finding deep links", () => {
  it("builds a stable direct link and summary anchor", () => {
    expect(findingHref("REP-2041", "f-101")).toBe(
      "/reports/REP-2041/findings/f-101",
    );
    expect(findingAnchorId("f-101")).toBe("finding-f-101");
    expect(findingSummaryHref("REP-2041", "f-101")).toBe(
      "/reports/REP-2041#finding-f-101",
    );
  });

  it("rejects malformed, escaping, and unauthorized-style identifiers", () => {
    for (const id of [
      "",
      "../f-101",
      "f/101",
      "f 101",
      "f?next=https://evil.example",
      "f#fragment",
      "-leading",
      "..",
      "a..b",
    ]) {
      expect(isSafeResourceId(id)).toBe(false);
      expect(findingHref("REP-2041", id)).toBeNull();
      expect(findingHref(id, "f-101")).toBeNull();
      expect(findingAnchorId(id)).toBeNull();
      expect(findingSummaryHref("REP-2041", id)).toBeNull();
    }
  });

  it("enforces the identifier length boundary", () => {
    expect(isSafeResourceId("a".repeat(128))).toBe(true);
    expect(isSafeResourceId("a".repeat(129))).toBe(false);
    expect(findingHref("REP-2041", "a".repeat(129))).toBeNull();
  });
});
