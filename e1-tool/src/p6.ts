/**
 * p6.ts - Pillar 6, the round number grid (5.3.3 line 1424).
 * What 5.3.3 states: round numbers .00 .25 .50 .75 with a confluence bonus, and the 0.382 and 0.618
 * retracements of the prior week range as technical levels. "Extended swing points" the prompt
 * leaves to v4.5.2: a named token, not code.
 */
import { INTRA_FIB, TOKEN_ABSENT } from "./constants.ts";
import type { Level } from "./types.ts";

export interface Range {
  readonly low: number;
  readonly high: number;
}

const QUARTERS: readonly (readonly [number, string])[] = [[0, "Major big figure"], [0.5, "Half big figure"], [0.25, "Quarter figure"], [0.75, "Quarter figure"]];
const HUNDREDTHS = 100;

/** The round numbers .00 .25 .50 .75 inside a range, and the two retracements of the prior week. */
export function p6(priorWeek: Range, scanRange: Range, nextId: () => number): { readonly levels: Level[]; readonly lines: string[]; readonly tokens: string[] } {
  const levels: Level[] = [];
  const lines: string[] = [];
  for (let whole = Math.ceil(scanRange.low); whole <= Math.floor(scanRange.high); whole += 1) {
    for (const [fraction, kind] of QUARTERS) {
      const price = Math.round((whole + fraction) * HUNDREDTHS) / HUNDREDTHS;
      if (price < scanRange.low || price > scanRange.high) continue;
      levels.push({ id: nextId(), pillar: 6, price, kind: `Round number ${kind}` });
    }
  }
  const span = priorWeek.high - priorWeek.low;
  for (const ratio of INTRA_FIB) {
    const price = priorWeek.high - ratio * span;
    levels.push({ id: nextId(), pillar: 6, price, kind: `Fib ${(ratio * 100).toFixed(1)}% of prior week range` });
    lines.push(`  fib ${(ratio * 100).toFixed(1)}% of the prior week range: ${price.toFixed(3)}`);
  }
  lines.push(`  round numbers in the scan range ${scanRange.low.toFixed(2)}..${scanRange.high.toFixed(2)}: ${levels.length - INTRA_FIB.length}`);
  return { levels, lines, tokens: [`${TOKEN_ABSENT}: PILLAR_6_EXTENDED_SWING_POINTS`] };
}
