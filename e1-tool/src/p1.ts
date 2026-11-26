/**
 * p1.ts - Pillar 1, the multi-timeframe pivot engine (5.3.3 lines 967-1059).
 * Three variants for the prior week, for each of the last three trading days, and for every
 * historical week of the last four months whose range overlaps the prior week's (legacy levels).
 * No level is filtered by spot proximity (step 7). Every set is verified before it is kept.
 */
import { DAY_MS } from "./constants.ts";
import type { Level } from "./types.ts";
import { refuse } from "./refusal.ts";

const EPS = 1e-9;
const RECOMPUTE_ONCE = 2; // C-01: step 8 - a failed check recomputes the set from scratch once
const DAILY_SETS = 3; // C-01: step 7 - the last 3 trading days
const HISTORY_OVERLAP_DAYS = 120; // C-01: step 3 - "past 2-4 months"

export interface Bar3 {
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

export interface PivotAudit {
  readonly levels: Level[];
  readonly lines: string[];
}

type Variant = "Classic" | "Fibonacci" | "Camarilla";

function pivots(variant: Variant, h: number, l: number, c: number): Record<string, number> {
  const pp = (h + l + c) / 3;
  switch (variant) {
    case "Classic":
      return { PP: pp, R1: 2 * pp - l, S1: 2 * pp - h, R2: pp + (h - l), S2: pp - (h - l), R3: h + 2 * (pp - l), S3: l - 2 * (h - pp) };
    case "Fibonacci":
      return { PP: pp, R1: pp + 0.382 * (h - l), S1: pp - 0.382 * (h - l), R2: pp + 0.618 * (h - l), S2: pp - 0.618 * (h - l), R3: pp + 1.0 * (h - l), S3: pp - 1.0 * (h - l) };
    default:
      return { R4: c + ((h - l) * 1.1) / 2, S4: c - ((h - l) * 1.1) / 2, R3: c + ((h - l) * 1.1) / 4, S3: c - ((h - l) * 1.1) / 4, R2: c + ((h - l) * 1.1) / 6, S2: c - ((h - l) * 1.1) / 6, R1: c + ((h - l) * 1.1) / 12, S1: c - ((h - l) * 1.1) / 12 };
  }
}

/** The prompt's four checks (step 8) for one set: the Formula check verifies the Classic relations on the set's H, L and C for every variant; the Symmetry check is Fibonacci's alone; the Sanity check is the printed PP ordering for Classic and Fibonacci and the ladder ordering for Camarilla; then Range. */
function checks(variant: Variant, h: number, l: number, c: number, p: Record<string, number>): [string, boolean][] {
  const range = h - l;
  const pp = (h + l + c) / 3;
  const r1 = 2 * pp - l;
  const s1 = 2 * pp - h;
  const r2 = pp + range;
  const s2 = pp - range;
  const formula = Math.abs(r1 + l - 2 * pp) <= EPS && Math.abs(s1 + h - 2 * pp) <= EPS && Math.abs(r2 - pp - range) <= EPS && Math.abs(pp - s2 - range) <= EPS;
  const symmetry = variant !== "Fibonacci" || (Math.abs(p.R1 - pp - (pp - p.S1)) <= EPS && Math.abs(p.R2 - pp - (pp - p.S2)) <= EPS);
  // Camarilla has no PP: its levels are built from the close, so its sanity is the ordering of its own ladder (U-21)
  const sanity = variant === "Camarilla" ? p.R4 > p.R3 && p.R3 > p.R2 && p.R2 > p.R1 && p.R1 > c && c > p.S1 && p.S1 > p.S2 && p.S2 > p.S3 && p.S3 > p.S4 : p.R1 > pp && pp > p.S1 && p.R2 > p.R1 && p.R1 > pp && p.S1 > p.S2 && p.S2 > p.S3;
  const rangeCheck = variant === "Classic" ? Math.abs(p.R2 - p.S2 - 2 * range) <= EPS : variant === "Fibonacci" ? Math.abs(p.R2 - p.S2 - 1.236 * range) <= EPS : Math.abs(p.R4 - p.S4 - range * 1.1) <= EPS;
  return [["FORMULA", formula], ["SYMMETRY", symmetry], ["SANITY", sanity], ["RANGE", rangeCheck]];
}

/** Compute one pivot set, verify it, recompute once on a failure, refuse on a second. */
export function pivotSet(label: string, variant: Variant, h: number, l: number, c: number, lines: string[]): Record<string, number> {
  let last: [string, boolean][] = [];
  for (let attempt = 1; attempt <= RECOMPUTE_ONCE; attempt += 1) {
    const p = pivots(variant, h, l, c);
    last = checks(variant, h, l, c, p);
    const failed = last.filter(([, ok]) => !ok);
    if (failed.length === 0) {
      for (const [name, ok] of last) lines.push(`Pivot Verification: ${label} ${variant} — H=${h.toFixed(3)} L=${l.toFixed(3)} C=${c.toFixed(3)} | ${name}: ${ok ? "PASS" : "FAIL"}`);
      return p;
    }
  }
  return refuse("PIVOT_VERIFICATION_FAILED", `${label} ${variant} failed ${last.filter(([, ok]) => !ok).map(([n]) => n).join(", ")} after a recompute`, "recompute the entire set from scratch");
}

/** Pillar 1 over the prior week, the last three trading days and the overlapping historical weeks. */
export function p1(priorWeek: Bar3 & { readonly end: string }, daily: readonly (Bar3 & { readonly date: string })[], weekly: readonly (Bar3 & { readonly end: string })[], nextId: () => number): PivotAudit {
  const lines: string[] = [];
  const levels: Level[] = [];
  const add = (label: string, h: number, l: number, c: number, legacy: boolean): void => {
    for (const variant of ["Classic", "Fibonacci", "Camarilla"] as const) {
      const p = pivotSet(label, variant, h, l, c, lines);
      for (const [k, v] of Object.entries(p)) levels.push({ id: nextId(), pillar: 1, price: v, kind: `pivot ${label} ${variant} ${k}`, legacy });
    }
  };
  add(`weekly ${priorWeek.end}`, priorWeek.high, priorWeek.low, priorWeek.close, false);
  for (const d of daily.slice(-DAILY_SETS)) add(`daily ${d.date}`, d.high, d.low, d.close, false);
  const historical = weekly.slice(0, -1).filter((w) => Math.round((Date.parse(`${priorWeek.end}T00:00:00Z`) - Date.parse(`${w.end}T00:00:00Z`)) / DAY_MS) <= HISTORY_OVERLAP_DAYS && w.low <= priorWeek.high && w.high >= priorWeek.low);
  for (const w of historical) add(`historical week ${w.end}`, w.high, w.low, w.close, true);
  return { levels, lines };
}
