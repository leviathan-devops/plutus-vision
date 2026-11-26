/**
 * json.ts - the package's ONE canonical JSON guard and its field readers.
 * Every value that crosses a boundary (judge responses, CLI output, store files, page reads) is
 * narrowed here once; nothing redefines an object guard at a call site.
 */

// refusal.ts imports this module's isRecord: a cycle of functions that only call each other at run time, sound in
// modules. Measured 2026-11-26: parseJson refused by a name it never imported - a ReferenceError on the one path
// the guard exists for, the malformed document.
import { refuse } from "./refusal.ts";

/** True when `v` is a plain JSON object (not null, not an array). Fields remain unknown. */
export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** The string at `key`, or undefined when it is absent or not a string. */
export function stringField(r: Readonly<Record<string, unknown>>, key: string): string | undefined {
  const v = r[key];
  return typeof v === "string" ? v : undefined;
}

/** The finite number at `key`, or undefined when it is absent or not a finite number. */
export function numberField(r: Readonly<Record<string, unknown>>, key: string): number | undefined {
  const v = r[key];
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** The boolean at `key`, or undefined when it is absent or not a boolean. */
export function booleanField(r: Readonly<Record<string, unknown>>, key: string): boolean | undefined {
  const v = r[key];
  return typeof v === "boolean" ? v : undefined;
}

/** The object at `key`, or undefined when it is absent or not a plain object. */
export function recordField(r: Readonly<Record<string, unknown>>, key: string): Record<string, unknown> | undefined {
  const v = r[key];
  return isRecord(v) ? v : undefined;
}

/** The array at `key`, or undefined when it is absent or not an array. */
export function arrayField(r: Readonly<Record<string, unknown>>, key: string): unknown[] | undefined {
  const v = r[key];
  return Array.isArray(v) ? v : undefined;
}

/** Keep only the finite numeric entries of a probabilities object. */
export function finiteProbabilities(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isRecord(v)) {
    for (const [option, value] of Object.entries(v)) {
      if (typeof value === "number" && Number.isFinite(value)) out[option] = value;
    }
  }
  return out;
}

/** Parse one JSON document; refuse by name when the text is not JSON. */
export function parseJson(text: string, token: string, what: string, remedy: string): unknown {
  try {
    return JSON.parse(text);
  } catch (e) {
    return refuse(token, `${what}: not JSON (${e instanceof Error ? e.message : String(e)})`, remedy);
  }
}
