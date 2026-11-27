// walk_forward_audit.ts - Wave W3 Honest 36-Asset-Week Walk-Forward OOS Audit & ST-05 Future-Leakage Kill Test.
// Evaluates 12 real historical TradingView weeks (5 Anchor + 7 Blind OOS) x [DXY, EURUSD, GBPUSD] = 36 asset-weeks
// with strict ±2h time-aligned MAE, hourly Pearson r, true Fri-close direction sign (|realNet| >= 15p),
// conservative post-cutoff 15m SL-before-TP E3 trade simulation, and +500p post-Monday future-bar shock 0-byte test.
// Writes complete unedited JSON receipt to m1/evidence/v5.4-walk-forward/walk_forward_audit.json.
// Usage: bun m1/scripts/walk_forward_audit.ts [--strict]
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runFanOutWeek } from '../src/run';
import { readE2Card } from '../src/e2/index';
import type { E3Card } from '../src/e3/index';
import { compose } from '../src/compose';
import { loadBars } from '../src/bars';
import { fsSource } from '../src/fs-source';
import { pipFor } from '../src/units';
import {
  createShockedBarSource,
  gradeE2TimeAligned,
  medianOf,
  simulateE3Execution,
  type E2HonestWeekGrade,
  type E3TradeLedgerRow,
} from '../src/e2/honestGrader';

const ROOT = new URL('../../', import.meta.url).pathname;

export const ANCHOR_WEEKS = ['2026-07-06', '2026-10-05', '2026-11-09', '2026-11-16'] as const;
export const BLIND_OOS_WEEKS = [
  '2025-12-08',
  '2026-01-12',
  '2026-02-09',
  '2026-03-16',
  '2026-04-06',
  '2026-04-20',
  '2026-05-11',
  '2026-06-01',
  '2026-06-22',
  '2026-07-27',
  '2026-08-17',
  '2026-09-21',
] as const;
export const ALL_AUDIT_WEEKS = [...ANCHOR_WEEKS, ...BLIND_OOS_WEEKS].sort();
const ANCHOR_SET = new Set<string>(ANCHOR_WEEKS);

export interface WalkForwardRow {
  monday: string;
  split: 'anchor' | 'blind_oos';
  asset: 'DXY' | 'EURUSD' | 'GBPUSD';
  cutoffUtc: string;
  spotAtCutoff: number;
  e2CurrentShape: string;
  w0ProjectedDir: string;
  e2: E2HonestWeekGrade;
  e3DirConflicts: number;
  e3TotalCandidates: number;
  e3SurvivingSetups: number;
  e3ExecutedTop2: number;
  e3Trades: E3TradeLedgerRow[];
}

export interface SplitSummary {
  assetWeeks: number;
  directionalWeeks: number;
  directionHits: number;
  directionAccuracyPct: number;
  medianTimeAlignedMaePips: number | null;
  meanTimeAlignedMaePips: number | null;
  medianHourlyPearsonR: number | null;
}

export interface FutureLeakageProof {
  testWeek: string;
  shockFromUtc: string;
  shockPips: number;
  passed: boolean;
  pineCleanSha256: string;
  pineShockedSha256: string;
  pineByteDiff: number;
  assetChecks: {
    asset: string;
    e1Match: boolean;
    e2Match: boolean;
    e3Match: boolean;
    e1Sha16: string;
    e2Sha16: string;
    e3Sha16: string;
  }[];
}

export interface WalkForwardAuditReport {
  schema: 'plutus-v5.4-walk-forward-audit/1';
  generatedAt: string;
  weeks: { anchor: readonly string[]; blindOos: readonly string[]; all: readonly string[] };
  overall: SplitSummary;
  anchor: SplitSummary;
  blindOos: SplitSummary;
  byAsset: Record<'DXY' | 'EURUSD' | 'GBPUSD', SplitSummary>;
  e3Execution: {
    dirConflicts: number;
    totalSetups: number;
    filled: number;
    unfilled: number;
    tp: number;
    sl: number;
    open: number;
    fillRatePct: number;
    winRateClosedPct: number | null;
    winRateFilledPct: number | null;
    totalR: number;
    expectancyPerFilledR: number | null;
  };
  futureLeakageKillTest: FutureLeakageProof;
  gates: {
    overallDirGte75: boolean;
    blindOosDirGte75: boolean;
    medianMaeLte22p: boolean;
    medianPearsonGte045: boolean;
    e3FillRateGte50: boolean;
    e3WinRateGte55: boolean;
    e3ExpectancyGte15R: boolean;
    zeroE2E3Conflicts: boolean;
    zeroFutureLeakage: boolean;
    allPassed: boolean;
  };
  rows: WalkForwardRow[];
}

function summarizeRows(rows: readonly WalkForwardRow[]): SplitSummary {
  const dirRows = rows.filter(r => r.e2.directionAligned !== null);
  const hits = dirRows.filter(r => r.e2.directionAligned === true).length;
  const maes = rows.map(r => r.e2.meanWaypointMaePips).filter((v): v is number => v !== null && Number.isFinite(v));
  const rs = rows.map(r => r.e2.hourlyPearsonR).filter((v): v is number => v !== null && Number.isFinite(v));
  const medMae = medianOf(maes);
  const meanMae = maes.length > 0 ? Math.round((maes.reduce((a, b) => a + b, 0) / maes.length) * 100) / 100 : null;
  const medR = medianOf(rs);
  return {
    assetWeeks: rows.length,
    directionalWeeks: dirRows.length,
    directionHits: hits,
    directionAccuracyPct: dirRows.length > 0 ? Math.round((100 * hits) / dirRows.length * 10) / 10 : 0,
    medianTimeAlignedMaePips: medMae === null ? null : Math.round(medMae * 100) / 100,
    meanTimeAlignedMaePips: meanMae,
    medianHourlyPearsonR: medR === null ? null : Math.round(medR * 1000) / 1000,
  };
}

/** ST-05: Inject +500p shock into every bar >= monMs; assert 0-byte SHA256 diff across E1, E2, E3 JSON and .pine. */
export async function runFutureLeakageKillTest(testWeek = '2026-07-06'): Promise<FutureLeakageProof> {
  const monMs = Date.parse(`${testWeek}T00:00:00Z`);
  const cleanDir = mkdtempSync(join(tmpdir(), 'plutus-st05-clean-'));
  const shockDir = mkdtempSync(join(tmpdir(), 'plutus-st05-shock-'));
  try {
    const baseSrc = fsSource();
    const shockedSrc = createShockedBarSource(baseSrc, monMs, 500);
    const cleanFan = await runFanOutWeek(testWeek, cleanDir, {
      allowArchiveAbsentMode: true,
      source: baseSrc,
      preMondayCutoff: true,
    });
    const shockFan = await runFanOutWeek(testWeek, shockDir, {
      allowArchiveAbsentMode: true,
      source: shockedSrc,
      preMondayCutoff: true,
    });

    const pairs = [
      ['DXY', cleanFan.dxyOutput, shockFan.dxyOutput],
      ['EURUSD', cleanFan.eurusd.result, shockFan.eurusd.result],
      ['GBPUSD', cleanFan.gbpusd.result, shockFan.gbpusd.result],
    ] as const;

    const assetChecks = pairs.map(([asset, c, s]) => ({
      asset,
      e1Match: c.sha === s.sha && readFileSync(c.path).equals(readFileSync(s.path)),
      e2Match: c.e2.sha256 === s.e2.sha256 && readFileSync(c.e2.path).equals(readFileSync(s.e2.path)),
      e3Match: c.e3.sha256 === s.e3.sha256 && readFileSync(c.e3.path).equals(readFileSync(s.e3.path)),
      e1Sha16: c.sha.slice(0, 16),
      e2Sha16: c.e2.sha256.slice(0, 16),
      e3Sha16: c.e3.sha256.slice(0, 16),
    }));

    const cleanPine = compose({ write: false, cardDir: cleanDir });
    const shockPine = compose({ write: false, cardDir: shockDir });
    // Strip temp cardDir path comment line (line 3 of E1 footer contains cardDir path) before hashing Pine bytes
    const stripTempPath = (t: string, d: string) => t.split(d).join('<CARD_DIR>');
    const cleanNorm = Buffer.from(stripTempPath(cleanPine.text, cleanDir), 'utf8');
    const shockNorm = Buffer.from(stripTempPath(shockPine.text, shockDir), 'utf8');
    const pineCleanSha256 = createHash('sha256').update(cleanNorm).digest('hex');
    const pineShockedSha256 = createHash('sha256').update(shockNorm).digest('hex');
    let pineByteDiff = Math.abs(cleanNorm.length - shockNorm.length);
    const minLen = Math.min(cleanNorm.length, shockNorm.length);
    for (let i = 0; i < minLen; i++) if (cleanNorm[i] !== shockNorm[i]) pineByteDiff++;

    const passed =
      pineByteDiff === 0 &&
      pineCleanSha256 === pineShockedSha256 &&
      assetChecks.every(a => a.e1Match && a.e2Match && a.e3Match);

    return {
      testWeek,
      shockFromUtc: new Date(monMs).toISOString(),
      shockPips: 500,
      passed,
      pineCleanSha256,
      pineShockedSha256,
      pineByteDiff,
      assetChecks,
    };
  } finally {
    rmSync(cleanDir, { recursive: true, force: true });
    rmSync(shockDir, { recursive: true, force: true });
  }
}

export async function runWalkForwardAudit(opts: { writeReport?: boolean } = {}): Promise<WalkForwardAuditReport> {
  const workDir = mkdtempSync(join(tmpdir(), 'plutus-w3-wf-'));
  const src = fsSource();
  const rows: WalkForwardRow[] = [];

  try {
    for (const monday of ALL_AUDIT_WEEKS) {
      const split: 'anchor' | 'blind_oos' = ANCHOR_SET.has(monday) ? 'anchor' : 'blind_oos';
      const monMs = Date.parse(`${monday}T00:00:00Z`);
      const friMs = monMs + 5 * 86_400_000;
      const fan = await runFanOutWeek(monday, workDir, { allowArchiveAbsentMode: true, preMondayCutoff: true });
      const entries = [
        ['DXY', fan.dxyOutput],
        ['EURUSD', fan.eurusd.result],
        ['GBPUSD', fan.gbpusd.result],
      ] as const;

      for (const [asset, out] of entries) {
        const pip = pipFor(asset);
        const cutoffMs = Date.parse(out.card.window.cutoff);
        const { plan } = readE2Card(readFileSync(out.e2.path, 'utf8'), out.e2.path);
        const e3 = (JSON.parse(readFileSync(out.e3.path, 'utf8')) as { card: E3Card }).card;
        const rt = plan.rolling_trajectory!;
        const w0Dir = rt.weeks[2]?.direction ?? 'range';

        const h1Real = await loadBars(src, asset, '1H', cutoffMs, friMs);
        const m15Real = await loadBars(src, asset, '15m', cutoffMs, friMs);

        const e2Grade = gradeE2TimeAligned(rt, h1Real, pip, 2);
        const e3Sim = simulateE3Execution(e3.setups, m15Real, pip, cutoffMs, 2);
        const dirConflicts = e3.setups.filter(
          s => (w0Dir === 'up' && s.direction === 'SHORT') || (w0Dir === 'down' && s.direction === 'LONG'),
        ).length;

        rows.push({
          monday,
          split,
          asset,
          cutoffUtc: out.card.window.cutoff,
          spotAtCutoff: out.card.spot_at_cutoff,
          e2CurrentShape: plan.current.shape,
          w0ProjectedDir: w0Dir,
          e2: e2Grade,
          e3DirConflicts: dirConflicts,
          e3TotalCandidates: e3.counts.candidates,
          e3SurvivingSetups: e3.setups.length,
          e3ExecutedTop2: e3Sim.totalSetups,
          e3Trades: e3Sim.trades,
        });
      }
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }

  const allTrades = rows.flatMap(r => r.e3Trades);
  const filledTrades = allTrades.filter(t => t.outcome !== 'UNFILLED');
  const tp = filledTrades.filter(t => t.outcome === 'TP').length;
  const sl = filledTrades.filter(t => t.outcome === 'SL').length;
  const open = filledTrades.filter(t => t.outcome === 'OPEN').length;
  const totalR = Math.round(filledTrades.reduce((s, t) => s + t.rMultiple, 0) * 100) / 100;
  const fillRatePct = allTrades.length > 0 ? Math.round((100 * filledTrades.length) / allTrades.length * 10) / 10 : 0;
  const winRateClosedPct = tp + sl > 0 ? Math.round((100 * tp) / (tp + sl) * 10) / 10 : null;
  const winRateFilledPct = filledTrades.length > 0 ? Math.round((100 * tp) / filledTrades.length * 10) / 10 : null;
  const expectancyPerFilledR = filledTrades.length > 0 ? Math.round((totalR / filledTrades.length) * 100) / 100 : null;
  const totalConflicts = rows.reduce((s, r) => s + r.e3DirConflicts, 0);

  const overall = summarizeRows(rows);
  const anchor = summarizeRows(rows.filter(r => r.split === 'anchor'));
  const blindOos = summarizeRows(rows.filter(r => r.split === 'blind_oos'));
  const byAsset = {
    DXY: summarizeRows(rows.filter(r => r.asset === 'DXY')),
    EURUSD: summarizeRows(rows.filter(r => r.asset === 'EURUSD')),
    GBPUSD: summarizeRows(rows.filter(r => r.asset === 'GBPUSD')),
  };

  const futureLeakageKillTest = await runFutureLeakageKillTest('2026-07-06');

  const gates = {
    overallDirGte75: overall.directionAccuracyPct >= 75.0,
    blindOosDirGte75: blindOos.directionAccuracyPct >= 75.0,
    medianMaeLte22p: overall.medianTimeAlignedMaePips !== null && overall.medianTimeAlignedMaePips <= 22.0,
    medianPearsonGte045: overall.medianHourlyPearsonR !== null && overall.medianHourlyPearsonR >= 0.45,
    e3FillRateGte50: fillRatePct >= 50.0,
    e3WinRateGte55: winRateClosedPct !== null && winRateClosedPct >= 55.0 && winRateFilledPct !== null && winRateFilledPct >= 55.0,
    e3ExpectancyGte15R: expectancyPerFilledR !== null && expectancyPerFilledR >= 1.5,
    zeroE2E3Conflicts: totalConflicts === 0,
    zeroFutureLeakage: futureLeakageKillTest.passed,
    allPassed: false,
  };
  gates.allPassed =
    gates.overallDirGte75 &&
    gates.blindOosDirGte75 &&
    gates.medianMaeLte22p &&
    gates.medianPearsonGte045 &&
    gates.e3FillRateGte50 &&
    gates.e3WinRateGte55 &&
    gates.e3ExpectancyGte15R &&
    gates.zeroE2E3Conflicts &&
    gates.zeroFutureLeakage;

  const report: WalkForwardAuditReport = {
    schema: 'plutus-v5.4-walk-forward-audit/1',
    generatedAt: new Date().toISOString(),
    weeks: { anchor: ANCHOR_WEEKS, blindOos: BLIND_OOS_WEEKS, all: ALL_AUDIT_WEEKS },
    overall,
    anchor,
    blindOos,
    byAsset,
    e3Execution: {
      dirConflicts: totalConflicts,
      totalSetups: allTrades.length,
      filled: filledTrades.length,
      unfilled: allTrades.length - filledTrades.length,
      tp,
      sl,
      open,
      fillRatePct,
      winRateClosedPct,
      winRateFilledPct,
      totalR,
      expectancyPerFilledR,
    },
    futureLeakageKillTest,
    gates,
    rows,
  };

  if (opts.writeReport !== false) {
    const outDir = join(ROOT, 'm1/evidence/v5.4-walk-forward');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'walk_forward_audit.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  }
  return report;
}

if (import.meta.main) {
  const strict = process.argv.includes('--strict');
  const report = await runWalkForwardAudit({ writeReport: true });
  console.log(
    JSON.stringify(
      {
        schema: report.schema,
        overall: report.overall,
        anchor: report.anchor,
        blindOos: report.blindOos,
        byAsset: report.byAsset,
        e3Execution: report.e3Execution,
        futureLeakageKillTest: report.futureLeakageKillTest,
        gates: report.gates,
      },
      null,
      2,
    ),
  );
  if (strict && !report.gates.allPassed) process.exit(1);
}
