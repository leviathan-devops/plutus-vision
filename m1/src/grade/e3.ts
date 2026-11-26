// e3.ts - the E3 setup grade and the coverage fraction, implementing the binding sentences of
// design/goal-full-vision/FRONT_SCOPES.md section 1 and nothing else:
//   "Rows: every setup the program prints for the week, each with entry, stop, target.
//    Outcome from the week's bars: TP before SL = win; SL first = loss; neither reached = open (counts in the
//    denominator as not a win). Accuracy = wins / setups.
//    Coverage: a fresh-context headed sub-agent lists the obviously catchable trades of the week on the BARE chart
//    (no indicator loaded) BEFORE any indicator is shown to it: one line per trade with the day, the direction and
//    the level. That list is the denominator. A setup catches a listed trade when its direction matches and its
//    entry lies within 0.15 DXY of the listed level on the same day. Coverage = caught / listed.
//    A layer with no rows to grade is FAIL, never PASS. An empty denominator proves nothing."
// READING (recorded in every grade file): a setup is evaluated from the start of ITS day to the end of that day
// (00:00 to 23:59 UTC of the DXY session) - an order unfilled by its day's end is UNFILLED, a not-win; the entry
// fills when price reaches it (a short: high >= entry; a long: low <= entry); after the fill the target and the stop
// are watched on every later bar of the day, and a bar that touches both is a LOSS (the room's own rule: SL wins
// when both SL and TP are touched in one bar). A bar that touches the stop on the way to the entry fills first (the
// entry lies before the stop in the adverse direction).
import type { Bar } from '../bars';
import { isRecord } from '../guard';

export const CATCH_DISTANCE_UNITS = 0.15;
export const DAY_MS = 86_400_000;

export type SetupOutcome = 'WIN' | 'LOSS' | 'OPEN' | 'UNFILLED';
export interface E3Row {
  setupId: string; day: string; direction: 'LONG' | 'SHORT';
  entry: number; sl: number; tp: number;
  outcome: SetupOutcome;
  fillTime: number | null; decidedTime: number | null;
  detail: string;
}
export interface SetupLike { setupId: string; day: string; direction: 'LONG' | 'SHORT'; entry: number; sl: number; tp: number }
export interface E3Grade { rows: E3Row[]; wins: number; setups: number; accuracy: number | null; readings: string[] }

/** the UTC day a setup's name refers to, as [start, end) in the week that begins at weekMonday */
function dayWindow(day: string, weekMonday: string): { start: number; end: number } | null {
  const idx = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].indexOf(day);
  if (idx < 0) return null;
  const start = Date.parse(`${weekMonday}T00:00:00Z`) + idx * DAY_MS;
  return Number.isFinite(start) ? { start, end: start + DAY_MS } : null;
}

/** Grade the setups the program printed against the week's 1H bars. A setup whose geometry is invalid is a LOSS
 *  by construction (its stop and target must straddle its entry in the trade's direction). */
export function gradeE3(setups: readonly SetupLike[], bars: readonly Bar[], weekMonday: string): E3Grade {
  const week = [...bars].sort((a, b) => a.time - b.time);
  const rows: E3Row[] = setups.map(s => {
    const row: E3Row = { setupId: s.setupId, day: s.day, direction: s.direction, entry: s.entry, sl: s.sl, tp: s.tp, outcome: 'UNFILLED', fillTime: null, decidedTime: null, detail: '' };
    const valid = s.direction === 'SHORT' ? s.sl > s.entry && s.entry > s.tp : s.sl < s.entry && s.entry < s.tp;
    if (!valid) { row.outcome = 'LOSS'; row.detail = `INVALID GEOMETRY: a ${s.direction} needs its stop ${s.direction === 'SHORT' ? 'above' : 'below'} its entry and its target ${s.direction === 'SHORT' ? 'below' : 'above'} it (entry ${s.entry}, SL ${s.sl}, TP ${s.tp}) - counted as a loss`; return row; }
    const win = dayWindow(s.day, weekMonday);
    if (!win) { row.outcome = 'LOSS'; row.detail = `UNKNOWN DAY "${s.day}" - counted as a loss`; return row; }
    const day = week.filter(b => b.time >= win.start && b.time < win.end);
    const reachesEntry = (b: Bar) => s.direction === 'SHORT' ? b.high >= s.entry : b.low <= s.entry;
    const touchesSl = (b: Bar) => s.direction === 'SHORT' ? b.high >= s.sl : b.low <= s.sl;
    const touchesTp = (b: Bar) => s.direction === 'SHORT' ? b.low <= s.tp : b.high >= s.tp;
    const fill = day.findIndex(reachesEntry);
    if (fill < 0) { row.detail = `UNFILLED: price never reached the entry ${s.entry} on ${s.day} (the day's range ${day.length ? `${Math.min(...day.map(b => b.low))}..${Math.max(...day.map(b => b.high))}` : 'no bars'})`; return row; }
    row.fillTime = day[fill]!.time;
    for (let k = fill; k < day.length; k++) {
      const b = day[k]!;
      if (touchesSl(b)) { row.outcome = 'LOSS'; row.decidedTime = b.time; row.detail = `filled at ${new Date(row.fillTime).toISOString()}; the bar at ${new Date(b.time).toISOString()} touched the stop ${s.sl}${touchesTp(b) ? ' and the target too - the stop wins a bar that touches both' : ' first'}`; return row; }
      if (touchesTp(b)) { row.outcome = 'WIN'; row.decidedTime = b.time; row.detail = `filled at ${new Date(row.fillTime).toISOString()}; the bar at ${new Date(b.time).toISOString()} touched the target ${s.tp} before any touch of the stop ${s.sl}`; return row; }
    }
    row.outcome = 'OPEN'; row.detail = `filled at ${new Date(row.fillTime).toISOString()}; the day ended with neither the target ${s.tp} nor the stop ${s.sl} touched - open, not a win`;
    return row;
  });
  const wins = rows.filter(r => r.outcome === 'WIN').length;
  return {
    rows, wins, setups: rows.length, accuracy: rows.length === 0 ? null : wins / rows.length,
    readings: [
      'a setup is evaluated from the start of its day to that day end (00:00-23:59 UTC); unfilled by day end = UNFILLED, a not-win',
      'the entry fills when price reaches it; the target and the stop are watched on every later bar of the day; a bar touching both is a LOSS',
      'a setup whose stop and target do not straddle its entry in its direction is a LOSS by construction',
    ],
  };
}

export interface LabelledTrade { day: string; direction: 'LONG' | 'SHORT'; level: number; note?: string }
const LABEL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** Read a week's label list (a fresh-context sub-agent's, made on the BARE chart first). A shape this reader does not
 *  know refuses LABELS_MALFORMED with the entry named - never a cast: a bad label would move the coverage fraction. */
export function readLabels(v: unknown, what: string): LabelledTrade[] {
  if (!Array.isArray(v)) throw new Error(`LABELS_MALFORMED: ${what} is not an array of { day, direction, level } - one line per listed trade`);
  return v.map((x, i): LabelledTrade => {
    const at = `${what}[${i}]`;
    if (!isRecord(x) || typeof x.day !== 'string' || !LABEL_DAYS.includes(x.day)) throw new Error(`LABELS_MALFORMED: ${at} needs day = one of ${LABEL_DAYS.join('|')} (got ${JSON.stringify(isRecord(x) ? x.day : x)})`);
    if (x.direction !== 'LONG' && x.direction !== 'SHORT') throw new Error(`LABELS_MALFORMED: ${at} needs direction LONG or SHORT (got ${JSON.stringify(x.direction)})`);
    if (typeof x.level !== 'number' || !Number.isFinite(x.level) || x.level <= 0) throw new Error(`LABELS_MALFORMED: ${at} needs a finite positive level (got ${JSON.stringify(x.level)})`);
    if (x.note !== undefined && typeof x.note !== 'string') throw new Error(`LABELS_MALFORMED: ${at}: note must be a string when present`);
    return { day: x.day, direction: x.direction, level: x.level, ...(x.note === undefined ? {} : { note: x.note }) };
  });
}
export interface CoverageGrade { caught: number; listed: number; coverage: number | null; caughtIds: string[]; missed: LabelledTrade[]; reading: string }
/** Coverage: the fraction of the independently listed trades a setup catches (same day, same direction, entry within 0.15 x unit). */
export function gradeCoverage(setups: readonly SetupLike[], labels: readonly LabelledTrade[] | null, unit: number): CoverageGrade {
  const tol = CATCH_DISTANCE_UNITS * unit;
  if (labels === null || labels.length === 0) return { caught: 0, listed: labels?.length ?? 0, coverage: null, caughtIds: [], missed: [], reading: 'the label list of the week does not exist (a fresh-context headed sub-agent, the bare chart, no indicator): an empty denominator proves nothing - FAIL' };
  const caughtIds: string[] = []; const missed: LabelledTrade[] = [];
  for (const t of labels) {
    const hit = setups.find(s => s.day === t.day && s.direction === t.direction && Math.abs(s.entry - t.level) <= tol + 1e-12);
    if (hit) caughtIds.push(hit.setupId); else missed.push(t);
  }
  return { caught: caughtIds.length, listed: labels.length, coverage: labels.length === 0 ? null : caughtIds.length / labels.length, caughtIds, missed, reading: 'caught = a setup with the same day and direction whose entry lies within 0.15 x unit of the listed level; the denominator is every listed trade' };
}

export function e3Line(g: E3Grade): string { return g.accuracy === null ? 'e3=FAIL (0/0: no setups printed)' : `e3=${g.accuracy.toFixed(2)} (${g.wins}/${g.setups})`; }
export function covLine(g: CoverageGrade): string { return g.coverage === null ? `cov=FAIL (0/${g.listed}: no label list)` : `cov=${g.coverage.toFixed(2)} (${g.caught}/${g.listed})`; }
