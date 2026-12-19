export type ScenarioValidation = { valid: boolean; errors: string[] };
export type DiagnosticSeverity = "error" | "warning" | "info";

export interface Diagnostic {
  code: string;
  message: string;
  path?: string;
  severity: DiagnosticSeverity;
  stepId?: string;
  stepIndex?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  diagnostics?: Diagnostic[];
}

const MAX_DIAGNOSTICS = 100;
const MAX_MESSAGE_LENGTH = 500;

/**
 * Parse and validate server diagnostic responses defensively.
 * Drops or safely degrades malformed entries instead of crashing.
 */
export function parseDiagnostics(response: unknown): Diagnostic[] {
  if (!Array.isArray(response)) {
    return [];
  }

  const diagnostics: Diagnostic[] = [];

  for (let i = 0; i < Math.min(response.length, MAX_DIAGNOSTICS); i++) {
    const item = response[i];

    // Skip non-objects
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const diag = item as Record<string, unknown>;

    // Validate required fields
    const code = typeof diag.code === "string" ? diag.code : "";
    const message = typeof diag.message === "string" ? diag.message : "";

    if (!code || !message) {
      continue;
    }

    // Sanitize message length
    const sanitizedMessage = message.substring(0, MAX_MESSAGE_LENGTH);

    // Validate severity
    const severity: DiagnosticSeverity =
      diag.severity === "warning" || diag.severity === "info" ? diag.severity : "error";

    // Parse optional fields
    const path = typeof diag.path === "string" ? diag.path : undefined;
    const stepId = typeof diag.stepId === "string" ? diag.stepId : undefined;
    const stepIndex =
      typeof diag.stepIndex === "number" && diag.stepIndex >= 0 ? diag.stepIndex : undefined;

    diagnostics.push({
      code,
      message: sanitizedMessage,
      path,
      severity,
      stepId,
      stepIndex,
    });
  }

  return diagnostics;
}

/**
 * Map diagnostic paths to affected field IDs or step identifiers.
 * Returns a map keyed by target ID and grouped diagnostics.
 */
export function mapDiagnosticsToFields(
  diagnostics: Diagnostic[],
): Map<string, Diagnostic[]> {
  const map = new Map<string, Diagnostic[]>();
  const otherKey = "other";

  for (const diagnostic of diagnostics) {
    // Try to determine target from step info first
    if (diagnostic.stepId) {
      const key = `step-${diagnostic.stepId}`;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(diagnostic);
      continue;
    }

    if (diagnostic.stepIndex !== undefined) {
      const key = `step-${diagnostic.stepIndex}`;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(diagnostic);
      continue;
    }

    // Try to map path-based diagnostics
    if (diagnostic.path) {
      const fieldId = sanitizeFieldId(diagnostic.path);
      if (fieldId) {
        if (!map.has(fieldId)) {
          map.set(fieldId, []);
        }
        map.get(fieldId)!.push(diagnostic);
        continue;
      }
    }

    // Unmappable diagnostics go to "Other issues"
    if (!map.has(otherKey)) {
      map.set(otherKey, []);
    }
    map.get(otherKey)!.push(diagnostic);
  }

  return map;
}

/**
 * Sanitize a JSON pointer or dotted path to a valid HTML ID.
 * Example: "steps[2].action" -> "steps-2-action"
 */
function sanitizeFieldId(path: string): string {
  return (
    path
      .replace(/[\[\]]/g, "-") // Replace brackets with dashes
      .replace(/\./g, "-") // Replace dots with dashes
      .replace(/^-+|-+$/g, "") // Strip leading/trailing dashes
      .replace(/-+/g, "-") // Collapse multiple dashes
      .toLowerCase()
  );
}

export function validateScenarioSource(source: string): ScenarioValidation {
  const errors: string[] = [];
  if (source.length > 100_000) errors.push("Scenario exceeds the 100 KB editor limit.");
  if (/\b(eval|javascript:|shell:|command:|exec:)\b/i.test(source))
    errors.push("Executable script or shell command is not allowed.");
  if (/https?:\/\/[^\s]*\*/i.test(source)) errors.push("Unrestricted destinations are not allowed.");
  if (!/^name:\s*\S+/m.test(source)) errors.push("name is required.");
  if (!/^steps:\s*$/m.test(source)) errors.push("steps is required.");
  return { valid: errors.length === 0, errors };
}
