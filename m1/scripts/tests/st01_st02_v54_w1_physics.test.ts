// ST-01 & ST-02: Wave W1 Real Zone-to-Zone Predictive Physics & DXY-Inverse Causality Tests
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { runFanOutWeek } from '../../src/run';
import { routeZoneToZoneWeek } from '../../src/e2/zoneRouter';
import { deriveCompassWeeklyBias } from '../../src/e2/compass';
import type { ShapeDayZone } from '../../src/e2/chain';

const ROOT = new URL('../../../', import.meta.url).pathname;

describe('W1 ST-01 & ST-02: DXY-Inverse Compass & Zone-to-Zone E2 Physics', () => {
  test('ST-01 test_dxy_inverse_compass_enforcement on 2026-04-06, 2026-11-09, and 2026-11-16 + zero split-brain', async () => {
    // 1. Adversarial compass vs router split-brain test (SS -> BS(up) -> R(up) -> SS -> SS)
    const mockDays: ShapeDayZone[] = [
      { dayIdx: 0, day: 'Monday', shape: 'SS', direction: 'range', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'London Open', confidence: 0.7, gap: null },
      { dayIdx: 1, day: 'Tuesday', shape: 'BS', direction: 'up', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'NY Overlap', confidence: 0.85, gap: null },
      { dayIdx: 2, day: 'Wednesday', shape: 'R', direction: 'up', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'NY Mid', confidence: 0.7, gap: null },
      { dayIdx: 3, day: 'Thursday', shape: 'SS', direction: 'range', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'London Open', confidence: 0.65, gap: null },
      { dayIdx: 4, day: 'Friday', shape: 'SS', direction: 'range', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'London Open', confidence: 0.65, gap: null },
    ];
    const emptyChain = { shapes: ['SS', 'BS', 'R', 'SS'], links: [], cumulative: 0.5, terminated: 'done', audit: '', gap: null };
    const compassDir = deriveCompassWeeklyBias(mockDays, emptyChain, 'range', 'range');
    const routed = routeZoneToZoneWeek({
      monMs: Date.parse('2026-11-09T00:00:00Z'),
      cutoffAnchorTime: Date.parse('2026-11-09T00:00:00Z'),
      spot: 100.0,
      days: mockDays,
      zones: [],
      pip: 0.01,
      weeklyAtr: 1.0,
      macroBiasDirection: compassDir,
    });
    expect(compassDir).toBe('up');
    expect(routed.weeklyDirection).toBe(compassDir);

    // 2. Live DXY -> [EURUSD || GBPUSD] inverse polarity across 2026-04-06 (DXY down), 2026-11-09 & 2026-11-16 (DXY up)
    const outDir = '/tmp/plutus-st01-w1';
    for (const [wk, expectedDxyBias] of [
      ['2026-04-06', 'down'],
      ['2026-11-09', 'up'],
      ['2026-11-16', 'up'],
    ] as const) {
      const res = await runFanOutWeek(wk, outDir, { allowArchiveAbsentMode: true });
      expect(res.invariants.dxyPrecededBothPairs).toBe(true);
      expect(res.compass.macro_bias).toBe(expectedDxyBias);
      const expectedPairBias = expectedDxyBias === 'up' ? 'SHORT' : 'LONG';
      expect(res.compass.pair_bias.EURUSD).toBe(expectedPairBias);
      expect(res.compass.pair_bias.GBPUSD).toBe(expectedPairBias);

      const dxyE2 = JSON.parse(readFileSync(`${outDir}/e2-card-DXY-${wk}.json`, 'utf8')).plan;
      const euE2 = JSON.parse(readFileSync(`${outDir}/e2-card-EURUSD-${wk}.json`, 'utf8')).plan;
      const guE2 = JSON.parse(readFileSync(`${outDir}/e2-card-GBPUSD-${wk}.json`, 'utf8')).plan;
      const dxyW0 = dxyE2.rolling_trajectory.waypoints.filter((w: any) => w.weekTag === 'W0');
      const euW0 = euE2.rolling_trajectory.waypoints.filter((w: any) => w.weekTag === 'W0');
      const guW0 = guE2.rolling_trajectory.waypoints.filter((w: any) => w.weekTag === 'W0');

      if (expectedDxyBias === 'up') {
        expect(dxyW0[dxyW0.length - 1].price).toBeGreaterThan(dxyW0[0].price);
        expect(euW0[euW0.length - 1].price).toBeLessThan(euW0[0].price);
        expect(guW0[guW0.length - 1].price).toBeLessThan(guW0[0].price);
      } else {
        expect(dxyW0[dxyW0.length - 1].price).toBeLessThan(dxyW0[0].price);
        expect(euW0[euW0.length - 1].price).toBeGreaterThan(euW0[0].price);
        expect(guW0[guW0.length - 1].price).toBeGreaterThan(guW0[0].price);
      }
    }
  }, 40_000);

  test('ST-02 test_e2_zone_to_zone_no_cartoon_clamp across all m1/src/e2/*.ts + NaN refusal + unclipped 2026-04-06 & 2026-11-09', async () => {
    // 1. Static forbidden-shortcuts kill switch across EVERY file in m1/src/e2/
    const e2Dir = `${ROOT}m1/src/e2`;
    const forbidden = /(ssTopWave|ssBotWave|rDipMod|rLegMod|wlSweepMod|wlSnapMod|nextMarkovShape|Math\.min\(36 \*)/;
    for (const name of readdirSync(e2Dir).filter(f => f.endsWith('.ts'))) {
      const src = readFileSync(`${e2Dir}/${name}`, 'utf8');
      expect(forbidden.test(src)).toBe(false);
    }

    // 2. Adversarial NaN / non-finite input refusal
    expect(() =>
      routeZoneToZoneWeek({
        monMs: Date.parse('2026-11-09T00:00:00Z'),
        cutoffAnchorTime: Date.parse('2026-11-09T00:00:00Z'),
        spot: Number.NaN,
        days: [],
        zones: [],
        pip: 0.01,
        weeklyAtr: 1.0,
      }),
    ).toThrow(/ZONE_ROUTER_INVALID_SPOT/);
    expect(() =>
      routeZoneToZoneWeek({
        monMs: Date.parse('2026-11-09T00:00:00Z'),
        cutoffAnchorTime: Date.parse('2026-11-09T00:00:00Z'),
        spot: 1.1,
        days: [],
        zones: [],
        pip: 0.0001,
        weeklyAtr: Number.NaN,
      }),
    ).toThrow(/ZONE_ROUTER_INVALID_ATR/);

    // 3. Unclipped structural amplitude proof across BOTH 2026-04-06 and 2026-11-09
    const outDir = '/tmp/plutus-st02-w1';
    for (const wk of ['2026-04-06', '2026-11-09'] as const) {
      await runFanOutWeek(wk, outDir, { allowArchiveAbsentMode: true });
      const guCard = JSON.parse(readFileSync(`${outDir}/e1-card-GBPUSD-${wk}.json`, 'utf8')).card;
      const guE2 = JSON.parse(readFileSync(`${outDir}/e2-card-GBPUSD-${wk}.json`, 'utf8')).plan;
      const w0 = guE2.rolling_trajectory.waypoints.filter((w: any) => w.weekTag === 'W0');
      const prices = w0.map((w: any) => w.price);
      const spanPips = (Math.max(...prices) - Math.min(...prices)) / guCard.pip;
      expect(spanPips).toBeGreaterThan(70); // Proves unclipped far beyond old 36p cartoon clamp!
      expect(w0.slice(1).some((w: any) => w.zoneId !== null)).toBe(true);
    }
  }, 40_000);
});
