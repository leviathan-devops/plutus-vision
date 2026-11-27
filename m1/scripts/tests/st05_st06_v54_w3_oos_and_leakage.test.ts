import { describe, expect, test } from 'bun:test';
import {
  computePearsonR,
  gradeE2TimeAligned,
  simulateE3Execution,
} from '../../src/e2/honestGrader';
import type { RollingE2Trajectory } from '../../src/e2/rollingWindow';
import type { Bar } from '../../src/bars';
import type { Setup } from '../../src/e3/setup';
import { runFutureLeakageKillTest, runWalkForwardAudit } from '../walk_forward_audit';

describe('W3 ST-05 & ST-06: Honest Grader Controls, Future-Leakage +500p Shock & 36-Asset-Week OOS Mastery', () => {
  test('honestGrader adversarial controls: ±2h strict window rejects out-of-window wick cheats and SL-before-TP tie-break', () => {
    const t0 = Date.UTC(2026, 6, 6, 0, 0, 0);
    const H = 3_600_000;
    // Forecast predicts steady rise from 1.1000 to 1.1060 by t0+48h
    const rt = {
      cutoffMs: t0,
      waypoints: [
        { timeMs: t0, price: 1.1000, weekTag: 'W0', kind: 'PROJECTED', clockType: 'UNSCHEDULED_30M', shape: 'BS', zoneId: null, label: 'W0 CUTOFF (BS)' },
        { timeMs: t0 + 24 * H, price: 1.1030, weekTag: 'W0', kind: 'PROJECTED', clockType: 'UNSCHEDULED_30M', shape: 'BS', zoneId: null, label: 'W0 TUE' },
        { timeMs: t0 + 48 * H, price: 1.1060, weekTag: 'W0', kind: 'PROJECTED', clockType: 'UNSCHEDULED_30M', shape: 'BS', zoneId: null, label: 'W0 WED' },
      ],
    } as unknown as RollingE2Trajectory;

    // Real price drops straight down to 1.0940 (hits 1.1030 ONLY on a bar 40 hours later — outside ±2h!)
    const bars: Bar[] = [];
    for (let h = 0; h <= 50; h++) {
      const px = h === 48 ? 1.0940 : 1.1000 - h * 0.00012;
      bars.push({ time: t0 + h * H, open: px, high: px + 0.0002, low: px - 0.0002, close: px });
    }
    const g = gradeE2TimeAligned(rt, bars, 0.0001, 2);
    expect(g.isDirectionalWeek).toBe(true);
    expect(g.directionAligned).toBe(false);
    expect(g.meanWaypointMaePips!).toBeGreaterThan(50);
    expect(g.hourlyPearsonR!).toBeLessThan(-0.9);

    // Pearson r refuses < 6 samples or constant series
    expect(computePearsonR([1, 2, 3], [1, 2, 3])).toBeNull();
    expect(computePearsonR([1, 1, 1, 1, 1, 1], [1, 2, 3, 4, 5, 6])).toBeNull();

    // Conservative 15m E3 simulator: same-bar SL & TP hit MUST resolve to SL (-1.0R), and pre-cutoff bars are ignored
    const setup = {
      setupId: 'TEST-L',
      direction: 'LONG',
      quality: 'HIGH',
      entry: 1.1000,
      sl: 1.0990,
      tp: 1.1040,
      primaryRrr: 4.0,
    } as unknown as Setup;
    const m15: Bar[] = [
      // Pre-cutoff bar that hits entry and TP — MUST BE IGNORED
      { time: t0 - 900_000, open: 1.1000, high: 1.1050, low: 1.0995, close: 1.1045 },
      // Post-cutoff bar that hits entry, SL, AND TP simultaneously -> MUST resolve to SL (-1R)
      { time: t0 + 900_000, open: 1.1000, high: 1.1050, low: 1.0985, close: 1.1045 },
    ];
    const sim = simulateE3Execution([setup], m15, 0.0001, t0, 2);
    expect(sim.filled).toBe(1);
    expect(sim.sl).toBe(1);
    expect(sim.tp).toBe(0);
    expect(sim.totalR).toBe(-1);
  });

  test('ST-05 future-bar +500p shock kill test produces 0-byte SHA256 diff across E1, E2, E3 JSON and composed .pine', async () => {
    const proof = await runFutureLeakageKillTest('2026-07-06');
    expect(proof.passed).toBe(true);
    expect(proof.pineByteDiff).toBe(0);
    expect(proof.pineCleanSha256).toBe(proof.pineShockedSha256);
    expect(proof.assetChecks.length).toBe(3);
    for (const a of proof.assetChecks) {
      expect(a.e1Match).toBe(true);
      expect(a.e2Match).toBe(true);
      expect(a.e3Match).toBe(true);
    }
  }, 60_000);

  test('ST-06 48-asset-week strict Monday 00:00Z walk-forward OOS mastery passes every hard §10.3 gate', async () => {
    const report = await runWalkForwardAudit({ writeReport: true });
    expect(report.overall.assetWeeks).toBeGreaterThanOrEqual(36);
    expect(report.anchor.assetWeeks).toBe(12);
    expect(report.blindOos.assetWeeks).toBeGreaterThanOrEqual(24);
    expect(report.gates.overallDirGte75).toBe(true);
    expect(report.gates.blindOosDirGte75).toBe(true);
    expect(report.gates.medianMaeLte22p).toBe(true);
    expect(report.gates.medianPearsonGte045).toBe(true);
    expect(report.gates.e3FillRateGte50).toBe(true);
    expect(report.gates.e3WinRateGte55).toBe(true);
    expect(report.gates.e3ExpectancyGte15R).toBe(true);
    expect(report.gates.zeroE2E3Conflicts).toBe(true);
    expect(report.gates.zeroFutureLeakage).toBe(true);
    expect(report.gates.allPassed).toBe(true);
  }, 120_000);
});
