/**
 * reconcile.ts - the three passes that turn a board's cells into confirmed strikes.
 * Pass 1 and 2: two tesseract readings of each cell. Pass 3: the System One judge reads each whole
 * cell; where the two OCR readings do not both give a value, it first reads the cell glyph by glyph
 * to propose what OCR missed. A value is CONFIRMED only when the judge's read clears the level
 * derived from the control cells and no valid OCR reading disagrees, unless the judge's own glyph
 * spelling of the cell overrules that reading. Anything else is UNCLEAR: listed, never used.
 *
 * Measured instrument limits (2026-11-24): one image per request; a bold row loses its "b" to OCR;
 * a question's probability depends on how many look-alike options it carries, so candidates stay few.
 */
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { segmentBoard, type CellImage, type Grid } from "./segment.ts";
import { Judge, type Question } from "./judge.ts";
import { isRecord, stringField } from "./json.ts";
import { JUDGE_CONCURRENCY, JUDGE_MIN_CONTROLS, JUDGE_SEPARATION, STRIKE_RANGE, TOOL_ROOT } from "./constants.ts";
import { mapLimit } from "./concurrency.ts";
import { refuse } from "./refusal.ts";

export type Currency = "EUR" | "GBP" | "AUD" | "NZD" | "USD";
export type Unit = "bn" | "mn";
/** An expiry notional is quoted in the base currency of its pair (EUR for EUR/USD, USD for USD/JPY, ...). */
export const BASE_CURRENCY: Readonly<Record<string, Currency>> = { "EUR/USD": "EUR", "GBP/USD": "GBP", "AUD/USD": "AUD", "NZD/USD": "NZD", "USD/JPY": "USD", "USD/CHF": "USD", "USD/CAD": "USD", "EUR/GBP": "EUR" };

/** The eight pairs of the board template, the keys of the table above. */
export const PAIRS: readonly string[] = Object.keys(BASE_CURRENCY);

/** A strike inside its pair's wide range (STRIKE_RANGE, M-24). A pair without a range accepts any finite strike. */
export function strikePlausible(pair: string, strike: number): boolean {
  const range = STRIKE_RANGE[pair];
  return Number.isFinite(strike) && (range === undefined || (strike >= range[0] && strike <= range[1]));
}
/** the refusal an out-of-range read carries */
const notAStrike = (pair: string, read: string): string => `outside the pair's range ${STRIKE_RANGE[pair]?.join("..") ?? "(any)"}: ${read} is not a ${pair} strike (M-24)`;

export interface BoardRow {
  readonly pair: string;
  readonly strike: number;
  readonly notional: number;
  readonly unit: Unit;
  readonly currency: Currency;
  /** the expiry day the board's section assigns, ISO */
  readonly date: string;
  /** where the value was read: the cell crop, both OCR readings, the glyph read, the judge's reads */
  readonly evidence: string;
}

export interface UnclearRow {
  readonly pair: string;
  readonly date: string;
  readonly field: "strike" | "amount" | "unit";
  readonly reason: string;
  readonly evidence: string;
}

export interface ControlNumbers {
  readonly crop: string;
  readonly strike: readonly [number, number];
  readonly amount: readonly [number, number];
  readonly unit?: readonly [number, number];
}

export interface Thresholds {
  readonly strike: number;
  readonly amount: number;
  readonly unit: number;
  readonly controls: readonly ControlNumbers[];
}

export interface BoardRead {
  readonly rows: readonly BoardRow[];
  readonly unclear: readonly UnclearRow[];
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
const NONE = "none of these";
const GLYPH_QUESTION: Question = {
  type: "choice",
  instructions: "Which single character is printed in this picture?",
  criteria: Object.fromEntries([...DIGITS.map((d) => [d, `the character is the digit ${d}`]), ["other", "the character is not a digit (a letter, a bracket, a symbol, a dash)"]]),
};
const STRIKE_QUESTION = "Which strike price is printed in this cell?";
const AMOUNT_QUESTION = "Which notional amount is printed in this cell?";
/** Asked only when no OCR pass read a unit, to cross-check the unit the whole-cell read implies. */
const UNIT_QUESTION: Question = {
  type: "choice",
  instructions: "Which letters end the notional amount in this cell?",
  criteria: { bn: "the amount ends with the letters bn (billions)", mn: "the amount ends with the letter m or the letters mn (millions)", [NONE]: "the amount ends with other letters or none" },
};

interface Choice {
  readonly p: number;
  readonly pick: string;
  readonly probabilities: Readonly<Record<string, number>>;
  /** the first read, when a confirmation round followed */
  readonly first?: string;
}

export interface Reading {
  readonly strike?: string;
  readonly amount?: string;
}

interface FixtureLabel {
  readonly strike: string;
  readonly notional: string;
  readonly verified: boolean;
  readonly crop?: string;
}

/** "b" and "bn" are billions, "m" and "mn" millions. */
function normaliseUnit(unit: string): Unit {
  const u = unit.toLowerCase();
  return u === "b" || u === "bn" ? "bn" : "mn";
}

/** The digits of an amount string such as "2.9bn" -> "2.9". */
function digitsOf(value: string): string {
  const i = value.search(/[a-z]/i);
  return i < 0 ? value : value.slice(0, i);
}

function unitOf(value: string): string {
  const i = value.search(/[a-z]/i);
  return i < 0 ? "" : value.slice(i);
}

/** Grammar of a cell: optional dash, a strike with a decimal point, then a number and a unit letter. */
export function parseOcr(text: string): Reading {
  const t = text.replace(/\s+/g, "");
  const strike = /^[-–]?(\d{1,3}\.\d{2,5})/.exec(t)?.[1];
  const rest = strike === undefined ? t : t.slice(t.indexOf(strike) + strike.length);
  const m = /(\d{1,5}(?:\.\d{1,3})?)[A-Za-z$€£]{0,4}?(bn|mn|b|m)(?![a-z0-9])/i.exec(rest);
  const amount = m === null ? undefined : `${m[1]}${normaliseUnit(m[2])}`;
  return { strike, amount };
}

/** The readings of one digit group: a missing, a spurious or a misplaced decimal point, and a currency sign misread as a leading digit. */
function digitVariants(token: string): string[] {
  const out = new Set<string>();
  const add = (v: string) => {
    if (/^\d{1,3}(\.\d{1,4})?$/.test(v) && v.length >= 2) out.add(v);
  };
  const placed = (digits: string) => {
    add(digits);
    for (let i = 1; i < digits.length; i += 1) add(`${digits.slice(0, i)}.${digits.slice(i)}`);
  };
  const bare = token.replace(/\./g, "");
  placed(bare);
  if (bare.length >= 2) placed(bare.slice(1));
  return [...out];
}

/** The judge's glyph read of one cell (one entry per glyph, dots included), as number tokens in print order. */
function glyphTokens(cell: CellImage, read: readonly string[]): string[] {
  const tokens: string[] = [];
  let current = "";
  const items = cell.glyphs.map((g, i) => (g.dotLike ? "." : read[i] ?? "other"));
  for (const item of [...items, "x"]) {
    if (item === "." || (DIGITS as readonly string[]).includes(item)) current += item;
    else if (current.length > 0) {
      if (/\d/.test(current)) tokens.push(current.replace(/^\.+|\.+$/g, ""));
      current = "";
    }
  }
  return tokens;
}

/** The control pair's distractor: the value with its last digit raised by one. */
function bumpLastDigit(value: string): string {
  const i = digitsOf(value).length - 1;
  return i < 0 ? value : `${value.slice(0, i)}${(Number(value[i]) + 1) % 10}${value.slice(i + 1)}`;
}

type Verdict = "CONFIRMED" | "UNCLEAR";

interface FieldJudgement {
  verdict: Verdict;
  reason: string;
  /** the valid OCR readings that differ from the judge's pick; each needs an arbitration */
  conflicts: readonly string[];
}

/** The judge's read of one field against the level derived from the control cells. */
function judgeField(pick: string, p: number, threshold: number, ocrValues: readonly (string | undefined)[], candidates: readonly string[]): FieldJudgement {
  if (pick === NONE) return { verdict: "UNCLEAR", reason: "the judge reads none of the candidate values in the cell", conflicts: [] };
  if (!candidates.includes(pick)) return { verdict: "UNCLEAR", reason: `the judge names ${pick}, which no reader proposed`, conflicts: [] };
  if (p < threshold) return { verdict: "UNCLEAR", reason: `judge probability ${p.toFixed(3)} below the level ${threshold.toFixed(3)}`, conflicts: [] };
  const conflicts = ocrValues.filter((v): v is string => v !== undefined && v !== pick);
  return conflicts.length === 0 ? { verdict: "CONFIRMED", reason: "", conflicts } : { verdict: "UNCLEAR", reason: `the judge reads ${pick} but OCR reads ${conflicts.join(", ")}`, conflicts };
}

/** A closed-choice question: every candidate is its own described clause ("the strike price is 1.1100"), plus "none of these". */
function choiceQuestion(instructions: string, noun: string, candidates: readonly string[]): Question {
  return { type: "choice", instructions, criteria: Object.fromEntries([...candidates.map((c) => [c, `the ${noun} is ${c}`]), [NONE, `the ${noun} is none of these`]]) };
}

/** One request per image. */
async function askImage(judge: Judge, questions: Readonly<Record<string, Question>>, image: Uint8Array): Promise<Record<string, Choice>> {
  const answers = await judge.ask(questions, image);
  const out: Record<string, Choice> = {};
  for (const [id, answer] of Object.entries(answers)) {
    if (answer.type !== "choice") refuse("JUDGE_RESPONSE_UNREADABLE", `question ${id} is a choice but was not answered as one`, "the adapter changed; re-measure its contract");
    const pick = Object.entries(answer.probabilities).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (pick === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `choice question ${id} carries no option probabilities`, "the adapter changed; re-measure its contract");
    out[id] = { p: answer.p, pick, probabilities: answer.probabilities };
  }
  return out;
}

interface Control {
  readonly pair: string;
  readonly date: string;
  readonly strike: string;
  readonly notional: string;
  readonly crop: string;
}

/** The eye-verified control cells, read from fixtures/controls.json: every crop was opened and read by eye before it became a control. */
function controls(): readonly Control[] {
  const raw: unknown = JSON.parse(readFileSync(join(TOOL_ROOT, "fixtures", "controls.json"), "utf8"));
  const list: unknown = isRecord(raw) ? raw.controls : undefined;
  if (!Array.isArray(list)) return [];
  return list.flatMap((l: unknown) => {
    const r = isRecord(l) ? l : {};
    const pair = stringField(r, "pair");
    const date = stringField(r, "date");
    const strike = stringField(r, "strike");
    const notional = stringField(r, "notional");
    const crop = stringField(r, "crop");
    return pair === undefined || date === undefined || strike === undefined || notional === undefined || crop === undefined ? [] : [{ pair, date, strike, notional, crop }];
  });
}

/** [probability of the truth, probability of its one-digit neighbour] */
function pair(probabilities: Readonly<Record<string, number>>, truth: string, distractor: string): readonly [number, number] {
  return [probabilities[truth] ?? 0, probabilities[distractor] ?? 0];
}

function requireSeparation(crop: string, field: string, [pTrue, pFalse]: readonly [number, number]): void {
  if (pTrue - pFalse < JUDGE_SEPARATION) {
    refuse("JUDGE_CALIBRATION_FAILED", `control ${basename(crop)} ${field}: truth ${pTrue.toFixed(3)}, its neighbour ${pFalse.toFixed(3)}, separation ${(pTrue - pFalse).toFixed(3)} below ${JUDGE_SEPARATION}`, "the judge is blind on this image family today; do not read boards until every control separates");
  }
}

/**
 * Derive this run's acceptance levels from the eye-verified control cells (C-21): for each control
 * the probability of its truth and of its one-digit neighbour; the level of a question family is
 * half of the highest false and the lowest true. Every control must separate by JUDGE_SEPARATION.
 */
export async function calibrate(judge: Judge): Promise<Thresholds> {
  const all = controls();
  if (all.length < JUDGE_MIN_CONTROLS) refuse("JUDGE_FIXTURE_MISSING", `fixtures/controls.json carries ${all.length} eye-verified control cells, fewer than ${JUDGE_MIN_CONTROLS}`, "cut and eye-verify more control cells");
  const pairs = await mapLimit(all, JUDGE_CONCURRENCY, async (c): Promise<ControlNumbers> => {
    const image = new Uint8Array(readFileSync(join(TOOL_ROOT, c.crop)));
    const asked = await askImage(judge, { strike: choiceQuestion(STRIKE_QUESTION, "strike price", [c.strike, bumpLastDigit(c.strike)]), amount: choiceQuestion(AMOUNT_QUESTION, "notional amount", [c.notional, bumpLastDigit(c.notional)]), unit: UNIT_QUESTION }, image);
    const truthUnit = normaliseUnit(unitOf(c.notional));
    return { crop: c.crop, strike: [asked.strike.probabilities[c.strike] ?? 0, asked.strike.probabilities[bumpLastDigit(c.strike)] ?? 0], amount: [asked.amount.probabilities[c.notional] ?? 0, asked.amount.probabilities[bumpLastDigit(c.notional)] ?? 0], unit: [asked.unit.probabilities[truthUnit] ?? 0, asked.unit.probabilities[truthUnit === "bn" ? "mn" : "bn"] ?? 0] };
  });
  const bounds = { strike: { falseMax: 0, trueMin: 1 }, amount: { falseMax: 0, trueMin: 1 }, unit: { falseMax: 0, trueMin: 1 } };
  for (const c of pairs) {
    for (const field of ["strike", "amount", "unit"] as const) {
      const value = c[field];
      if (value === undefined) continue;
      requireSeparation(c.crop, field, value);
      bounds[field].falseMax = Math.max(bounds[field].falseMax, value[1]);
      bounds[field].trueMin = Math.min(bounds[field].trueMin, value[0]);
    }
  }
  const half = (x: { falseMax: number; trueMin: number }): number => (x.falseMax + x.trueMin) / 2;
  return { strike: half(bounds.strike), amount: half(bounds.amount), unit: half(bounds.unit), controls: pairs };
}

/** The expiry day of a cell: sections run top to bottom, one day label each; a boundary is the midpoint between two labels. */
function sectionDate(cell: CellImage, grid: Grid, pageDate: string): string {
  const y = (cell.y0 + cell.y1) / 2;
  const first = grid.labels[0];
  if (first === undefined) refuse("BOARD_DAY_LABEL_UNREAD", "the board carries no day label", "the board's day label changed shape; re-measure it");
  let label = first;
  for (let i = 1; i < grid.labels.length; i += 1) {
    if (y >= (grid.labels[i - 1].y + grid.labels[i].y) / 2) label = grid.labels[i];
  }
  for (let delta = -7; delta <= 7; delta += 1) {
    const d = new Date(`${pageDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    if (d.getUTCDate() === label.day && d.getUTCMonth() + 1 === label.month) return d.toISOString().slice(0, 10);
  }
  return refuse("BOARD_DAY_LABEL_UNREAD", `day label ${label.day}/${label.month} fits no day within a week of the page date ${pageDate}`, "the board's day label changed shape; re-measure it");
}

/**
 * The candidates of one field. Two OCR readings that agree are the whole list. When they disagree,
 * or one is missing, the glyph read proposes its digit variants as well (a missing, a spurious or a
 * misplaced decimal point, a currency sign misread as a leading digit).
 */
function fieldCandidates(ocr: readonly (string | undefined)[], token: string | undefined, fallbackUnits: readonly string[] | null): string[] {
  const valid = [...new Set(ocr.filter((v): v is string => v !== undefined))];
  if (ocr[0] !== undefined && ocr[0] === ocr[1]) return valid;
  const variants = token === undefined ? [] : digitVariants(token);
  if (fallbackUnits === null) return [...new Set([...valid, ...variants])];
  const units = valid.length > 0 ? [...new Set(valid.map(unitOf))] : fallbackUnits;
  return [...new Set([...valid, ...units.flatMap((u) => variants.map((v) => `${v}${u}`))])];
}

interface FieldSupport {
  readonly ocr: (string | undefined)[];
  /** the judge's glyph read of the field, for the audit */
  readonly spelled: string | undefined;
  readonly candidates: string[];
}

interface Support {
  readonly strike: FieldSupport;
  readonly amount: FieldSupport & { readonly unitFromJudge: boolean };
  /** the glyph read of the cell, for the audit */
  readonly glyphs: string;
}

/** Read an image board: segment it, run the three passes, confirm cell by cell. */
export async function readImageBoard(judge: Judge, imagePath: string, workDir: string, pageDate: string, thresholds: Thresholds): Promise<BoardRead> {
  const grid = segmentBoard(imagePath, workDir, pageDate);
  const zoomOf = (cell: CellImage): Uint8Array => new Uint8Array(readFileSync(cell.zoom));
  const support = new Map<CellImage, Support>();
  await mapLimit(grid.cells, JUDGE_CONCURRENCY, async (cell) => {
    const a = parseOcr(cell.textA);
    const b = parseOcr(cell.textB);
    let tokens: string[] = [];
    if (a.strike === undefined || b.strike === undefined || a.strike !== b.strike || a.amount === undefined || b.amount === undefined || a.amount !== b.amount) {
      // the OCR readings do not agree: the judge reads the cell glyph by glyph to propose what OCR missed or misread
      const read = await mapLimit(cell.glyphs, JUDGE_CONCURRENCY, async (g) => (g.dotLike ? "." : (await askImage(judge, { g: GLYPH_QUESTION }, new Uint8Array(readFileSync(g.file)))).g.pick));
      tokens = glyphTokens(cell, read);
    }
    support.set(cell, {
      strike: { ocr: [a.strike, b.strike], spelled: tokens[0], candidates: fieldCandidates([a.strike, b.strike], tokens[0], null) },
      amount: { ocr: [a.amount, b.amount], spelled: tokens[tokens.length - 1], candidates: fieldCandidates([a.amount, b.amount], tokens[tokens.length - 1], ["bn", "mn"]), unitFromJudge: a.amount === undefined && b.amount === undefined },
      glyphs: tokens.join(" | "),
    });
  });

  // Pass 3, first read. A field no reader proposed a value for is unclear by definition; it is never asked.
  const reads = new Map<CellImage, Record<string, Choice>>();
  await mapLimit(grid.cells, JUDGE_CONCURRENCY, async (cell) => {
    const s = support.get(cell);
    if (s === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `cell ${cell.ci}/${cell.ri} was not prepared`, "the cell pass dropped a cell; re-run the board");
    const questions: Record<string, Question> = {};
    if (s.strike.candidates.length > 0) questions.strike = choiceQuestion(STRIKE_QUESTION, "strike price", s.strike.candidates);
    if (s.amount.candidates.length > 0) questions.amount = choiceQuestion(AMOUNT_QUESTION, "notional amount", s.amount.candidates);
    if (s.amount.unitFromJudge && questions.amount !== undefined) questions.unit = UNIT_QUESTION;
    reads.set(cell, Object.keys(questions).length === 0 ? {} : await askImage(judge, questions, zoomOf(cell)));
  });

  // Confirmation round. The acceptance levels were derived on two-option controls (the truth against
  // its one-digit neighbour); a question that carried more options spreads its probability over
  // look-alikes (measured: 0.89-0.94 for a right answer among four to six). A field that was asked
  // with more than two options is asked once more in the control's own shape.
  await mapLimit(grid.cells, JUDGE_CONCURRENCY, async (cell) => {
    const s = support.get(cell);
    const read = reads.get(cell);
    if (s === undefined || read === undefined) return;
    const again: Record<string, Question> = {};
    if (s.strike.candidates.length > 2 && read.strike !== undefined && read.strike.pick !== NONE) again.strike = choiceQuestion(STRIKE_QUESTION, "strike price", [read.strike.pick, bumpLastDigit(read.strike.pick)]);
    if (s.amount.candidates.length > 2 && read.amount !== undefined && read.amount.pick !== NONE) again.amount = choiceQuestion(AMOUNT_QUESTION, "notional amount", [read.amount.pick, bumpLastDigit(read.amount.pick)]);
    if (Object.keys(again).length === 0) return;
    const confirmed = await askImage(judge, again, zoomOf(cell));
    if (confirmed.strike !== undefined && read.strike !== undefined) read.strike = { ...confirmed.strike, first: `${read.strike.pick}@${read.strike.p.toFixed(3)}` };
    if (confirmed.amount !== undefined && read.amount !== undefined) read.amount = { ...confirmed.amount, first: `${read.amount.pick}@${read.amount.p.toFixed(3)}` };
  });

  // Arbitration round. A valid OCR reading that differs from the judge's pick is settled in the
  // control's own shape: the pick against that reading, two options. Every arbitration must return
  // the pick above the level, or the field is unclear.
  const judgements = new Map<CellImage, { strike: FieldJudgement; amount: FieldJudgement }>();
  for (const cell of grid.cells) {
    const s = support.get(cell);
    const read = reads.get(cell);
    if (s === undefined || read === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `cell ${cell.ci}/${cell.ri} was not answered`, "the adapter dropped a question; re-run the board");
    judgements.set(cell, {
      strike: read.strike === undefined ? { verdict: "UNCLEAR", reason: "no reader proposed a strike for this cell", conflicts: [] } : judgeField(read.strike.pick, read.strike.p, thresholds.strike, s.strike.ocr, s.strike.candidates),
      amount: read.amount === undefined ? { verdict: "UNCLEAR", reason: "no reader proposed a notional amount for this cell", conflicts: [] } : judgeField(read.amount.pick, read.amount.p, thresholds.amount, s.amount.ocr, s.amount.candidates),
    });
  }
  await mapLimit(grid.cells, JUDGE_CONCURRENCY, async (cell) => {
    const s = support.get(cell);
    const read = reads.get(cell);
    const j = judgements.get(cell);
    if (s === undefined || read === undefined || j === undefined) return;
    const questions: Record<string, Question> = {};
    if (read.strike !== undefined) j.strike.conflicts.forEach((c, i) => (questions[`strike_${i}`] = choiceQuestion(STRIKE_QUESTION, "strike price", [read.strike?.pick ?? NONE, c])));
    if (read.amount !== undefined) j.amount.conflicts.forEach((c, i) => (questions[`amount_${i}`] = choiceQuestion(AMOUNT_QUESTION, "notional amount", [read.amount?.pick ?? NONE, c])));
    if (Object.keys(questions).length === 0) return;
    const arbitrated = await askImage(judge, questions, zoomOf(cell));
    for (const [field, judgement] of [["strike", j.strike], ["amount", j.amount]] as const) {
      const answers = judgement.conflicts.map((_, i) => arbitrated[`${field}_${i}`]);
      const allAgree = answers.every((answer) => answer !== undefined && answer.pick === read[field]?.pick && answer.p >= thresholds[field]);
      if (allAgree) {
        judgement.verdict = "CONFIRMED";
        judgement.reason = `overruled an OCR reading of ${judgement.conflicts.join(", ")} by arbitration (${answers.map((answer) => `${answer.pick}@${answer.p.toFixed(3)}`).join(", ")})`;
        judgement.conflicts = [];
      }
    }
  });

  const rows: BoardRow[] = [];
  const unclear: UnclearRow[] = [];
  for (const cell of grid.cells) {
    const s = support.get(cell);
    const read = reads.get(cell);
    const j = judgements.get(cell);
    if (s === undefined || read === undefined || j === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `cell ${cell.ci}/${cell.ri} was not answered`, "the adapter dropped a question; re-run the board");
    const { strike: strikeRead, amount: amountRead, unit: unitRead } = read;
    // when no OCR pass read a unit, the unit question must agree with the amount the judge read
    const unitAgrees = !s.amount.unitFromJudge || j.amount.verdict === "UNCLEAR" || (unitRead !== undefined && amountRead !== undefined && unitRead.pick === unitOf(amountRead.pick) && unitRead.p >= thresholds.unit);
    const shown = (c: Choice | undefined): string => (c === undefined ? "not asked" : `${c.first === undefined ? "" : `${c.first} then `}${c.pick}@${c.p.toFixed(3)}`);
    const evidence = `${basename(cell.zoom)} A=${JSON.stringify(cell.textA)} B=${JSON.stringify(cell.textB)} glyphs=${s.glyphs} judge=${shown(strikeRead)},${shown(amountRead)},${shown(unitRead)}`;
    const date = sectionDate(cell, grid, pageDate);
    if (j.strike.verdict === "UNCLEAR") unclear.push({ pair: cell.pair, date, field: "strike", reason: j.strike.reason, evidence });
    if (j.amount.verdict === "UNCLEAR") unclear.push({ pair: cell.pair, date, field: "amount", reason: j.amount.reason, evidence });
    if (j.amount.verdict === "CONFIRMED" && !unitAgrees) unclear.push({ pair: cell.pair, date, field: "unit", reason: "no OCR pass read a unit and the unit question does not confirm the unit of the amount the judge read", evidence });
    if (j.strike.verdict === "CONFIRMED" && j.amount.verdict === "CONFIRMED" && unitAgrees && strikeRead !== undefined && amountRead !== undefined) {
      // M-24: a confirmed read outside its pair's range is not a strike - UNCLEAR, named, never a row
      if (!strikePlausible(cell.pair, Number(strikeRead.pick))) unclear.push({ pair: cell.pair, date, field: "strike", reason: notAStrike(cell.pair, strikeRead.pick), evidence });
      else rows.push({ pair: cell.pair, strike: Number(strikeRead.pick), notional: Number(digitsOf(amountRead.pick)), unit: normaliseUnit(unitOf(amountRead.pick)), currency: BASE_CURRENCY[cell.pair], date, evidence });
    }
  }
  return { rows, unclear };
}
