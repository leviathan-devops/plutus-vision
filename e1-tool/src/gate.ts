/**
 * gate.ts - the constants gate (blueprint section 11: an invented constant fails the gate).
 * derivations.md is the machine-readable copy of the number table; a constant in constants.ts
 * without a row there, or with another value there, refuses. The numeric literals of the other
 * modules are inventoried with their lines: a literal that is not 0, 1 or 2 must be a named
 * constant of constants.ts or be listed below as a unit of the craft (a row id beside it).
 *   bun --no-install src/gate.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TOOL_ROOT } from "./constants.ts";
import { Refusal, refuse } from "./refusal.ts";

const CRAFT_UNITS: Readonly<Record<string, string>> = {
  "1e-9": "M-20: epsilon of a floating comparison",
  "1e-12": "M-20: the nudge of a three-decimal rounding",
  "1e6": "K-09: a million",
  "1e9": "K-09: a billion",
  "1000": "K-09: a thousand (three-decimal rounding)",
  "86_400_000": "K-09: a day in ms",
  "3_600_000": "K-09: an hour in ms",
  "3": "K-10: three decimals",
  "4": "K-10: four (hours per 4H bar; the Friday of a Monday week)",
  "6": "K-10: six (bars of 4H per day)",
  "7": "K-10: seven days per week",
  "5": "K-10: five (trading days per week)",
  "8": "K-10: eight",
  "9": "K-10: nine",
  "12": "K-10: twelve (months per year)",
  "60": "K-10: sixty (seconds per minute, minutes per hour)",
  "23": "K-10: the last hour of a day",
  "59": "K-10: the last minute of a day",
  "24": "K-10: hours per day",
};

function constantsOf(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split("\n")) {
    const m = /^export const ([A-Z0-9_]+)(?::[^=]+)? = (.+?);\s*(?:\/\/|$)/.exec(line);
    if (m !== null) out.set(m[1] ?? "", (m[2] ?? "").replace(/\s+/g, " ").slice(0, 110));
  }
  return out;
}

function rowsOf(markdown: string): Map<string, { readonly value: string; readonly id: string }> {
  const out = new Map<string, { value: string; id: string }>();
  for (const line of markdown.split("\n")) {
    const m = /^\| ([^|]+) \| ([A-Z0-9_]+) \| (.+) \| (.*) \|$/.exec(line);
    if (m !== null && m[1] !== "row") out.set(m[2] ?? "", { value: (m[3] ?? "").trim(), id: (m[1] ?? "").trim() });
  }
  return out;
}

try {
  const constants = constantsOf(readFileSync(join(TOOL_ROOT, "src", "constants.ts"), "utf8"));
  const rows = rowsOf(readFileSync(join(TOOL_ROOT, "derivations.md"), "utf8"));
  const problems: string[] = [];
  for (const [name, value] of constants) {
    const row = rows.get(name);
    if (row === undefined) problems.push(`${name} has no row in derivations.md (run tools/derive.ts)`);
    else if (row.value !== value) problems.push(`${name} is ${value} in constants.ts and ${row.value} in derivations.md (run tools/derive.ts)`);
    else if (!/^[CUQMK]-\d+/.test(row.id)) problems.push(`${name} carries no row id: "${row.id}"`);
  }
  for (const name of rows.keys()) if (!constants.has(name)) problems.push(`derivations.md still lists ${name}, which constants.ts no longer has`);

  const inventory: string[] = [];
  const skip = new Set(["constants.ts", "gate.ts"]);
  for (const file of readdirSync(join(TOOL_ROOT, "src")).filter((f) => f.endsWith(".ts") && !skip.has(f))) {
    // comments (line and block) are prose, not code: a prompt line reference in a comment is not a constant
  const code = readFileSync(join(TOOL_ROOT, "src", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").split("\n").map((l) => l.replace(/\/\/.*$/, "")).join("\n").replace(/`(?:[^`\\]|\\.)*`/g, '""').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
    for (const m of code.matchAll(/(?<![\w.])(\d[\d_]*(?:\.\d+)?(?:e-?\d+)?)(?![\w.])/g)) {
      const literal = m[1] ?? "";
      if (["0", "1", "2"].includes(literal) || Object.keys(CRAFT_UNITS).includes(literal)) continue;
      inventory.push(`${file}: ${literal}`);
    }
  }
  if (problems.length > 0) refuse("CONSTANTS_UNRULED", problems.join("; "), "every constant carries a row id in constants.ts; regenerate derivations.md with tools/derive.ts");
  console.log(`gate: ${constants.size} constants, every one with a row and the same value in derivations.md`);
  console.log(`numeric literals outside constants.ts that are neither 0, 1, 2 nor a listed unit of the craft: ${inventory.length}`);
  for (const line of [...new Set(inventory)].sort()) console.log(`  ${line}`);
} catch (e) {
  if (e instanceof Refusal) {
    console.log(`REFUSED ${e.message}`);
    process.exit(17);
  }
  throw e;
}
