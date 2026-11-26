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
import { round5 } from '../levels';
import { type SetupCategory, type SessionWindow, universeOf, type Direction as DayDirection, type WorkingDay } from './bridge';
import { type StructuralZone, type ZoneMap, confluenceOf } from './zones';

export type TradeDirection = 'LONG' | 'SHORT';
export type Quality = 'GOD_TIER' | 'HIGH' | 'STANDARD' | 'CONDITIONAL';
export type RejectReason =
  | 'NO_DAY_ASSIGNABLE' | 'NO_OPPOSING_ZONE' | 'NO_LSZ_ANCHOR' | 'RRR_BELOW_FLOOR' | 'DIRECTION_VALIDATION_FAILED'
  | 'ZONE_DEPLETED' | 'VIRGIN_MOM_DEATH_ZONE' | 'NARRATIVE_MISALIGNED'
  | 'DAY_WITHOUT_SHAPE' | 'ZONE_NOT_ON_THE_TRADE_SIDE' | 'BROKEN_ZONE' | 'CATEGORY_NONE' | 'REVERSAL_INCOMPLETE'
  | 'TIMEFRAME_STACK_VIOLATION' | 'CONFIDENCE_BELOW_50' | 'SL_ENVELOPE_EXCEEDED' | 'LABEL_MISSING';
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
  slMethod: 'ZR-3.1-current-step' | 'ZR-3.1-next-step' | 'golden-fallback' | 'LQZ-shield' | 'SD-pressure';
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
  entryAudit: string; slAudit: string; tpAudit: string;
  repairs: Repair[];
  gaps: string[];
}

export const RRR_FLOOR = 3.0;
export const TP_TO_SL_MIN = 1.2;
export const GOLDEN_SL_MAX_PIPS = 9.5;
export const SL_CEILING_PIPS = 36;            // D17
export const SHIELD_PIPS = 20;
/** 8.6 (7.3): the furthest an anchor can lie from the spot and still be reached on a day of a given shape, in pips
 *  (the engine's reach table: SS 5-30, BS 30-100, WL 50-200, RWL 30-100, R 10-50; PBS as BS, PWL as WL, PRWL as
 *  RWL, RS as R; WLS, which the table does not list, is read as SS - a storm ranges). READING: an anchor beyond the
 *  day's reach is not assigned to that day. MEASURED on the golden week before this rule: five shorts at an entry
 *  60 pips from the spot on days whose reach is 30; the week's high never came within 33 pips of it. */
export const REACH_PIPS: Record<string, number> = { SS: 30, WLS: 30, BS: 100, PBS: 100, WL: 200, PWL: 200, RWL: 100, PRWL: 100, R: 50, RS: 50 };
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

/** Phases 2 to 5 for one (day, structural zone, direction). Returns the setup, or the engine's reason for refusing it. */
export function buildSetup(day: WorkingDay, zone: StructuralZone, direction: TradeDirection, ctx: { card: Card; map: ZoneMap; h1: readonly Bar[]; h4: readonly Bar[]; unit: number; pip: number; cutoff: number; spot: number; pair: string; storyline: DayDirection; prevShape: string | null }): Setup | Refusal {
  const { card, unit, pip } = ctx;
  const setupId = `${day.day.slice(0, 3).toUpperCase()}-${direction[0]}-${zone.id.replace(/\s+/g, '_').slice(0, 40)}`;
  const refuse = (reason: RejectReason, detail: string): Refusal => ({ setupId, reason, detail });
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
  // the timeframe stack (8.3 layer 4: swing 4H/1H/30m, scalp 30m/15m/5m) names the EXECUTION timeframes; the anchor zone
  // may be a 4H or a 1H structure for either (a scalp confirms below it), never a D1 one
  const layer4: number | 'REJECT' = zone.timeframe === '4H' || zone.timeframe === '1H' ? 3 : 'REJECT';
  if (layer4 === 'REJECT') return refuse('TIMEFRAME_STACK_VIOLATION', `${setupId}: a ${category} from a ${zone.timeframe} zone violates the timeframe stack`);
  const layer5 = range ? 0 : 5;
  const layer6 = SESSION_OF[category].startsWith('London') ? 3 : 2;
  const layer7 = range ? 0 : ctx.storyline === day.direction ? 5 : -5;
  // Phase 3: the sniper entry - the zone edge nearest the approaching price; a key level inside the zone nearest that edge
  const edge: 'top' | 'bottom' = direction === 'LONG' ? 'top' : 'bottom';
  let entry = direction === 'LONG' ? zone.hi : zone.lo;
  // the key levels inside the zone: the 1H spiderweb levels, the LMV rung centres and the round-number grid
  const quarter = 25 * pip;
  const quarters: number[] = [];
  for (let q = Math.ceil(zone.lo / quarter - 1e-9) * quarter; q <= zone.hi + 1e-9; q += quarter) quarters.push(Math.round(q * 1e6) / 1e6);
  const inside = [...ctx.map.fib1h, ...zone.rungs.map(r => r.center), ...quarters].filter(p => p >= zone.lo && p <= zone.hi && p !== entry);
  const keyLevel = inside.sort((a, b) => Math.abs(a - entry) - Math.abs(b - entry))[0];
  const entryAudit = keyLevel !== undefined ? `sniper entry: the key level inside ${zone.id} nearest the ${edge} edge (${keyLevel})` : `sniper entry: the ${edge} edge of ${zone.id} (${entry})`;
  if (keyLevel !== undefined) entry = keyLevel;
  // the scoped refinement: an order-block short is lifted one pip above the supply bottom
  if (direction === 'SHORT' && zone.source === 'ORDER_BLOCK' && zone.timeframe === 'D1') entry += 1 * pip;
  // 8.6 (7.3): the anchor must lie within the day's reach
  const reach = REACH_PIPS[day.shape];
  const reachPips = Math.abs(entry - ctx.spot) / pip;
  if (reach === undefined || reachPips > reach)
    return refuse('NO_DAY_ASSIGNABLE', `${setupId}: the entry lies ${reachPips.toFixed(0)} pips from the spot ${ctx.spot}, beyond a ${day.shape} day's reach of ${reach === undefined ? 'an unlisted' : reach} pips (8.6: SS 5-30, BS 30-100, WL 50-200, RWL 30-100, R 10-50) - the anchor cannot be hit on this day`);
  // Phase 4.2: the ladder-steps stop. The mirror confidence picks the tight stop (3 pips outside the far edge) or the safety stop.
  const shapeConf = day.confidence;
  const withDayExact = direction === 'LONG' ? day.direction === 'up' : direction === 'SHORT' ? day.direction === 'down' : false;   // "+0.1 shapeDay.direction === direction"
  const mirrorConfidence = 0.5 + (shapeConf >= 0.65 ? 0.2 : 0) + (lifecycle === 'VIRGIN' || lifecycle === 'ACTIVE_1' ? 0.15 : 0) + (lifecycle === 'DEPLETED' ? -0.2 : 0) + (zone.pressure.absorption === 'INTACT' ? 0.15 : -0.2) + (withDayExact ? 0.1 : 0);
  const buffer = SL_BUFFER_PIPS[ctx.pair] * pip;
  const tightSl = direction === 'LONG' ? zone.lo - buffer : zone.hi + buffer;
  // the safety stop: 1-2 pips inside the close edge of the next structural step away
  const nextStep = ctx.map.entries.filter(z => z.side === zone.side && !z.pressure.pierced && (direction === 'LONG' ? z.hi < zone.lo : z.lo > zone.hi)).sort((a, b) => direction === 'LONG' ? b.hi - a.hi : a.lo - b.lo)[0];
  const safetySl = nextStep ? (direction === 'LONG' ? nextStep.hi - 2 * pip : nextStep.lo + 2 * pip) : null;
  let sl = mirrorConfidence >= 0.6 ? tightSl : (safetySl ?? tightSl);
  let slMethod: Setup['slMethod'] = mirrorConfidence >= 0.6 ? 'ZR-3.1-current-step' : safetySl ? 'ZR-3.1-next-step' : 'golden-fallback';
  if (slMethod === 'golden-fallback') sl = direction === 'LONG' ? zone.lo - Math.min(GOLDEN_SL_MAX_PIPS * pip, buffer) : zone.hi + Math.min(GOLDEN_SL_MAX_PIPS * pip, buffer);
  // Phase 4.3: the target at the opposing pressure - the nearest opposing structural zone; an IP zone is the rung when none is structural
  const momentum = day.shape === 'BS' || day.shape === 'PBS';
  const opposing = (from: number) => ctx.map.entries.filter(z => z.side !== zone.side && (direction === 'LONG' ? z.lo > from : z.hi < from)).sort((a, b) => direction === 'LONG' ? a.lo - b.lo : b.hi - a.hi);
  const pickTarget = (from: number): { zone: StructuralZone; tp: number; method: Setup['tpMethod'] } | null => {
    for (const z of opposing(from)) {
      if (z.mitigations >= 1 && momentum) continue;                      // Refined Law 14: a mitigated zone is passed only in a breakout's momentum
      const lqzInside = card.pillars.P5.lsz.some(l => l.lo <= z.hi && l.hi >= z.lo);
      const confluent = confluenceOf(card.zones, z);
      const strong = z.classification === 'BoM' || (confluent ? confluent.score >= 8 : false) || z.lifecycle === 'FORTRESS';
      const farEdge = direction === 'LONG' ? z.hi : z.lo;
      if (lqzInside) return { zone: z, tp: (z.lo + z.hi) / 2, method: 'Law-14-walk' };
      // the edge by strength: a STRONG zone -> exit on its closest edge, a 1-pip spread before it; a WEAK zone -> its far edge
      return { zone: z, tp: strong ? (direction === 'LONG' ? z.lo - pip : z.hi + pip) : farEdge, method: 'Law-14-walk' };
    }
    return null;
  };
  const first = pickTarget(entry);
  if (!first) return refuse('NO_OPPOSING_ZONE', `${setupId}: no opposing structural zone ${direction === 'LONG' ? 'above' : 'below'} the entry`);
  let tp = first.tp; let tpMethod = first.method; let tpAnchor = `${first.zone.id} (${first.zone.timeframe} ${first.zone.classification})`;
  const rrrOf = (e: number, s: number, t: number) => Math.abs(t - e) / Math.abs(e - s);
  let rrr = rrrOf(entry, sl, tp);
  const repairs: Repair[] = [];
  // Phase 4.4: the three-attempt refinement - the entry stays fixed; the stop and the target are re-anchored.
  //   attempt 1  the stop and the target as chosen above
  //   attempt 2  the stop re-anchored to the next structural step (ZR-3.1-next-step)
  //   attempt 3  the target re-anchored to the next opposing zone beyond the first, judged with whichever valid
  //              stop gave the better ratio: a refinement that lowered the ratio is never carried into the next
  let best = { sl, tp, rrr, slMethod, tpMethod, tpAnchor };      // the best configuration seen so far, by RRR
  if (rrr < RRR_FLOOR && safetySl !== null && sl !== safetySl) {
    const r = rrrOf(entry, safetySl, tp);
    repairs.push({ attempt: 2, oldSl: sl, newSl: safetySl, oldTp: tp, newTp: tp, oldRrr: rrr, newRrr: r });
    if (r > best.rrr) best = { sl: safetySl, tp, rrr: r, slMethod: 'ZR-3.1-next-step' as const, tpMethod, tpAnchor };
    sl = best.sl; slMethod = best.slMethod; rrr = best.rrr;
  }
  if (rrr < RRR_FLOOR) {
    const next = pickTarget(direction === 'LONG' ? first.zone.hi : first.zone.lo);
    if (next) {
      const r = rrrOf(entry, best.sl, next.tp);
      repairs.push({ attempt: 3, oldSl: best.sl, newSl: best.sl, oldTp: tp, newTp: next.tp, oldRrr: rrr, newRrr: r });
      if (r > best.rrr) best = { sl: best.sl, tp: next.tp, rrr: r, slMethod: best.slMethod, tpMethod: next.method, tpAnchor: `${next.zone.id} (${next.zone.timeframe} ${next.zone.classification})` };
      tp = best.tp; tpMethod = best.tpMethod; tpAnchor = best.tpAnchor; rrr = best.rrr;
    }
  }
  if (rrr < RRR_FLOOR) return refuse('RRR_BELOW_FLOOR', `${setupId}: RRR ${rrr.toFixed(2)} under ${RRR_FLOOR} after ${repairs.length + 1} attempt(s), the best ratio ${rrr.toFixed(2)}`);
  if (Math.abs(tp - entry) < TP_TO_SL_MIN * Math.abs(entry - sl)) return refuse('NO_OPPOSING_ZONE', `${setupId}: the target is under ${TP_TO_SL_MIN} x the stop distance`);
  if (Math.abs(entry - sl) > SL_CEILING_PIPS * pip) return refuse('SL_ENVELOPE_EXCEEDED', `${setupId}: the stop lies ${Math.abs(entry - sl) / pip} pips from the entry, over the D17 ceiling of ${SL_CEILING_PIPS}`);
  // Phase 5: the confidence sum
  const dv = directionChecks(card, day, direction, ctx.spot, unit, ctx.h4, ctx.cutoff);
  if (dv.consensus !== direction) return refuse('DIRECTION_VALIDATION_FAILED', `${setupId}: ${dv.checksDisagree} of the five voting checks disagree (the sixth, the counter-trend hard wall, is a risk flag) and no reversal pattern stands`);
  const slPips = Math.abs(entry - sl) / pip;
  let confidence = 50 + Math.min(15, (ip ? ip.score : 0) * 1.5) + (zone.classification === 'BoM' ? 5 : 0) + (zone.side === (direction === 'LONG' ? 'demand' : 'supply') ? 8 : 0) + (range ? 0 : 5)
    + (rrr >= 4 ? 7 : rrr >= 3 ? 5 : 0) - (slPips > 80 ? 10 : slPips > 50 ? 5 : 0) + (card.regime.direction === 'up' ? (direction === 'LONG' ? 3 : -8) : card.regime.direction === 'down' ? (direction === 'SHORT' ? 3 : -8) : 0)
    + (slPips > 30 ? -10 : slPips < 30 ? 10 : slPips < 60 ? 5 : 0);
  confidence = Math.max(0, Math.min(100, Math.round(confidence * 10) / 10));
  if (confidence < 50) return refuse('CONFIDENCE_BELOW_50', `${setupId}: confidence ${confidence} under 50`);
  // W0 Bug #6 fix: restore GOD_TIER classification mechanically (BoM/high-confluence + RRR >= 5.0 or >= 85 conf with 0 disagree).
  const isGodTier = (confidence >= 85 && rrr >= 4.0 && dv.checksDisagree === 0 && (zone.classification === 'BoM' || zone.timeframe === '4H'))
    || (confidence >= 88 && rrr >= 5.0 && dv.checksDisagree === 0);
  const quality: Quality = isGodTier ? 'GOD_TIER' : confidence >= 70 ? 'HIGH' : confidence >= 60 ? 'STANDARD' : 'CONDITIONAL';
  return {
    setupId, pair: ctx.pair, direction, category, quality,
    entry: round5(entry), entrySource: zone.source, entryEdge: edge,
    sl: round5(sl), slAnchor: slMethod === 'ZR-3.1-next-step' && nextStep ? `${nextStep.id} (close edge, 2 pips inside)` : `${zone.id} (far edge, ${SL_BUFFER_PIPS[ctx.pair]} pips outside)`, slMethod,
    tp: round5(tp), tpAnchor, tpMethod, primaryRrr: Math.round(rrr * 100) / 100, confidenceScore: confidence,
    confluenceStack: { layer1_POI: layer1, layer2_options: layer2, layer3_reaction: layer3, layer4_tfStack: layer4, layer5_dayShape: layer5, layer6_session: layer6, layer7_storyline: layer7, total: layer1 + layer2 + layer3 + layer4 + layer5 + layer6 + layer7 },
    day: day.day, dayIdx: day.dayIdx, sessionWindow: SESSION_OF[category], shapeTrigger: `${day.shape} @ ${day.day} ${SESSION_OF[category]}`, setupCategory: category,
    anchorHitWindow: { start: `${day.day} 00:00 UTC`, end: `${day.day} 23:59 UTC`, confidence: day.confidence },
    dayCatalysts: [], directionValidation: dv, cascadeSource: 'native',
    anchorZoneId: zone.id, anchorZoneName: zone.id, anchorZoneClassification: zone.classification, anchorZoneReactionCount: zone.battles,
    entryAudit, slAudit: `the ${slMethod} stop at ${sl}${zone.pressure.operativeDefense === 'SHIELD_FUEL' ? ` (fuel intact: the liquidity shield in front, ${zone.pressure.shield})` : ' (fuel absorbed: the structure itself is the backstop)'}`, tpAudit: `the target at ${tpAnchor} by the ${tpMethod}${momentum ? ' (a breakout day: mitigated zones are passed)' : ''}`,
    repairs,
    gaps: ['E3_CALENDAR_UNAVAILABLE: the week economic calendar is not harvested - no day catalysts are listed and the 30-minute Red Folder deferral is not evaluated', 'E3_LIQUIDITY_SCORE_UNAVAILABLE: the spine carries no liquidity score for a zone - the conditional session filter (7.2) is not applied'],
  };
}

export { DAY_NAMES };
