// run.ts - one E1 run for (asset, week): R1 identity -> R5 nine pillars -> R6 assemble -> R8 card (+ SHA).
// Usage: bun m1/src/run.ts DXY 2026-07-06   -> m1/out/e1-card-<asset>-<monday>.json
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runWindow } from './window';
import { loadBars, dailyBars, weeklyBars, type Bar, type BarSource } from './bars';
import { fsSource } from './fs-source';
import { pillar1, overlappingWeeks } from './p1';
import { pillar2 } from './p2';
import { pillar3and8, type Extraction } from './options';
import { pillar5 } from './p5';
import { pillar6, pillar7 } from './p6p7';
import { assemble, regimeAt } from './assemble';
import { unitFor, pipFor } from './units';
import { pillar4 } from './p4';
import { resolveP7 } from './p6p7';
import { pillar7Exchange, p7ExchangeSourceMissing } from './p7exchange';
import { evidencePath, loadWeekEvidence } from './evidence/week';
import { assertNotFrozen } from './freeze';
import { SCHEMA_M1, SCHEMA_SYNTHESIS } from './card';
import { E1Refusal } from './refusals';
import { synthesize } from './synthesis';
import { buildUnifiedLmvMatrix } from './organs/unifiedLmv';
import { buildDxyCompass, writeDxyCompass, type DxyCompass } from './dxyCompass';
import { executeDxyParallelFanOut, type FanOutResult, type IsolatedPairContext } from './fanout';
import {
  computeYieldDifferentials,
  fetchCftcCot,
  fetchFedH10,
  fetchMt5Ticks,
  fetchTvDatafeedBatch,
  FREE_TV_SYMBOLS,
  type CotPositionRow,
  type FeedOutcome,
  type H10FeedResult,
  type Mt5TickQuote,
  type YieldDifferentialSnapshot,
} from './sources/index';
import { runE2 } from './e2/index';
import { runE3 } from './e3/index';
import type { AnalystStatement } from './sources/analyst';
import type { Level } from './levels';

const ROOT = new URL('../../', import.meta.url).pathname;
export const SCHEMA = SCHEMA_M1;   // M1's card schema, kept for callers; every card this file writes is SCHEMA_SYNTHESIS

export interface FreeMacroFeedsBundle {
  yieldDiffs?: FeedOutcome<YieldDifferentialSnapshot>;
  h10?: FeedOutcome<H10FeedResult>;
  cot?: FeedOutcome<CotPositionRow[]>;
  mt5?: FeedOutcome<Record<string, Mt5TickQuote>>;
}

/** Collect live $0 macro feeds (P10-P12 + Fed H.10 + local MT5 :2222). Zero paid API keys. */
export async function collectFreeMacroFeeds(opts: { timeoutMs?: number } = {}): Promise<FreeMacroFeedsBundle> {
  const [h10, cot] = await Promise.all([
    fetchFedH10({ timeoutMs: opts.timeoutMs ?? 8_000 }),
    fetchCftcCot({ timeoutMs: opts.timeoutMs ?? 5_000 }),
  ]);
  const tvBatch = fetchTvDatafeedBatch(
    [
      { ...FREE_TV_SYMBOLS.US02Y, interval: '1D', bars: 3 },
      { ...FREE_TV_SYMBOLS.DE02Y, interval: '1D', bars: 3 },
      { ...FREE_TV_SYMBOLS.GB02Y, interval: '1D', bars: 3 },
    ],
    { timeoutMs: opts.timeoutMs ?? 15_000 },
  );
  const yieldDiffs: FeedOutcome<YieldDifferentialSnapshot> =
    tvBatch.status === 'LIVE'
      ? computeYieldDifferentials(tvBatch.data)
      : {
          status: 'UNVERIFIABLE',
          source: 'tvDatafeed-P11-2Y-yields',
          fetchedAtMs: Date.now(),
          costUsd: 0,
          code: tvBatch.code,
          detail: tvBatch.detail,
        };
  const mt5 = fetchMt5Ticks(['EURUSD', 'GBPUSD'], { timeoutMs: 5_000 });
  return { yieldDiffs, h10, cot, mt5 };
}

export interface RunE1Options {
  /** Blueprint §4 ACTIVE_PILLAR_NORMALIZED_MODE: allow historical weeks without archived P3/P4 captures. */
  allowArchiveAbsentMode?: boolean;
  /** Optional $0 free macro feeds bundle attached when building DXY compass. */
  freeFeeds?: FreeMacroFeedsBundle;
  /** Optional immutable DXY compass context received by an isolated pair worker. */
  dxyCompass?: Readonly<DxyCompass>;
  /** Optional BarSource override (used by ST-05 +500p future-bar shock leakage kill test). */
  source?: BarSource;
  /** Optional strict pre-Monday 00:00Z cutoff (zero Monday bars read; used for ST-05 & Backtest Monday 00:00Z replay). */
  preMondayCutoff?: boolean;
}

/** One E1 run for (asset, week). outDir defaults to m1/out; a measurement run passes another directory and so never
 *  comes near a frozen card (the freeze guard below applies to m1/out only). */
export async function runE1(asset: string, monday: string, outDir = `${ROOT}m1/out`, opts: RunE1Options = {}) {
  const baseW = runWindow(asset, monday);
  const monMs = Date.parse(`${monday}T00:00:00Z`);
  const w = opts.preMondayCutoff ? { ...baseW, cutoffUtc: monMs } : baseW;
  const src = opts.source ?? fsSource();
  // THE WEEK'S EVIDENCE IS RESOLVED FIRST (the blueprint's R0 -> R1): a week without it refuses before a single
  // bar is read, by name, with the harvest command as the remedy — unless Blueprint §4 ACTIVE_PILLAR_NORMALIZED_MODE
  // is explicitly requested for unarchived historical weeks.
  const wk = loadWeekEvidence(ROOT, asset, monday);
  if (wk === null && !opts.allowArchiveAbsentMode)
    throw new E1Refusal('E1_WEEK_EVIDENCE_UNAVAILABLE', `no evidence for (${asset}, ${monday}) at ${evidencePath(ROOT, asset, monday)} - harvest it: bun m1/src/harvest.ts --asset ${asset} --week ${monday} --tool-run <e1-tool run dir> [--analysts <capture.json>]`);
  const ev = wk?.evidence ?? null;
  if (ev && !ev.protocol_a && !opts.allowArchiveAbsentMode)
    throw new E1Refusal('E1_PROTOCOL_A_UNAVAILABLE', `${wk!.path} carries no Protocol A extraction - rebuild it: bun m1/src/harvest.ts --asset ${asset} --week ${monday} --tool-run <e1-tool run dir>`);
  const unit = unitFor(asset), pip = pipFor(asset);   // pip-parity scale for the canon's absolute constants (m1/src/units.ts)
  // Prefer full 400-day EMA200 warmup; clamp only to the earliest available month in the bar store for older OOS weeks (>= 280d).
  const availH1 = (await src.months(asset === 'DXY' ? 'TVC_DXY' : `FX_${asset}`, '1H')).sort();
  const earliestMs = availH1.length > 0 ? Date.parse(`${availH1[0]}-01T00:00:00Z`) : w.openUtc - 400 * 86_400_000;
  const from = Math.max(earliestMs, w.openUtc - 400 * 86_400_000);
  // Causal firewall: load and filter strictly < w.cutoffUtc so zero post-cutoff bars ever enter E1, E2, or E3.
  const h1 = (await loadBars(src, asset, '1H', from, w.cutoffUtc)).filter(b => b.time < w.cutoffUtc);
  const h4 = (await loadBars(src, asset, '4H', from, w.cutoffUtc)).filter(b => b.time < w.cutoffUtc);
  const preH1 = h1;
  const ulmvFrom = w.cutoffUtc - 21 * 86_400_000;
  let pre30m: Bar[] = [];
  let pre15m: Bar[] = [];
  try { pre30m = (await loadBars(src, asset, '30m', ulmvFrom, w.cutoffUtc)).filter(b => b.time < w.cutoffUtc); } catch { /* recorded in unifiedLmv audit */ }
  try { pre15m = (await loadBars(src, asset, '15m', ulmvFrom, w.cutoffUtc)).filter(b => b.time < w.cutoffUtc); } catch { /* recorded in unifiedLmv audit */ }
  const ulmvRes = buildUnifiedLmvMatrix({
    asset,
    pip,
    cutoff: w.cutoffUtc,
    lanes: { '1H': preH1.filter(b => b.time >= ulmvFrom), '30m': pre30m, '15m': pre15m },
  });
  const unifiedLmvRows = ulmvRes.ok ? ulmvRes.value.rows : [];
  const days = dailyBars(preH1); const done = days.filter(d => d.key < monday); const weeks = weeklyBars(done);
  const priorWeek = weeks[weeks.length - 1];
  if (!priorWeek || priorWeek.key >= monday) throw new Error('E1_PRIOR_WEEK_ABSENT');
  const priorDays = done.filter(d => d.key >= priorWeek.key && d.high > d.low && d.bars >= 4);
  const spot = preH1[preH1.length - 1].close;
  const missing: { protocol: string; reason: string; impact: string }[] = [];
  // P1 (skip degenerate zero-range/Sunday-open stubs when computing prior 3 daily pivot sets)
  const p1 = pillar1(priorWeek, priorDays, overlappingWeeks(weeks, priorWeek));
  // P2
  const p2 = pillar2(done, unit);
  // P3 + P8 (Protocol A evidence for this asset/week).
  // ONE EVIDENCE PATH: every run reads the week's evidence file (m1/evidence/weeks/<asset>/<monday>.json), built by
  // m1/src/harvest.ts from e1-tool's acquisition, or for a week M1 measured before the harvest existed from M1's own
  // fixture (bun m1/src/harvest.ts --fixture). It was resolved at the top of this function; nothing here reads a file.
  const x = ev?.protocol_a?.extraction ?? null;
  const evRelPath = wk ? wk.path.slice(ROOT.length) : 'ARCHIVE_ABSENT_P3_P4';
  const evSha = wk ? wk.sha256 : 'archive-absent';
  const h = ev?.h10 ?? null;
  const statements: AnalystStatement[] = ev?.analysts?.statements ?? [];   // no capture -> no statements, and p4.missing names it in the card
  const p4 = pillar4(statements, asset as 'DXY' | 'EURUSD' | 'GBPUSD', w.cutoffUtc);
  let p7Arena: { lo: number; hi: number; basis: string; ice: 'MISSING'; cme: 'MISSING' } | null = null; let p7Levels: Level[] = [];
  let opt: { K: number | null; conversions: ReturnType<typeof pillar3and8>['conversions']; levels: Level[]; audit: string[] };
  if (x) {
    const spotSource = h ? `Fed H.10 release of record ${h.release} (column ${h.column}, published ${h.published_at})` : x.spots_basis;
    const h10Status = h ? `release of record ${h.release}, column ${h.column}` : 'no H.10 release of record in the week evidence';
    const pubT = Date.parse(x.published_at);
    let dxyRef: number | null = null; let dxyRefAt = 'n/a (native strike map)';
    if (asset === 'DXY') {
      const dxy15 = (await loadBars(src, 'DXY', '15m', pubT - 86_400_000, Math.min(pubT + 900_000, w.cutoffUtc))).filter(b => b.time < w.cutoffUtc);
      const ref = [...dxy15].reverse().find(b => b.time <= pubT)!;
      dxyRef = ref.open; dxyRefAt = `TVC:DXY 15m bar ${new Date(ref.time).toISOString()} open (publication ${x.published_at})`;
    }
    opt = pillar3and8({ extraction: x, asset, unit, dxyRef, dxyRefAt, spotSource, h10Status });
    if (asset !== 'DXY' && !opt.conversions.length) missing.push({ protocol: 'P3/P8 options', reason: `no ${asset} strikes in the ${x.published_at} Protocol A post`, impact: 'options dimension = 0 for every level' });
    if (!h) missing.push({ protocol: 'P3/P8 spot', reason: 'no Fed H.10 release of record in the week evidence', impact: 'the extraction publication spots are used as they are; confidence bands widened +0.03 (:1115)' });
  } else {
    opt = { K: null, conversions: [], levels: [], audit: ['ARCHIVE_ABSENT_P3_P4: ACTIVE_PILLAR_NORMALIZED_MODE (bar-driven pillars + UnifiedLMV active)'] };
    missing.push({ protocol: 'ARCHIVE_ABSENT_P3_P4', reason: `no archived Protocol A capture for (${asset}, ${monday})`, impact: 'ACTIVE_PILLAR_NORMALIZED_MODE active (P1/P2/P5/P6/P9 + UnifiedLMV)' });
  }
  // P4: a week with no explicit pre-cutoff analyst levels is named here with its impact
  missing.push(...p4.missing);
  // P5
  const p5 = pillar5(days, h4, h1, w.cutoffUtc, spot, priorWeek, weeks, unit);
  // P6, P7
  const d90 = done.filter(d => d.from >= done[done.length - 1].from - 90 * 86_400_000);
  const p6 = pillar6(priorWeek, p5.swings, { lo: Math.min(...d90.map(d => d.low)), hi: Math.max(...d90.map(d => d.high)) }, pip);
  // P7: the exchange arena when the attempt acquired one; otherwise the exchange source's own named missing token and
  // resolveP7, whose option-wall arena is the canon's rule at :1432 and is recorded in the card with that token.
  p7Arena = null; p7Levels = [];
  if (ev?.exchange.arena || opt.conversions.length > 0) {
    const ex = ev?.exchange ?? { arena: null, missing: 'P7_EXCHANGE_SOURCE_MISSING' as const, attempts: [], reason: 'ARCHIVE_ABSENT_P3_P4: no archived exchange wall capture' };
    const attempt = ex.arena ? pillar7Exchange({ source: ex.arena.source, published_at: ex.arena.published_at, walls: ex.arena.walls }, asset, w.cutoffUtc) : p7ExchangeSourceMissing(ex.reason);
    const resolved = resolveP7(attempt, opt.conversions);
    p7Arena = resolved.arena; p7Levels = resolved.levels;
    if (resolved.missingToken) missing.push({ protocol: 'P7 ICE/CME', reason: `${resolved.missingToken}: ${ex.reason}`, impact: 'arena from the 9-pillar primary mapping fallback (:1432)' });
  } else if (opts.allowArchiveAbsentMode) {
    missing.push({ protocol: 'P7 ICE/CME', reason: 'P7_EXCHANGE_SOURCE_MISSING: ARCHIVE_ABSENT_P3_P4 (no archived options or exchange capture)', impact: 'ACTIVE_PILLAR_NORMALIZED_MODE uses 4-week realized range arena' });
  } else {
    const ex = ev!.exchange;
    const attempt = p7ExchangeSourceMissing(ex.reason);
    const resolved = resolveP7(attempt, opt.conversions);
    p7Arena = resolved.arena; p7Levels = resolved.levels;
  }
  // P9 regime
  const ema200 = p2.levels.find(l => l.id === 'P2|EMA200')!.price;
  const closes = done.map(d => d.close);
  const ema200Cross = closes.slice(-4).some((c, i, a) => i > 0 && (a[i - 1] - ema200) * (c - ema200) < 0);
  const regime = regimeAt(spot, priorWeek, closes, ema200Cross);
  const levels = [...p1.levels.map(l => ({ ...l, kind: 'pivot' as const, label: l.name, formedAt: priorWeek.to, source: [l.source] })), ...p2.levels, ...opt.levels, ...p4.levels, ...p5.levels, ...p6, ...p7Levels];
  const expiryTimes: Record<string, number> = {};
  for (const c of opt.levels) expiryTimes[c.id] = Date.parse(`${c.meta!.date}T14:00:00Z`);
  // The week's expected arena = spot +/- the larger of the prior week's range and the mean range of the last 4 completed
  // weeks (measured per asset per week; no fixed price constant). It bounds this week's BoM targets and the chart band.
  const rs = weeks.slice(-4).map(x => x.high - x.low); const meanR = rs.reduce((s, r) => s + r, 0) / rs.length;
  const half = Math.max(priorWeek.high - priorWeek.low, meanR); const arena = { lo: spot - half, hi: spot + half };
  const asm = assemble({ levels, sd: p5.sd, spot, cutoff: w.cutoffUtc, regime, preBars: preH1.filter(b => b.time >= w.cutoffUtc - 21 * 86_400_000), priorDayCloses: priorDays.map(d => ({ key: d.key, close: d.close })), optionExpiryTimes: expiryTimes, arena, unit, analystStatements: statements });
  // THE SYNTHESIS VIEW (D-16, interim until the operator's ruling): the blueprint's two-view model with the
  // operator's cap. The full map above is untouched; m1/src/synthesis.ts alone decides what the chart draws first.
  const synthesis = synthesize(asm.zones, arena, spot);
  const cardZones = asm.zones.map(z => ({ ...z, members: z.members.map(m => {
    const tier = m.meta !== undefined && m.meta !== null && typeof m.meta === 'object' && 'tier' in m.meta && typeof m.meta.tier === 'number' ? m.meta.tier : undefined;
    return { id: m.id, pillar: m.pillar, kind: m.kind, price: m.price, label: m.label, total: m.total, why: m.why, ...(tier === undefined ? {} : { optionTier: tier }) };
  }) }));
  // ENGINE 2 over this card: pass ALL valid IP zones (score >= 6 && hi > lo) so E2 never runs blind with
  // sup=none/dem=none when synthesis clips higher/lower walls, and pass full coordinate-free dxyCompass
  // so EURUSD/GBPUSD obey the canonical DXY-inverse cascade using their own native E1 zone prices.
  const fullIpZones = cardZones.filter(z => z.score >= 6 && z.hi > z.lo);
  const macroBiasDirection: 'up' | 'down' | 'range' | undefined =
    opts.dxyCompass && (asset === 'EURUSD' || asset === 'GBPUSD')
      ? opts.dxyCompass.pair_bias[asset] === 'LONG'
        ? 'up'
        : opts.dxyCompass.pair_bias[asset] === 'SHORT'
          ? 'down'
          : 'range'
      : undefined;
  const e2 = runE2(fullIpZones, preH1, h4.filter(b => b.time < w.cutoffUtc), unit, w.cutoffUtc, spot, {
    asset,
    weekMonday: monday,
    pip,
    macroBiasDirection,
    dxyCompass: opts.dxyCompass,
  });
  const e2Body = JSON.stringify(e2, null, 1) + '\n';
  const e2Sha = createHash('sha256').update(e2Body).digest('hex');
  const card = {
    schema_version: SCHEMA_SYNTHESIS, asset, week_monday: monday,
    window: { open: new Date(w.openUtc).toISOString(), cutoff: new Date(w.cutoffUtc).toISOString(), end: new Date(w.endUtc).toISOString(), render_from: new Date(w.renderFromUtc).toISOString(), render_to: new Date(w.renderToUtc).toISOString() },
    spot_at_cutoff: spot, regime, unit, pip,
    source_manifest: { bars: asset === 'DXY' ? `TradingView store ${asset} 1H/4H/15m` : `TradingView store ${asset} 1H/4H`, prior_week: priorWeek, prior_days: priorDays, protocol_a: { path: evRelPath, sha256: evSha, image_sha256: x?.image.sha256 ?? 'archive-absent' },
      week_evidence: { path: evRelPath, sha256: evSha, h10: ev?.h10 ?? null, analysts: ev?.analysts ? { statements: statements.length, sources: ev.analysts.sources.length, capture_sha256: ev.analysts.capture_sha256 } : null, exchange: ev?.exchange.missing ?? 'P7_EXCHANGE_SOURCE_MISSING' } },
    pillars: {
      P1: { sets: p1.sets.length, audit: p1.audit }, P2: { asOf: p2.asOf, clusters: p2.clusters, recaptures: p2.recaptures },
      P3P8: { K: opt.K, audit: opt.audit }, P4: { dimension: p4.dimension, statements: statements.length, groups: p4.groups.length, missing: p4.missing, audit: p4.audit }, P5: { scanDays: p5.scanDays, audit: p5.audit, sd: p5.sd.filter(z => !z.rejected), orderBlocks: p5.orderBlocks, magnets: p5.magnets, lsz: p5.lsz },
      P6: p6.length, P7: p7Arena, P9: regime },
    zones: cardZones,
    unified_lmv: unifiedLmvRows,
    synthesis, e2_sha256: e2Sha, e3_sha256: undefined as string | undefined,
    gap_fills: asm.gapFills, reverify: asm.reverify, missing_data: missing, audit: asm.audit,
    render_policy: { synthesis: 'MODERATE and above', full_output: 'all zones (card)', band: arena,
      basis: `spot ${spot} +/- max(prior-week range ${(priorWeek.high - priorWeek.low).toFixed(3)}, mean 4-week range ${meanR.toFixed(3)}) = +/-${half.toFixed(3)}` },
  };
  // ENGINE 3 over the E1 card and the E2 plan (the corrected engine: E2 designates, E3 obeys). The plan is written
  // beside the other two whatever it holds - setups, or the refusals and gaps of a week that yields none.
  const e3 = runE3(card as unknown as Parameters<typeof runE3>[0], e2, preH1, h4.filter(b => b.time < w.cutoffUtc), { dxyCompass: opts.dxyCompass });
  const e3Body = JSON.stringify(e3, null, 1) + '\n';
  const e3Sha = createHash('sha256').update(e3Body).digest('hex');
  card.e3_sha256 = e3Sha;
  const body = JSON.stringify(card, null, 1);
  const sha = createHash('sha256').update(body).digest('hex');
  mkdirSync(outDir, { recursive: true });
  const path = `${outDir}/e1-card-${asset}-${monday}.json`;
  // THE FREEZE IS A LOCK IN THE PATH (m1/src/freeze.ts): a run never overwrites a card the record names, and a record it
  // cannot read refuses FROZEN_RECORD_UNREADABLE before anything is written.
  if (outDir === `${ROOT}m1/out`) assertNotFrozen(`${ROOT}m1/out/frozen-shas.json`, path, ROOT);
  writeFileSync(path, JSON.stringify({ sha256: sha, card }, null, 1) + '\n');
  const e2Path = `${outDir}/e2-card-${asset}-${monday}.json`;
  if (outDir === `${ROOT}m1/out`) assertNotFrozen(`${ROOT}m1/out/frozen-shas.json`, e2Path, ROOT);
  writeFileSync(e2Path, JSON.stringify({ sha256: e2Sha, plan: e2 }, null, 1) + '\n');
  const e3Path = `${outDir}/e3-card-${asset}-${monday}.json`;
  if (outDir === `${ROOT}m1/out`) assertNotFrozen(`${ROOT}m1/out/frozen-shas.json`, e3Path, ROOT);
  writeFileSync(e3Path, JSON.stringify({ sha256: e3Sha, card: e3 }, null, 1) + '\n');
  let compass: DxyCompass | null = null;
  let compassPath: string | null = null;
  if (asset === 'DXY') {
    compass = buildDxyCompass({
      dxyCard: card as unknown as Parameters<typeof buildDxyCompass>[0]['dxyCard'],
      dxyE2: e2,
      dxyE1Sha: sha,
      dxyE2Sha: e2Sha,
      yieldDiffs: opts.freeFeeds?.yieldDiffs,
      h10: opts.freeFeeds?.h10,
      cot: opts.freeFeeds?.cot,
    });
    compassPath = writeDxyCompass(`${outDir}/dxy-compass-${monday}.json`, compass);
  }
  return {
    path,
    sha,
    card,
    compass,
    compassPath,
    e2: { path: e2Path, sha256: e2Sha, current: e2.current.shape, chain: e2.primary.shapes },
    e3: { path: e3Path, sha256: e3Sha, setups: e3.setups.length, candidates: e3.counts.candidates },
  };
}

export type RunE1Result = Awaited<ReturnType<typeof runE1>>;

/**
 * ParallelFanoutCoordinator (Blueprint §4): executes Stage A (DXY E1/E2/E3 + coordinate-free dxy-compass.json)
 * strictly BEFORE launching isolated concurrent Stage B workers [EURUSD || GBPUSD].
 */
export async function runFanOutWeek(
  monday: string,
  outDir = `${ROOT}m1/out`,
  opts: { allowArchiveAbsentMode?: boolean; liveFeeds?: boolean; source?: BarSource; preMondayCutoff?: boolean } = {},
): Promise<FanOutResult<RunE1Result, RunE1Result, RunE1Result>> {
  const freeFeeds = opts.liveFeeds ? await collectFreeMacroFeeds() : undefined;
  return executeDxyParallelFanOut<RunE1Result, RunE1Result, RunE1Result>({
    compassOutPath: `${outDir}/dxy-compass-${monday}.json`,
    runDxy: async () => {
      const dxyOut = await runE1('DXY', monday, outDir, {
        allowArchiveAbsentMode: opts.allowArchiveAbsentMode,
        freeFeeds,
        source: opts.source,
        preMondayCutoff: opts.preMondayCutoff,
      });
      if (!dxyOut.compass) {
        throw new E1Refusal('DXY_COMPASS_UNAVAILABLE', `DXY run for ${monday} failed to emit coordinate-free dxy-compass.json`);
      }
      return { compass: dxyOut.compass, output: dxyOut };
    },
    runEurUsd: async (ctx: IsolatedPairContext) =>
      runE1('EURUSD', monday, outDir, {
        allowArchiveAbsentMode: opts.allowArchiveAbsentMode,
        dxyCompass: ctx.compass,
        source: opts.source,
        preMondayCutoff: opts.preMondayCutoff,
      }),
    runGbpUsd: async (ctx: IsolatedPairContext) =>
      runE1('GBPUSD', monday, outDir, {
        allowArchiveAbsentMode: opts.allowArchiveAbsentMode,
        dxyCompass: ctx.compass,
        source: opts.source,
        preMondayCutoff: opts.preMondayCutoff,
      }),
  });
}

if (import.meta.main) {
  // No default week: the week is an input, never a literal in the code (blueprint 4.1).
  const rawArgs = process.argv.slice(2);
  const archiveAbsent = rawArgs.includes('--archive-absent');
  const liveFeeds = rawArgs.includes('--live-feeds');
  const args = rawArgs.filter(a => a !== '--archive-absent' && a !== '--live-feeds');
  const oi = args.indexOf('--out');
  const [asset, monday] = oi === -1 ? args : args.slice(0, oi);
  const outDir = oi === -1 ? undefined : args[oi + 1];
  if (!asset || !monday || (oi !== -1 && !outDir)) {
    console.error('usage: bun m1/src/run.ts <DXY|EURUSD|GBPUSD|FANOUT> <monday YYYY-MM-DD> [--out <dir>] [--archive-absent] [--live-feeds]');
    process.exit(2);
  }
  if (asset === 'FANOUT') {
    const res = await runFanOutWeek(monday, outDir, { allowArchiveAbsentMode: archiveAbsent, liveFeeds });
    console.log(`FANOUT ${monday} compass=${res.compassPath} macro_bias=${res.compass.macro_bias} dxy_preceded=${res.invariants.dxyPrecededBothPairs}`);
    console.log(`  DXY    card=${res.dxyOutput.path} e2=${res.dxyOutput.e2.current} e3=${res.dxyOutput.e3.setups}`);
    console.log(`  EURUSD card=${res.eurusd.result.path} e2=${res.eurusd.result.e2.current} e3=${res.eurusd.result.e3.setups}`);
    console.log(`  GBPUSD card=${res.gbpusd.result.path} e2=${res.gbpusd.result.e2.current} e3=${res.gbpusd.result.e3.setups}`);
    process.exit(0);
  }
  const { path, sha, card, e2, e3 } = await runE1(asset, monday, outDir, { allowArchiveAbsentMode: archiveAbsent });
  console.log(`card ${path} sha256 ${sha}`);
  console.log(`e2 card ${e2.path} sha256 ${e2.sha256} | current shape ${e2.current} | chain ${e2.chain.join('->') || '-'}`);
  console.log(`e3 card ${e3.path} sha256 ${e3.sha256} | ${e3.setups} setup(s) of ${e3.candidates} candidate(s)`);
  console.log(card.audit.join('\n'));
  const pip = card.pip; const dec = pip === 0.01 ? 3 : 5;
  for (const z of card.zones.filter(z => z.score >= 4).sort((a, b) => b.hi - a.hi))
    console.log(`${z.id} ${z.lo.toFixed(dec)}-${z.hi.toFixed(dec)} ${z.role} ${z.name} | ${z.degree} ${z.score} | ZFP ${z.zfp}% ${z.zoneType} | ${z.bom ? z.bom.tf + ' ' + z.bom.type + ' ' + z.bom.mitigations + 'X' : '-'} | react ${z.reactionsPreCutoff} | ${z.members.map(m => m.kind).join(',')}`);
}
