import { describe, expect, it } from "vitest";
import { evidenceSearchErrorMessage, validateEvidenceQuery } from "./query";

const HEX = "9b4c".repeat(16);
const CONTRACT = "C" + "A".repeat(55);

describe("validateEvidenceQuery", () => {
  it.each([
    ["REP-2041", { valid: true, kind: "report", value: "REP-2041" }],
    [" rep-0001 ", { valid: true, kind: "report", value: "REP-0001" }],
    [`sha256:${HEX}`, { valid: true, kind: "hash", value: `sha256:${HEX}` }],
    [HEX.toUpperCase(), { valid: true, kind: "hash", value: `sha256:${HEX}` }],
    [`SHA256:${HEX.toUpperCase()}`, { valid: true, kind: "hash", value: `sha256:${HEX}` }],
    [CONTRACT, { valid: true, kind: "contract", value: CONTRACT }],
    ["C" + "2".repeat(55), { valid: true, kind: "contract", value: "C" + "2".repeat(55) }],
  ])("accepts recognized format %s", (input, expected) => {
    expect(validateEvidenceQuery(input)).toEqual(expected);
  });

  it.each([
    "",
    "   ",
    "REP-",
    "REP-123",
    "REP-12345678901",
    "REP_2041",
    "REP-2041 extra",
    "sha256:9b4",
    `sha256:${HEX.slice(1)}`,
    `sha256:${HEX}0`,
    `sha256:${"g".repeat(64)}`,
    HEX.slice(1),
    "C" + "A".repeat(54),
    "C" + "A".repeat(56),
    "C" + "1".repeat(55),
    "C" + "8".repeat(55),
    "c" + "a".repeat(55),
    "hello world",
    "../REP-2041",
    "REP-2041?mode=public",
    "x".repeat(129),
  ])("rejects malformed or ambiguous input %j", (input) => {
    const result = validateEvidenceQuery(input);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error.length).toBeGreaterThan(0);
  });

  it("gives distinct messages for each attempted format", () => {
    const messages = ["", "REP-12", "sha256:abc", "C" + "1".repeat(55), "???"].map((input) => {
      const result = validateEvidenceQuery(input);
      return result.valid ? "" : result.error;
    });
    expect(new Set(messages).size).toBe(messages.length);
    expect(messages[1]).toContain("report ID");
    expect(messages[2]).toContain("hash");
    expect(messages[3]).toContain("contract identifier");
  });
});

describe("evidenceSearchErrorMessage", () => {
  it.each([
    [400, "malformed"],
    [422, "malformed"],
    [401, "do not have access"],
    [403, "do not have access"],
    [404, "No evidence matches"],
    [429, "Too many"],
    [500, "unavailable"],
    [503, "unavailable"],
  ])("maps status %s to a distinct message", (status, fragment) => {
    expect(evidenceSearchErrorMessage({ status })).toContain(fragment);
  });

  it("never surfaces raw error detail", () => {
    const message = evidenceSearchErrorMessage(
      Object.assign(new Error("secret tenant detail"), { status: 403 }),
    );
    expect(message).not.toContain("secret");
    expect(evidenceSearchErrorMessage(new Error("socket detail"))).not.toContain("socket");
    expect(evidenceSearchErrorMessage(undefined)).toContain("could not be completed");
  });
});
