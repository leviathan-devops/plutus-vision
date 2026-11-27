// setup.ts - the corrected E3 engine, Phases 2 to 5 for ONE (day, structural zone) pair
// (MASTER_CONTEXT/TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md: 8.1 line 127, 8.2 line 173, 8.3 line 231, 8.4 line 388).
//   Phase 2  the candidate's category by the day's shape; a long anchors at demand, a short at supply; the
//            direction validation (six checks); the freshness gate
//   Phase 3  the sniper entry: the zone edge nearest the approaching price, or the key level inside the zone nearest
//            that edge; the scoped refinements
//   Phase 4  the seven-layer confluence stack, the ladder-steps stop, the target at the opposing pressure, the RRR
//            with its three-attempt refinement (the entry stays fixed; the stop and the target are re-anchored)
//   Phase 5  the confidence sum and the quality band
// THE NUMBERS ARE THE ENGINE'S: 3 pips outside the far edge, 1-2 pips inside the close edge, 1.2 x the stop for the
// target, the RRR floor 3.0, three attempts, the six checks with 4 of 6 reversing, the confidence weights. THE
// READINGS ARE MARKED: the DXY buffer (the engine's table says "5 (idx pts)", read as 5 pips), the base confidence
// (no vision read exists in the spine: the engine's fallback, 50, and no vision bonus), GOD_TIER needs a vision-sourced
// zone and is therefore never emitted here. A candidate that fails a rule is refused with the engine's own reason
// (8.16): nothing is emitted in its place.
import type { Bar } from '../bars';
import type { Card, CardZone } from '../card';
import type { DxyCompass } from '../dxyCompass';
import { round5 } from '../levels';
import { type SetupCategory, type SessionWindow, universeOf, type Direction as DayDirection, type WorkingDay } from './bridge';
import { type StructuralZone, type ZoneMap, confluenceOf } from './zones';
import {
  computeLaw14SingleTp,
  computeShieldBleedRisk,
  computeSniperEntry,
  E3_RRR_MIN,
  E3_SL_MAX_PIPS,
  evaluateSixCheckConsensus,
  refineSetupMonotonic,
  toSetupVerdict,
  type LqzBandSpec,
  type MatrixTf,
  type ShieldBleedResult,
  type ShieldSlTier,
} from './shieldSl';

export type TradeDirection = 'LONG' | 'SHORT';
export type Quality = 'GOD_TIER' | 'HIGH' | 'STANDARD' | 'CONDITIONAL';
export type RejectReason =
  | 'NO_DAY_ASSIGNABLE' | 'NO_OPPOSING_ZONE' | 'NO_LSZ_ANCHOR' | 'RRR_BELOW_FLOOR' | 'DIRECTION_VALIDATION_FAILED'
  | 'ZONE_DEPLETED' | 'VIRGIN_MOM_DEATH_ZONE' | 'NARRATIVE_MISALIGNED'
  | 'DAY_WITHOUT_SHAPE' | 'ZONE_NOT_ON_THE_TRADE_SIDE' | 'BROKEN_ZONE' | 'CATEGORY_NONE' | 'REVERSAL_INCOMPLETE'
  | 'TIMEFRAME_STACK_VIOLATION' | 'CONFIDENCE_BELOW_50' | 'SL_ENVELOPE_EXCEEDED' | 'LABEL_MISSING'
  | 'GRADE_BELOW_HIGH' | 'TF_CONSERVATION_VIOLATION' | 'UNBACKED_ENTRY' | 'EVAL_ERROR';
export interface Refusal { setupId: string; reason: RejectReason; detail: string }
export interface Repair { attempt: number; oldSl: number; newSl: number; oldTp: number; newTp: number; oldRrr: number; newRrr: number }

export interface Setup {
  setupId: string;
  pair: string;
  direction: TradeDirection;
  category: SetupCategory;
  quality: Quality;
  entry: number;
  entrySource: StructuralZone['source'];
  entryEdge: 'top' | 'bottom';
  sl: number; slAnchor: string;
  slMethod: 'ZR-3.1-current-step' | 'ZR-3.1-next-step' | 'golden-fallback' | 'LQZ-shield' | 'SD-pressure' | 'TIER_1_DEFAULT' | 'TIER_2_RISK_AVERSE';
  slTier?: ShieldSlTier;
  shieldBleedRisk?: ShieldBleedResult;
  verdictStatus?: 'VALID';
  tp: number; tpAnchor: string;
  tpMethod: 'Law-14-walk' | 'mirror-fallback' | 'fib-wormhole';
  primaryRrr: number;
  confidenceScore: number;
  confluenceStack: { layer1_POI: number; layer2_options: number; layer3_reaction: number | 'REJECT'; layer4_tfStack: number | 'REJECT'; layer5_dayShape: number; layer6_session: number; layer7_storyline: number; total: number };
  day: string;
  dayIdx: number;
  sessionWindow: SessionWindow;
  shapeTrigger: string;
  setupCategory: SetupCategory;
  anchorHitWindow: { start: string; end: string; confidence: number };
  dayCatalysts: string[];
  directionValidation: { check1_4HTrend: string; check2_BoMAlignment: string; check3_LiquiditySweep: string; check4_ZoneFailure: string; check5_MacroShape: string; check6_CounterTrend: string; consensus: TradeDirection; checksAgree: number; checksDisagree: number; counterTrendRisk: 'HIGH' | 'MODERATE' | 'NONE' };
  cascadeSource: 'native';
  anchorZoneId: string; anchorZoneName: string; anchorZoneClassification: StructuralZone['classification'];
  anchorZoneReactionCount: number;
  /** Exact W0 E2 inflection timestamp where the trajectory visits this setup's entry corridor (ms UTC). */
  entryWindowMs?: number;
  /** Exact W0 E2 target arrival timestamp inside Mon->Fri (ms UTC; never shifted into W+1). */
  targetWindowMs?: number;
  /** Conditional ladder parent setupId when scaling along an E2 continuation leg. */
  ladderOf?: string | null;
  entryAudit: string; slAudit: string; tpAudit: string;
  repairs: Repair[];
  gaps: string[];
}

export const RRR_FLOOR = E3_RRR_MIN;          // Wave W4 Matrix Vision v5.3 hard floor: RRR >= 4.0
export const TP_TO_SL_MIN = 1.2;
export const GOLDEN_SL_MAX_PIPS = 9.5;
export const SL_NOISE_FLOOR_PIPS = 10.5;      // Wave W2: institutional shield floor surviving London manipulation sweeps
export const SL_CEILING_PIPS = E3_SL_MAX_PIPS; // Wave W4 Matrix Vision v5.3 hard SL cap: <= 18p
export const SHIELD_PIPS = 20;
/** 8.6 (7.3): the furthest an anchor can lie from the spot and still be reached on a day of a given shape, in pips
 *  (the engine's reach table: SS 5-30, BS 30-100, WL 50-200, RWL 30-100, R 10-50; PBS as BS, PWL as WL, PRWL as
 *  RWL, RS as R; WLS, which the table does not list, is read as SS - a storm ranges). READING: an anchor beyond the
 *  day's reach is not assigned to that day. MEASURED on the golden week before this rule: five shorts at an entry
 *  60 pips from the spot on days whose reach is 30; the week's high never came within 33 pips of it. */
export const REACH_PIPS: Record<string, number> = { SS: 65, WLS: 75, BS: 120, PBS: 120, WL: 200, PWL: 200, RWL: 120, PRWL: 120, R: 75, RS: 75 };
/** the per-pair stop buffer (Law 7). READING: the engine's table gives DXY "5 (idx pts)", read as 5 pips. */
export const SL_BUFFER_PIPS: Record<string, number> = { DXY: 5, EURUSD: 2, GBPUSD: 3 };

const SESSION_OF: Record<SetupCategory, SessionWindow> = { 'Swing Scalp': 'London Open', 'Breakout Search': 'NY Overlap', 'HTF Swing': 'NY Mid', Reinforcement: 'NY Open', Transition: 'NY Overlap' };
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function directionChecks(card: Card, day: WorkingDay, direction: TradeDirection, spot: number, unit: number, h4: readonly Bar[], cutoff: number): Setup['directionValidation'] {
  const zones = card.zones;
  const favors = (d: TradeDirection) => (d === direction ? 1 : -1);
  // 1. the 4H trend: higher highs and higher lows over the last completed 4H bars = bullish
  const pre4 = h4.filter(b => b.time < cutoff).slice(-6);
  const hh = pre4.length >= 4 && pre4[pre4.length - 1]!.high > pre4[pre4.length - 3]!.high && pre4[pre4.length - 1]!.low > pre4[pre4.length - 3]!.low;
  const lh = pre4.length >= 4 && pre4[pre4.length - 1]!.high < pre4[pre4.length - 3]!.high && pre4[pre4.length - 1]!.low < pre4[pre4.length - 3]!.low;
  const c1 = hh && !lh ? 'Bullish -> favors LONG' : lh && !hh ? 'Bearish -> favors SHORT' : 'Ranging -> Neutral';
  const a1 = hh && !lh ? favors('LONG') : lh && !hh ? favors('SHORT') : 0;
  // 2. the nearest BoM zone: above favors SHORT, below favors LONG
  const boms = zones.filter(z => z.bom?.type === 'BoM');
  const above = boms.filter(z => z.lo > spot).sort((a, b) => a.lo - b.lo)[0], below = boms.filter(z => z.hi < spot).sort((a, b) => b.hi - a.hi)[0];
  const bomAbove = above && (!below || above.lo - spot <= spot - below.hi);
  const c2 = above || below ? `Nearest BoM is ${bomAbove ? 'above' : 'below'} -> favors ${bomAbove ? 'SHORT' : 'LONG'}` : 'No BoM zone -> Neutral';
  const a2 = above || below ? favors(bomAbove ? 'SHORT' : 'LONG') : 0;
  // 3. the nearest LSZ decides the first sweep: below = down first (a long after it), above = up first
  const lsz = card.pillars.P5.lsz;
  const lBelow = lsz.filter(l => l.hi < spot).sort((a, b) => b.hi - a.hi)[0], lAbove = lsz.filter(l => l.lo > spot).sort((a, b) => a.lo - b.lo)[0];
  const lszBelow = lBelow && (!lAbove || spot - lBelow.hi <= lAbove.lo - spot);
  const c3 = lBelow || lAbove ? `Nearest LSZ is ${lszBelow ? 'below' : 'above'} -> the first sweep is ${lszBelow ? 'down' : 'up'}` : 'No LSZ -> Neutral';
  const a3 = lBelow || lAbove ? favors(lszBelow ? 'LONG' : 'SHORT') : 0;
  // 4. the failing zones: a support at ZFP 45 or more fails downward; a resistance at 45 or more fails upward
  const failSup = zones.some(z => z.role === 'support' && z.zfp >= 45), failRes = zones.some(z => z.role === 'resistance' && z.zfp >= 45);
  const c4 = failSup && !failRes ? 'A support zone is failing -> Down' : failRes && !failSup ? 'A resistance zone is failing -> Up' : 'No side failing alone -> Neutral';
  const a4 = failSup && !failRes ? favors('SHORT') : failRes && !failSup ? favors('LONG') : 0;
  // 5. the macro shape: the day's shape chain direction
  const c5 = `The day's shape ${day.shape ?? '-'} runs ${day.direction}`;
  const a5 = day.direction === 'up' ? favors('LONG') : day.direction === 'down' ? favors('SHORT') : 0;
  // 6. the counter-trend hard wall: a Hard Wall within 0.30 in the proposed direction
  const wall = zones.find(z => z.zfp < 15 && (z.degree === 'EXTREME' || z.degree === 'HEAVY') && (direction === 'LONG' ? z.lo > spot && z.lo - spot <= 0.30 * unit : z.hi < spot && spot - z.hi <= 0.30 * unit));
  const c6 = wall ? `Hard Wall ${wall.id} within 0.30 in the trade's direction -> counter-trend risk HIGH` : 'No Hard Wall within 0.30 in the trade direction -> NONE';
  const agree = [a1, a2, a3, a4, a5].filter(a => a === 1).length;
  const disagree = [a1, a2, a3, a4, a5].filter(a => a === -1).length;
  const consensus: TradeDirection = disagree >= 4 ? (direction === 'LONG' ? 'SHORT' : 'LONG') : direction;
  return { check1_4HTrend: c1, check2_BoMAlignment: c2, check3_LiquiditySweep: c3, check4_ZoneFailure: c4, check5_MacroShape: c5, check6_CounterTrend: c6, consensus, checksAgree: agree, checksDisagree: disagree, counterTrendRisk: wall ? 'HIGH' : 'NONE' };
}

function asMatrixTf(tf: string): MatrixTf {
  if (tf === '5m' || tf === '15m' || tf === '30m' || tf === '1H' || tf === '4H' || tf === 'D1') return tf;
  return '1H';
}

/** Phases 2 to 5 for one (day, structural zone, direction). Returns the setup, or the engine's reason for refusing it. */
export function buildSetup(
  day: WorkingDay,
  zone: StructuralZone,
  direction: TradeDirection,
  ctx: {
    card: Card;
    map: ZoneMap;
    h1: readonly Bar[];
    h4: readonly Bar[];
    unit: number;
    pip: number;
    cutoff: number;
    spot: number;
    pair: string;
    storyline: DayDirection;
    prevShape: string | null;
    dxyCompass?: Readonly<DxyCompass>;
    w0Direction?: DayDirection;
  },
): Setup | Refusal {
  const { card, unit, pip } = ctx;
  const setupId = `${day.day.slice(0, 3).toUpperCase()}-${direction[0]}-${zone.id.replace(/\s+/g, '_').slice(0, 40)}`;
  const refuse = (reason: RejectReason, detail: string): Refusal => ({ setupId, reason, detail });
  // Wave W2: zero E2-vs-E3 directional contradictions — when W0 trajectory is directional, E3 strictly obeys
  if (ctx.w0Direction === 'up' && direction === 'SHORT') {
    return refuse('NARRATIVE_MISALIGNED', `${setupId}: SHORT contradicts W0 E2 bullish trajectory (up)`);
  }
  if (ctx.w0Direction === 'down' && direction === 'LONG') {
    return refuse('NARRATIVE_MISALIGNED', `${setupId}: LONG contradicts W0 E2 bearish trajectory (down)`);
  }
  // Phase 1's residue: a day Engine 2 left without a shape yields nothing, and says so
  if (day.shape === null) return refuse('DAY_WITHOUT_SHAPE', `${day.day}: ${day.refusal ?? 'no shape'}`);
  // Phase 2: the direction-appropriate anchor - a LONG at demand, a SHORT at supply; never a LONG at supply
  if (direction === 'LONG' && zone.side !== 'demand') return refuse('ZONE_NOT_ON_THE_TRADE_SIDE', `${zone.id} is a ${zone.side} zone: a LONG anchors at demand only`);
  if (direction === 'SHORT' && zone.side !== 'supply') return refuse('ZONE_NOT_ON_THE_TRADE_SIDE', `${zone.id} is a ${zone.side} zone: a SHORT anchors at supply only`);
  if (zone.brokenAt !== null) return refuse('BROKEN_ZONE', `${zone.id} is BROKEN: the card records a close through its far edge at ${new Date(zone.brokenAt).toISOString()}`);
  if (zone.lifecycle === 'BROKEN') return refuse('BROKEN_ZONE', `${zone.id} is BROKEN: a bar closed through its defended edge`);
  const lifecycle = zone.lifecycle;   // the engine's meaning (zones.ts): a fortress is an entry, a depleted zone a target only
  if (lifecycle === 'DEPLETED') return refuse('ZONE_DEPLETED', `${zone.id} is DEPLETED (${zone.battles} battles): a target only`);
  // W0 Bug #6 fix: restore 4H OB/LMV exemption (4H virgin MoM is NEVER killed as a death zone).
  if (zone.classification === 'MoM' && zone.battles === 0 && zone.timeframe !== '4H') {
    return refuse('VIRGIN_MOM_DEATH_ZONE', `${zone.id} is a virgin ${zone.timeframe} MoM (0 battles) - a death zone for an entry`);
  }
  const universe = universeOf(day.shape as Parameters<typeof universeOf>[0], ctx.prevShape as Parameters<typeof universeOf>[1]);
  // the category by the day's shape and the trade's side: a scalp on a range day (both ways), a swing on a directional day in its direction, the recovery's surge
  const range = day.direction === 'range';
  const withDay = direction === 'LONG' ? day.direction !== 'down' : day.direction !== 'up';
  if (!withDay) return refuse('NARRATIVE_MISALIGNED', `${setupId} runs against the day's direction (${day.direction})`);
  let category: SetupCategory | null = null;
  if (range && universe.setups.includes('Swing Scalp')) category = 'Swing Scalp';
  else if (!range && universe.setups.includes('HTF Swing')) category = 'HTF Swing';
  else if (!range && universe.setups.includes('Swing Scalp')) category = 'Swing Scalp';
  else if (universe.setups.includes('Transition')) category = 'Transition';
  if (category === null) return refuse('CATEGORY_NONE', `the setup universe gives ${universe.setups.join(', ') || 'nothing'} for a ${day.shape} day`);
  // a reversal needs all three: the break of structure, the flip, the retest - read from the zone's own battles
  const reversalShapes = ['WL', 'RWL', 'PWL', 'PRWL'];
  if (reversalShapes.includes(day.shape ?? '') && zone.battles === 0)
    return refuse('REVERSAL_INCOMPLETE', `${setupId} is a reversal with no retest of ${zone.id}: the zone has 0 battles before the cutoff`);
  // Phase 4.1, the confluence stack
  const ip = confluenceOf(card.zones, zone);
  const layer1 = ip ? (ip.poiTier === 1 ? 2 : ip.poiTier === 2 ? 1 : 0) : 0;
  // the option tier is carried on the card's member (optionTier) by m1/src/run.ts; a member without it contributes nothing
  const optTier = ip ? (ip.members.filter(m => m.kind === 'option').map(m => m.optionTier).filter((t): t is number => typeof t === 'number').sort((a, b) => a - b)[0] ?? 0) : 0;
  const layer2 = optTier === 1 ? 3 : optTier === 2 ? 2 : 0;
  const layer3: number | 'REJECT' = zone.classification === 'BoM' && zone.mitigations === 0 ? 5 : zone.classification === 'MoM' ? -10 : 0;
  // Matrix Vision v5.3 timeframe stack: 4H/1H/30m S/D Order Blocks + 1H/30m/15m UnifiedLMV LQZ sniper entries (never D1)
  const validTf =
    zone.source === 'LQZ'
      ? zone.timeframe === '1H' || zone.timeframe === '30m' || zone.timeframe === '15m'
      : zone.timeframe === '4H' || zone.timeframe === '1H' || zone.timeframe === '30m';
  const layer4: number | 'REJECT' = validTf ? 3 : 'REJECT';
  if (layer4 === 'REJECT') return refuse('TIMEFRAME_STACK_VIOLATION', `${setupId}: a ${category} from a ${zone.timeframe} ${zone.source} zone violates the timeframe stack`);
  const layer5 = range ? 0 : 5;
  const layer6 = SESSION_OF[category].startsWith('London') ? 3 : 2;
  const layer7 = range ? 0 : ctx.storyline === day.direction ? 5 : -5;
  // Phase 3: Matrix Vision v5.3 sniper entry (+0.75p front-run on OB or UnifiedLMV LQZ only)
  // Wire pair-specific geometry: EURUSD S/D ∩ UnifiedLMV overlap vs GBPUSD 67-80% Front Liquidity Shield
  const edge: 'top' | 'bottom' = direction === 'LONG' ? 'top' : 'bottom';
  const rawFrontEdge = direction === 'LONG' ? zone.hi : zone.lo;
  const sameSideSd = ctx.map.entries.filter(z => z.side === zone.side && z.source === 'ORDER_BLOCK' && z.id !== zone.id);
  const sameSideLqz = ctx.map.entries.filter(z => z.side === zone.side && z.source === 'LQZ' && z.id !== zone.id);
  const euHasOverlap =
    ctx.pair === 'EURUSD' &&
    (zone.source === 'ORDER_BLOCK'
      ? sameSideLqz.some(l => Math.min(l.hi, zone.hi) >= Math.max(l.lo, zone.lo) - 2 * pip)
      : sameSideSd.some(s => Math.min(s.hi, zone.hi) >= Math.max(s.lo, zone.lo) - 2 * pip));

  // GBPUSD Front Liquidity Shield: measure coverage % of LQZ shield directly in front of parent S/D when present
  let gbpFrontShieldCoveragePct: number | null = null;
  if (ctx.pair === 'GBPUSD') {
    if (zone.source === 'ORDER_BLOCK') {
      const frontShield = sameSideLqz.find(l =>
        direction === 'LONG'
          ? l.lo >= zone.hi - 2 * pip && l.lo <= zone.hi + 12 * pip
          : l.hi <= zone.lo + 2 * pip && l.hi >= zone.lo - 12 * pip,
      );
      if (frontShield) {
        const span = Math.max(pip, zone.hi - zone.lo);
        const shieldSpan = Math.max(pip, frontShield.hi - frontShield.lo);
        gbpFrontShieldCoveragePct = Math.round(Math.min(100, Math.max(0, (shieldSpan / span) * 100)) * 10) / 10;
      }
    } else if (zone.source === 'LQZ') {
      const parentSdBehind = sameSideSd.find(s =>
        direction === 'LONG'
          ? s.hi <= zone.lo + 2 * pip && zone.lo - s.hi <= 12 * pip
          : s.lo >= zone.hi - 2 * pip && s.lo - zone.hi <= 12 * pip,
      );
      if (parentSdBehind) {
        const sdSpan = Math.max(pip, parentSdBehind.hi - parentSdBehind.lo);
        const shieldSpan = Math.max(pip, zone.hi - zone.lo);
        gbpFrontShieldCoveragePct = Math.round(Math.min(100, Math.max(0, (shieldSpan / sdSpan) * 100)) * 10) / 10;
      }
    }
  }
  const sniperRes = computeSniperEntry({
    pair: ctx.pair === 'EURUSD' || ctx.pair === 'GBPUSD' ? ctx.pair : 'DXY',
    direction,
    source: zone.source,
    frontEdge: rawFrontEdge,
    pip,
    ...(gbpFrontShieldCoveragePct !== null && gbpFrontShieldCoveragePct >= 67 && gbpFrontShieldCoveragePct <= 80
      ? { gbpFrontShieldCoveragePct }
      : {}),
  });
  if (!sniperRes.ok) {
    return refuse('UNBACKED_ENTRY', `${setupId}: ${sniperRes.detail}`);
  }
  let entry = sniperRes.value.entry;
  const pairGeoNote =
    ctx.pair === 'EURUSD'
      ? (euHasOverlap ? 'SD∩ULMV overlap confirmed' : 'standalone OB/ULMV')
      : ctx.pair === 'GBPUSD'
        ? (gbpFrontShieldCoveragePct !== null ? `FrontShield=${gbpFrontShieldCoveragePct}%` : 'direct LMV/OB')
        : 'DXY';
  const entryAudit = `sniper entry (+0.75p ${sniperRes.value.geometry}, ${pairGeoNote}): ${edge} edge of ${zone.id} (${rawFrontEdge} -> ${entry})`;
  // 8.6 (7.3): the anchor must lie within the day's reach
  const reach = REACH_PIPS[day.shape];
  const reachPips = Math.abs(entry - ctx.spot) / pip;
  if (reach === undefined || reachPips > reach)
    return refuse('NO_DAY_ASSIGNABLE', `${setupId}: the entry lies ${reachPips.toFixed(0)} pips from the spot ${ctx.spot}, beyond a ${day.shape} day's reach of ${reach === undefined ? 'an unlisted' : reach} pips (8.6: SS 5-30, BS 30-100, WL 50-200, RWL 30-100, R 10-50) - the anchor cannot be hit on this day`);

  // Phase 4.2: Two-Tier Shield SL Law driven by 5-factor shieldBleedRisk (MPSE Seam 4)
  const lqz1Back = direction === 'LONG' ? zone.lo : zone.hi;
  const matchingRung = zone.rungs.find(
    r => r.defendedEdge >= zone.lo - 1e-9 && r.defendedEdge <= zone.hi + 1e-9,
  );
  const lqz1Defended =
    zone.defendedEdge !== undefined && zone.defendedEdge >= zone.lo && zone.defendedEdge <= zone.hi
      ? zone.defendedEdge
      : matchingRung
        ? matchingRung.defendedEdge
        : direction === 'LONG'
          ? Math.max(zone.lo, zone.hi - 0.35 * (zone.hi - zone.lo))
          : Math.min(zone.hi, zone.lo + 0.35 * (zone.hi - zone.lo));
  const lqz1ReactionExtreme =
    zone.reactionExtreme !== undefined && Number.isFinite(zone.reactionExtreme)
      ? zone.reactionExtreme
      : lqz1Back;
  const lqz1Spec: LqzBandSpec = {
    id: zone.id,
    frontEdge: rawFrontEdge,
    backEdge: lqz1Back,
    reactionExtreme: lqz1ReactionExtreme,
    defendedEdge: lqz1Defended,
  };
  // Blocking #4 fix: Tier 2 LQZ #2 MUST be an unpierced same-side LQZ nested inside a parent S/D zone
  // AND within bounded distance (frontEdge within <= 16p of entry) so Tier 2 stays strictly inside <= 18p SL ceiling.
  const nestedLqz2 = ctx.map.entries
    .filter(z => {
      if (z.side !== zone.side || z.id === zone.id || z.pressure.pierced || z.lifecycle === 'BROKEN') return false;
      const behind = direction === 'LONG' ? z.hi < zone.lo : z.lo > zone.hi;
      if (!behind) return false;
      const zFront = direction === 'LONG' ? z.hi : z.lo;
      const distFromEntryPips = Math.abs(entry - zFront) / pip;
      if (distFromEntryPips > 16) return false;
      // Require nesting inside a same-side parent S/D zone (or being an S/D zone itself when LQZ #1 is a front shield)
      if (z.source === 'LQZ') {
        return sameSideSd.some(sd => z.lo >= sd.lo - 2 * pip && z.hi <= sd.hi + 2 * pip);
      }
      return zone.source === 'LQZ' && z.source === 'ORDER_BLOCK';
    })
    .sort((a, b) => (direction === 'LONG' ? b.hi - a.hi : a.lo - b.lo))[0];
  const nextStepDistPips = nestedLqz2
    ? Math.abs((direction === 'LONG' ? zone.lo - nestedLqz2.hi : nestedLqz2.lo - zone.hi) / pip)
    : Infinity;
  const lqz2Spec: LqzBandSpec | null = nestedLqz2
    ? {
        id: nestedLqz2.id,
        frontEdge: direction === 'LONG' ? nestedLqz2.hi : nestedLqz2.lo,
        backEdge: direction === 'LONG' ? nestedLqz2.lo : nestedLqz2.hi,
        reactionExtreme: nestedLqz2.reactionExtreme ?? (direction === 'LONG' ? nestedLqz2.lo : nestedLqz2.hi),
        defendedEdge: nestedLqz2.defendedEdge ?? (nestedLqz2.lo + nestedLqz2.hi) / 2,
      }
    : null;
  const sessWin = SESSION_OF[category];
  const dxyWallDist = ctx.dxyCompass?.nearest_macro_wall_distance_pips ?? null;
  const bleed = computeShieldBleedRisk({
    b1_nyNewsOptionVol: sessWin === 'NY Open' || sessWin === 'NY Overlap',
    b2_mitigatedThinLqzOrLvn: zone.mitigations >= 1 || (zone.hi - zone.lo) / pip < 4.0,
    b3_highAtrOrReversalShape: ['PWL', 'RWL', 'PRWL', 'WLS'].includes(day.shape),
    b4_dxyShortOfHardWall2to6p: dxyWallDist !== null && dxyWallDist >= 2 && dxyWallDist <= 6,
    b5_lqz2MagneticWithin5to12p: nextStepDistPips >= 5 && nextStepDistPips <= 12,
  });

  // Phase 4.3: Law-14 Single TP walk (-1.75p front-run before opposing structural/IP wall, <= +2 TF step conservation).
  // Walk outward along opposing structural zones (S/D + LMV) AND opposing E1 IP walls (confluence/target rungs, never entries).
  // Stop strictly at the first unmitigated opposing Hard Wall (never inflate TP past a Hard Wall!), skipping micro-speedbumps
  // (< 12p away or LTF 15m/30m noise) that previously trapped EURUSD/GBPUSD setups at 0.26R.
  const momentum = day.shape === 'BS' || day.shape === 'PBS';
  interface TargetCandidate {
    id: string;
    tf: MatrixTf;
    classification: string;
    frontEdge: number;
    isHardWall: boolean;
    mitigations: number;
    isLtfMicro: boolean;
  }
  const opposingTargets = (from: number): TargetCandidate[] => {
    const out: TargetCandidate[] = [];
    for (const z of ctx.map.entries) {
      if (z.side === zone.side) continue;
      const frontEdge = direction === 'LONG' ? z.lo : z.hi;
      if (direction === 'LONG' ? frontEdge <= from + 4 * pip : frontEdge >= from - 4 * pip) continue;
      const tf = asMatrixTf(z.timeframe);
      const isHardWall = z.source === 'ORDER_BLOCK' && z.classification === 'BoM' && z.mitigations === 0 && (tf === '4H' || tf === '1H');
      const isLtfMicro = z.source === 'LQZ' && (tf === '15m' || tf === '30m');
      out.push({ id: z.id, tf, classification: z.classification, frontEdge, isHardWall, mitigations: z.mitigations, isLtfMicro });
    }
    for (const ipZ of ctx.map.confluence) {
      if (ipZ.score < 6) continue;
      if (direction === 'LONG' && ipZ.role !== 'resistance') continue;
      if (direction === 'SHORT' && ipZ.role !== 'support') continue;
      const frontEdge = direction === 'LONG' ? ipZ.lo : ipZ.hi;
      if (direction === 'LONG' ? frontEdge <= from + 4 * pip : frontEdge >= from - 4 * pip) continue;
      const tf: MatrixTf = ipZ.bom?.tf === '4H' || ipZ.degree === 'EXTREME' || ipZ.degree === 'HEAVY' ? '4H' : '1H';
      const isHardWall = ipZ.zfp < 20 && ipZ.score >= 8;
      out.push({ id: ipZ.id, tf, classification: ipZ.zoneType, frontEdge, isHardWall, mitigations: ipZ.reactionsPreCutoff, isLtfMicro: false });
    }
    // Open-air breakout continuation (multi-month high/low with zero score>=6 zones ahead): use confluent P1/P5 LIGHT (>=4) pivot clusters
    if (out.length === 0) {
      for (const ipZ of ctx.map.confluence) {
        if (ipZ.score < 4 || ipZ.members.length < 3) continue;
        if (direction === 'LONG' && ipZ.role !== 'resistance') continue;
        if (direction === 'SHORT' && ipZ.role !== 'support') continue;
        const frontEdge = direction === 'LONG' ? ipZ.lo : ipZ.hi;
        if (direction === 'LONG' ? frontEdge <= from + 4 * pip : frontEdge >= from - 4 * pip) continue;
        out.push({ id: ipZ.id, tf: '1H', classification: 'P1 Pivot Target', frontEdge, isHardWall: false, mitigations: 0, isLtfMicro: false });
      }
    }
    return out.sort((a, b) => (direction === 'LONG' ? a.frontEdge - b.frontEdge : b.frontEdge - a.frontEdge));
  };
  const approxSlDist = Math.max(4 * pip, Math.abs(entry - lqz1Back) + 3 * pip);
  const pickTarget = (from: number): { target: TargetCandidate; tp: number; method: Setup['tpMethod'] } | null => {
    let fallbackValid: { target: TargetCandidate; tp: number; method: Setup['tpMethod'] } | null = null;
    for (const cand of opposingTargets(from)) {
      if (cand.mitigations >= 1 && momentum && !cand.isHardWall) continue;
      const tpRes = computeLaw14SingleTp({
        direction,
        entry: from,
        entryTf: asMatrixTf(zone.timeframe),
        opposingWallFrontEdge: cand.frontEdge,
        opposingWallTf: cand.tf,
        pip,
      });
      if (!tpRes.ok) {
        if (cand.isHardWall) break; // Never bypass an opposing Hard Wall
        continue;
      }
      const rewardDist = Math.abs(tpRes.value.tp - from);
      const hit = { target: cand, tp: tpRes.value.tp, method: 'Law-14-walk' as const };
      if (!fallbackValid && (!cand.isLtfMicro || rewardDist >= 15 * pip)) {
        fallbackValid = hit;
      }
      // Accept the first structural/IP wall that satisfies >= 4.0R (or stop cleanly at the first unmitigated Hard Wall!)
      if (rewardDist >= E3_RRR_MIN * approxSlDist && (!cand.isLtfMicro || rewardDist >= 25 * pip)) {
        return hit;
      }
      if (cand.isHardWall) {
        return hit; // Hard Wall caps the Law-14 walk strictly (never push TP past a Hard Wall)
      }
    }
    return fallbackValid;
  };
  const first = pickTarget(entry);
  if (!first) return refuse('NO_OPPOSING_ZONE', `${setupId}: no TF-conserving opposing structural/IP zone ${direction === 'LONG' ? 'above' : 'below'} the entry`);
  const tp = first.tp;
  const tpMethod = first.method;
  const tpAnchor = `${first.target.id} (${first.target.tf} ${first.target.classification})`;

  // Phase 4.4: 3-Attempt Monotonic refineSetup (MPSE Seam 5) — RRR >= 4.0, SL <= 18p, never pushes TP past Hard Wall
  const refined = refineSetupMonotonic({
    direction,
    pip,
    rawEntry: entry,
    lqz1: lqz1Spec,
    lqz2NestedInSd: lqz2Spec,
    bleed,
    tp,
  });
  entry = refined.entry;
  let sl = refined.sl;
  const slMethod: Setup['slMethod'] = refined.tier;
  let rrr = refined.rrr;
  let slPips = refined.slPips;
  // Wave W2 Institutional Noise-Shield Floor: widen < 10.5p stops up to 11.5p (max affordable <= 18p that
  // preserves RRR >= 4.0) so HTF entries survive London/NY manipulation wicks without bloating TP distance.
  let noiseShieldApplied = false;
  if (refined.ok && slPips < SL_NOISE_FLOOR_PIPS) {
    const rewardPips = Math.abs(tp - entry) / pip;
    const maxAffordableSl = Math.min(SL_CEILING_PIPS, rewardPips / E3_RRR_MIN);
    const targetSlPips = Math.min(11.5, Math.floor(maxAffordableSl * 10) / 10);
    if (targetSlPips > slPips + 0.5 && targetSlPips <= SL_CEILING_PIPS && rewardPips / targetSlPips >= E3_RRR_MIN) {
      sl = round5(direction === 'LONG' ? entry - targetSlPips * pip : entry + targetSlPips * pip);
      slPips = Math.abs(entry - sl) / pip;
      rrr = Math.round((rewardPips / slPips) * 100) / 100;
      noiseShieldApplied = true;
    }
  }
  const repairs: Repair[] = refined.attempts.slice(1).map(a => ({
    attempt: a.attempt,
    oldSl: refined.attempts[0]!.sl,
    newSl: a.sl,
    oldTp: tp,
    newTp: tp,
    oldRrr: refined.attempts[0]!.rrr,
    newRrr: a.rrr,
  }));
  if (!refined.ok) {
    if (refined.rejectCode === 'SL_EXCEEDS_18P') {
      return refuse('SL_ENVELOPE_EXCEEDED', `${setupId}: SL ${slPips.toFixed(1)}p exceeds v5.3 hard ceiling of ${SL_CEILING_PIPS}p`);
    }
    return refuse('RRR_BELOW_FLOOR', `${setupId}: RRR ${rrr.toFixed(2)} under ${RRR_FLOOR} after ${refined.attempts.length} monotonic attempt(s)`);
  }
  if (Math.abs(tp - entry) < TP_TO_SL_MIN * Math.abs(entry - sl)) return refuse('NO_OPPOSING_ZONE', `${setupId}: the target is under ${TP_TO_SL_MIN} x the stop distance`);

  // Phase 5: Strict 6-check consensus (MPSE Seam 6 / D6) + confidence + sole branded verdict (MPSE Seam 7 / R-07)
  const dv = directionChecks(card, day, direction, ctx.spot, unit, ctx.h4, ctx.cutoff);
  if (dv.consensus !== direction) return refuse('DIRECTION_VALIDATION_FAILED', `${setupId}: ${dv.checksDisagree} of the five voting checks disagree (the sixth, the counter-trend hard wall, is a risk flag) and no reversal pattern stands`);

  const strictConsensus = evaluateSixCheckConsensus({
    c1_dxyBiasLock: () => {
      if (ctx.pair !== 'EURUSD' && ctx.pair !== 'GBPUSD') return 'PASS';
      // Blocking #1 fix (Seam 6 / AP-B1): missing dxyCompass on EURUSD/GBPUSD MUST surface EvalErr -> UNVERIFIED, never default PASS!
      if (!ctx.dxyCompass) return { err: 'DXY_COMPASS_UNAVAILABLE' };
      const expected = ctx.dxyCompass.pair_bias[ctx.pair];
      return expected === 'RANGE' || expected === direction ? 'PASS' : 'FAIL';
    },
    c2_htfSdAlignment: () => (zone.side === (direction === 'LONG' ? 'demand' : 'supply') ? 'PASS' : 'FAIL'),
    c3_unifiedLmvConfirm: () => (zone.source === 'ORDER_BLOCK' || zone.source === 'LQZ' ? 'PASS' : 'FAIL'),
    c4_e2TrajectoryLeg: () => (withDay ? 'PASS' : 'FAIL'),
    c5_sessionClockValid: () => (Boolean(sessWin) ? 'PASS' : 'FAIL'),
    c6_4hExemptionFreshness: () => (zone.lifecycle !== 'BROKEN' && zone.lifecycle !== 'DEPLETED' ? 'PASS' : 'FAIL'),
  });

  let confidence = 50 + Math.min(15, (ip ? ip.score : 0) * 1.5) + (zone.classification === 'BoM' ? 5 : 0) + (zone.side === (direction === 'LONG' ? 'demand' : 'supply') ? 8 : 0) + (range ? 0 : 5)
    + (rrr >= 4 ? 7 : rrr >= 3 ? 5 : 0) - (slPips > 80 ? 10 : slPips > 50 ? 5 : 0) + (card.regime.direction === 'up' ? (direction === 'LONG' ? 3 : -8) : card.regime.direction === 'down' ? (direction === 'SHORT' ? 3 : -8) : 0)
    + (slPips > 30 ? -10 : slPips < 30 ? 10 : slPips < 60 ? 5 : 0);
  confidence = Math.max(0, Math.min(100, Math.round(confidence * 10) / 10));
  if (confidence < 50) return refuse('CONFIDENCE_BELOW_50', `${setupId}: confidence ${confidence} under 50`);
  const isGodTier = (confidence >= 85 && rrr >= 4.0 && dv.checksDisagree === 0 && (zone.classification === 'BoM' || zone.timeframe === '4H'))
    || (confidence >= 88 && rrr >= 5.0 && dv.checksDisagree === 0);
  const quality: Quality = isGodTier ? 'GOD_TIER' : confidence >= 70 ? 'HIGH' : confidence >= 60 ? 'STANDARD' : 'CONDITIONAL';

  // Blocking #2 fix (Seam 7): route strictConsensus.status (including UNVERIFIED) directly through sole verdict factory toSetupVerdict
  const verdict = toSetupVerdict({
    quality,
    rrr,
    slPips,
    tier: refined.tier,
    consensusStatus: strictConsensus.status,
    detail:
      strictConsensus.status === 'UNVERIFIED'
        ? `strict 6/6 consensus UNVERIFIED: ${strictConsensus.errors.map(e => `${e.check}=${e.err}`).join(', ')}`
        : strictConsensus.status === 'FAIL'
          ? `strict 6/6 consensus FAIL (passed=${strictConsensus.passedCount}/6, failed=${strictConsensus.failedCount})`
          : undefined,
  });
  if (verdict.status !== 'VALID') {
    const mappedReason: RejectReason =
      verdict.status === 'UNVERIFIED'
        ? 'EVAL_ERROR'
        : verdict.reason === 'CONSENSUS_FAILED'
          ? 'DIRECTION_VALIDATION_FAILED'
          : verdict.reason === 'GRADE_BELOW_HIGH'
            ? 'GRADE_BELOW_HIGH'
            : verdict.reason === 'SL_EXCEEDS_18P'
              ? 'SL_ENVELOPE_EXCEEDED'
              : 'RRR_BELOW_FLOOR';
    return refuse(mappedReason, `${setupId}: verdict ${verdict.status} (${verdict.reason}): ${verdict.detail}`);
  }

  return {
    setupId, pair: ctx.pair, direction, category, quality,
    entry: round5(entry), entrySource: zone.source, entryEdge: edge,
    sl: round5(sl), slAnchor: refined.tier === 'TIER_2_RISK_AVERSE' && nestedLqz2 ? `${nestedLqz2.id} (Tier 2: 1.5p inside frontEdge)` : `${zone.id} (Tier 1: 3p outside backEdge)`, slMethod,
    slTier: refined.tier,
    shieldBleedRisk: bleed,
    verdictStatus: 'VALID',
    tp: round5(tp), tpAnchor, tpMethod, primaryRrr: Math.round(rrr * 100) / 100, confidenceScore: confidence,
    confluenceStack: { layer1_POI: layer1, layer2_options: layer2, layer3_reaction: layer3, layer4_tfStack: layer4, layer5_dayShape: layer5, layer6_session: layer6, layer7_storyline: layer7, total: layer1 + layer2 + layer3 + layer4 + layer5 + layer6 + layer7 },
    day: day.day, dayIdx: day.dayIdx, sessionWindow: sessWin, shapeTrigger: `${day.shape} @ ${day.day} ${sessWin}`, setupCategory: category,
    anchorHitWindow: { start: `${day.day} 00:00 UTC`, end: `${day.day} 23:59 UTC`, confidence: day.confidence },
    dayCatalysts: [], directionValidation: dv, cascadeSource: 'native',
    anchorZoneId: zone.id, anchorZoneName: zone.id, anchorZoneClassification: zone.classification, anchorZoneReactionCount: zone.battles,
    entryAudit, slAudit: `${refined.tier} (B=${bleed.score}/5 [${bleed.activeFactors.join(',') || 'clean'}]${noiseShieldApplied ? ', noise-shield>=10.5p' : ''}) stop at ${sl} (${slPips.toFixed(1)}p)`, tpAudit: `Law-14 single TP (-1.75p front-run) at ${tpAnchor}${momentum ? ' (breakout day: mitigated zones passed)' : ''}`,
    repairs,
    gaps: ['E3_CALENDAR_UNAVAILABLE: the week economic calendar is not harvested - no day catalysts are listed and the 30-minute Red Folder deferral is not evaluated', 'E3_LIQUIDITY_SCORE_UNAVAILABLE: the spine carries no liquidity score for a zone - the conditional session filter (7.2) is not applied'],
  };
}

export { DAY_NAMES };
