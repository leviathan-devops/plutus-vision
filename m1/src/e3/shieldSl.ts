// shieldSl.ts - Wave W4 Engine 3 MPSE Dialect-P Seams 4-7 (Two-Tier Shield SL Law, 5-Factor shieldBleedRisk,
// EU Overlap vs GU 67-80% Front Liquidity Shield, Law-14 Single TP -1.75p & <= +2 TF Conservation,
// 3-Attempt Monotonic refineSetup, Strict-Boolean 6/6 Consensus, and Sole Branded Verdict Producer).
// Total functions: zero unhandled throws on NaN/zero/invalid domain inputs.
import type { Checked } from '../organs/unifiedLmv';
import { PAIR_PROFILES, type TradingPair } from '../fanout';

/** Branded finite positive pip measurement (MPSE Seam 4). */
export type Pips = number & { readonly __brand: 'Pips' };

export function asPips(n: number): Checked<Pips> {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `invalid pip value (${String(n)})` };
  }
  return { ok: true, value: Math.round(n * 1000) / 1000 as Pips };
}

export const E3_RRR_MIN = 4.0;
export const E3_SL_MAX_PIPS = 18.0;
export const SNIPER_FRONT_RUN_PIPS = 0.75;
export const LAW14_TP_FRONT_RUN_PIPS = 1.75;
export const TIER1_BACK_EDGE_BUFFER_PIPS = 3.0;
export const TIER2_FRONT_EDGE_INSIDE_PIPS = 1.5; // strictly within 1-2p inside LQZ #2 front edge
export const MAX_REFINE_ATTEMPTS = 3;

export type SetupSide = 'LONG' | 'SHORT';
export type ShieldSlTier = 'TIER_1_DEFAULT' | 'TIER_2_RISK_AVERSE';
export type MatrixTf = '5m' | '15m' | '30m' | '1H' | '4H' | 'D1';

const TF_RANK: Record<MatrixTf, number> = {
  '5m': 0,
  '15m': 1,
  '30m': 2,
  '1H': 3,
  '4H': 4,
  'D1': 5,
};

/** 5-factor deterministic shieldBleedRisk vector B = b1 + b2 + b3 + b4 + b5 in [0..5]. */
export interface ShieldBleedFactors {
  /** b1: NY / Red-Folder News / 14:00 UTC Option-Cut volatility window */
  b1_nyNewsOptionVol: boolean;
  /** b2: Mitigated / thin LQZ #1 or LVN liquidity vacuum directly behind LQZ #1 */
  b2_mitigatedThinLqzOrLvn: boolean;
  /** b3: >1.5x ATR expansion OR reversal/storm shape (PWL / RWL / WLS) */
  b3_highAtrOrReversalShape: boolean;
  /** b4: DXY sits 2-6p short of a DXY Hard Wall (unsynchronized sweep lag) */
  b4_dxyShortOfHardWall2to6p: boolean;
  /** b5: LQZ #2 sits within 5-12p of LQZ #1 back edge (magnetic sweep draw) */
  b5_lqz2MagneticWithin5to12p: boolean;
}

export interface ShieldBleedResult {
  score: 0 | 1 | 2 | 3 | 4 | 5;
  tier: ShieldSlTier;
  activeFactors: string[];
}

export function computeShieldBleedRisk(f: ShieldBleedFactors): ShieldBleedResult {
  const activeFactors: string[] = [];
  if (f.b1_nyNewsOptionVol) activeFactors.push('b1_nyNewsOptionVol');
  if (f.b2_mitigatedThinLqzOrLvn) activeFactors.push('b2_mitigatedThinLqzOrLvn');
  if (f.b3_highAtrOrReversalShape) activeFactors.push('b3_highAtrOrReversalShape');
  if (f.b4_dxyShortOfHardWall2to6p) activeFactors.push('b4_dxyShortOfHardWall2to6p');
  if (f.b5_lqz2MagneticWithin5to12p) activeFactors.push('b5_lqz2MagneticWithin5to12p');
  const score = activeFactors.length as 0 | 1 | 2 | 3 | 4 | 5;
  return {
    score,
    tier: score <= 1 ? 'TIER_1_DEFAULT' : 'TIER_2_RISK_AVERSE',
    activeFactors,
  };
}

export interface LqzBandSpec {
  id: string;
  frontEdge: number;
  backEdge: number;
  reactionExtreme: number;
  defendedEdge: number;
}

export interface TwoTierSlInput {
  direction: SetupSide;
  entry: number;
  pip: number;
  lqz1: LqzBandSpec;
  /** Optional nested LQZ #2 inside the parent S/D zone (used strictly when B >= 2). */
  lqz2NestedInSd?: LqzBandSpec | null;
  bleed: ShieldBleedResult;
  /** Optional override inside [1.0, 2.0] pips inside LQZ #2 front edge (default 1.5p). */
  tier2InsidePips?: number;
}

export interface TwoTierSlOutcome {
  sl: number;
  slPips: Pips;
  tier: ShieldSlTier;
  anchorId: string;
  audit: string;
}

function round5(x: number): number {
  return Math.round(x * 1e5) / 1e5;
}

/**
 * Seam 4: Two-Tier Shield SL Law (MPSE Dialect-P total).
 * - Tier 1 (B <= 1): 3p outside LQZ #1 back edge / reactionExtreme.
 * - Tier 2 (B >= 2 and nested LQZ #2 inside parent S/D): 1-2p INSIDE LQZ #2 front edge
 *   (NEVER behind LQZ #2 back edge — prevents 20-30p SL bloat AP-A4!).
 * - Hard constraint: SL distance <= 18p and strictly protective relative to entry.
 */
export function computeTwoTierShieldSl(inp: TwoTierSlInput): Checked<TwoTierSlOutcome> {
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `pip must be positive finite (got ${inp.pip})` };
  }
  if (!Number.isFinite(inp.entry) || inp.entry <= 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `entry must be positive finite (got ${inp.entry})` };
  }
  const { direction, entry, pip, lqz1, lqz2NestedInSd, bleed } = inp;
  if (!Number.isFinite(lqz1.reactionExtreme) || !Number.isFinite(lqz1.backEdge)) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `LQZ #1 bounds non-finite` };
  }

  let sl: number;
  let tier: ShieldSlTier;
  let anchorId: string;
  let audit: string;

  const lqz1Outer = direction === 'LONG'
    ? Math.min(lqz1.backEdge, lqz1.reactionExtreme)
    : Math.max(lqz1.backEdge, lqz1.reactionExtreme);

  if (bleed.tier === 'TIER_2_RISK_AVERSE' && lqz2NestedInSd) {
    if (!Number.isFinite(lqz2NestedInSd.frontEdge) || !Number.isFinite(lqz2NestedInSd.backEdge)) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `LQZ #2 bounds non-finite` };
    }
    const insidePips = Math.max(1.0, Math.min(2.0, inp.tier2InsidePips ?? TIER2_FRONT_EDGE_INSIDE_PIPS));
    const rawTier2 = direction === 'LONG'
      ? lqz2NestedInSd.frontEdge - insidePips * pip
      : lqz2NestedInSd.frontEdge + insidePips * pip;
    // AP-A4 guard: Tier 2 SL MUST stay strictly INSIDE LQZ #2 (never behind LQZ #2 back edge!)
    const crossesBack = direction === 'LONG'
      ? rawTier2 <= lqz2NestedInSd.backEdge
      : rawTier2 >= lqz2NestedInSd.backEdge;
    sl = crossesBack
      ? round5((lqz2NestedInSd.frontEdge + lqz2NestedInSd.backEdge) / 2)
      : round5(rawTier2);
    tier = 'TIER_2_RISK_AVERSE';
    anchorId = lqz2NestedInSd.id;
    audit = `TIER_2_RISK_AVERSE (B=${bleed.score}): ${insidePips}p inside LQZ #2 (${lqz2NestedInSd.id}) frontEdge ${lqz2NestedInSd.frontEdge} (never behind backEdge ${lqz2NestedInSd.backEdge})`;
  } else {
    sl = round5(
      direction === 'LONG'
        ? lqz1Outer - TIER1_BACK_EDGE_BUFFER_PIPS * pip
        : lqz1Outer + TIER1_BACK_EDGE_BUFFER_PIPS * pip,
    );
    tier = 'TIER_1_DEFAULT';
    anchorId = lqz1.id;
    audit =
      bleed.tier === 'TIER_2_RISK_AVERSE'
        ? `TIER_1_DEFAULT (B=${bleed.score}, TIER2_NO_NESTED_LQZ2_FALLBACK): ${TIER1_BACK_EDGE_BUFFER_PIPS}p outside LQZ #1 (${lqz1.id}) reactionExtreme ${lqz1Outer}`
        : `TIER_1_DEFAULT (B=${bleed.score}): ${TIER1_BACK_EDGE_BUFFER_PIPS}p outside LQZ #1 (${lqz1.id}) reactionExtreme ${lqz1Outer}`;
  }

  const protective = direction === 'LONG' ? sl < entry : sl > entry;
  if (!protective) {
    return { ok: false, code: 'DOMAIN_UNBOUNDED', detail: `SL ${sl} is not on protective side of ${direction} entry ${entry}` };
  }
  const dist = asPips(Math.abs(entry - sl) / pip);
  if (!dist.ok) return dist;
  return {
    ok: true,
    value: {
      sl,
      slPips: dist.value,
      tier,
      anchorId,
      audit,
    },
  };
}

/** Pair-specific sniper entry geometry (+0.75p front-run; EU overlap vs GU 67-80% Front Liquidity Shield). */
export interface SniperEntryInput {
  pair: TradingPair | 'DXY';
  direction: SetupSide;
  source: 'ORDER_BLOCK' | 'LQZ' | 'PILLAR';
  frontEdge: number;
  pip: number;
  /** For GBPUSD: whether a front liquidity shield (67-80% coverage) stands in front of the parent S/D. */
  gbpFrontShieldCoveragePct?: number | null;
}

export function computeSniperEntry(inp: SniperEntryInput): Checked<{ entry: number; geometry: string; law7BufferPips: number }> {
  if (inp.source !== 'ORDER_BLOCK' && inp.source !== 'LQZ') {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `UNBACKED_ENTRY: entry source "${inp.source}" is not ORDER_BLOCK or UnifiedLMV LQZ` };
  }
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `pip must be positive finite` };
  }
  if (!Number.isFinite(inp.frontEdge) || inp.frontEdge <= 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `frontEdge must be positive finite` };
  }
  if (inp.pair === 'GBPUSD' && inp.gbpFrontShieldCoveragePct !== undefined && inp.gbpFrontShieldCoveragePct !== null) {
    if (!Number.isFinite(inp.gbpFrontShieldCoveragePct) || inp.gbpFrontShieldCoveragePct < 67 || inp.gbpFrontShieldCoveragePct > 80) {
      return {
        ok: false,
        code: 'DOMAIN_UNBOUNDED',
        detail: `GBPUSD Front Liquidity Shield coverage ${inp.gbpFrontShieldCoveragePct}% outside canon [67, 80]% window`,
      };
    }
  }
  const entry = round5(
    inp.direction === 'LONG'
      ? inp.frontEdge + SNIPER_FRONT_RUN_PIPS * inp.pip
      : inp.frontEdge - SNIPER_FRONT_RUN_PIPS * inp.pip,
  );
  const profile = inp.pair === 'EURUSD' || inp.pair === 'GBPUSD' ? PAIR_PROFILES[inp.pair] : null;
  return {
    ok: true,
    value: {
      entry,
      geometry: profile ? profile.entryGeometry : 'DXY_CANONICAL',
      law7BufferPips: profile ? profile.law7BufferPips : 5,
    },
  };
}

/** Law-14 Single TP walk with -1.75p front-run before opposing wall and <= +2 TF step conservation. */
export interface Law14TpInput {
  direction: SetupSide;
  entry: number;
  entryTf: MatrixTf;
  opposingWallFrontEdge: number;
  opposingWallTf: MatrixTf;
  pip: number;
}

export function computeLaw14SingleTp(inp: Law14TpInput): Checked<{ tp: number; rewardPips: Pips; tfDelta: number }> {
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `pip must be positive finite` };
  }
  const tfDelta = TF_RANK[inp.opposingWallTf] - TF_RANK[inp.entryTf];
  if (tfDelta > 2) {
    return {
      ok: false,
      code: 'DOMAIN_UNBOUNDED',
      detail: `TF_CONSERVATION_VIOLATION: target TF ${inp.opposingWallTf} exceeds entry TF ${inp.entryTf} by +${tfDelta} steps (max +2)`,
    };
  }
  const tp = round5(
    inp.direction === 'LONG'
      ? inp.opposingWallFrontEdge - LAW14_TP_FRONT_RUN_PIPS * inp.pip
      : inp.opposingWallFrontEdge + LAW14_TP_FRONT_RUN_PIPS * inp.pip,
  );
  const validSide = inp.direction === 'LONG' ? tp > inp.entry : tp < inp.entry;
  if (!validSide) {
    return { ok: false, code: 'DOMAIN_UNBOUNDED', detail: `Law-14 TP ${tp} is not on profitable side of ${inp.direction} entry ${inp.entry}` };
  }
  const reward = asPips(Math.abs(tp - inp.entry) / inp.pip);
  if (!reward.ok) return reward;
  return { ok: true, value: { tp, rewardPips: reward.value, tfDelta } };
}

/** Seam 5: Monotonic 3-attempt refineSetup (RRR_{k+1} >= RRR_k, attempts <= 3, never weakens B>=2 Tier 2 SL or pushes TP past Hard Wall). */
export interface RefineSetupInput {
  direction: SetupSide;
  pip: number;
  rawEntry: number;
  lqz1: LqzBandSpec;
  lqz2NestedInSd?: LqzBandSpec | null;
  bleed: ShieldBleedResult;
  tp: number;
}

export interface RefineAttemptRecord {
  attempt: 1 | 2 | 3;
  entry: number;
  sl: number;
  slPips: number;
  rrr: number;
  tier: ShieldSlTier;
  accepted: boolean;
  note: string;
}

export interface RefineSetupResult {
  ok: boolean;
  rejectCode: 'RRR_BELOW_4' | 'SL_EXCEEDS_18P' | 'INVALID_GEOMETRY' | null;
  entry: number;
  sl: number;
  slPips: number;
  tp: number;
  rrr: number;
  tier: ShieldSlTier;
  attempts: RefineAttemptRecord[];
}

export function refineSetupMonotonic(inp: RefineSetupInput): RefineSetupResult {
  const rrrOf = (e: number, s: number, t: number) => {
    const risk = Math.abs(e - s);
    const reward = Math.abs(t - e);
    if (!Number.isFinite(risk) || risk <= 1e-9 || !Number.isFinite(reward)) return 0;
    return Math.round((reward / risk) * 1000) / 1000;
  };
  const attempts: RefineAttemptRecord[] = [];

  // Attempt 1: raw sniper entry + Two-Tier Shield SL + fixed Law-14 single TP (never inflated past Hard Wall!)
  const sl1Res = computeTwoTierShieldSl({
    direction: inp.direction,
    entry: inp.rawEntry,
    pip: inp.pip,
    lqz1: inp.lqz1,
    lqz2NestedInSd: inp.lqz2NestedInSd,
    bleed: inp.bleed,
  });
  if (!sl1Res.ok) {
    return {
      ok: false,
      rejectCode: 'INVALID_GEOMETRY',
      entry: inp.rawEntry,
      sl: inp.rawEntry,
      slPips: Infinity,
      tp: inp.tp,
      rrr: 0,
      tier: inp.bleed.tier,
      attempts,
    };
  }

  let best = {
    entry: inp.rawEntry,
    sl: sl1Res.value.sl,
    slPips: sl1Res.value.slPips as number,
    rrr: rrrOf(inp.rawEntry, sl1Res.value.sl, inp.tp),
    tier: sl1Res.value.tier,
  };
  attempts.push({
    attempt: 1,
    entry: best.entry,
    sl: best.sl,
    slPips: best.slPips,
    rrr: best.rrr,
    tier: best.tier,
    accepted: true,
    note: 'attempt 1: raw OB/UnifiedLMV sniper entry + Two-Tier Shield SL',
  });

  // Attempt 2: if RRR < 4.0 OR SL > 18p, shift entry deeper to LQZ #1 defendedEdge
  // without weakening Tier 2 SL (which stays 1-2p inside LQZ #2 frontEdge) and without moving TP past Hard Wall
  if (best.rrr < E3_RRR_MIN || best.slPips > E3_SL_MAX_PIPS) {
    const deeperEntry = round5(inp.lqz1.defendedEdge);
    const sl2Res = computeTwoTierShieldSl({
      direction: inp.direction,
      entry: deeperEntry,
      pip: inp.pip,
      lqz1: inp.lqz1,
      lqz2NestedInSd: inp.lqz2NestedInSd,
      bleed: inp.bleed,
    });
    if (sl2Res.ok) {
      const r2 = rrrOf(deeperEntry, sl2Res.value.sl, inp.tp);
      const improved = r2 >= best.rrr && (r2 > best.rrr || sl2Res.value.slPips < best.slPips);
      attempts.push({
        attempt: 2,
        entry: deeperEntry,
        sl: sl2Res.value.sl,
        slPips: sl2Res.value.slPips,
        rrr: r2,
        tier: sl2Res.value.tier,
        accepted: improved,
        note: improved ? 'attempt 2: deeper defendedEdge/LQZ2-front entry improved RRR monotonically' : 'attempt 2: rejected (non-monotonic)',
      });
      if (improved) {
        best = {
          entry: deeperEntry,
          sl: sl2Res.value.sl,
          slPips: sl2Res.value.slPips,
          rrr: r2,
          tier: sl2Res.value.tier,
        };
      }
    }
  }

  // Attempt 3: ONLY when B <= 1 (NEVER weaken a high-bleed B >= 2 Tier 2 SL!)
  if ((best.rrr < E3_RRR_MIN || best.slPips > E3_SL_MAX_PIPS) && inp.bleed.score <= 1) {
    const tightSl = round5(
      inp.direction === 'LONG'
        ? inp.lqz1.backEdge - TIER1_BACK_EDGE_BUFFER_PIPS * inp.pip
        : inp.lqz1.backEdge + TIER1_BACK_EDGE_BUFFER_PIPS * inp.pip,
    );
    const protective = inp.direction === 'LONG' ? tightSl < best.entry : tightSl > best.entry;
    if (protective) {
      const slPips3 = Math.round((Math.abs(best.entry - tightSl) / inp.pip) * 1000) / 1000;
      const r3 = rrrOf(best.entry, tightSl, inp.tp);
      const improved = r3 >= best.rrr && (r3 > best.rrr || slPips3 < best.slPips);
      attempts.push({
        attempt: 3,
        entry: best.entry,
        sl: tightSl,
        slPips: slPips3,
        rrr: r3,
        tier: 'TIER_1_DEFAULT',
        accepted: improved,
        note: improved ? 'attempt 3: Tier 1 tight backEdge +- 3p improved RRR monotonically (B <= 1)' : 'attempt 3: rejected (non-monotonic)',
      });
      if (improved) {
        best = {
          entry: best.entry,
          sl: tightSl,
          slPips: slPips3,
          rrr: r3,
          tier: 'TIER_1_DEFAULT',
        };
      }
    }
  }

  const rejectCode =
    best.slPips > E3_SL_MAX_PIPS
      ? 'SL_EXCEEDS_18P'
      : best.rrr < E3_RRR_MIN
        ? 'RRR_BELOW_4'
        : null;

  return {
    ok: rejectCode === null,
    rejectCode,
    entry: best.entry,
    sl: best.sl,
    slPips: best.slPips,
    tp: inp.tp,
    rrr: best.rrr,
    tier: best.tier,
    attempts,
  };
}

/** Seam 6: Strict non-short-circuiting 6-check direction consensus (MPSE #7 / D6). */
export type ConsensusCheckValue = 'PASS' | 'FAIL' | { err: string };

export interface SixCheckConsensusInput {
  c1_dxyBiasLock: () => ConsensusCheckValue;
  c2_htfSdAlignment: () => ConsensusCheckValue;
  c3_unifiedLmvConfirm: () => ConsensusCheckValue;
  c4_e2TrajectoryLeg: () => ConsensusCheckValue;
  c5_sessionClockValid: () => ConsensusCheckValue;
  c6_4hExemptionFreshness: () => ConsensusCheckValue;
}

export interface SixCheckConsensusResult {
  status: 'PASS' | 'FAIL' | 'UNVERIFIED';
  evaluatedCount: 6;
  passedCount: number;
  failedCount: number;
  errors: { check: string; err: string }[];
  details: Record<string, ConsensusCheckValue>;
}

/**
 * Evaluates ALL 6 consensus checks strictly without `&&` short-circuiting.
 * D6 Invariant: an EvalErr on check #6 is ALWAYS surfaced as UNVERIFIED even if check #1 is FAIL!
 */
export function evaluateSixCheckConsensus(checks: SixCheckConsensusInput): SixCheckConsensusResult {
  const entries: [string, () => ConsensusCheckValue][] = [
    ['c1_dxyBiasLock', checks.c1_dxyBiasLock],
    ['c2_htfSdAlignment', checks.c2_htfSdAlignment],
    ['c3_unifiedLmvConfirm', checks.c3_unifiedLmvConfirm],
    ['c4_e2TrajectoryLeg', checks.c4_e2TrajectoryLeg],
    ['c5_sessionClockValid', checks.c5_sessionClockValid],
    ['c6_4hExemptionFreshness', checks.c6_4hExemptionFreshness],
  ];

  const details: Record<string, ConsensusCheckValue> = {};
  const errors: { check: string; err: string }[] = [];
  let passedCount = 0;
  let failedCount = 0;

  // Strictly evaluate EVERY check in order (zero short-circuiting!)
  for (const [name, fn] of entries) {
    let val: ConsensusCheckValue;
    try {
      val = fn();
    } catch (e) {
      val = { err: `UNEXPECTED_CHECK_THROW: ${(e as Error).message}` };
    }
    details[name] = val;
    if (val === 'PASS') passedCount += 1;
    else if (val === 'FAIL') failedCount += 1;
    else errors.push({ check: name, err: val.err });
  }

  const status: SixCheckConsensusResult['status'] =
    errors.length > 0 ? 'UNVERIFIED' : failedCount === 0 ? 'PASS' : 'FAIL';

  return {
    status,
    evaluatedCount: 6,
    passedCount,
    failedCount,
    errors,
    details,
  };
}

/** Seam 7: Sole Branded Verdict Producer (MPSE mpse-sole-producer / five-brands-two-actionable / R-07). */
const VERDICT_BRAND = Symbol('PlutusSetupVerdictBrand');

export type VerdictRejectCode =
  | 'RRR_BELOW_4'
  | 'SL_EXCEEDS_18P'
  | 'UNBACKED_ENTRY'
  | 'TF_CONSERVATION_VIOLATION'
  | 'COUNTER_DXY_BIAS'
  | 'GRADE_BELOW_HIGH'
  | 'CONSENSUS_FAILED'
  | 'EVAL_ERROR'
  | 'MISSING_FEED';

export type SetupVerdict =
  | { readonly [VERDICT_BRAND]: true; readonly status: 'VALID'; readonly grade: 'GOD_TIER' | 'HIGH'; readonly rrr: number; readonly slPips: number; readonly tier: ShieldSlTier; readonly reason: null }
  | { readonly [VERDICT_BRAND]: true; readonly status: 'CONTRADICTED'; readonly grade: null; readonly rrr: number; readonly slPips: number; readonly tier: ShieldSlTier; readonly reason: Exclude<VerdictRejectCode, 'EVAL_ERROR' | 'MISSING_FEED'>; readonly detail: string }
  | { readonly [VERDICT_BRAND]: true; readonly status: 'UNVERIFIED'; readonly grade: null; readonly rrr: number; readonly slPips: number; readonly tier: ShieldSlTier; readonly reason: 'EVAL_ERROR'; readonly detail: string }
  | { readonly [VERDICT_BRAND]: true; readonly status: 'UNVERIFIABLE'; readonly grade: null; readonly rrr: number; readonly slPips: number; readonly tier: ShieldSlTier; readonly reason: 'MISSING_FEED'; readonly detail: string };

export interface SetupVerdictInput {
  quality: 'GOD_TIER' | 'HIGH' | 'STANDARD' | 'CONDITIONAL' | 'MEDIUM' | 'SKIP';
  rrr: number;
  slPips: number;
  tier: ShieldSlTier;
  consensusStatus?: 'PASS' | 'FAIL' | 'UNVERIFIED';
  explicitReject?: VerdictRejectCode | null;
  detail?: string;
}

/**
 * Sole factory producing all branded E3 setup verdicts.
 * Enforces R-07: ONLY GOD_TIER and HIGH with RRR >= 4.0 and SL <= 18p yield VALID.
 */
export function toSetupVerdict(inp: SetupVerdictInput): SetupVerdict {
  if (inp.explicitReject === 'MISSING_FEED') {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'UNVERIFIABLE' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'MISSING_FEED' as const,
      detail: inp.detail ?? 'required feed unavailable',
    });
  }
  if (inp.explicitReject === 'EVAL_ERROR' || inp.consensusStatus === 'UNVERIFIED' || !Number.isFinite(inp.rrr) || !Number.isFinite(inp.slPips)) {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'UNVERIFIED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'EVAL_ERROR' as const,
      detail: inp.detail ?? 'consensus or numeric evaluation error',
    });
  }
  if (inp.explicitReject) {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'CONTRADICTED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: inp.explicitReject,
      detail: inp.detail ?? inp.explicitReject,
    });
  }
  if (inp.consensusStatus === 'FAIL') {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'CONTRADICTED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'CONSENSUS_FAILED' as const,
      detail: inp.detail ?? '6-check direction consensus failed',
    });
  }
  if (inp.slPips > E3_SL_MAX_PIPS) {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'CONTRADICTED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'SL_EXCEEDS_18P' as const,
      detail: `SL ${inp.slPips}p exceeds hard ${E3_SL_MAX_PIPS}p cap`,
    });
  }
  if (inp.rrr < E3_RRR_MIN) {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'CONTRADICTED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'RRR_BELOW_4' as const,
      detail: `RRR ${inp.rrr} below hard ${E3_RRR_MIN} floor`,
    });
  }
  if (inp.quality !== 'GOD_TIER' && inp.quality !== 'HIGH') {
    return Object.freeze({
      [VERDICT_BRAND]: true as const,
      status: 'CONTRADICTED' as const,
      grade: null,
      rrr: inp.rrr,
      slPips: inp.slPips,
      tier: inp.tier,
      reason: 'GRADE_BELOW_HIGH' as const,
      detail: `R-07 suppresses ${inp.quality} setups (GOD_TIER + HIGH only)`,
    });
  }
  return Object.freeze({
    [VERDICT_BRAND]: true as const,
    status: 'VALID' as const,
    grade: inp.quality,
    rrr: inp.rrr,
    slPips: inp.slPips,
    tier: inp.tier,
    reason: null,
  });
}

export function isBrandedSetupVerdict(v: unknown): v is SetupVerdict {
  return Boolean(v && typeof v === 'object' && (v as Record<symbol, unknown>)[VERDICT_BRAND] === true);
}
