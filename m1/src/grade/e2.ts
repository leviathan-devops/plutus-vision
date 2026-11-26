// e2.ts - the E2 chain grade: the aggregation half of the binding definition (design/goal-full-vision/FRONT_SCOPES.md
// section 1); the judgement half is the System One judge's and is not faked here:
//   "Rows: the chain's day-by-day calls for the week (direction and the zone visited), from card.json.
//    Each row is judged against the week's daily bars by the TTE golden standard's three-way scale:
//    YES = 1 (direction and zone both right), PARTIAL = 0.5 (one of the two right), MISS = 0.
//    The judge for a row is the System One judge on a bounded text state (the call and that day's bars), calibrated
//    on labelled rows from the golden week; the instrument's control pair is reported with the grade.
//    Accuracy = sum of scores / rows."
// A week whose rows were not judged by that judge has NO E2 grade: null, which the grade reports as FAIL by the
// empty-denominator law ("a layer with no rows to grade is FAIL, never PASS"). No mechanical proxy stands in.
import type { ShapeDayZone } from '../e2/chain';

export type E2Score = 1 | 0.5 | 0;
export type E2Verdict = 'YES' | 'PARTIAL' | 'MISS';
/** one judged row: the judge's verdict on a day's call, with the control pair it was judged under */
export interface E2JudgedRow { dayIdx: number; verdict: E2Verdict; judgeProbability: number; judgeThreshold: number }
export interface E2Grade {
  rows: { dayIdx: number; day: string; shape: string | null; direction: string; keyZoneId: string | null; verdict: E2Verdict | null }[];
  score: number | null;
  accuracy: number | null;
  controlPair: { positive: number; negative: number } | null;
  gap: string | null;
}
const SCORE: Record<E2Verdict, E2Score> = { YES: 1, PARTIAL: 0.5, MISS: 0 };

/** Aggregate the judge's rows over the chain's day calls. judged = null (or short of a row per day) leaves no grade. */
export function gradeE2(days: readonly ShapeDayZone[], judged: readonly E2JudgedRow[] | null, controlPair: { positive: number; negative: number } | null): E2Grade {
  const rows = days.map(d => ({ dayIdx: d.dayIdx, day: d.day, shape: d.shape, direction: d.direction, keyZoneId: d.keyZoneId, verdict: null as E2Verdict | null }));
  if (judged === null) return { rows, score: null, accuracy: null, controlPair: null, gap: 'E2_ROWS_UNJUDGED: the day calls were not judged by the System One judge (a bounded text state per row, calibrated on labelled golden-week rows) - no E2 grade, FAIL by the empty-denominator law' };
  if (judged.length !== days.length || days.some(d => !judged.some(j => j.dayIdx === d.dayIdx)))
    return { rows, score: null, accuracy: null, controlPair, gap: `E2_ROWS_INCOMPLETE: ${judged.length} judged row(s) for ${days.length} day call(s) - no E2 grade` };
  if (controlPair === null) return { rows, score: null, accuracy: null, controlPair: null, gap: 'E2_CONTROL_PAIR_ABSENT: the judge instrument was not proved on its positive and negative control before these rows - no E2 grade' };
  for (const r of rows) r.verdict = judged.find(j => j.dayIdx === r.dayIdx)!.verdict;
  const score = rows.reduce((n, r) => n + SCORE[r.verdict!], 0);
  return { rows, score, accuracy: rows.length === 0 ? null : score / rows.length, controlPair, gap: null };
}
export function e2Line(g: E2Grade): string {
  if (g.accuracy === null) return `e2=FAIL (${g.score ?? 0}/${g.rows.length}: ${g.gap?.split(':')[0] ?? 'no rows'})`;
  const yes = g.rows.filter(r => r.verdict === 'YES').length, partial = g.rows.filter(r => r.verdict === 'PARTIAL').length, miss = g.rows.filter(r => r.verdict === 'MISS').length;
  return `e2=${g.accuracy.toFixed(2)} (${yes} YES, ${partial} PARTIAL, ${miss} MISS of ${g.rows.length}; control +${g.controlPair!.positive}/-${g.controlPair!.negative})`;
}
