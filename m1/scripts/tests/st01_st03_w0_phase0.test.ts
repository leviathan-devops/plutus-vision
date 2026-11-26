import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Bar } from '../../src/bars';
import { detectObcvCandidates } from '../../src/organs/obcv';
import { buildLmvRungs } from '../../src/organs/lmv';
import { classifyTouch, type OrganZone } from '../../src/organs/candlePressure';
import { buildPressure } from '../../src/organs/pressure';
import { assemble, regimeAt } from '../../src/assemble';
import { classify } from '../../src/e2/classify';
import { buildSetup } from '../../src/e3/setup';
import { runE3 } from '../../src/e3/index';
import type { Card, CardZone } from '../../src/card';
import type { E2Plan } from '../../src/e2/index';
import type { StructuralZone, ZoneMap } from '../../src/e3/zones';
import { deriveDoKey, resolveRequestDoKey, default as worker, type E1Bindings } from '../../cloud/worker';
import { BASELINE, BASELINE_SHA } from '../../src/compose';

const CUTOFF = 1_800_000_000_000;
const B = (time: number, open: number, high: number, low: number, close: number): Bar => ({ time, open, high, low, close });

describe('ST-01 Phase 0 Bug Surgery (E1 Organs, Assemble, E2 Deadbands, E3 Pip/GOD_TIER/4H)', () => {
  test('test_obcv_polarity_and_sweep: opposing origin candle follows impulse polarity', () => {
    const buildImpulse = (bullish: boolean): Bar[] => {
      const bars: Bar[] = [];
      let t = 1_700_000_000_000;
      for (let i = 0; i < 20; i++) {
        const p = 1.1000 + (i % 2) * 0.0001;
        bars.push(B(t, p, p + 0.0002, p - 0.0002, p + 0.00005));
        t += 3_600_000;
      }
      if (bullish) {
        // Opposing BEARISH origin candle immediately before BULLISH impulse -> MUST be demand
        bars.push(B(t, 1.1004, 1.1005, 1.0998, 1.0999)); t += 3_600_000;
        bars.push(B(t, 1.0999, 1.1022, 1.0998, 1.1020)); t += 3_600_000;
        for (let i = 1; i <= 10; i++) {
          const c = 1.1020 + i * 0.0005;
          bars.push(B(t, c - 0.0001, c + 0.0002, c - 0.0002, c)); t += 3_600_000;
        }
      } else {
        // Opposing BULLISH origin candle immediately before BEARISH impulse -> MUST be supply
        bars.push(B(t, 1.0998, 1.1005, 1.0997, 1.1004)); t += 3_600_000;
        bars.push(B(t, 1.1004, 1.1005, 1.0980, 1.0982)); t += 3_600_000;
        for (let i = 1; i <= 10; i++) {
          const c = 1.0982 - i * 0.0005;
          bars.push(B(t, c + 0.0001, c + 0.0002, c - 0.0002, c)); t += 3_600_000;
        }
      }
      return bars;
    };
    const bull = detectObcvCandidates({ '1H': buildImpulse(true) }, 0.01, CUTOFF);
    const bear = detectObcvCandidates({ '1H': buildImpulse(false) }, 0.01, CUTOFF);
    expect(bull.candidates.length).toBeGreaterThanOrEqual(1);
    expect(bull.candidates[0]!.side).toBe('demand');
    expect(bear.candidates.length).toBeGreaterThanOrEqual(1);
    expect(bear.candidates[0]!.side).toBe('supply');
  });

  test('test_obcv_polarity_and_sweep: decisive SWEEP never sets pierce=true or BROKEN, NaN throws', () => {
    const zone: OrganZone = { lo: 1.0800, hi: 1.0810, side: 'demand' };
    const before = B(1, 1.0830, 1.0835, 1.0825, 1.0830);
    // Wicks 4 pips below lo and rockets ABOVE hi (strongest possible reversal sweep)
    const strongSweep = B(2, 1.0830, 1.0840, 1.0796, 1.0835);
    const after = B(3, 1.0835, 1.0845, 1.0830, 1.0842);
    const ev = classifyTouch(zone, before, strongSweep, after, [before, strongSweep], 0.01, CUTOFF);
    expect(ev.kind).toBe('SWEEP');
    expect(ev.reclaim).toBe(true);
    expect(ev.pierce).toBe(false);

    const pHeld = buildPressure(zone, [ev], [], 0.01);
    expect(pHeld.pierced).toBe(false);
    expect(pHeld.lifecycle).toBe('ACTIVE_1');

    // Actual breakdown: body closes below lo -> PASS_THROUGH pierce -> BROKEN
    const breakdown = B(4, 1.0808, 1.0810, 1.0790, 1.0792);
    const evBreak = classifyTouch(zone, before, breakdown, after, [before, breakdown], 0.01, CUTOFF);
    expect(evBreak.kind).toBe('PASS_THROUGH');
    expect(evBreak.pierce).toBe(true);
    const pBroken = buildPressure(zone, [ev, evBreak], [], 0.01);
    expect(pBroken.pierced).toBe(true);
    expect(pBroken.lifecycle).toBe('BROKEN');

    // Adversarial NaN guard
    expect(() => classifyTouch(zone, before, B(5, Number.NaN, 1.08, 1.07, 1.08), after, [], 0.01, CUTOFF))
      .toThrow('CANDLE_PRESSURE_OHLC_INVALID');
  });

  test('test_lmv_sell_side_and_reaction_extreme_separation', () => {
    // Build a SELL_SIDE resistance swing shelf near 1.1000 approached strictly from BELOW
    const bars: Bar[] = [];
    let t = 1000;
    const flat = (n: number, px: number) => {
      for (let i = 0; i < n; i++) bars.push(B(t++, px, px + 0.0001, px - 0.0001, px));
    };
    for (let s = 0; s < 3; s++) {
      flat(6, 1.0970);
      const peak = [1.1000, 1.1001, 1.09995][s]!;
      bars.push(B(t++, 1.0970, 1.0971, 1.0968, 1.0970));
      if (s === 0) bars.push(B(t++, 1.0970, peak + 0.0005, 1.0967, 1.0975)); // deep sweep wick above shelf
      else if (s === 1) bars.push(B(t++, 1.0990, peak + 0.0003, 1.0966, 1.0972)); // wick reject
      else bars.push(B(t++, 1.1001, peak + 0.0003, 1.0998, 1.1000)); // body dwell then drop
      bars.push(B(t++, 1.0976, 1.0980, 1.0965, 1.0970));
    }
    flat(8, 1.0970);

    const out = buildLmvRungs(bars, 0.01, CUTOFF);
    expect(out.rungs.length).toBeGreaterThanOrEqual(1);
    const rung = out.rungs[0]!;
    expect(rung.side).toBe('SELL_SIDE');
    expect(rung.reactionExtreme).toBeGreaterThan(rung.defendedEdge);
    expect(rung.defendedEdge).toBeGreaterThanOrEqual(rung.bottom);
    expect(rung.defendedEdge).toBeLessThanOrEqual(rung.top);
  });

  test('test_assemble_eurusd_quarter_step_and_cluster_gate', () => {
    const unit = 0.01; // EURUSD
    const regime = regimeAt(1.0850, { high: 1.0900, low: 1.0800 }, [1.082, 1.083, 1.084, 1.0845, 1.0848, 1.0850], false);
    const levels = [
      { id: 'P5|SD1', pillar: 'P5', kind: 'sd-4h', price: 1.0815, label: '4H Demand', source: ['p5'] },
      { id: 'P1|S1', pillar: 'P1', kind: 'pivot', price: 1.0825, label: 'Weekly S1', source: ['p1'] },
      { id: 'P2|EMA', pillar: 'P2', kind: 'ma', price: 1.0826, label: 'EMA50', source: ['p2'] },
      { id: 'P5|SW', pillar: 'P5', kind: 'swing-low', price: 1.0827, label: 'Swing Low', source: ['p5'] },
      // Isolated 1-level weak noise far away -> must be filtered by cluster gate
      { id: 'P1|NOISE', pillar: 'P1', kind: 'pivot', price: 1.0950, label: 'Stray Pivot', source: ['p1'] },
    ];
    const asm = assemble({
      levels: levels as any,
      sd: [{ tf: '4H', type: 'BoM', side: 'demand', lo: 1.0810, hi: 1.0835, date: '2026-11-05', t: 1000, move: 0.005, mitigations: 0, rejected: false, brokenAt: null, postConsolidation: true } as any],
      spot: 1.0850,
      cutoff: 100_000,
      regime,
      preBars: [],
      priorDayCloses: [],
      optionExpiryTimes: {},
      arena: { lo: 1.0750, hi: 1.0950 },
      unit,
    });
    // Isolated 1-level weak noise stays in out.zones (zero data loss) but fails clusterQualified & poiTier!
    const noiseZone = asm.zones.find(z => z.members.some(m => m.id === 'P1|NOISE'));
    expect(noiseZone).toBeDefined();
    expect(noiseZone!.clusterQualified).toBe(false);
    expect(noiseZone!.poiTier).toBeNull();
    const zMain = asm.zones.find(z => z.score >= 6 && z.clusterQualified)!;
    expect(zMain).toBeDefined();
    // 1.0825 is a 25-pip EURUSD quarter figure (0.25 * 0.01 = 0.0025)
    expect(zMain.intra.some(i => i.source === 'round number' && Math.abs(i.price - 1.0825) < 1e-6)).toBe(true);
  });

  test('test_e2_deadband_closure_no_false_unclassified', () => {
    // Zone with ZFP = 42% (formerly deadband between 40% and 45%) with a real SWEEP rejection -> must classify!
    const z: CardZone = {
      id: 'Z1', origin: 1000, lo: 100.0, hi: 100.1, role: 'support', name: 'KEY SUPPORT BAND',
      members: [], score: 8, degree: 'MODERATE-HEAVY',
      dims: { technical: 2, options: 0, analyst: 0, structural: 2, psychological: 2, regime: 2 },
      bonus: 0, modifiers: [], poiTier: 2, zoneType: 'Soft Wall', zfpBase: 42, zfpMods: [], zfp: 42,
      breakoutRisk: false, measuredMove: null, reactionsPreCutoff: 1, reactionState: 'Active',
      intra: [], optionDriver: null, highDensity: false, tight: false, postConsolidation: false,
      zfpRules: { springReleaseAt: null, springRelease: 25, cascade: 25, cascadeAfter: null },
    };
    const h1 = [
      B(10_000, 100.3, 100.35, 100.25, 100.3),
      B(13_600_000, 100.3, 100.32, 99.96, 100.12), // SWEEP at ZFP=42%
      B(17_200_000, 100.12, 100.25, 100.10, 100.22),
    ];
    const cls = classify([z], h1, h1, 1, CUTOFF);
    expect(cls.shape).not.toBe('UNCLASSIFIED');
    expect(cls.direction).toBe('up');
  });

  test('test_e3_4h_exemption_god_tier_and_eurusd_pip_scaling', () => {
    const pip = 0.0001;
    const unit = 0.01;
    const baseZone: StructuralZone = {
      id: 'SD 4H MoM demand 2026-11-06', source: 'ORDER_BLOCK', side: 'demand',
      lo: 1.0800, hi: 1.0806, timeframe: '4H', classification: 'MoM', mitigations: 0,
      formedAt: 1000, move: 0.005, brokenAt: null,
      pressure: { lifecycle: 'VIRGIN', battles: 0, pierced: false, nested: null, shield: 1.0812, absorption: 'INTACT', operativeDefense: 'SHIELD_FUEL' },
      lifecycle: 'VIRGIN', battles: 0, freshnessEvents: [], rungs: [],
    };
    const oppZone: StructuralZone = {
      id: 'SD 4H BoM supply 2026-11-05', source: 'ORDER_BLOCK', side: 'supply',
      lo: 1.0860, hi: 1.0868, timeframe: '4H', classification: 'BoM', mitigations: 0,
      formedAt: 1000, move: 0.005, brokenAt: null,
      pressure: { lifecycle: 'VIRGIN', battles: 0, pierced: false, nested: null, shield: null, absorption: 'INTACT', operativeDefense: 'PRESSURE_STRUCTURE' },
      lifecycle: 'VIRGIN', battles: 0, freshnessEvents: [], rungs: [],
    };
    const cardZone: CardZone = {
      id: 'Z1', origin: 1000, lo: 1.0798, hi: 1.0808, role: 'support', name: 'KEY SUPPORT BAND',
      members: [], score: 12, degree: 'EXTREME',
      dims: { technical: 2, options: 2, analyst: 2, structural: 2, psychological: 2, regime: 2 },
      bonus: 2, modifiers: [], poiTier: 1, zoneType: 'Hard Wall', zfpBase: 10, zfpMods: [], zfp: 10,
      breakoutRisk: false, measuredMove: null, reactionsPreCutoff: 0, reactionState: 'Virgin',
      intra: [], optionDriver: null, highDensity: true, tight: true, postConsolidation: true,
      bom: { tf: '4H', type: 'BoM', side: 'demand', lo: 1.0800, hi: 1.0806, date: '2026-11-06', mitigations: 0 },
      zfpRules: { springReleaseAt: null, springRelease: 25, cascade: 25, cascadeAfter: null },
    };
    const card = {
      schema_version: '2', asset: 'EURUSD', week_monday: '2026-11-09',
      window: { open: '2026-11-08T22:00:00Z', cutoff: '2026-11-09T09:00:00Z', end: '2026-11-13T21:00:00Z', render_from: '2026-11-02T00:00:00Z', render_to: '2026-11-13T21:00:00Z' },
      spot_at_cutoff: 1.0818, regime: { state: 'momentum', direction: 'up', basis: 'test', ema200Cross: false },
      unit, pip, zones: [cardZone],
      pillars: { P5: { sd: [], orderBlocks: [], lsz: [], magnets: [] } },
    } as unknown as Card;
    const day = {
      day: 'Monday', dayIdx: 0, shape: 'BS' as const, direction: 'up' as const, confidence: 0.85,
      keyZoneId: 'Z1', keyZoneType: 'Hard Wall', supplyZoneId: null, demandZoneId: 'Z1', deepDemandZoneId: null,
      dayOpenSpot: null, session: 'NY Overlap' as const, spillover: false, refusal: null,
    };
    const map: ZoneMap = { entries: [baseZone, oppZone], confluence: [cardZone], liquidity: [1.0812], fib1h: [] };
    const h4 = [
      B(100, 1.078, 1.079, 1.077, 1.0785),
      B(200, 1.0785, 1.080, 1.078, 1.0795),
      B(300, 1.0795, 1.081, 1.079, 1.0805),
      B(400, 1.0805, 1.0825, 1.080, 1.0820),
    ];
    const testCompass = {
      schema: 'pv-dxy-compass/1', week_monday: '2026-11-09', cutoff_utc: '2026-11-09T09:00:00Z',
      dxy_e1_sha: 'sha256:test', dxy_e2_sha: 'sha256:test', generated_at_ms: 1000, macro_bias: 'down',
      regime_state: 'TRENDING', energy_recovery_lock: false, day_shapes: [],
      pair_polarity: { EURUSD: -1, GBPUSD: -1 }, pair_bias: { EURUSD: 'LONG', GBPUSD: 'LONG' },
      active_e2_shape: { current_shape: 'BS', base: 'BS', direction: 'down', chain: ['BS'], confidence: 0.85 },
      hard_walls: [], nearest_macro_wall_distance_pips: null, sweep_clocks: [],
      free_feeds: { cost_usd: 0, yield_diffs_bps: null, h10_date: null, cot_status: 'UNVERIFIABLE', missing_tokens: [] },
    } as const;
    // 4H virgin MoM MUST NOT be rejected as VIRGIN_MOM_DEATH_ZONE and should hit GOD_TIER
    const res4h = buildSetup(day, baseZone, 'LONG', { card, map, h1: h4, h4, unit, pip, cutoff: 10_000, spot: 1.0818, pair: 'EURUSD', storyline: 'up', prevShape: 'SS', dxyCompass: testCompass });
    expect('reason' in res4h).toBe(false);
    if (!('reason' in res4h)) {
      expect(res4h.quality).toBe('GOD_TIER');
    }
    // 1H virgin MoM MUST still be rejected as VIRGIN_MOM_DEATH_ZONE
    const res1h = buildSetup(day, { ...baseZone, timeframe: '1H' }, 'LONG', { card, map, h1: h4, h4, unit, pip, cutoff: 10_000, spot: 1.0818, pair: 'EURUSD', storyline: 'up', prevShape: 'SS', dxyCompass: testCompass });
    expect('reason' in res1h && res1h.reason === 'VIRGIN_MOM_DEATH_ZONE').toBe(true);

    // EURUSD pip-scaling check in runE3: two distinct LONG setups 50 pips apart on same day MUST NOT be deduped as 5-pip duplicates!
    const sd1 = { tf: '4H', type: 'BoM', side: 'demand', lo: 1.0740, hi: 1.0746, date: '2026-11-04', t: 1000, move: 0.005, mitigations: 0, brokenAt: null };
    const sd2 = { tf: '4H', type: 'BoM', side: 'demand', lo: 1.0795, hi: 1.0801, date: '2026-11-06', t: 2000, move: 0.005, mitigations: 0, brokenAt: null };
    const sdSup = { tf: '4H', type: 'BoM', side: 'supply', lo: 1.0880, hi: 1.0888, date: '2026-11-05', t: 1500, move: 0.005, mitigations: 0, brokenAt: null };
    const fullCard = { ...card, pillars: { P5: { sd: [sd1, sd2, sdSup], orderBlocks: [], lsz: [], magnets: [] } } } as unknown as Card;
    const e2Plan: E2Plan = {
      schema: 'pv-e2-card/1',
      statement: 'Primary Timeframe: 1H | Structural Validation: 4H',
      current: { shape: 'BS', base: 'BS', direction: 'up', confidence: 'HIGH', value: 0.85, anchorZoneId: 'Z1', anchorZfp: 10, rule: 1, evidence: [] },
      primary: { shapes: ['BS'], terminated: 'horizon', gap: null } as any,
      alternative: null,
      days: [
        { day: 'Monday', shape: 'BS', direction: 'up', confidence: 0.85, keyZoneId: 'Z1', gap: null } as any,
        { day: 'Tuesday', shape: null, direction: 'range', confidence: 0, keyZoneId: null, gap: { token: 'E2_NONE', detail: 'none' } } as any,
        { day: 'Wednesday', shape: null, direction: 'range', confidence: 0, keyZoneId: null, gap: { token: 'E2_NONE', detail: 'none' } } as any,
        { day: 'Thursday', shape: null, direction: 'range', confidence: 0, keyZoneId: null, gap: { token: 'E2_NONE', detail: 'none' } } as any,
        { day: 'Friday', shape: null, direction: 'range', confidence: 0, keyZoneId: null, gap: { token: 'E2_NONE', detail: 'none' } } as any,
      ],
      pairs: { EURUSD: [], GBPUSD: [] },
    };
    const e3Out = runE3(fullCard, e2Plan, h4, h4, { dxyCompass: testCompass });
    expect(e3Out.setups.length).toBe(2);
    expect(e3Out.conflictsRemoved.length).toBe(0);
  });
});

describe('ST-03 Cloud DO Composite Key Isolation & Immutable V1 Baseline Lock', () => {
  test('test_do_composite_key_and_v1_sha: distinct DO keys per (asset, monday, engine) and verified V1 SHA', async () => {
    expect(deriveDoKey('DXY', '2026-11-09', 'e1')).toBe('DXY:2026-11-09:e1');
    expect(deriveDoKey('EURUSD', '2026-11-09', 'e1')).toBe('EURUSD:2026-11-09:e1');
    expect(deriveDoKey('GBPUSD', '2026-11-09', 'e1')).toBe('GBPUSD:2026-11-09:e1');

    const seenDoNames: string[] = [];
    const fakeEnv: E1Bindings = {
      E1_RUN: {
        idFromName(name: string) { seenDoNames.push(name); return { name }; },
        get(id: { name: string }) { return { async run(input: unknown) { return { ok: true, doKey: id.name, input }; } }; },
      },
      E1_R2: { async get() { return null; }, async put() {} } as any,
      E1_D1: { prepare() { return { bind() { return { async all() { return { results: [] }; }, async run() {} }; } }; } } as any,
    };

    const reqs = ['DXY', 'EURUSD', 'GBPUSD'].map(asset =>
      worker.fetch(new Request('https://e1.local/e1/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ asset, monday: '2026-11-09' }),
      }), fakeEnv)
    );
    const resps = await Promise.all(reqs);
    expect(resps.every(r => r.status === 200)).toBe(true);
    expect(seenDoNames).toEqual(['DXY:2026-11-09:e1', 'EURUSD:2026-11-09:e1', 'GBPUSD:2026-11-09:e1']);
    expect(seenDoNames.includes('e1')).toBe(false);

    // Baseline path resolves on disk and matches sealed SHA-256
    expect(BASELINE).toBe('baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine');
    const root = new URL('../../../', import.meta.url).pathname;
    const raw = readFileSync(`${root}${BASELINE}`);
    const sha = createHash('sha256').update(raw).digest('hex');
    expect(sha).toBe(BASELINE_SHA);
  });
});
