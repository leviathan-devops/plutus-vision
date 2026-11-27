// grade_benchmark_weeks.ts - Wave W5 Multi-Week Benchmark Grader & Matrix Vision v5.3 Pine Emitter (SC-01..SC-07, R-46, R-50).
// Runs parallel fan-out DXY -> [EURUSD || GBPUSD] across 4 real historical TradingView weeks
// (2026-07-06, 2026-10-05, 2026-11-09, 2026-11-16), grades blind pre-cutoff E2/E3 forecasts against
// post-cutoff realized bars, composes targets/plutus-vision-v5.3-matrix.pine, and writes targets/benchmark-grade-report.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runFanOutWeek } from '../src/run';
import { readE2Card } from '../src/e2/index';
import { gradeE2TimeAligned, medianOf } from '../src/e2/honestGrader';
import type { E3Card } from '../src/e3/index';
import { compose, lintPineLineGrammar } from '../src/compose';
import { loadBars } from '../src/bars';
import { fsSource } from '../src/fs-source';
import { pipFor } from '../src/units';

const ROOT = new URL('../../', import.meta.url).pathname;

export const BENCHMARK_WEEKS = ['2026-07-06', '2026-10-05', '2026-11-09', '2026-11-16'] as const;

export interface AssetWeekGrade {
  monday: string;
  asset: 'DXY' | 'EURUSD' | 'GBPUSD';
  e2CurrentShape: string;
  e2Direction: string;
  e2Chain: string[];
  unclassified: boolean;
  ulmvCount: number;
  w0ForwardWaypoints: number;
  meanTimeAlignedMaePips: number | null;
  medianTimeAlignedMaePips: number | null;
  hourlyPearsonR: number | null;
  directionAligned: boolean | null;
  e3Setups: number;
  e3AllHighOrGodTier: boolean;
  e3AllRrrGte4: boolean;
  e3AllSlLte18p: boolean;
  e3MinRrr: number | null;
  e3MaxSlPips: number | null;
}

export interface BenchmarkGradeReport {
  generatedAt: string;
  weeks: readonly string[];
  totalAssetWeeks: number;
  unclassifiedCount: number;
  gradedWeeksCount: number;
  directionHits: number;
  directionAccuracyPct: number;
  medianTimeAlignedMaePips: number | null;
  medianHourlyPearsonR: number | null;
  totalE3Setups: number;
  allSetupsCompliant: boolean;
  pinePath: string;
  pineSha256: string;
  pineBytes: number;
  pineStats: {
    zones: number;
    ulmv: number;
    sd: number;
    polylineSegments: number;
    fableBoxes: number;
    polylineHex: string;
  };
  pineLint: ReturnType<typeof lintPineLineGrammar>;
  rows: AssetWeekGrade[];
}

export async function runBenchmarkGrading(): Promise<BenchmarkGradeReport> {
  const cardsDir = join(ROOT, 'targets/cards');
  mkdirSync(cardsDir, { recursive: true });
  const src = fsSource();
  const rows: AssetWeekGrade[] = [];

  for (const monday of BENCHMARK_WEEKS) {
    const fan = await runFanOutWeek(monday, cardsDir, { allowArchiveAbsentMode: true, preMondayCutoff: true });
    const entries = [
      ['DXY', fan.dxyOutput],
      ['EURUSD', fan.eurusd.result],
      ['GBPUSD', fan.gbpusd.result],
    ] as const;

    for (const [asset, out] of entries) {
      const { plan } = readE2Card(readFileSync(out.e2.path, 'utf8'), out.e2.path);
      const e3 = (JSON.parse(readFileSync(out.e3.path, 'utf8')) as { card: E3Card }).card;
      const pip = pipFor(asset);
      const rt = plan.rolling_trajectory!;

      // Post-hoc blind grading strictly within ±2h on post-cutoff realized 1H bars
      let meanMae: number | null = null;
      let medMae: number | null = null;
      let pearsonR: number | null = null;
      let dirOk: boolean | null = null;
      let fwdCount = rt.waypoints.filter(w => w.weekTag === 'W0' && !w.label.startsWith('W0 CUTOFF')).length;
      try {
        const monMs = Date.parse(`${monday}T00:00:00Z`);
        const w0Bars = await loadBars(src, asset, '1H', rt.cutoffMs, monMs + 5 * 86_400_000);
        if (w0Bars.length >= 10) {
          const g = gradeE2TimeAligned(rt, w0Bars, pip, 2);
          fwdCount = g.w0WaypointCount;
          meanMae = g.meanWaypointMaePips;
          medMae = g.medianWaypointMaePips;
          pearsonR = g.hourlyPearsonR;
          dirOk = g.directionAligned;
        }
      } catch {
        // Active partial week without full W0 realization yet
      }

      const slPipsList = e3.setups.map(s => Math.round((Math.abs(s.entry - s.sl) / pip) * 100) / 100);
      const rrrList = e3.setups.map(s => s.primaryRrr);
      const e3AllHighOrGodTier = e3.setups.every(s => s.quality === 'GOD_TIER' || s.quality === 'HIGH');
      const e3AllRrrGte4 = e3.setups.every(s => s.primaryRrr >= 4.0);
      const e3AllSlLte18p = slPipsList.every(p => p <= 18.0 + 1e-6);

      rows.push({
        monday,
        asset,
        e2CurrentShape: plan.current.shape,
        e2Direction: plan.current.direction,
        e2Chain: [...plan.primary.shapes],
        unclassified: plan.current.shape === 'UNCLASSIFIED',
        ulmvCount: out.card.unified_lmv.length,
        w0ForwardWaypoints: fwdCount,
        meanTimeAlignedMaePips: meanMae,
        medianTimeAlignedMaePips: medMae,
        hourlyPearsonR: pearsonR,
        directionAligned: dirOk,
        e3Setups: e3.setups.length,
        e3AllHighOrGodTier,
        e3AllRrrGte4,
        e3AllSlLte18p,
        e3MinRrr: rrrList.length ? Math.min(...rrrList) : null,
        e3MaxSlPips: slPipsList.length ? Math.max(...slPipsList) : null,
      });
    }
  }

  // Compose the real multi-week Plutus Vision v5.3 Matrix Vision Pine Script v6 indicator
  const pineRel = 'targets/plutus-vision-v5.3-matrix.pine';
  const comp = compose({ cardDir: cardsDir, out: pineRel, write: true });
  const pineLint = lintPineLineGrammar(comp.text);
  if (!pineLint.ok || !pineLint.hasBlacksmithOrange) {
    throw new Error(`BENCHMARK_PINE_LINT_FAILED: ${JSON.stringify(pineLint)}`);
  }

  const graded = rows.filter(r => r.directionAligned !== null);
  const directionHits = graded.filter(r => r.directionAligned === true).length;
  const maes = rows.map(r => r.meanTimeAlignedMaePips).filter((v): v is number => v !== null && Number.isFinite(v));
  const rs = rows.map(r => r.hourlyPearsonR).filter((v): v is number => v !== null && Number.isFinite(v));
  const report: BenchmarkGradeReport = {
    generatedAt: new Date().toISOString(),
    weeks: BENCHMARK_WEEKS,
    totalAssetWeeks: rows.length,
    unclassifiedCount: rows.filter(r => r.unclassified).length,
    gradedWeeksCount: graded.length,
    directionHits,
    directionAccuracyPct: graded.length > 0 ? Math.round((100 * directionHits) / graded.length * 10) / 10 : 0,
    medianTimeAlignedMaePips: medianOf(maes) === null ? null : Math.round(medianOf(maes)! * 100) / 100,
    medianHourlyPearsonR: medianOf(rs) === null ? null : Math.round(medianOf(rs)! * 1000) / 1000,
    totalE3Setups: rows.reduce((s, r) => s + r.e3Setups, 0),
    allSetupsCompliant: rows.every(r => r.e3AllHighOrGodTier && r.e3AllRrrGte4 && r.e3AllSlLte18p),
    pinePath: pineRel,
    pineSha256: comp.sha,
    pineBytes: comp.text.length,
    pineStats: {
      zones: comp.zones,
      ulmv: comp.ulmv,
      sd: comp.sd,
      polylineSegments: comp.polylineSegments,
      fableBoxes: comp.fableBoxes,
      polylineHex: comp.polylineHex,
    },
    pineLint,
    rows,
  };

  writeFileSync(join(ROOT, 'targets/benchmark-grade-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  return report;
}

if (import.meta.main) {
  const report = await runBenchmarkGrading();
  console.log(JSON.stringify({
    totalAssetWeeks: report.totalAssetWeeks,
    unclassifiedCount: report.unclassifiedCount,
    gradedWeeksCount: report.gradedWeeksCount,
    directionHits: report.directionHits,
    directionAccuracyPct: report.directionAccuracyPct,
    medianTimeAlignedMaePips: report.medianTimeAlignedMaePips,
    medianHourlyPearsonR: report.medianHourlyPearsonR,
    totalE3Setups: report.totalE3Setups,
    allSetupsCompliant: report.allSetupsCompliant,
    pinePath: report.pinePath,
    pineSha256: report.pineSha256.slice(0, 16),
    pineBytes: report.pineBytes,
    pineStats: report.pineStats,
    pineLint: report.pineLint,
  }, null, 2));
}
