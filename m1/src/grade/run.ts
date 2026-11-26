// run.ts - the grading rig's command (design/goal-full-vision/FRONT_SCOPES.md section 5, F4), in the spine by D-10:
//   bun m1/src/grade/run.ts --asset DXY --week 2026-11-09 [--dir <dir with the cards>] [--labels <label-list.json>]
//        [--e2-rows <judged rows.json> --e2-control <positive>,<negative>] [--capture <frame.png>] [--out <grade.json>]
//   -> prints  GRADE e1=.. e2=.. e3=.. cov=.. PASS|FAIL
//   and writes the grade file: every row, both numbers of every ratio, the readings, and the capture's sha256.
// THE GRADER READS BARS, THE PRINTED CARDS AND THE LABEL LIST. It never recomputes an engine and never reads the
// program's own verdict. The bars are the week's FORWARD action (after the card's cutoff to the week's end): the
// predictions were made before them. A layer with no rows to grade is FAIL. The floor is 0.80 on each layer and on
// coverage (the target 0.90); any layer without a grade is FAIL.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isRecord } from '../guard';
import { createHash } from 'node:crypto';
import { loadBars } from '../bars';
import { fsSource } from '../fs-source';
import { readCard, type Card } from '../card';
import { readE2Card, type E2Plan } from '../e2/index';
import { readE3Card, type E3Card } from '../e3/reader';
import { gradeE1, e1Line, type E1Grade } from './e1';
import { gradeE2, e2Line, type E2Grade, type E2JudgedRow } from './e2';
import { gradeE3, gradeCoverage, e3Line, covLine, readLabels, type E3Grade, type CoverageGrade, type SetupLike, type LabelledTrade } from './e3';
import type { Bar } from '../bars';

export const FLOOR = 0.80;
export const TARGET = 0.90;
export const GRADE_SCHEMA = 'pv-grade/1';
const DAY_MS = 86_400_000;
const WEEK_END_OFFSET_MS = 4 * DAY_MS + 21 * 3_600_000;      // Friday 21:00 UTC, the week's close

export interface GradeInputs {
  e1: { path: string; sha256: string }; e2: { path: string; sha256: string }; e3: { path: string; sha256: string };
  capture: { path: string; sha256: string } | null;
  labels: string | null;
}
export interface Grade {
  schema: typeof GRADE_SCHEMA;
  asset: string; week_monday: string;
  cutoff: string; week_end: string; bars: number;
  inputs: GradeInputs;
  e1: E1Grade; e2: E2Grade; e3: E3Grade; coverage: CoverageGrade;
  floor: number; target: number;
  layers: { e1: number | null; e2: number | null; e3: number | null; coverage: number | null };
  verdict: 'PASS' | 'FAIL';
  why: string[];
}
export interface GradeContext {
  card: Card; plan: E2Plan; e3Card: E3Card;
  /** the week's forward 1H bars: after the card's cutoff, to the week's end */
  bars: readonly Bar[];
  labels: LabelledTrade[] | null;
  judged: E2JudgedRow[] | null;
  controlPair: { positive: number; negative: number } | null;
  paths: { e1: string; e2: string; e3: string };
  shas: { e1: string; e2: string; e3: string };
  capture: string | null;
}

/** the zones the program DRAWS for the week: the synthesis view's drawn zones (schema 2); M1's cards draw every MODERATE+ zone in band */
export function drawnZones(card: Card): Card['zones'] {
  const drawnIds = card.synthesis ? new Set(card.synthesis.zones.filter(s => s.drawn).map(s => s.id)) : null;
  return card.zones.filter(z => drawnIds ? drawnIds.has(z.id) : z.score >= 6 && z.hi >= card.render_policy.band.lo && z.lo <= card.render_policy.band.hi);
}

/** The grading, over data already read. Pure: the tests grade built cards and built bars. */
export function gradeWith(ctx: GradeContext): Grade {
  const { card, plan, e3Card, bars } = ctx;
  const e1 = gradeE1(drawnZones(card).map(z => ({ id: z.id, name: z.name, lo: z.lo, hi: z.hi })), bars, card.unit);
  const e2 = gradeE2(plan.days, ctx.judged, ctx.controlPair);
  const setups: SetupLike[] = e3Card.setups.map(s => ({ setupId: s.setupId, day: s.day, direction: s.direction, entry: s.entry, sl: s.sl, tp: s.tp }));
  const e3 = gradeE3(setups, bars, card.week_monday);
  const coverage = gradeCoverage(setups, ctx.labels, card.unit);
  const captureSha = ctx.capture === null ? null : createHash('sha256').update(readFileSync(ctx.capture)).digest('hex');
  const layers = { e1: e1.score, e2: e2.accuracy, e3: e3.accuracy, coverage: coverage.coverage };
  const why: string[] = [];
  const noGrade: Record<'e1' | 'e2' | 'e3' | 'coverage', string> = { e1: 'nothing tested', e2: e2.gap?.split(':')[0] ?? 'no day calls', e3: 'no setups printed', coverage: 'no label list' };
  for (const k of ['e1', 'e2', 'e3', 'coverage'] as const) {
    const v = layers[k];
    if (v === null) why.push(`${k}: no grade (${noGrade[k]}) - FAIL by the empty-denominator law`);
    else if (v < FLOOR - 1e-12) why.push(`${k}: ${v.toFixed(2)} under the floor ${FLOOR.toFixed(2)}`);
  }
  return {
    schema: GRADE_SCHEMA, asset: card.asset, week_monday: card.week_monday,
    cutoff: card.window.cutoff, week_end: new Date(Date.parse(`${card.week_monday}T00:00:00Z`) + WEEK_END_OFFSET_MS).toISOString(), bars: bars.length,
    inputs: { e1: { path: ctx.paths.e1, sha256: ctx.shas.e1 }, e2: { path: ctx.paths.e2, sha256: ctx.shas.e2 }, e3: { path: ctx.paths.e3, sha256: ctx.shas.e3 }, capture: captureSha === null ? null : { path: ctx.capture!, sha256: captureSha }, labels: ctx.labels === null ? null : `${ctx.labels.length} listed` },
    e1, e2, e3, coverage, floor: FLOOR, target: TARGET, layers,
    verdict: why.length === 0 ? 'PASS' : 'FAIL', why,
  };
}

function arg(name: string): string | null {
  const argv = process.argv.slice(2); const i = argv.indexOf(name);
  if (i === -1) return null;
  const v = argv[i + 1];
  if (v === undefined || v.startsWith('--')) { console.error(`usage: bun m1/src/grade/run.ts --asset <asset> --week <monday> [--dir <dir>] [--labels <json>] [--e2-rows <json> --e2-control <pos>,<neg>] [--capture <png>] [--out <json>]\n  ${name} needs a value`); process.exit(2); }
  return v;
}
function readJson(path: string, what: string): unknown {
  if (!existsSync(path)) throw new Error(`GRADE_INPUT_UNAVAILABLE: ${what} is absent at ${path} - the grade reads what the program printed and nothing else`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Read a week's printed cards and its forward bars, then grade. */
export async function grade(asset: string, monday: string, dir: string, opts: { labels?: string | null; e2Rows?: string | null; e2Control?: string | null; capture?: string | null } = {}): Promise<Grade> {
  const paths = { e1: `${dir}/e1-card-${asset}-${monday}.json`, e2: `${dir}/e2-card-${asset}-${monday}.json`, e3: `${dir}/e3-card-${asset}-${monday}.json` };
  for (const p of Object.values(paths)) if (!existsSync(p)) throw new Error(`GRADE_INPUT_UNAVAILABLE: no card at ${p} - run bun m1/src/run.ts ${asset} ${monday} first`);
  const sealed = readCard(readFileSync(paths.e1, 'utf8'));
  const e2 = readE2Card(readFileSync(paths.e2, 'utf8'), paths.e2);
  const e3 = readE3Card(readFileSync(paths.e3, 'utf8'), paths.e3);
  const card = sealed.card;
  const cutoff = Date.parse(card.window.cutoff), weekEnd = Date.parse(`${monday}T00:00:00Z`) + WEEK_END_OFFSET_MS;
  const bars = (await loadBars(fsSource(), asset, '1H', cutoff, weekEnd + 3_600_000)).filter(b => b.time > cutoff && b.time <= weekEnd);
  const labels: LabelledTrade[] | null = opts.labels ? readLabels(readJson(opts.labels, 'the label list'), opts.labels) : null;
  // the judge's document (m1/src/grade/e2-judge.ts): { rows, controlPair, threshold, sweep, mechanical, ... }; a bare array of rows is accepted too
  const judgedDoc: unknown = opts.e2Rows ? readJson(opts.e2Rows, 'the judged E2 rows') : null;
  if (judgedDoc !== null && !Array.isArray(judgedDoc) && !(isRecord(judgedDoc) && Array.isArray(judgedDoc.rows))) throw new Error(`GRADE_INPUT_MALFORMED: ${opts.e2Rows} is neither an array of judged rows nor the judge's document with a rows array`);
  const judged = judgedDoc === null ? null : Array.isArray(judgedDoc) ? judgedDoc as E2JudgedRow[] : (judgedDoc as { rows: E2JudgedRow[] }).rows;
  let controlPair: { positive: number; negative: number } | null = null;
  const docPair = isRecord(judgedDoc) ? judgedDoc.controlPair : null;
  if (opts.e2Control == null && isRecord(docPair) && typeof docPair.positive === 'number' && typeof docPair.negative === 'number') controlPair = { positive: docPair.positive, negative: docPair.negative };
  if (opts.e2Control) {
    const parts = opts.e2Control.split(',').map(Number);
    if (parts.length !== 2 || parts.some(p => !Number.isFinite(p))) throw new Error(`GRADE_INPUT_MALFORMED: --e2-control must be <positive>,<negative>; got "${opts.e2Control}"`);
    controlPair = { positive: parts[0]!, negative: parts[1]! };
  }
  return gradeWith({ card, plan: e2.plan, e3Card: e3.card, bars, labels, judged, controlPair, paths, shas: { e1: sealed.sha256, e2: e2.sha256, e3: e3.sha256 }, capture: opts.capture ?? null });
}

/** the one line the definition asks for */
export function gradeLine(g: Grade): string {
  return `GRADE ${e1Line(g.e1)} ${e2Line(g.e2)} ${e3Line(g.e3)} ${covLine(g.coverage)} ${g.verdict}`;
}

if (import.meta.main) {
  const asset = arg('--asset') ?? 'DXY', monday = arg('--week');
  if (monday === null) { console.error('usage: bun m1/src/grade/run.ts --asset <asset> --week <monday> [--dir <dir>]'); process.exit(2); }
  const ROOT = new URL('../../../', import.meta.url).pathname;
  const dir = arg('--dir') ?? `${ROOT}m1/out`;
  const capture = arg('--capture');
  if (capture !== null && !existsSync(capture)) throw new Error(`GRADE_INPUT_UNAVAILABLE: the capture is absent at ${capture}`);
  const g = await grade(asset, monday, dir, { labels: arg('--labels'), e2Rows: arg('--e2-rows'), e2Control: arg('--e2-control'), capture });
  const out = arg('--out') ?? `${dir}/grade-${asset}-${monday}.json`;
  writeFileSync(out, JSON.stringify(g, null, 1) + '\n');
  console.log(gradeLine(g));
  for (const w of g.why) console.log(`  ${w}`);
  console.log(`grade file ${out}`);
  process.exit(g.verdict === 'PASS' ? 0 : 1);
}
