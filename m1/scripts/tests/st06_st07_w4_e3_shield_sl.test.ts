import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  computeLaw14SingleTp,
  computeShieldBleedRisk,
  computeSniperEntry,
  computeTwoTierShieldSl,
  evaluateSixCheckConsensus,
  isBrandedSetupVerdict,
  refineSetupMonotonic,
  toSetupVerdict,
  type LqzBandSpec,
} from '../../src/e3/shieldSl';
import {
  assertE4Unlocked,
  E4_LOCKED_PENDING_E3_MASTERY,
  requestRocketEntry,
  requestSpiderwebEntry,
} from '../../src/e4/lock';
import { compose, lintPineLineGrammar } from '../../src/compose';
import { SCHEMA_M1, type Card } from '../../src/card';
import { E3_SCHEMA, type E3Card } from '../../src/e3/index';
import { buildSetup } from '../../src/e3/setup';
import type { StructuralZone, ZoneMap } from '../../src/e3/zones';

describe('ST-06 E3 Two-Tier Shield SL Law, 32-Combo shieldBleedRisk, Monotonic refineSetup & Sole Verdict', () => {
  const pip = 0.0001;
  const lqz1Long: LqzBandSpec = {
    id: 'ULMV|GBPUSD|1H|BUY_SIDE|LQZ1',
    frontEdge: 1.3100,
    backEdge: 1.3094,
    reactionExtreme: 1.3094,
    defendedEdge: 1.3096,
  };
  const lqz2Long: LqzBandSpec = {
    id: 'ULMV|GBPUSD|1H|BUY_SIDE|LQZ2_IN_SD',
    frontEdge: 1.3086,
    backEdge: 1.3078,
    reactionExtreme: 1.3078,
    defendedEdge: 1.3082,
  };

  test('test_32_combo_shield_bleed_risk_and_two_tier_sl: exhaustive 2^5 matrix switches cleanly between Tier 1 (B<=1) and Tier 2 (B>=2, inside LQZ #2 front)', () => {
    let tier1Count = 0;
    let tier2Count = 0;

    for (let mask = 0; mask < 32; mask++) {
      const bleed = computeShieldBleedRisk({
        b1_nyNewsOptionVol: Boolean(mask & 1),
        b2_mitigatedThinLqzOrLvn: Boolean(mask & 2),
        b3_highAtrOrReversalShape: Boolean(mask & 4),
        b4_dxyShortOfHardWall2to6p: Boolean(mask & 8),
        b5_lqz2MagneticWithin5to12p: Boolean(mask & 16),
      });
      const expectedScore = ((mask & 1) ? 1 : 0) + ((mask & 2) ? 1 : 0) + ((mask & 4) ? 1 : 0) + ((mask & 8) ? 1 : 0) + ((mask & 16) ? 1 : 0);
      expect(bleed.score).toBe(expectedScore);
      expect(bleed.tier).toBe(expectedScore <= 1 ? 'TIER_1_DEFAULT' : 'TIER_2_RISK_AVERSE');

      const slRes = computeTwoTierShieldSl({
        direction: 'LONG',
        entry: 1.310075,
        pip,
        lqz1: lqz1Long,
        lqz2NestedInSd: lqz2Long,
        bleed,
      });
      expect(slRes.ok).toBe(true);
      if (!slRes.ok) continue;

      if (expectedScore <= 1) {
        tier1Count += 1;
        expect(slRes.value.tier).toBe('TIER_1_DEFAULT');
        // Tier 1: strictly 3p outside LQZ #1 backEdge (1.3094 - 0.0003 = 1.3091)
        expect(slRes.value.sl).toBeCloseTo(1.3091, 5);
        expect(slRes.value.slPips).toBeLessThanOrEqual(18);
      } else {
        tier2Count += 1;
        expect(slRes.value.tier).toBe('TIER_2_RISK_AVERSE');
        // Tier 2: strictly 1-2p INSIDE LQZ #2 frontEdge (1.3086 - 0.00015 = 1.30845), NEVER behind LQZ #2 backEdge (1.3078)
        expect(slRes.value.sl).toBeLessThan(lqz2Long.frontEdge);
        expect(slRes.value.sl).toBeGreaterThan(lqz2Long.backEdge);
        expect(slRes.value.sl).toBeCloseTo(1.30845, 5);
        expect(slRes.value.slPips).toBeLessThanOrEqual(18);
      }
    }

    // 2^5 = 32 combinations: C(5,0)+C(5,1) = 6 Tier 1, remaining 26 Tier 2
    expect(tier1Count).toBe(6);
    expect(tier2Count).toBe(26);
  });

  test('test_sniper_entry_law14_tp_and_tf_conservation: enforces OB/LQZ entry, +0.75p buffer, GU 67-80% shield, Law-14 -1.75p & <= +2 TF', () => {
    // Rejects PILLAR (IP) as direct entry
    const badSrc = computeSniperEntry({ pair: 'EURUSD', direction: 'LONG', source: 'PILLAR', frontEdge: 1.0900, pip });
    expect(badSrc.ok).toBe(false);

    // EURUSD overlap +0.75p sniper entry
    const eu = computeSniperEntry({ pair: 'EURUSD', direction: 'LONG', source: 'LQZ', frontEdge: 1.0900, pip });
    expect(eu.ok).toBe(true);
    if (eu.ok) {
      expect(eu.value.entry).toBeCloseTo(1.09008, 5);
      expect(eu.value.law7BufferPips).toBe(2);
      expect(eu.value.geometry).toBe('SD_ULMV_OVERLAP');
    }

    // GBPUSD 67-80% Front Liquidity Shield valid vs out-of-band rejection
    const guOk = computeSniperEntry({ pair: 'GBPUSD', direction: 'SHORT', source: 'LQZ', frontEdge: 1.3100, pip, gbpFrontShieldCoveragePct: 74 });
    expect(guOk.ok).toBe(true);
    if (guOk.ok) {
      expect(guOk.value.entry).toBeCloseTo(1.30993, 5);
      expect(guOk.value.law7BufferPips).toBe(3);
      expect(guOk.value.geometry).toBe('FRONT_LIQUIDITY_SHIELD');
    }
    const guBad = computeSniperEntry({ pair: 'GBPUSD', direction: 'SHORT', source: 'LQZ', frontEdge: 1.3100, pip, gbpFrontShieldCoveragePct: 45 });
    expect(guBad.ok).toBe(false);

    // Law-14 Single TP (-1.75p front-run) & TF conservation (<= +2 TF steps)
    const tpOk = computeLaw14SingleTp({ direction: 'LONG', entry: 1.31008, entryTf: '15m', opposingWallFrontEdge: 1.3160, opposingWallTf: '1H', pip });
    expect(tpOk.ok).toBe(true);
    if (tpOk.ok) {
      expect(tpOk.value.tp).toBeCloseTo(1.31583, 5);
      expect(tpOk.value.tfDelta).toBe(2);
    }
    // 15m -> 4H is +3 TF steps -> MUST refuse TF_CONSERVATION_VIOLATION
    const tpViol = computeLaw14SingleTp({ direction: 'LONG', entry: 1.31008, entryTf: '15m', opposingWallFrontEdge: 1.3200, opposingWallTf: '4H', pip });
    expect(tpViol.ok).toBe(false);
    if (!tpViol.ok) expect(tpViol.detail).toContain('TF_CONSERVATION_VIOLATION');
  });

  test('test_monotonic_refine_and_boundaries: Family A1/A3/A4 — RRR 3.99 rejected, SL > 18p rejected, 3-attempt monotonicity, B>=2 never weakens Tier 2 SL', () => {
    const cleanBleed = computeShieldBleedRisk({
      b1_nyNewsOptionVol: false,
      b2_mitigatedThinLqzOrLvn: false,
      b3_highAtrOrReversalShape: false,
      b4_dxyShortOfHardWall2to6p: false,
      b5_lqz2MagneticWithin5to12p: false,
    });
    const highBleed = computeShieldBleedRisk({
      b1_nyNewsOptionVol: true,
      b2_mitigatedThinLqzOrLvn: false,
      b3_highAtrOrReversalShape: false,
      b4_dxyShortOfHardWall2to6p: true,
      b5_lqz2MagneticWithin5to12p: true,
    });

    // Family A4-NEG: Clean London LQZ #1 bounce (B=0, SL=9.75p, TP +53p -> RRR ~ 5.4 -> PASS)
    const a4 = refineSetupMonotonic({
      direction: 'LONG',
      pip,
      rawEntry: 1.310075,
      lqz1: lqz1Long,
      lqz2NestedInSd: lqz2Long,
      bleed: cleanBleed,
      tp: 1.3154,
    });
    expect(a4.ok).toBe(true);
    expect(a4.rrr).toBeGreaterThanOrEqual(5.0);
    expect(a4.slPips).toBeLessThanOrEqual(18);
    expect(a4.tier).toBe('TIER_1_DEFAULT');

    // Family A3-POS: Boundary RRR = 3.99 setup (TP only 38.9p above entry, SL=9.75p -> 3.99 even at defendedEdge) MUST reject RRR_BELOW_4
    const tightLqz: LqzBandSpec = { id: 'TIGHT', frontEdge: 1.3100, backEdge: 1.3095, reactionExtreme: 1.3095, defendedEdge: 1.3100 };
    const a3 = refineSetupMonotonic({
      direction: 'LONG',
      pip,
      rawEntry: 1.3100,
      lqz1: tightLqz,
      bleed: cleanBleed,
      tp: 1.31319, // risk = 8p, reward = 31.9p -> RRR = 3.988 < 4.0
    });
    expect(a3.ok).toBe(false);
    expect(a3.rejectCode).toBe('RRR_BELOW_4');

    // Monotonicity check: accepted attempts satisfy RRR_{k+1} >= RRR_k and attempts <= 3
    const mono = refineSetupMonotonic({
      direction: 'LONG',
      pip,
      rawEntry: 1.310075,
      lqz1: lqz1Long, // defendedEdge=1.3096 shifts entry 4.75p deeper, lifting RRR from ~3.4 -> > 6.0!
      bleed: cleanBleed,
      tp: 1.3134,
    });
    expect(mono.ok).toBe(true);
    expect(mono.attempts.length).toBeLessThanOrEqual(3);
    const accepted = mono.attempts.filter(a => a.accepted);
    for (let i = 1; i < accepted.length; i++) {
      expect(accepted[i]!.rrr).toBeGreaterThanOrEqual(accepted[i - 1]!.rrr);
    }

    // High-bleed B >= 2 MUST NEVER trigger Attempt 3 tightening back to Tier 1!
    const a1HighBleed = refineSetupMonotonic({
      direction: 'LONG',
      pip,
      rawEntry: 1.310075,
      lqz1: lqz1Long,
      lqz2NestedInSd: lqz2Long,
      bleed: highBleed,
      tp: 1.3130, // insufficient RRR even at Tier 2
    });
    expect(a1HighBleed.ok).toBe(false);
    expect(a1HighBleed.tier).toBe('TIER_2_RISK_AVERSE');
    expect(a1HighBleed.attempts.every(a => a.attempt !== 3)).toBe(true);

    // SL > 18p MUST reject SL_EXCEEDS_18P
    const wideLqz: LqzBandSpec = { id: 'WIDE', frontEdge: 1.3120, backEdge: 1.3095, reactionExtreme: 1.3095, defendedEdge: 1.3118 };
    const tooWide = refineSetupMonotonic({
      direction: 'LONG',
      pip,
      rawEntry: 1.3120,
      lqz1: wideLqz,
      bleed: cleanBleed,
      tp: 1.3260,
    });
    expect(tooWide.ok).toBe(false);
    expect(tooWide.rejectCode).toBe('SL_EXCEEDS_18P');
  });

  test('test_strict_6check_consensus_and_sole_verdict: check #6 EvalErr is NEVER masked by check #1 FAIL; R-07 suppresses STANDARD/CONDITIONAL', () => {
    let c6Called = false;
    const consensus = evaluateSixCheckConsensus({
      c1_dxyBiasLock: () => 'FAIL',
      c2_htfSdAlignment: () => 'PASS',
      c3_unifiedLmvConfirm: () => 'PASS',
      c4_e2TrajectoryLeg: () => 'PASS',
      c5_sessionClockValid: () => 'PASS',
      c6_4hExemptionFreshness: () => {
        c6Called = true;
        return { err: 'NAN_BAR_IN_4H_CHECK' };
      },
    });
    // D6 invariant: ALL 6 evaluated, check #6 EvalErr surfaces UNVERIFIED despite check #1 FAIL
    expect(c6Called).toBe(true);
    expect(consensus.evaluatedCount).toBe(6);
    expect(consensus.status).toBe('UNVERIFIED');
    expect(consensus.errors).toEqual([{ check: 'c6_4hExemptionFreshness', err: 'NAN_BAR_IN_4H_CHECK' }]);

    // Sole branded verdict producer enforces R-07 (GOD_TIER + HIGH only!)
    const vGod = toSetupVerdict({ quality: 'GOD_TIER', rrr: 5.4, slPips: 8.5, tier: 'TIER_1_DEFAULT', consensusStatus: 'PASS' });
    expect(isBrandedSetupVerdict(vGod)).toBe(true);
    expect(vGod.status).toBe('VALID');

    const vStd = toSetupVerdict({ quality: 'STANDARD', rrr: 5.4, slPips: 8.5, tier: 'TIER_1_DEFAULT', consensusStatus: 'PASS' });
    expect(vStd.status).toBe('CONTRADICTED');
    if (vStd.status === 'CONTRADICTED') expect(vStd.reason).toBe('GRADE_BELOW_HIGH');

    const vUnver = toSetupVerdict({ quality: 'GOD_TIER', rrr: 5.4, slPips: 8.5, tier: 'TIER_1_DEFAULT', consensusStatus: 'UNVERIFIED' });
    expect(vUnver.status).toBe('UNVERIFIED');

    // Unbranded forged verdict is detected
    expect(isBrandedSetupVerdict({ status: 'VALID', grade: 'GOD_TIER', rrr: 5.4, slPips: 8.5 })).toBe(false);
  });

  test('test_buildSetup_seams_wiring: missing dxyCompass surfaces EVAL_ERROR (UNVERIFIED), GU Front Shield wired, distant nextStep never hijacks Tier 2 SL', () => {
    const baseZone: StructuralZone = {
      id: 'ULMV|GBPUSD|1H|BUY_SIDE|SHIELD1',
      source: 'LQZ',
      side: 'demand',
      lo: 1.3100,
      hi: 1.3107,
      timeframe: '1H',
      classification: 'LSZ',
      mitigations: 0,
      formedAt: 1000,
      move: null,
      brokenAt: null,
      pressure: { lifecycle: 'VIRGIN', battles: 0, pierced: false, nested: null, shield: 1.3107, absorption: 'INTACT', operativeDefense: 'SHIELD_FUEL' },
      lifecycle: 'VIRGIN',
      battles: 0,
      freshnessEvents: [],
      rungs: [],
      reactionExtreme: 1.3099,
      defendedEdge: 1.3103,
    };
    const parentSd: StructuralZone = {
      id: 'SD 4H BoM demand 2026-11-05',
      source: 'ORDER_BLOCK',
      side: 'demand',
      lo: 1.3088,
      hi: 1.3098, // 10p span -> shieldSpan 7p / 10p = 70% inside [67, 80]% GBPUSD Front Liquidity Shield!
      timeframe: '4H',
      classification: 'BoM',
      mitigations: 0,
      formedAt: 900,
      move: 0.008,
      brokenAt: null,
      pressure: { lifecycle: 'VIRGIN', battles: 0, pierced: false, nested: null, shield: 1.3107, absorption: 'INTACT', operativeDefense: 'SHIELD_FUEL' },
      lifecycle: 'VIRGIN',
      battles: 0,
      freshnessEvents: [],
      rungs: [],
    };
    const distantZone: StructuralZone = {
      ...parentSd,
      id: 'SD 4H BoM demand DISTANT',
      lo: 1.3040,
      hi: 1.3050, // 50p away -> MUST NOT hijack Tier 2 SL!
    };
    const oppZone: StructuralZone = {
      ...parentSd,
      id: 'SD 4H BoM supply 2026-11-04',
      side: 'supply',
      lo: 1.3175,
      hi: 1.3185,
    };
    const card = {
      schema_version: SCHEMA_M1,
      asset: 'GBPUSD',
      week_monday: '2026-11-09',
      window: { open: '2026-11-08T22:00:00Z', cutoff: '2026-11-09T09:00:00Z', end: '2026-11-13T21:00:00Z', render_from: '', render_to: '' },
      spot_at_cutoff: 1.3115,
      regime: { state: 'TRENDING', direction: 'up', basis: 'test', ema200Cross: false },
      unit: 0.01,
      pip: 0.0001,
      zones: [{ id: 'Z1', origin: 1000, lo: 1.3095, hi: 1.3110, role: 'support', name: 'DEMAND', members: [], score: 12, degree: 'EXTREME', poiTier: 1, zfp: 12 }],
      pillars: { P5: { sd: [], orderBlocks: [], lsz: [], magnets: [] } },
    } as unknown as Card;
    const day = {
      day: 'Monday', dayIdx: 0, shape: 'BS' as const, direction: 'up' as const, confidence: 0.85,
      keyZoneId: 'Z1', keyZoneType: 'Hard Wall', supplyZoneId: null, demandZoneId: 'Z1', deepDemandZoneId: null,
      dayOpenSpot: null, session: 'NY Overlap' as const, spillover: false, refusal: null,
    };
    const h4 = [
      { time: 100, open: 1.308, high: 1.309, low: 1.307, close: 1.3085 },
      { time: 200, open: 1.3085, high: 1.310, low: 1.308, close: 1.3095 },
      { time: 300, open: 1.3095, high: 1.311, low: 1.309, close: 1.3105 },
      { time: 400, open: 1.3105, high: 1.3125, low: 1.310, close: 1.312 },
    ];
    const map: ZoneMap = { entries: [baseZone, parentSd, distantZone, oppZone], confluence: card.zones, liquidity: [1.3107], fib1h: [] };

    // Blocking #1 & #2: missing dxyCompass on GBPUSD MUST NOT default PASS; must surface EVAL_ERROR (UNVERIFIED) via toSetupVerdict
    const noCompass = buildSetup(day, baseZone, 'LONG', { card, map, h1: h4, h4, unit: 0.01, pip: 0.0001, cutoff: 10_000, spot: 1.3115, pair: 'GBPUSD', storyline: 'up', prevShape: 'SS' });
    expect('reason' in noCompass).toBe(true);
    if ('reason' in noCompass) {
      expect(noCompass.reason).toBe('EVAL_ERROR');
      expect(noCompass.detail).toContain('UNVERIFIED');
      expect(noCompass.detail).toContain('DXY_COMPASS_UNAVAILABLE');
    }

    // With valid dxyCompass: GBPUSD Front Shield [67,80]% wires cleanly and produces VALID setup with SL <= 18p & RRR >= 4.0
    const compass = {
      schema: 'pv-dxy-compass/1', week_monday: '2026-11-09', cutoff_utc: '2026-11-09T09:00:00Z',
      dxy_e1_sha: 'sha256:a', dxy_e2_sha: 'sha256:b', generated_at_ms: 1000, macro_bias: 'down',
      regime_state: 'TRENDING', energy_recovery_lock: false, day_shapes: [],
      pair_polarity: { EURUSD: -1, GBPUSD: -1 }, pair_bias: { EURUSD: 'LONG', GBPUSD: 'LONG' },
      active_e2_shape: { current_shape: 'BS', base: 'BS', direction: 'down', chain: ['BS'], confidence: 0.85 },
      hard_walls: [], nearest_macro_wall_distance_pips: 4.0, sweep_clocks: [],
      free_feeds: { cost_usd: 0, yield_diffs_bps: null, h10_date: null, cot_status: 'UNVERIFIABLE', missing_tokens: [] },
    } as const;
    const withCompass = buildSetup(day, baseZone, 'LONG', { card, map, h1: h4, h4, unit: 0.01, pip: 0.0001, cutoff: 10_000, spot: 1.3115, pair: 'GBPUSD', storyline: 'up', prevShape: 'SS', dxyCompass: compass });
    expect('reason' in withCompass).toBe(false);
    if (!('reason' in withCompass)) {
      expect(withCompass.entryAudit).toContain('FrontShield=70%');
      expect(withCompass.primaryRrr).toBeGreaterThanOrEqual(4.0);
      expect(Math.abs(withCompass.entry - withCompass.sl) / 0.0001).toBeLessThanOrEqual(18);
      expect(withCompass.slTier).toBe('TIER_2_RISK_AVERSE');
      expect(withCompass.verdictStatus).toBe('VALID');
    }
  });
});

describe('ST-07 Hard E3->E4 Import Firewall, E4 Lock & Fable E3 Boxes in compose.ts', () => {
  test('test_e3_e4_hard_firewall_and_lock: 0 imports from m1/src/e4 inside m1/src/e3 and E4_LOCKED_PENDING_E3_MASTERY refuses Spiderweb/Rocket', () => {
    expect(E4_LOCKED_PENDING_E3_MASTERY).toBe(true);
    expect(assertE4Unlocked('E4_ENGINE').code).toBe('E4_LOCKED_PENDING_E3_MASTERY');
    expect(requestSpiderwebEntry({ r46Passed: true, r50Passed: true, benchmarkWeeksVerified: 3 }).code).toBe('E4_LOCKED_PENDING_E3_MASTERY');
    expect(requestRocketEntry().code).toBe('E4_LOCKED_PENDING_E3_MASTERY');

    // Static import scan across EVERY file in m1/src/e3/ proving ZERO imports from e4/
    const e3Dir = new URL('../../src/e3/', import.meta.url).pathname;
    const e3Files = readdirSync(e3Dir).filter(f => f.endsWith('.ts'));
    expect(e3Files.length).toBeGreaterThanOrEqual(5);
    for (const file of e3Files) {
      const src = readFileSync(join(e3Dir, file), 'utf8');
      expect(src).not.toMatch(/from\s+['"][^'"]*\/e4(?:\/|['"])/);
      expect(src).not.toMatch(/import\s+[^;]*\be4\b/);
    }
  });

  test('test_compose_fable_boxes_r07_filter: compose() renders Teal/Crimson Fable boxes ONLY for GOD_TIER/HIGH with RRR >= 4.0 and SL <= 18p', () => {
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w4-fable-'));
    try {
      const card = {
        schema_version: SCHEMA_M1,
        asset: 'GBPUSD',
        week_monday: '2026-11-09',
        pip: 0.0001,
        window: { open: '2026-11-08T22:00:00Z', cutoff: '2026-11-09T09:00:00Z', end: '2026-11-13T21:00:00Z', render_from: '', render_to: '' },
        spot_at_cutoff: 1.3105,
        regime: { state: 'TRENDING', direction: 'up' },
        render_policy: { band: { lo: 1.3000, hi: 1.3250 } },
        zones: [],
        unified_lmv: [],
        pillars: { P3P8: { K: null }, P5: { lsz: [], sd: [] } },
        missing_data: [],
      } as unknown as Card;

      const e3Card: E3Card = {
        schema: E3_SCHEMA,
        statement: 'test',
        bridge: { map: [], refusals: [] },
        setups: [
          // VALID GOD_TIER setup (RRR=5.4, SL=9p) -> MUST emit Fable box
          { setupId: 'MON-L-GOD', pair: 'GBPUSD', direction: 'LONG', category: 'HTF Swing', quality: 'GOD_TIER', entry: 1.3100, sl: 1.3091, tp: 1.3149, primaryRrr: 5.44, slTier: 'TIER_1_DEFAULT', day: 'Monday', dayIdx: 0 } as unknown as E3Card['setups'][number],
          // Suppressed STANDARD setup -> MUST NOT emit
          { setupId: 'TUE-L-STD', pair: 'GBPUSD', direction: 'LONG', category: 'HTF Swing', quality: 'STANDARD', entry: 1.3100, sl: 1.3091, tp: 1.3155, primaryRrr: 6.1, slTier: 'TIER_1_DEFAULT', day: 'Tuesday', dayIdx: 1 } as unknown as E3Card['setups'][number],
          // Suppressed RRR < 4.0 setup -> MUST NOT emit
          { setupId: 'WED-L-LOWRRR', pair: 'GBPUSD', direction: 'LONG', category: 'HTF Swing', quality: 'HIGH', entry: 1.3100, sl: 1.3090, tp: 1.3135, primaryRrr: 3.5, slTier: 'TIER_1_DEFAULT', day: 'Wednesday', dayIdx: 2 } as unknown as E3Card['setups'][number],
        ],
        refusals: [],
        calendar: [],
        chains: [],
        conflictsRemoved: [],
        gaps: [],
        counts: { days: 5, daysWithShape: 5, candidates: 3, setups: 3, refused: 0 },
      };

      writeFileSync(join(dir, 'e1-card-GBPUSD-2026-11-09.json'), JSON.stringify({ sha256: 'a'.repeat(64), card }, null, 2));
      writeFileSync(join(dir, 'e3-card-GBPUSD-2026-11-09.json'), JSON.stringify({ sha256: 'b'.repeat(64), card: e3Card }, null, 2));

      const composed = compose({ write: false, cardDir: dir });
      expect(composed.fableBoxes).toBe(1);
      expect(composed.text).toContain('GOD_TIER LONG | 1:5.4 | SL 9.0p (T1)');
      expect(composed.text).not.toContain('STANDARD');
      expect(composed.text).not.toContain('1:3.5');
      expect(composed.text).toContain('color.rgb(8, 153, 129)'); // Teal #089981 TP box
      expect(composed.text).toContain('color.rgb(242, 54, 69)'); // Crimson #F23645 SL box
      const lint = lintPineLineGrammar(composed.text);
      expect(lint.ok).toBe(true);
      expect(lint.dashedCount).toBe(0);
      expect(lint.dottedCount).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
