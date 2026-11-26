// e1.ts - the E1 zone grade, implementing the binding sentences of design/goal-full-vision/FRONT_SCOPES.md section 1
// and nothing else:
//   "Rows: every zone the program draws for the week, from card.json (not from the picture).
//    Tested: the week's bars (1H, from the store) enter the zone: low <= top && high >= bottom.
//    Held: after entering, price leaves on the entering side by at least 0.50 DXY before any bar closes beyond
//    the far side. A close beyond the far side first = NOT held.
//    Untested: no bar enters. Untested rows leave numerator and denominator and are listed in the grade.
//    More than two untested of six drawn = an over-reach: reported as one line, and it costs 0.05.
//    Accuracy = held / tested. Written with both numbers: e1=0.83 (5/6)."
// READING (recorded in every grade file): the entering side is the side price came from - the close of the bar before
// the first entering bar (above the zone, below it; if that close is inside the zone, the bar's own open against the
// zone's middle); "leaves on the entering side by at least 0.50 DXY" is a CLOSE at or beyond the zone's near edge by
// 0.50 x unit, and "closes beyond the far side" a close beyond the far edge; both read on closes so the two outcomes
// are judged by the same kind of event. The FIRST entry of the week is judged; later tests are not.
import type { Bar } from '../bars';

export const HOLD_DISTANCE_UNITS = 0.50;
export const OVER_REACH_COST = 0.05;
export const OVER_REACH_UNTESTED = 2;

export interface E1Row {
  zoneId: string; name: string; lo: number; hi: number;
  outcome: 'HELD' | 'NOT_HELD' | 'UNTESTED';
  enteringSide: 'above' | 'below' | null;
  firstEntryTime: number | null;
  decidedTime: number | null;
  detail: string;
}
export interface E1Grade {
  rows: E1Row[];
  held: number; tested: number; untested: number;
  accuracy: number | null;            // null when nothing was tested: FAIL by the empty-denominator law
  overReach: boolean;
  score: number | null;               // accuracy less the over-reach cost
  readings: string[];
}

/** Grade the zones the program drew against the week's 1H bars. */
export function gradeE1(zones: readonly { id: string; name: string; lo: number; hi: number }[], bars: readonly Bar[], unit: number): E1Grade {
  const rows: E1Row[] = zones.map(z => ({ zoneId: z.id, name: z.name, lo: z.lo, hi: z.hi, outcome: 'UNTESTED', enteringSide: null, firstEntryTime: null, decidedTime: null, detail: 'no bar of the week enters the zone' }));
  const hold = HOLD_DISTANCE_UNITS * unit;
  const week = [...bars].sort((a, b) => a.time - b.time);
  rows.forEach((row, i) => {
    const z = zones[i]!;
    const enter = week.findIndex(b => b.low <= z.hi && b.high >= z.lo);
    if (enter < 0) return;
    const first = week[enter]!, prev = week[enter - 1] ?? null;
    const side: 'above' | 'below' = prev === null ? (first.open >= (z.lo + z.hi) / 2 ? 'above' : 'below') : prev.close > z.hi ? 'above' : prev.close < z.lo ? 'below' : (first.open >= (z.lo + z.hi) / 2 ? 'above' : 'below');
    row.firstEntryTime = first.time; row.enteringSide = side;
    const near = side === 'above' ? z.hi : z.lo, far = side === 'above' ? z.lo : z.hi;
    const left = (c: number) => side === 'above' ? c >= near + hold - 1e-12 : c <= near - hold + 1e-12;      // leaves on the entering side by the distance
    const through = (c: number) => side === 'above' ? c < far : c > far;                                       // closes beyond the far side
    for (let k = enter; k < week.length; k++) {
      const b = week[k]!;
      if (through(b.close)) { row.outcome = 'NOT_HELD'; row.decidedTime = b.time; row.detail = `entered from ${side} at ${new Date(first.time).toISOString()}; the bar at ${new Date(b.time).toISOString()} closed ${side === 'above' ? 'below' : 'above'} the far edge ${far} first (close ${b.close})`; return; }
      if (left(b.close)) { row.outcome = 'HELD'; row.decidedTime = b.time; row.detail = `entered from ${side} at ${new Date(first.time).toISOString()}; the bar at ${new Date(b.time).toISOString()} closed back on the entering side by ${hold} from ${near} (close ${b.close}) before any close beyond ${far}`; return; }
    }
    row.outcome = 'NOT_HELD'; row.detail = `entered from ${side} at ${new Date(first.time).toISOString()}; the week ended before price left on the entering side by ${hold} or closed beyond ${far}`;
  });
  const held = rows.filter(r => r.outcome === 'HELD').length, tested = rows.filter(r => r.outcome !== 'UNTESTED').length, untested = rows.length - tested;
  const overReach = untested > OVER_REACH_UNTESTED;
  const accuracy = tested === 0 ? null : held / tested;
  return {
    rows, held, tested, untested, accuracy, overReach,
    score: accuracy === null ? null : Math.round((accuracy - (overReach ? OVER_REACH_COST : 0)) * 10000) / 10000,
    readings: [
      'the entering side is the side price came from (the close of the bar before the first entering bar; inside the zone, the entering bar open against the zone middle)',
      '"leaves on the entering side by at least 0.50 DXY" = a close at or beyond the near edge by 0.50 x unit; "closes beyond the far side" = a close beyond the far edge',
      'only the first entry of the week is judged; the week ending undecided is NOT held',
      `more than ${OVER_REACH_UNTESTED} untested drawn zones costs ${OVER_REACH_COST}`,
    ],
  };
}

/** The grade's printed form with both numbers, as the definition asks: e1=0.83 (5/6). */
export function e1Line(g: E1Grade): string {
  return g.accuracy === null ? 'e1=FAIL (0/0: nothing tested)' : `e1=${g.accuracy.toFixed(2)} (${g.held}/${g.tested})${g.overReach ? ` over-reach -${OVER_REACH_COST}` : ''}${g.untested > 0 ? ` untested ${g.untested}` : ''}`;
}
