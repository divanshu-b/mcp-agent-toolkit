export interface JsonValidateResult { valid: boolean; errors: string[]; parsed?: unknown }

type Schema = {
  type?: string; required?: string[]; properties?: Record<string, Schema>;
  items?: Schema; enum?: unknown[]; minimum?: number; maximum?: number;
  minLength?: number; pattern?: string;
};

/** Validate a JSON string (e.g. raw LLM output) against a small JSON-Schema subset. */
export function validateJson(json: string, schema: Schema = {}): JsonValidateResult {
  let parsed: unknown;
  try {
    // LLMs love wrapping JSON in code fences; strip them before parsing.
    parsed = JSON.parse(json.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch (e) {
    return { valid: false, errors: [`Invalid JSON: ${(e as Error).message}`] };
  }
  const errors: string[] = [];
  const check = (value: unknown, s: Schema, path: string) => {
    if (s.enum && !s.enum.includes(value as never)) errors.push(`${path}: not one of ${JSON.stringify(s.enum)}`);
    const t = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    if (s.type && t !== s.type && !(s.type === "integer" && t === "number" && Number.isInteger(value)))
      errors.push(`${path}: expected ${s.type}, got ${t}`);
    if (typeof value === "number") {
      if (s.minimum !== undefined && value < s.minimum) errors.push(`${path}: ${value} < minimum ${s.minimum}`);
      if (s.maximum !== undefined && value > s.maximum) errors.push(`${path}: ${value} > maximum ${s.maximum}`);
    }
    if (typeof value === "string") {
      if (s.minLength !== undefined && value.length < s.minLength) errors.push(`${path}: shorter than minLength ${s.minLength}`);
      if (s.pattern && !new RegExp(s.pattern).test(value)) errors.push(`${path}: does not match /${s.pattern}/`);
    }
    if (t === "object" && value) {
      for (const key of s.required ?? []) if (!(key in (value as object))) errors.push(`${path}.${key}: required but missing`);
      for (const [key, sub] of Object.entries(s.properties ?? {}))
        if (key in (value as object)) check((value as Record<string, unknown>)[key], sub, `${path}.${key}`);
    }
    if (Array.isArray(value) && s.items) value.forEach((v, i) => check(v, s.items!, `${path}[${i}]`));
  };
  check(parsed, schema, "$");
  return { valid: errors.length === 0, errors, parsed };
}
