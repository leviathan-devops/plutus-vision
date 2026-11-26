#!/usr/bin/env bun
/**
 * run.ts - the entry of e1-zone-render: arguments, the harness, the task graph (blueprint sections 9 and 14).
 * Every stage is a durable task of the aether v2 runtime: a pure stage recomputes on resume, a
 * side-effecting stage commits its intent before it acts. A stage that refuses ends the graph with
 * that token on stdout and exit 17. Exit 0 carries the VERDICT.
 *
 *   bun --no-install src/run.ts --asset DXY --week 2026-11-09 \
 *        --pinebox-session <session> --pinebox-instance 1 \
 *        [--options-mode FRIDAY_17_ET|DAY1_MORNING] [--analyst-evidence FILE] [--browser-cli <path>] [--no-render]
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BASELINE_ONLY_TITLE_TEXT, BASELINE_TITLE_TEXT, JUDGE_URL, TOOL_ROOT } from "./constants.ts";
import { Refusal, refuse } from "./refusal.ts";
import { loadRuntime, openE1Harness, stage, effectStage } from "./harness.ts";
import { boundaries, plusDays, type Boundaries, type OptionsMode } from "./boundary.ts";
import { assertPriorWeekComplete, loadBars, toDaily, toWeekly, type Bar } from "./bars.ts";
import { Judge } from "./judge.ts";
import { calibrate, type BoardRow, type Thresholds, type UnclearRow } from "./reconcile.ts";
import { filterCheckpoint, protocolA, type ProtocolAResult } from "./protocolA.ts";
import { h10Release, type H10Release } from "./h10.ts";
import { calibrateStatedLevel, harvestAnalystLevels, recordedAnalystLevels, type AnalystHarvest } from "./analyst.ts";
import { derivativesArena, type Derivatives } from "./derivatives.ts";
import { p1 } from "./p1.ts";
import { p2 } from "./p2.ts";
import { p3 } from "./p3.ts";
import { p5, trendOf } from "./p5.ts";
import { p6 } from "./p6.ts";
import { p8 } from "./p8.ts";
import { p9 } from "./p9.ts";
import { synthesize } from "./synthesis.ts";
import { applyZoneProperties } from "./zoneprops.ts";
import { PageExecutor } from "./browser.ts";
import { Pinebox } from "./pinebox.ts";
import { baselinePart, composePine } from "./pine.ts";
import { baselineCheck, geometryChecks, lszConsistency, pineChecks, readTargets, renderChecks, targetDiff, type Check } from "./verify.ts";
import type { DailyBar, WeeklyBar } from "./bars.ts";
import type { E1Card, Level, Strike, Zone } from "./types.ts";

const DECIMALS = 3;
const FIRST_COMPUTE_ID = 1_000_000; // pillar levels are numbered after the analyst levels of the evidence stage
const OPTIONS_MODES: readonly OptionsMode[] = ["FRIDAY_17_ET", "DAY1_MORNING"];
/** the one validated way a command-line string becomes an OptionsMode */
const isOptionsMode = (v: string): v is OptionsMode => (OPTIONS_MODES as readonly string[]).includes(v);

interface Args {
  readonly asset: string;
  readonly week: string;
  readonly optionsMode: OptionsMode;
  readonly pineboxSession: string;
  readonly pineboxInstance: number;
  readonly browserId: number;
  readonly browserSession: string;
  readonly analystEvidence: string | null;
  readonly render: boolean;
  /** the page executor's command (--browser-cli or PV_BROWSER_CLI); undefined = the program's own */
  readonly browserCli: string | undefined;
}

function parseArgs(argv: readonly string[]): Args {
  const get = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i === -1 || argv[i + 1] === undefined ? undefined : argv[i + 1];
  };
  const required = (name: string): string => {
    const v = get(name);
    if (v === undefined) {
      console.error(`usage: bun --no-install src/run.ts --asset DXY --week YYYY-MM-DD --pinebox-session S --pinebox-instance N [--options-mode FRIDAY_17_ET|DAY1_MORNING] [--analyst-evidence FILE] [--no-render]\n  ${name} is required`);
      process.exit(2);
    }
    return v;
  };
  const asset = required("--asset");
  const week = required("--week");
  const pineboxSession = required("--pinebox-session");
  const instance = Number(required("--pinebox-instance"));
  const modeArg = get("--options-mode");
  if (asset !== "DXY") refuse("ASSET_UNSUPPORTED", `--asset ${asset}: this build maps DXY only`, "the pair translation of EUR/USD, GBP/USD and AUD/USD is a later phase");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) refuse("WEEK_UNREADABLE", `--week ${week} is not an ISO date`, "give the Monday of the data week as YYYY-MM-DD");
  if (!Number.isInteger(instance) || instance < 0 || instance > 9) refuse("BAD_ARGS", `--pinebox-instance ${instance}: a Pinebox instance is 0..9`, "pass this session's Pinebox instance");
  if (modeArg !== undefined && !isOptionsMode(modeArg)) refuse("OPTIONS_MODE_UNKNOWN", `--options-mode ${modeArg}`, `one of ${OPTIONS_MODES.join(", ")}`);
  const mode: OptionsMode = modeArg ?? "FRIDAY_17_ET";
  const browserId = Number(get("--browser-id") ?? "61");
  if (!Number.isInteger(browserId) || browserId < 10 || browserId > 99) refuse("BAD_ARGS", `--browser-id ${browserId}: a browser instance is 10..99 (0..9 belong to Pinebox)`, "pass a free core computer id");
  const evidence = get("--analyst-evidence") ?? null;
  if (evidence !== null && !existsSync(evidence)) refuse("ANALYST_EVIDENCE_UNREADABLE", `${evidence} does not exist`, "record the evidence file first");
  return { asset, week, optionsMode: mode, pineboxSession, pineboxInstance: instance, browserId, browserSession: get("--browser-session") ?? "e1-tool", browserCli: [get("--browser-cli"), process.env.PV_BROWSER_CLI].find((v) => typeof v === "string" && v.trim().length > 0), analystEvidence: evidence, render: !argv.includes("--no-render") };
}

const r3 = (x: number): number => Math.round((x + 1e-12) * 1000) / 1000;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface Evidence {
  readonly b: Boundaries;
  readonly b1h: readonly Bar[];
  readonly b4h: readonly Bar[];
  readonly b15: readonly Bar[];
  readonly b30: readonly Bar[];
  readonly eur: readonly Bar[];
  readonly gbp: readonly Bar[];
  readonly daily: readonly DailyBar[];
  readonly weekly: readonly WeeklyBar[];
}

interface ComputeInput {
  readonly bars: Evidence;
  readonly board: { readonly rows: readonly BoardRow[]; readonly unclear: readonly UnclearRow[]; readonly excluded: readonly { readonly date: string; readonly reason: string }[] };
  readonly h10: { readonly release: string; readonly column: string; readonly rates: Readonly<Record<string, number>> };
  readonly analyst: AnalystHarvest;
  readonly derivatives: Derivatives;
}

/** The bars evidence of a run, read back from its file. */
function readBarsEvidence(path: string): Evidence {
  return JSON.parse(readFileSync(path, "utf8")) as Evidence;
}

/** L1 COMPUTE: the nine pillars as 5.3.3 states them, then the Synthesis Engine and the zone properties. */
function compute(i: ComputeInput): E1Card {
  const { b } = i.bars;
  let next = FIRST_COMPUTE_ID;
  const nextId = (): number => next++;
  const audit: string[] = [`# E1 zone map - DXY, data week ${b.weekMonday}..${b.weekFriday}`, `Data As-Of: ${new Date(b.reportAsOfMs).toISOString()} (Friday 17:00 ET) - bars, posts and notes dated after it are not read.`, `Options cut-off: ${new Date(b.optionsCutoffMs).toISOString()} (${b.optionsMode})`];
  const last = assertPriorWeekComplete(i.bars.daily, i.bars.b1h, b.weekMonday);
  const spot = r3(last.close);
  const priorFriday = plusDays(b.weekMonday, -3);
  const weekly = i.bars.weekly;
  const piv = p1(weekly[weekly.length - 1], i.bars.daily, weekly, nextId);
  audit.push("\n## PILLAR 1 - multi-timeframe pivot engine", ...piv.lines);
  const mas = p2([...([15, 30, 60, 240].map((tf): [string, number[]] => [`${tf}m`, (tf === 15 ? i.bars.b15 : tf === 30 ? i.bars.b30 : tf === 60 ? i.bars.b1h : i.bars.b4h).map((x) => x.close)])), ["D1", i.bars.daily.map((d) => d.close)], ["W1", weekly.map((w) => w.close)]], nextId);
  audit.push("\n## PILLAR 2 - moving average confluence grid", ...mas.lines);
  const p3r = p3(i.board.rows, i.h10.rates, nextId);
  const p8r = p8(i.board.rows, i.h10.rates, nextId);
  audit.push(`\n## PILLAR 3 - component conversion (H.10 release ${i.h10.release}, column ${i.h10.column})`, ...p3r.lines, "\n## PILLAR 8 - EUR/USD strike to DXY primary conversion (K factor audit)", ...p8r.kFactorAudit);
  audit.push(`\n## PILLAR 4 - institutional commentary harvesting (${i.analyst.mode})`, ...i.analyst.lines);
  for (const n of i.analyst.noCoverage) audit.push(`  [NO DATA] ${n}`);
  const struct = p5({ daily: i.bars.daily, b4h: i.bars.b4h, spot, boundaryDate: priorFriday }, nextId);
  audit.push("\n## PILLAR 5 - structural extreme scan, price anchors and liquidity engineering", ...struct.lines);
  const p6r = p6({ low: weekly[weekly.length - 1].low, high: weekly[weekly.length - 1].high }, struct.scanRange, nextId);
  audit.push("\n## PILLAR 6 - fibonacci retracement and round number grid", ...p6r.lines);
  audit.push("\n## PILLAR 7 - derivatives arena boundary definition", ...i.derivatives.lines);
  audit.push("\n## PILLAR 9 - zone failure prediction", "  the Pressure Degree's Failure Probability is printed with every zone (zfpOf); the Pillar 9 procedure is a named token");
  const syn = synthesize({ levels: [...piv.levels, ...mas.levels, ...p3r.levels, ...p8r.levels, ...i.analyst.levels, ...struct.levels, ...p6r.levels], spot, daily: i.bars.daily, window: struct.window, zones4h: struct.zones4h, swings4h: struct.swings4h });
  const zones = syn.zones as Zone[];
  const properties = applyZoneProperties(zones, i.bars.b4h, spot, priorFriday, syn.zones4hUsed);
  audit.push("\n## SYNTHESIS - confluence scoring and zone assembly", ...syn.lines, "\n## ZONE PROPERTIES - BoM/MoM, reaction counter, sweep status", ...properties, `\n  trend of the Step 0f noise rule (D1 close against the D1 EMA50): ${trendOf(i.bars.daily.map((d) => d.close))}`);
  const strikes: Strike[] = syn.scored.flatMap((l) => (l.strike === undefined ? [] : [l.strike]));
  const overrides = syn.scored.flatMap((l) => (l.override === undefined || l.strike === undefined ? [] : [{ row: i.board.rows.find((r) => r.pair === l.strike?.pair && r.strike === l.strike?.price), justification: l.override }])).flatMap((o) => (o.row === undefined ? [] : [{ row: o.row, justification: o.justification }]));
  const filterCheckpointLines = [...new Set(i.board.rows.map((r) => r.date))].sort().flatMap((date) => filterCheckpoint(DAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()], date, i.board.rows.filter((r) => r.date === date), i.board.unclear.filter((u) => u.date === date).length, i.h10.rates, overrides));
  for (const x of i.board.excluded) audit.push(`  ${x.date}: ${x.reason}`);
  for (const u of i.board.unclear) audit.push(`  UNCLEAR - NEEDS MANUAL CONFIRM: ${u.date} ${u.pair} ${u.field}: ${u.reason} <= ${u.evidence}`);
  audit.push("\n## FILTER CHECKPOINT (Protocol A step 6)", ...filterCheckpointLines);
  const zoneLines = syn.zones.map((z) => `  #${z.rank} ${z.rendered ? "RENDERED" : "in map only"} [${z.bottom.toFixed(DECIMALS)}-${z.top.toFixed(DECIMALS)}] ${z.name} | ${z.degree} | ${z.zfpText}${z.breakoutRisk ? " BREAKOUT RISK" : ""} | score ${z.score.toFixed(1)} (technical ${z.dims.technical} options ${z.dims.options} analyst ${z.dims.analyst} structural ${z.dims.structural} psychological ${z.dims.psychological} regime ${z.dims.regime} bonus ${z.bonus}) | Tier ${z.tier} | ${z.bomMom} | ${z.status} | ${z.sweep}${z.core ? ` | core ${z.core.map((x) => x.toFixed(DECIMALS)).join("-")}` : ""}`);
  audit.push("\n## RESULT - DXY IP zone map, ranked (at most six rendered)", ...zoneLines);
  return {
    asset: "DXY",
    week: b.weekMonday,
    reportAsOf: new Date(b.reportAsOfMs).toISOString(),
    optionsCutoff: new Date(b.optionsCutoffMs).toISOString(),
    spot,
    zones,
    lsz: [...struct.lsz, ...syn.lszHidden],
    fourHourZones: syn.zones4hUsed,
    optionStrikes: strikes,
    levels: [...syn.scored],
    orderBlocks: struct.orderBlocks,
    gaps: syn.gaps,
    pivotAudit: piv.lines,
    kFactorAudit: p8r.kFactorAudit,
    filterCheckpoint: filterCheckpointLines,
    missingData: i.derivatives.status.includes("[NO DATA") ? [i.derivatives.status] : [],
    tokens: [...new Set([...struct.tokens, ...p6r.tokens, ...p8r.tokens, ...p9().tokens, ...syn.tokens])],
    audit,
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const outDir = join(TOOL_ROOT, "out", `${args.asset}-${args.week}`);
  mkdirSync(outDir, { recursive: true });
  const judge = new Judge(JUDGE_URL);
  const rt = await loadRuntime(TOOL_ROOT);
  const pd = rt.pd;
  // --browser-cli (or PV_BROWSER_CLI): the page executor's command this run drives. Default: the program's own
  // (e1-tool/executor/executor) - the program depends on no other tool's installed runtime.
  const browser = new PageExecutor(args.browserId, args.browserSession, args.browserCli);
  const pinebox = new Pinebox(args.pineboxInstance, args.pineboxSession);
  const pinePath = join(outDir, `trident_v533_${args.week.replaceAll("-", "")}-${plusDays(args.week, 4).replaceAll("-", "")}_${args.week.slice(0, 4)}.pine`);
  const baselineOnlyPath = join(outDir, "baseline-only.pine");
  const capturePath = join(outDir, "capture.png");
  const previousShaPath = join(outDir, "previous-capture.sha");
  const targetsPath = join(TOOL_ROOT, "targets", `approved-${args.week}-${args.asset}.json`);
  const stages = {
    boundaries: stage<{ readonly week: string; readonly optionsMode: OptionsMode }, Boundaries>(pd, "e1-boundaries", async (a) => boundaries(a.week, a.optionsMode)),
    bars: stage<Boundaries, string>(pd, "e1-bars", async (b) => {
      // the bars ride in a file, not in the task state: six series in every checkpoint would weigh the transcript down
      const before = b.reportAsOfMs;
      const b1h = loadBars("TVC_DXY", 60, before);
      const daily = toDaily(b1h);
      const path = join(outDir, "bars.json");
      writeFileSync(path, JSON.stringify({ b, b1h, b4h: loadBars("TVC_DXY", 240, before), b15: loadBars("TVC_DXY", 15, before), b30: loadBars("TVC_DXY", 30, before), eur: loadBars("FX_EURUSD", 60, before), gbp: loadBars("FX_GBPUSD", 60, before), daily, weekly: toWeekly(daily) } satisfies Evidence) + "\n");
      return path;
    }),
    calibrate: stage<Record<string, never>, { readonly cells: Thresholds; readonly stated: number }>(pd, "e1-calibrate", async () => ({ cells: await calibrate(judge), stated: await calibrateStatedLevel(judge) })),
    browserUp: effectStage<Record<string, never>, { readonly port: number }>(pd, "e1-browser-up", async () => browser.up()),
    protocolA: stage<{ readonly b: Boundaries; readonly thresholds: Thresholds }, ProtocolAResult>(pd, "e1-protocol-a", async (i) => protocolA(browser, judge, i.b, i.thresholds, join(outDir, "protocolA"))),
    h10: stage<Boundaries, H10Release>(pd, "e1-h10", async (b) => h10Release(browser, b.reportAsOfMs)),
    analyst: stage<Boundaries, AnalystHarvest>(pd, "e1-analyst", async (b) => {
      let next = 1;
      const nextId = (): number => next++;
      return args.analystEvidence === null ? harvestAnalystLevels(browser, judge, b, nextId) : recordedAnalystLevels(args.analystEvidence ?? "", b, nextId);
    }),
    derivatives: stage<Record<string, never>, Derivatives>(pd, "e1-derivatives", async () => derivativesArena(browser)),
    browserDown: effectStage<Record<string, never>, unknown>(pd, "e1-browser-down", async () => browser.down()),
    compute: stage<{ readonly barsPath: string; readonly board: ProtocolAResult; readonly h10: H10Release; readonly analyst: AnalystHarvest; readonly derivatives: Derivatives }, E1Card>(pd, "e1-compute", async (i) => compute({ bars: readBarsEvidence(i.barsPath), board: i.board, h10: i.h10, analyst: i.analyst, derivatives: i.derivatives })),
    pine: stage<E1Card, { readonly checks: readonly Check[] }>(pd, "e1-pine", async (card) => {
      const composed = composePine({ weekMonday: args.week, zones: card.zones, lsz: card.lsz, strikes: card.optionStrikes });
      writeFileSync(pinePath, composed.text);
      return { checks: [...geometryChecks(card.zones, card.levels), baselineCheck(composed.text), ...pineChecks(composed.text, { zones: card.zones, strikes: card.optionStrikes, spot: card.spot, weekMonday: args.week })] };
    }),
    render: effectStage<E1Card, { readonly checks: readonly Check[] }>(pd, "e1-render", async (card) => {
      if (!args.render) return { checks: [{ name: "render", pass: false, detail: "skipped (--no-render): the chart was not looked at" }] };
      // the baseline alone first, under its own title, so the readback can tell it from the composition
      writeFileSync(baselineOnlyPath, baselinePart().replace(BASELINE_TITLE_TEXT, BASELINE_ONLY_TITLE_TEXT));
      await pinebox.focus(); // the page answers only while its tab is in front
      const rendered = card.zones.filter((z) => z.rendered).length;
      const baseline = await pinebox.load(baselineOnlyPath, "DXY", "1H", BASELINE_ONLY_TITLE_TEXT, null);
      // each rendered zone is a box and a label, each strike a line and a label
      const composition = await pinebox.load(pinePath, "DXY", "1H", BASELINE_TITLE_TEXT, baseline.onChart + 2 * rendered + 2 * card.optionStrikes.length);
      await pinebox.focus();
      const shot = await pinebox.shot(capturePath);
      const previous = existsSync(previousShaPath) ? readFileSync(previousShaPath, "utf8").trim() : null;
      writeFileSync(previousShaPath, shot.sha256);
      return { checks: [...renderChecks(baseline, composition, { zones: card.zones, strikes: card.optionStrikes, lszDrawn: 0 }, previous, shot.sha256), lszConsistency(card.zones.map((z) => z.top - z.bottom), card.lsz.map((x) => x.top - x.bottom))] };
    }),
    verify: stage<{ readonly card: E1Card; readonly checks: readonly Check[] }, { readonly verdict: string; readonly checks: readonly Check[]; readonly differences: readonly string[] }>(pd, "e1-verify", async (i) => {
      const differences = existsSync(targetsPath) ? targetDiff(i.card.zones, readTargets(targetsPath).targets).differences.map((d) => d.detail) : [];
      return { verdict: i.checks.some((c) => !c.pass) ? "PINE_VERIFY_FAILED" : differences.length > 0 ? "TARGET_MISMATCH" : "OPEN", checks: i.checks, differences };
    }),
  };
  // a refused run must not leave the previous run's verdict and frame on disk as if they were its own
  for (const stale of ["checks.md", "capture.png", "card.json", "audit.md", "baseline-only.pine"]) rmSync(join(outDir, stale), { force: true });
  const harness = await openE1Harness({ root: TOOL_ROOT, storagePath: join(outDir, "e1-run.durable.sqlite"), extension: pd.defineExtension({ name: "e1-zone-render", tasks: Object.values(stages) }) });
  try {
    const b = await harness.run(stages.boundaries, { week: args.week, optionsMode: args.optionsMode });
    const bars = await harness.run(stages.bars, b);
    const thresholds = await harness.run(stages.calibrate, {});
    try {
      await harness.run(stages.browserUp, {});
      const board = await harness.run(stages.protocolA, { b, thresholds: thresholds.cells });
      const h10 = await harness.run(stages.h10, b);
      const analyst = await harness.run(stages.analyst, b);
      const derivatives = await harness.run(stages.derivatives, {});
      const card = await harness.run(stages.compute, { barsPath: await harness.run(stages.bars, b), board, h10, analyst, derivatives });
      writeFileSync(join(outDir, "card.json"), JSON.stringify({ ...card, audit: undefined }, null, 1) + "\n");
      writeFileSync(join(outDir, "audit.md"), card.audit.join("\n") + "\n");
      const pine = await harness.run(stages.pine, card);
      const rendered = args.render ? await harness.run(stages.render, card) : pine;
      const verdict = await harness.run(stages.verify, { card, checks: [...pine.checks, ...(rendered === pine ? [] : rendered.checks)] });
      const checksMd = verdict.checks.map((c) => `- [${c.pass ? "x" : " "}] ${c.name}: ${c.detail}`).join("\n");
      writeFileSync(join(outDir, "checks.md"), `# checks - ${args.asset} ${args.week}\n\n${checksMd}\n\n## target diff\n\n${verdict.differences.length === 0 ? "none" : verdict.differences.map((d) => `- ${d}`).join("\n")}\n`);
      console.log(`checks: ${verdict.checks.filter((c) => c.pass).length} of ${verdict.checks.length} pass; target differences: ${verdict.differences.length}`);
      if (verdict.verdict !== "OPEN") {
        const first = verdict.checks.find((c) => !c.pass);
        refuse(first === undefined ? "TARGET_MISMATCH" : "PINE_VERIFY_FAILED", first === undefined ? `${verdict.differences.length} differences against ${targetsPath}` : `${first.name}: ${first.detail}`, first === undefined ? "each difference is resolved by fixing the tool or by a ruling; the card is never edited to match" : "fix the failing check and re-run");
      }
      console.log(`VERDICT: OPEN - every check passed; the chart is declared correct only by the operator's eyes on ${capturePath}`);
    } finally {
      await harness.run(stages.browserDown, {}).catch(() => undefined);
    }
  } finally {
    await harness.close();
  }
}

try {
  await main();
} catch (e) {
  if (e instanceof Refusal) {
    // a stage's own refusal arrives inside the harness's TASK_FAILED message; the stage's token is the one that ends the graph
    const inner = /^TASK_FAILED: \S+ settled failed\. ([A-Z0-9_]+): ([\s\S]*)$/.exec(e.message);
    console.log(inner === null ? `REFUSED ${e.message}` : `REFUSED ${inner[1]}: ${inner[2]}`);
    process.exit(17);
  }
  console.log(`REFUSED TOOL_FAILED: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)} - a defect in the tool; the stack is on stderr`);
  if (e instanceof Error && e.stack) console.error(e.stack);
  process.exit(1);
}
