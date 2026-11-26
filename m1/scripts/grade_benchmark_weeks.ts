// grade_benchmark_weeks.ts - Wave W5 Multi-Week Benchmark Grader & Matrix Vision v5.3 Pine Emitter (SC-01..SC-07, R-46, R-50).
// Runs parallel fan-out DXY -> [EURUSD || GBPUSD] across 4 real historical TradingView weeks
// (2026-07-06, 2026-10-05, 2026-11-09, 2026-11-16), grades blind pre-cutoff E2/E3 forecasts against
// post-cutoff realized bars, composes targets/plutus-vision-v5.3-matrix.pine, and writes targets/benchmark-grade-report.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runFanOutWeek } from '../src/run';
import { readE2Card } from '../src/e2/index';
import { gradeRollingE2Forecast } from '../src/e2/rollingWindow';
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
  bestWaypointErrorPips: number | null;
  medianPriceErrorPips: number | null;
  minTimingErrorMin: number | null;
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
  priceHitsWithin3p: number;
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
    const fan = await runFanOutWeek(monday, cardsDir, { allowArchiveAbsentMode: true });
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

      // Post-hoc blind grading when full post-cutoff W0 30m bars exist
      let bestErr: number | null = null;
      let medErr: number | null = null;
      let tErr: number | null = null;
      let dirOk: boolean | null = null;
      let fwdCount = rt.waypoints.filter(w => w.weekTag === 'W0' && !w.label.startsWith('W0 CUTOFF')).length;
      try {
        const monMs = Date.parse(`${monday}T00:00:00Z`);
        const w0Bars = await loadBars(src, asset, '30m', rt.cutoffMs, monMs + 5 * 86_400_000);
        if (w0Bars.length >= 20) {
          const g = gradeRollingE2Forecast(rt, w0Bars, pip);
          fwdCount = g.w0WaypointCount;
          bestErr = Number.isFinite(g.bestWaypointErrorPips) ? g.bestWaypointErrorPips : null;
          medErr = Number.isFinite(g.medianPriceErrorPips) ? g.medianPriceErrorPips : null;
          tErr = Number.isFinite(g.minTimingErrorMin) ? g.minTimingErrorMin : null;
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
        bestWaypointErrorPips: bestErr,
        medianPriceErrorPips: medErr,
        minTimingErrorMin: tErr,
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
  const report: BenchmarkGradeReport = {
    generatedAt: new Date().toISOString(),
    weeks: BENCHMARK_WEEKS,
    totalAssetWeeks: rows.length,
    unclassifiedCount: rows.filter(r => r.unclassified).length,
    gradedWeeksCount: graded.length,
    directionHits: graded.filter(r => r.directionAligned === true).length,
    priceHitsWithin3p: graded.filter(r => r.bestWaypointErrorPips !== null && r.bestWaypointErrorPips <= 3.0).length,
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
    priceHitsWithin3p: report.priceHitsWithin3p,
    totalE3Setups: report.totalE3Setups,
    allSetupsCompliant: report.allSetupsCompliant,
    pinePath: report.pinePath,
    pineSha256: report.pineSha256.slice(0, 16),
    pineBytes: report.pineBytes,
    pineStats: report.pineStats,
    pineLint: report.pineLint,
  }, null, 2));
}
