/**
 * refusal.ts - the only failure vocabulary of e1-zone-render.
 * A missing dependency or a failed stage is a named refusal with its remedy. Nothing is skipped,
 * nothing is replaced. Exit 17 carries `REFUSED <TOKEN>: <what> - <remedy>` on stdout.
 */
import { isRecord } from "./json.ts";

export const REFUSAL_EXIT = 17;

export class Refusal extends Error {
  readonly token: string;
  constructor(token: string, what: string, remedy: string) {
    super(`${token}: ${what} - ${remedy}`);
    this.name = "Refusal";
    this.token = token;
  }
}

export function refuse(token: string, what: string, remedy: string): never {
  throw new Refusal(token, what, remedy);
}

/** True when `e` is a Refusal. Cross-module safe: narrowed by `in` and `typeof`, no cast. */
export function isRefusal(e: unknown): e is Refusal {
  return typeof e === "object" && e !== null && "name" in e && e.name === "Refusal" && "token" in e && typeof e.token === "string";
}

/** The string at `key` of a JSON object, or a refusal naming the field. */
export function needString(value: unknown, field: string, token: string, what: string, remedy: string): string {
  if (isRecord(value)) {
    const v = value[field];
    if (typeof v === "string") return v;
  }
  return refuse(token, `${what}: field ${field} is missing or not a string`, remedy);
}

/** The finite number at `key` of a JSON object, or a refusal naming the field. */
export function needNumber(value: unknown, field: string, token: string, what: string, remedy: string): number {
  if (isRecord(value)) {
    const v = value[field];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return refuse(token, `${what}: field ${field} is missing or not a finite number`, remedy);
}

/** Run the tool: exit 0 on CLEAR PASS, exit 17 with the named refusal, exit 1 on any other failure (also loud). */
export async function runMain(main: () => Promise<void>): Promise<never> {
  try {
    await main();
    process.exit(0);
  } catch (e) {
    if (isRefusal(e)) {
      console.log(`REFUSED ${e.message}`);
      process.exit(REFUSAL_EXIT);
    }
    console.log(`REFUSED TOOL_FAILED: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)} - this is a defect in the tool, not a data state; read the stack and fix the stage`);
    if (e instanceof Error && e.stack) console.error(e.stack);
    process.exit(1);
  }
}
