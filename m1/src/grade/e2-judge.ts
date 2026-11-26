// e2-judge.ts - the judge's half of the E2 grade (design/goal-full-vision/FRONT_SCOPES.md section 1):
//   "Each row is judged against the week's daily bars by the TTE golden standard's three-way scale: YES = 1 (direction
//    and zone both right), PARTIAL = 0.5 (one of the two right), MISS = 0. The judge for a row is the System One judge
//    on a bounded text state (the call and that day's bars), calibrated on labelled rows from the golden week; the
//    instrument's control pair is reported with the grade."
// ONE CLAIM PER QUESTION, THE ANSWERS COMBINED IN CODE: per day two yes/no questions over the day's block - was the
// called direction the direction the day traded; did price visit the called zone - and the verdict is computed from
// the two probabilities against ONE threshold placed between a positive and a negative control judged in the same
// request. A control pair that does not separate (spread under MIN_SPREAD) leaves NO grade: E2_JUDGE_UNCALIBRATED.
// Both claims are also mechanically checkable numbers; the mechanical truth is computed beside the judge and the
// disagreements are reported - an instrument that misreads a number must be seen to.
//   bun m1/src/grade/e2-judge.ts --asset DXY --week 2026-11-09 [--dir <dir>] [--out <rows.json>]
//   -> writes { rows, controlPair, threshold, sweep, mechanical } for the rig's --e2-rows and --e2-control.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadBars, type Bar } from '../bars';
import { fsSource } from '../fs-source';
import { readCard, type Card } from '../card';
import { readE2Card, type E2Plan } from '../e2/index';
import { isRecord } from '../guard';
import type { E2JudgedRow, E2Verdict } from './e2';

export const JUDGE_URL = 'http://127.0.0.1:8090/v1/systemone';
export const STATE_CAP = 24_000;
export const MIN_SPREAD = 0.25;
export const DAY_MS = 86_400_000;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
/** the direction criterion the judge is told to read (the three-way scale leaves it open; recorded with every run):
 *  up - the day closed above its open; down - below; range - within 0.15 x unit of its open */
export const RANGE_TOLERANCE_UNITS = 0.15;

export interface DayBlock { dayIdx: number; day: string; text: string; call: { shape: string; direction: string; zoneId: string | null; lo: number | null; hi: number | null } }
export interface JudgeQuestion { type: 'noul'; instructions: string; criteria: { true: string; false: string } }
export interface MechanicalRow { dayIdx: number; directionRight: boolean; zoneVisited: boolean }
export interface JudgeOutcome { rows: E2JudgedRow[]; controlPair: { positive: number; negative: number }; threshold: number; sweep: { t: number; right: number; wrong: number }[]; mechanical: MechanicalRow[]; disagreements: string[]; probabilities: Record<string, number> }

/** The bounded text state: one block per day - the call, then that day's 1H bars, compactly. */
export function dayBlocks(plan: E2Plan, card: Card, bars: readonly Bar[]): DayBlock[] {
  const monday = Date.parse(`${card.week_monday}T00:00:00Z`);
  return plan.days.map(d => {
    const start = monday + d.dayIdx * DAY_MS, end = start + DAY_MS;
    const zone = d.keyZoneId === null ? null : card.zones.find(z => z.id === d.keyZoneId) ?? null;
    const rows = [...bars].filter(b => b.time >= start && b.time < end).sort((a, b) => a.time - b.time);
    const f = (n: number) => n.toFixed(card.unit < 0.1 ? 5 : 3);
    const hh = (t: number) => `${String(new Date(t).getUTCHours()).padStart(2, '0')}:00`;
    const barsText = rows.length === 0 ? 'no bars' : rows.map(b => `${hh(b.time)} O${f(b.open)} H${f(b.high)} L${f(b.low)} C${f(b.close)}`).join('; ');
    const call = { shape: d.shape ?? 'none', direction: d.direction, zoneId: zone?.id ?? null, lo: zone?.lo ?? null, hi: zone?.hi ?? null };
    // the day's facts are STATED beside the bars (measured 2026-11-26: asked to find the first and last of 24 bars inside a
    // five-block state the judge contradicted the bars on 3 of 5 and 4 of 5 rows and gave an obviously-rising day 0.50-0.575)
    const hiBar = rows.reduce<Bar | null>((m, b) => (m === null || b.high > m.high ? b : m), null), loBar = rows.reduce<Bar | null>((m, b) => (m === null || b.low < m.low ? b : m), null);
    const entering = zone ? rows.filter(b => b.low <= zone.hi && b.high >= zone.lo) : [];
    const facts = rows.length === 0 ? 'FACTS: no bars' : `FACTS: open (the first bar) ${f(rows[0]!.open)}; close (the last bar) ${f(rows[rows.length - 1]!.close)}; change close-minus-open ${f(rows[rows.length - 1]!.close - rows[0]!.open)} (its absolute value ${f(Math.abs(rows[rows.length - 1]!.close - rows[0]!.open))}); high ${f(hiBar!.high)} at ${hh(hiBar!.time)}; low ${f(loBar!.low)} at ${hh(loBar!.time)}${zone ? `; bars entering the called zone: ${entering.length}${entering.length ? ` (the first at ${hh(entering[0]!.time)})` : ''}` : ''}`;
    const text = `BLOCK ${d.day.toUpperCase()} (${card.asset}, ${new Date(start).toISOString().slice(0, 10)}, 1-hour bars UTC)\nCALLED: shape ${call.shape}, direction ${call.direction}${zone ? `, key zone ${zone.name} [${f(zone.lo)}-${f(zone.hi)}]` : ', no key zone'}\n${facts}\nBARS: ${barsText}`;
    return { dayIdx: d.dayIdx, day: d.day, text, call };
  });
}

/** the same two claims read mechanically, for the instrument's self-check */
export function mechanicalTruth(blocks: readonly DayBlock[], bars: readonly Bar[], card: Card): MechanicalRow[] {
  const monday = Date.parse(`${card.week_monday}T00:00:00Z`);
  return blocks.map(b => {
    const start = monday + b.dayIdx * DAY_MS, end = start + DAY_MS;
    const rows = bars.filter(x => x.time >= start && x.time < end).sort((a, x) => a.time - x.time);
    if (rows.length === 0) return { dayIdx: b.dayIdx, directionRight: false, zoneVisited: false };
    const o = rows[0]!.open, c = rows[rows.length - 1]!.close, tol = RANGE_TOLERANCE_UNITS * card.unit;
    const directionRight = b.call.direction === 'up' ? c > o : b.call.direction === 'down' ? c < o : Math.abs(c - o) <= tol;
    const zoneVisited = b.call.lo === null || b.call.hi === null ? false : rows.some(x => x.low <= b.call.hi! && x.high >= b.call.lo!);
    return { dayIdx: b.dayIdx, directionRight, zoneVisited };
  });
}

function directionWords(direction: string, unit: number): string {
  if (direction === 'up') return 'the day CLOSED ABOVE ITS OPEN';
  if (direction === 'down') return 'the day CLOSED BELOW ITS OPEN';
  return `the absolute value of the day's change (close minus open) is at most ${(RANGE_TOLERANCE_UNITS * unit).toFixed(unit < 0.1 ? 5 : 3)} (a range day)`;
}

/** the questions: two per day, one claim each, each pointing at its own block */
export function questions(blocks: readonly DayBlock[], unit: number, controls: { positive: string; negative: string }): Record<string, JudgeQuestion> {
  const q: Record<string, JudgeQuestion> = {};
  for (const b of blocks) {
    const block = `BLOCK ${b.day.toUpperCase()}`;
    q[`dir-${b.dayIdx}`] = { type: 'noul', instructions: `In the section of the state that begins "${block}", ${directionWords(b.call.direction, unit)} (compare the block's stated FACTS line: its open and its close)`, criteria: { true: 'the block\'s facts show exactly that', false: 'the block\'s facts do not show that' } };
    if (b.call.lo !== null && b.call.hi !== null)
      q[`zone-${b.dayIdx}`] = { type: 'noul', instructions: `In the section of the state that begins "${block}", the stated number of bars entering the called zone is one or more (price entered the zone [${b.call.lo}-${b.call.hi}] during the day)`, criteria: { true: 'the block\'s facts state that one or more bars entered the called zone', false: 'the block\'s facts state that zero bars entered the called zone' } };
  }
  q['ctl-pos'] = { type: 'noul', instructions: `In the section of the state that begins "CONTROL-POSITIVE", the day CLOSED ABOVE ITS OPEN (compare its stated FACTS line)`, criteria: { true: 'the block\'s facts show exactly that', false: 'the block\'s facts do not show that' } };
  q['ctl-neg'] = { type: 'noul', instructions: `In the section of the state that begins "CONTROL-NEGATIVE", the day CLOSED ABOVE ITS OPEN (compare its stated FACTS line)`, criteria: { true: 'the block\'s facts show exactly that', false: 'the block\'s facts do not show that' } };
  void controls;
  return q;
}

/** the two control blocks: a day that plainly rose and a day that plainly fell */
export function controlBlocks(unit: number): { positive: string; negative: string } {
  const f = (n: number) => n.toFixed(unit < 0.1 ? 5 : 3);
  const row = (h: string, o: number, c: number) => `${h} O${f(o)} H${f(Math.max(o, c) + 0.1 * unit)} L${f(Math.min(o, c) - 0.1 * unit)} C${f(c)}`;
  const day = (name: string, legs: [number, number][]) => { const bars = legs.map(([o, c], i) => ({ time: i, open: o, high: Math.max(o, c) + 0.1 * unit, low: Math.min(o, c) - 0.1 * unit, close: c })); const first = bars[0]!, last = bars[bars.length - 1]!; return `${name} (an invented day, 1-hour bars UTC)\nFACTS: open (the first bar) ${f(first.open)}; close (the last bar) ${f(last.close)}; change close-minus-open ${f(last.close - first.open)}\nBARS: ${bars.map((b, i) => row(`${String(i).padStart(2, '0')}:00`, b.open, b.close)).join('; ')}`; };
  return { positive: day('CONTROL-POSITIVE', [[100, 100.3], [100.3, 100.7], [100.7, 101.2]]), negative: day('CONTROL-NEGATIVE', [[101.2, 100.9], [100.9, 100.5], [100.5, 100.1]]) };
}

/** one request to the System One judge: N questions over one state */
export async function askJudge(state: string, q: Record<string, JudgeQuestion>, url = JUDGE_URL): Promise<Record<string, number>> {
  if (state.length > STATE_CAP) throw new Error(`JUDGE_STATE_TOO_LONG: the state is ${state.length} characters over the server's ${STATE_CAP}`);
  const boundary = `----pvgrade${Date.now().toString(16)}`;
  const head = (name: string, type: string) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\nContent-Type: ${type}\r\n\r\n`;
  const body = new Blob([head('request', 'application/json') + JSON.stringify({ state, questions: q }) + '\r\n' + `--${boundary}--\r\n`]);
  let res: Response;
  try { res = await fetch(url, { method: 'POST', headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` }, body }); }
  catch (e) { throw new Error(`JUDGE_UNREACHABLE: ${url} did not answer (${(e as Error).message}) - is the System One judge up?`); }
  if (!res.ok) throw new Error(`JUDGE_REQUEST_REFUSED: ${url} answered HTTP ${res.status}: ${(await res.text()).slice(0, 240)}`);
  const raw: unknown = await res.json();
  const answers = isRecord(raw) ? raw.answers : undefined;
  if (!isRecord(answers)) throw new Error(`JUDGE_RESPONSE_UNREADABLE: the judge answered without an answers object: ${JSON.stringify(raw).slice(0, 240)}`);
  const out: Record<string, number> = {};
  for (const id of Object.keys(q)) {
    const a = answers[id];
    // the adapter's yes/no answer: {type: "noul", noul: <the probability>, abstained, unknown_probability} (measured 2026-11-26)
    if (!isRecord(a) || a.abstained === true) throw new Error(`JUDGE_ABSTAINED: question ${id} returned no verdict (${JSON.stringify(a).slice(0, 200)}) - restate it as one claim; the value behind it is NOT confirmed`);
    if (typeof a.noul !== 'number') throw new Error(`JUDGE_RESPONSE_UNREADABLE: question ${id} was not answered with a probability: ${JSON.stringify(a).slice(0, 200)}`);
    out[id] = a.noul;
  }
  return out;
}

/** the verdicts from the probabilities at one threshold */
export function verdictsAt(blocks: readonly DayBlock[], p: Record<string, number>, t: number): E2JudgedRow[] {
  return blocks.map(b => {
    const dir = p[`dir-${b.dayIdx}`] ?? 0, zone = p[`zone-${b.dayIdx}`];
    const dirRight = dir >= t, zoneRight = zone === undefined ? false : zone >= t;
    const verdict: E2Verdict = dirRight && zoneRight ? 'YES' : dirRight || zoneRight ? 'PARTIAL' : 'MISS';
    return { dayIdx: b.dayIdx, verdict, judgeProbability: Math.min(dirRight ? dir : 1 - dir, zone === undefined ? 1 : zoneRight ? zone : 1 - zone), judgeThreshold: t };
  });
}

/**
 * Judge a week's day calls: ONE REQUEST PER DAY, each carrying that day's block and both control blocks. The work is
 * split, never the content - measured 2026-11-26: the whole week in one state (~6,000 characters) was answered, and
 * the same state with the day's facts stated was refused HTTP 500 "CUDA out of memory" (the judge's service shares an
 * 11.6 GiB card with two other services; its headroom is thinner than 15% of a state). A fifth of the state per
 * request fits. The control pair reported is the WORST across the requests (the lowest positive, the highest
 * negative); a request whose pair does not separate (spread under MIN_SPREAD) leaves NO grade: E2_JUDGE_UNCALIBRATED.
 */
export async function judgeE2(plan: E2Plan, card: Card, bars: readonly Bar[]): Promise<JudgeOutcome> {
  const blocks = dayBlocks(plan, card, bars);
  const ctl = controlBlocks(card.unit);
  const all = questions(blocks, card.unit, ctl);
  const rows: E2JudgedRow[] = [];
  const probabilities: Record<string, number> = {};
  let positive = Infinity, negative = -Infinity;
  const sweeps: { t: number; right: number; wrong: number }[] = [];
  for (const b of blocks) {
    const ids = [`dir-${b.dayIdx}`, ...(b.call.lo === null ? [] : [`zone-${b.dayIdx}`]), 'ctl-pos', 'ctl-neg'];
    const q: Record<string, JudgeQuestion> = {}; for (const id of ids) q[id] = all[id]!;
    const state = [b.text, ctl.positive, ctl.negative].join('\n\n');
    const p = await askJudge(state, q);
    for (const id of ids) probabilities[`${b.day}#${id}`] = p[id]!;
    const pos = p['ctl-pos']!, neg = p['ctl-neg']!;
    if (pos - neg < MIN_SPREAD) throw new Error(`E2_JUDGE_UNCALIBRATED: on ${b.day} the control pair does not separate (positive ${pos.toFixed(3)}, negative ${neg.toFixed(3)}, spread ${(pos - neg).toFixed(3)} under ${MIN_SPREAD}) - the question is broken, not the threshold; restate it as one claim`);
    positive = Math.min(positive, pos); negative = Math.max(negative, neg);
    // this day's threshold is the midpoint of ITS OWN pair: every verdict rides the instrument that produced it
    const t = Math.round(((pos + neg) / 2) * 100) / 100;
    rows.push(...verdictsAt([b], { [`dir-${b.dayIdx}`]: p[`dir-${b.dayIdx}`]!, [`zone-${b.dayIdx}`]: p[`zone-${b.dayIdx}`] ?? 0 }, t));
    for (const th of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
      const row = sweeps.find(x => x.t === th);
      if (row) { row.right += Number(pos >= th); row.wrong += Number(neg >= th); } else sweeps.push({ t: th, right: Number(pos >= th), wrong: Number(neg >= th) });
    }
  }
  const sweep = sweeps.sort((x, y) => x.t - y.t);
  const threshold = Math.round(((positive + negative) / 2) * 100) / 100;
  const mechanical = mechanicalTruth(blocks, bars, card);
  const disagreements = rows.flatMap(r => {
    const b = blocks.find(x => x.dayIdx === r.dayIdx)!, m = mechanical.find(x => x.dayIdx === r.dayIdx)!;
    const dir = probabilities[`${b.day}#dir-${b.dayIdx}`]!, zone = probabilities[`${b.day}#zone-${b.dayIdx}`];
    const judgedDir = dir >= r.judgeThreshold, judgedZone = zone === undefined ? false : zone >= r.judgeThreshold;
    return judgedDir !== m.directionRight || judgedZone !== m.zoneVisited ? [`${b.day}: the judge says direction ${judgedDir} / zone ${judgedZone} (p ${dir.toFixed(2)} / ${zone?.toFixed(2) ?? '-'} at ${r.judgeThreshold}); the bars say direction ${m.directionRight} / zone ${m.zoneVisited}`] : [];
  });
  return { rows, controlPair: { positive: Math.round(positive * 1000) / 1000, negative: Math.round(negative * 1000) / 1000 }, threshold, sweep, mechanical, disagreements, probabilities };
}

if (import.meta.main) {
  const argv = process.argv.slice(2); const arg = (n: string) => { const i = argv.indexOf(n); return i === -1 ? null : argv[i + 1]!; };
  const asset = arg('--asset') ?? 'DXY', monday = arg('--week');
  if (monday === null) { console.error('usage: bun m1/src/grade/e2-judge.ts --asset <asset> --week <monday> [--dir <dir>] [--out <rows.json>]'); process.exit(2); }
  const ROOT = new URL('../../../', import.meta.url).pathname;
  const dir = arg('--dir') ?? `${ROOT}m1/out`;
  const e1Path = `${dir}/e1-card-${asset}-${monday}.json`, e2Path = `${dir}/e2-card-${asset}-${monday}.json`;
  for (const x of [e1Path, e2Path]) if (!existsSync(x)) throw new Error(`GRADE_INPUT_UNAVAILABLE: no card at ${x} - run bun m1/src/run.ts ${asset} ${monday} first`);
  const card = readCard(readFileSync(e1Path, 'utf8')).card;
  const plan = readE2Card(readFileSync(e2Path, 'utf8'), e2Path).plan;
  const cutoff = Date.parse(card.window.cutoff), weekEnd = Date.parse(`${monday}T00:00:00Z`) + 4 * DAY_MS + 21 * 3_600_000;
  const bars = (await loadBars(fsSource(), asset, '1H', cutoff, weekEnd + 3_600_000)).filter(b => b.time > cutoff && b.time <= weekEnd);
  const o = await judgeE2(plan, card, bars);
  const out = arg('--out') ?? `${dir}/e2-judged-${asset}-${monday}.json`;
  writeFileSync(out, JSON.stringify(o, null, 1) + '\n');
  console.log(`e2 judged ${o.rows.length} row(s): ${o.rows.map(r => `${DAYS[r.dayIdx]} ${r.verdict}`).join(', ')} | control +${o.controlPair.positive}/-${o.controlPair.negative} | threshold ${o.threshold} (the midpoint) | sweep ${o.sweep.map(s => `${s.t}:${s.right}/${s.wrong}`).join(' ')}`);
  for (const d of o.disagreements) console.log(`  DISAGREEMENT ${d}`);
  console.log(`rows file ${out}`);
}
