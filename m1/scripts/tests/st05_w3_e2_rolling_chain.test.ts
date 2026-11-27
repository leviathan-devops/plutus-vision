import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadBars, type Bar } from '../../src/bars';
import { fsSource } from '../../src/fs-source';
import { readE2Card, runE2 } from '../../src/e2/index';
import { buildRollingE2Trajectory, gradeRollingE2Forecast, POLYLINE_STYLE } from '../../src/e2/rollingWindow';
import { runFanOutWeek } from '../../src/run';
import { compose, lintPineLineGrammar } from '../../src/compose';
import { pipFor } from '../../src/units';

describe('ST-05 E2 3-Week Rolling Chain (W-2, W-1 -> W0) & Blacksmith Orange #E85D04 Polyline', () => {
  test('test_rolling_causal_zero_leakage: refuses post-cutoff bars without throwing and mutating future bars leaves forecast bit-identical', async () => {
    const src = fsSource();
    const monday = '2026-11-09';
    const cutoff = Date.UTC(2026, 10, 9, 9, 0, 0);
    const from = cutoff - 21 * 86_400_000;
    const to = cutoff + 5 * 86_400_000;

    const h1All = await loadBars(src, 'EURUSD', '1H', from, to);
    const h4All = await loadBars(src, 'EURUSD', '4H', from, to);
    const preH1 = h1All.filter(b => b.time < cutoff);
    const preH4 = h4All.filter(b => b.time < cutoff);
    const spot = preH1[preH1.length - 1]!.close;

    // 1. Passing ANY bar >= cutoff MUST return { ok: false, code: 'POST_CUTOFF' } without throwing
    const leakRes = buildRollingE2Trajectory({
      zones: [],
      h1: h1All,
      h4: preH4,
      unit: 0.01,
      pip: 0.0001,
      cutoffMs: cutoff,
      spot,
      weekMonday: monday,
      w0Days: [],
      w0Current: { shape: 'SS', base: 'SS', direction: 'range', confidence: 'HIGH', value: 0.85, anchorZoneId: null, anchorZfp: null, rule: 5, evidence: [] },
    });
    expect(leakRes.ok).toBe(false);
    if (!leakRes.ok) expect(leakRes.code).toBe('POST_CUTOFF');

    // 2. NaN OHLC refused cleanly (D7 totality)
    const nanBar: Bar = { time: preH1[0]!.time, open: Number.NaN, high: 1.1, low: 1.0, close: 1.05 };
    const nanRes = buildRollingE2Trajectory({
      zones: [],
      h1: [nanBar],
      h4: preH4,
      unit: 0.01,
      pip: 0.0001,
      cutoffMs: cutoff,
      spot,
      weekMonday: monday,
      w0Days: [],
      w0Current: { shape: 'SS', base: 'SS', direction: 'range', confidence: 'HIGH', value: 0.85, anchorZoneId: null, anchorZfp: null, rule: 5, evidence: [] },
    });
    expect(nanRes.ok).toBe(false);
    if (!nanRes.ok) expect(nanRes.code).toBe('TYPE_MISMATCH');

    // 3. Zero future-bar leakage: mutating post-cutoff bars in input array passed to runE2 produces IDENTICAL rolling_trajectory
    const mutatedH1: Bar[] = h1All.map(b =>
      b.time >= cutoff ? { ...b, open: b.open + 0.5, high: b.high + 0.5, low: b.low + 0.5, close: b.close + 0.5 } : b,
    );
    const cleanPlan = runE2([], preH1, preH4, 0.01, cutoff, spot, { weekMonday: monday, pip: 0.0001 });
    const mutatedPlan = runE2([], mutatedH1, h4All, 0.01, cutoff, spot, { weekMonday: monday, pip: 0.0001 });
    expect(cleanPlan.rolling_trajectory).toBeDefined();
    expect(mutatedPlan.rolling_trajectory).toEqual(cleanPlan.rolling_trajectory);
  });

  test('test_three_benchmark_weeks_rolling_and_orange_polyline: W-2, W-1 -> W0 across 2026-07-06, 2026-10-05, 2026-11-09 & compose() emits #E85D04 2px solid', async () => {
    const benchmarkWeeks = ['2026-07-06', '2026-10-05', '2026-11-09'] as const;
    const src = fsSource();
    let totalRuns = 0;
    let directionHits = 0;
    let timeAlignedHitsWithin12p = 0;

    for (const monday of benchmarkWeeks) {
      const dir = mkdtempSync(join(tmpdir(), `plutus-w3-${monday}-`));
      try {
        const fan = await runFanOutWeek(monday, dir, { allowArchiveAbsentMode: true });
        for (const [asset, e2Path] of [
          ['DXY', fan.dxyOutput.e2.path],
          ['EURUSD', fan.eurusd.result.e2.path],
          ['GBPUSD', fan.gbpusd.result.e2.path],
        ] as const) {
          totalRuns += 1;
          const { plan } = readE2Card(readFileSync(e2Path, 'utf8'), e2Path);
          // Zero UNCLASSIFIED deadbands across all 3 real benchmark weeks x 3 pairs
          expect(plan.current.shape).not.toBe('UNCLASSIFIED');
          expect(plan.rolling_trajectory).toBeDefined();
          const rt = plan.rolling_trajectory!;
          expect(rt.polylineStyle).toEqual(POLYLINE_STYLE);
          expect(rt.polylineStyle.hex).toBe('#E85D04');
          expect(rt.polylineStyle.rgb).toEqual([232, 93, 4]);
          expect(rt.polylineStyle.widthPx).toBe(2);
          expect(rt.weeks.map(w => w.weekTag)).toEqual(['W-2', 'W-1', 'W0']);

          // All 3 weeks produce continuous strictly-monotonic waypoints
          const tags = new Set(rt.waypoints.map(w => w.weekTag));
          expect(tags.has('W-2')).toBe(true);
          expect(tags.has('W-1')).toBe(true);
          expect(tags.has('W0')).toBe(true);
          for (let i = 1; i < rt.waypoints.length; i++) {
            expect(rt.waypoints[i]!.timeMs).toBeGreaterThan(rt.waypoints[i - 1]!.timeMs);
          }

          // Unscheduled waypoints snap cleanly to 30m candle boundaries; scheduled 5m option-cut checkpoint exists
          const unsched = rt.waypoints.filter(w => w.clockType === 'UNSCHEDULED_30M');
          expect(unsched.length).toBeGreaterThan(0);
          for (const u of unsched) {
            expect(u.timeMs % 1_800_000).toBe(0);
          }
          expect(rt.waypoints.some(w => w.clockType === 'SCHEDULED_5M')).toBe(true);

          // Post-hoc blind grading on forward-only W0 waypoints (excludes cutoff spot anchor)
          const monMs = Date.parse(`${monday}T00:00:00Z`);
          const w0Bars = await loadBars(src, asset, '30m', rt.cutoffMs, monMs + 5 * 86_400_000);
          const grade = gradeRollingE2Forecast(rt, w0Bars, pipFor(asset));
          expect(grade.w0WaypointCount).toBeGreaterThanOrEqual(5);
          expect(grade.realizedBarCount).toBeGreaterThan(40);
          if (grade.directionAligned) directionHits += 1;
          // Strict +/-2h time-aligned waypoint hit (replaces deleted time-agnostic 120h scan)
          if (grade.bestWaypointErrorPips <= 12) timeAlignedHitsWithin12p += 1;
        }

        // End-to-end compose() on this week's real cards MUST emit #E85D04 2px solid polyline with 0 dashed/yellow
        const composed = compose({ write: false, cardDir: dir });
        expect(composed.polylineSegments).toBeGreaterThan(10);
        expect(composed.polylineHex).toBe('#E85D04');
        const lint = lintPineLineGrammar(composed.text);
        expect(lint.ok).toBe(true);
        expect(lint.hasBlacksmithOrange).toBe(true);
        expect(lint.dashedCount).toBe(0);
        expect(lint.dottedCount).toBe(0);
        expect(lint.legacyLszCount).toBe(0);
        expect(lint.yellowPolylineCount).toBe(0);
        expect(composed.text).toContain('color = color.rgb(232, 93, 4), width = 2, style = line.style_solid');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }

    expect(totalRuns).toBe(9);
    // Honest blind forward benchmark mastery (strict +/-2h time-aligned, net-close direction sign)
    expect(directionHits).toBeGreaterThanOrEqual(7);
    expect(timeAlignedHitsWithin12p).toBeGreaterThanOrEqual(7);
  }, 30_000);
});
