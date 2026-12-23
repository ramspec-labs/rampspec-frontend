import { expect, it, describe } from "vitest";
import {
  validateScenarioSource,
  parseDiagnostics,
  mapDiagnosticsToFields,
  type Diagnostic,
} from "./validate";

describe("validateScenarioSource", () => {
  it("rejects executable scenario content", () =>
    expect(validateScenarioSource("name: x\nsteps:\n command: eval(1)").valid).toBe(false));

  it("accepts valid scenario", () => {
    const result = validateScenarioSource("name: test\nsteps:");
    expect(result.valid).toBe(true);
    expect(result.errors.length).toBe(0);
  });
});

describe("parseDiagnostics", () => {
  it("parses valid diagnostic objects", () => {
    const response = [
      {
        code: "E001",
        message: "Invalid field",
        path: "steps[0].action",
        severity: "error" as const,
      },
    ];
    const result = parseDiagnostics(response);
    expect(result).toHaveLength(1);
    expect(result[0].code).toBe("E001");
    expect(result[0].message).toBe("Invalid field");
  });

  it("rejects non-array input", () => {
    const result = parseDiagnostics({ code: "E001" });
    expect(result).toHaveLength(0);
  });

  it("filters malformed entries", () => {
    const response = [
      { code: "E001", message: "Valid" },
      { code: "", message: "No code" },
      { message: "No code field" },
      null,
      "not-an-object",
      { code: "E002", message: "Also valid" },
    ];
    const result = parseDiagnostics(response);
    expect(result).toHaveLength(2);
    expect(result[0].code).toBe("E001");
    expect(result[1].code).toBe("E002");
  });

  it("caps diagnostics at MAX_DIAGNOSTICS", () => {
    const response = Array.from({ length: 150 }, (_, i) => ({
      code: `E${i}`,
      message: `Error ${i}`,
      severity: "error" as const,
    }));
    const result = parseDiagnostics(response);
    expect(result.length).toBeLessThanOrEqual(100);
  });

  it("truncates long messages", () => {
    const longMessage = "x".repeat(1000);
    const response = [{ code: "E001", message: longMessage, severity: "error" as const }];
    const result = parseDiagnostics(response);
    expect(result[0].message.length).toBeLessThanOrEqual(500);
  });

  it("validates severity values", () => {
    const response = [
      { code: "E001", message: "Error", severity: "error" as const },
      { code: "W001", message: "Warning", severity: "warning" as const },
      { code: "I001", message: "Info", severity: "info" as const },
      { code: "X001", message: "Invalid", severity: "invalid" as unknown as "error" },
    ];
    const result = parseDiagnostics(response);
    expect(result[0].severity).toBe("error");
    expect(result[1].severity).toBe("warning");
    expect(result[2].severity).toBe("info");
    expect(result[3].severity).toBe("error"); // Invalid defaults to error
  });

  it("preserves optional fields", () => {
    const response = [
      {
        code: "E001",
        message: "Step error",
        path: "steps[0].action",
        severity: "error" as const,
        stepId: "step-1",
        stepIndex: 0,
      },
    ];
    const result = parseDiagnostics(response);
    expect(result[0].path).toBe("steps[0].action");
    expect(result[0].stepId).toBe("step-1");
    expect(result[0].stepIndex).toBe(0);
  });
});

describe("mapDiagnosticsToFields", () => {
  it("maps diagnostics by stepId", () => {
    const diagnostics: Diagnostic[] = [
      { code: "E001", message: "Error 1", severity: "error", stepId: "step-1" },
      { code: "E002", message: "Error 2", severity: "error", stepId: "step-1" },
    ];
    const map = mapDiagnosticsToFields(diagnostics);
    expect(map.has("step-step-1")).toBe(true);
    expect(map.get("step-step-1")).toHaveLength(2);
  });

  it("maps diagnostics by stepIndex", () => {
    const diagnostics: Diagnostic[] = [
      { code: "E001", message: "Error", severity: "error", stepIndex: 0 },
    ];
    const map = mapDiagnosticsToFields(diagnostics);
    expect(map.has("step-0")).toBe(true);
  });

  it("maps diagnostics by path", () => {
    const diagnostics: Diagnostic[] = [
      { code: "E001", message: "Error", severity: "error", path: "steps[0].action" },
    ];
    const map = mapDiagnosticsToFields(diagnostics);
    expect(map.has("steps-0-action")).toBe(true);
  });

  it("groups unmappable diagnostics under 'other'", () => {
    const diagnostics: Diagnostic[] = [
      { code: "E001", message: "Error with no location", severity: "error" },
    ];
    const map = mapDiagnosticsToFields(diagnostics);
    expect(map.has("other")).toBe(true);
    expect(map.get("other")).toHaveLength(1);
  });

  it("prioritizes stepId over stepIndex", () => {
    const diagnostics: Diagnostic[] = [
      {
        code: "E001",
        message: "Error",
        severity: "error",
        stepId: "step-1",
        stepIndex: 999,
      },
    ];
    const map = mapDiagnosticsToFields(diagnostics);
    expect(map.has("step-step-1")).toBe(true);
    expect(map.has("step-999")).toBe(false);
  });
});
