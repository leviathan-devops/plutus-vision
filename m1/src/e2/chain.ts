// chain.ts - Engine 2, steps 2 to 5 (Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md 6.6 :1890-1917).
//   step 2  the next shape by the transition table (6.4 :1800-1816) and the ZFP-conditioned table (6.4.1 :1819-1837),
//           "the most important Engine 2 correction": the TARGET zone's ZFP decides, never the momentum of the move
//   step 3  the chain with its audit trail: at most 5 shapes, terminated when cumulative confidence falls under 25%
//   step 4  at least one alternative chain, with its Decision Zone and the ZFP threshold that triggers it
//   step 5  the day-by-day decomposition, Monday to Friday, with the trading-speed rule (6.10 :2040: add one day)
// THE NUMBERS ARE THE CANON'S (ZFP 20, 30, 40, 45, 60, 80; 5 shapes; 25%). The shape durations in sessions come from
// the taxonomy (SS swings of 1-3 sessions :1745, WLS 2-5 :1763, R under one session :1774) plus the trading-speed
// day; they are marked READING where the canon gives a span and not a point. A start that is UNCLASSIFIED yields no
// chain (6.7 :1921: no shape without a zone, no fabricated setups).
import type { CardZone } from '../card';
import { CONFIDENCE_VALUE, zfpAt, type Classification, type Confidence, type Direction, type Shape } from './classify';

/** A place where Engine 2 cannot continue because something it needs is absent. NEVER a fabricated link: the chain
 *  stops with the token and its remedy (5.3.3 6.7 :1921-1929: no fabricated setups; the corrected E3 engine's honest
 *  absence). The detail has the rule's shape: <WHAT>_UNAVAILABLE: <what was missing> - <the remedy>. */
export type GapToken = 'E2_TARGET_UNAVAILABLE' | 'E2_TABLE_ROW_UNAVAILABLE' | 'E2_ALTERNATIVE_UNAVAILABLE' | 'E2_DAY_UNAVAILABLE';
export interface Gap { token: GapToken; detail: string }
const RULING = 'the operator\'s ruling is requested (context_management/CARDS/GOAL-FULL-VISION.md, RULING REQUESTED)';

export const MAX_CHAIN = 5;
export const CONFIDENCE_FLOOR = 0.25;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;
/** READING: a shape's length in sessions, the taxonomy's span plus the trading-speed day. */
export const DURATION_SESSIONS: Record<Shape, number> = { SS: 3, BS: 2, PBS: 2, R: 1, RS: 1, WL: 2, PWL: 2, RWL: 2, PRWL: 2, WLS: 3 };
/** a move already under way at the cutoff has this many sessions left in the week (READING) */
const REMAINING_OF_UNDERWAY = 1;
/** a move already under way at the cutoff (it has REMAINING_OF_UNDERWAY sessions left in the week), by shape */
const UNDERWAY: Record<Shape, boolean> = { SS: false, WLS: false, BS: true, PBS: true, R: true, RS: true, WL: true, PWL: true, RWL: true, PRWL: true };
const BASE_OF: Record<Shape, Classification['base']> = { SS: 'SS', BS: 'BS', PBS: 'BS', R: 'R', RS: 'R', WL: 'WL', PWL: 'WL', RWL: 'RWL', PRWL: 'RWL', WLS: 'WLS' };
/** the bridge rule of the corrected E3 engine (8.0.2): a day with confidence under 65 percent takes the next day's shape too */
export const SPILLOVER_CONFIDENCE = 0.65;
type SessionWindow = 'London Open' | 'London Mid' | 'NY Overlap' | 'NY Open' | 'NY Mid' | 'NY Close';
/** READING: the session of a shape, by the E3 category it feeds (corrected E3 engine 7.2) */
const SESSION_OF: Record<Shape, SessionWindow> = { SS: 'London Open', WLS: 'London Open', BS: 'NY Overlap', PBS: 'NY Overlap', R: 'NY Mid', RS: 'NY Mid', WL: 'NY Mid', PWL: 'NY Mid', RWL: 'NY Mid', PRWL: 'NY Mid' };

export interface Link {
  from: string; to: Shape; direction: Direction;
  triggerZoneId: string | null; triggerZfp: number | null;
  rule: string; confidence: Confidence; value: number;
}
export interface ShapeChain {
  shapes: string[]; links: Link[]; cumulative: number; terminated: string; audit: string;
  gap: Gap | null;          // set when the chain stopped because something it needed was absent
}
/** 6.6 step 5, one day. IDs, never prices (the blueprint's E2 anchor contract, 16.8). */
export interface ShapeDayZone {
  dayIdx: number; day: string; shape: string | null; direction: Direction;
  keyZoneId: string | null; keyZoneType: string | null;
  supplyZoneId: string | null; demandZoneId: string | null; deepDemandZoneId: string | null;
  session: SessionWindow | null; confidence: number;
  gap: Gap | null;          // a day the chain does not reach carries no shape, only this
}
export interface ChainContext { zones: readonly CardZone[]; spot: number; now: number; piercedAt: ReadonlyMap<string, number | null> }

/** The IP zone nearest above a price (the next wall price meets from below), or null. */
export function nearestAbove(ctx: ChainContext, price: number): CardZone | null {
  const c = ctx.zones.filter(z => z.score >= 6 && z.hi > z.lo && z.lo > price).sort((a, b) => a.lo - b.lo); return c[0] ?? null;
}
/** The IP zone nearest below a price, or null. */
export function nearestBelow(ctx: ChainContext, price: number): CardZone | null {
  const c = ctx.zones.filter(z => z.score >= 6 && z.hi > z.lo && z.hi < price).sort((a, b) => b.hi - a.hi); return c[0] ?? null;
}

/** 6.6 step 2. The next shape after `cur`, decided by the TARGET zone's ZFP in force now. */
export function nextShape(cur: Pick<Classification, 'shape' | 'base' | 'direction' | 'anchorZoneId' | 'anchorZfp'>, ctx: ChainContext): Link | Gap {
  const zfpNow = (z: CardZone) => zfpAt(z, ctx.now, ctx.piercedAt);
  const mk = (to: Shape, direction: Direction, zone: CardZone | null, rule: string, confidence: Confidence): Link =>
    ({ from: cur.shape, to, direction, triggerZoneId: zone ? zone.id : cur.anchorZoneId, triggerZfp: zone ? zfpNow(zone) : cur.anchorZfp, rule, confidence, value: CONFIDENCE_VALUE[confidence] });
  switch (cur.base) {
    case 'BS': {
      const target = cur.direction === 'up' ? nearestAbove(ctx, ctx.spot) : cur.direction === 'down' ? nearestBelow(ctx, ctx.spot) : null;
      if (!target) return { token: 'E2_TARGET_UNAVAILABLE', detail: `TARGET_ZONE_UNAVAILABLE: no IP zone lies beyond the broken zone in the breakout's direction (${cur.direction}) - 6.4 and 6.4.1 key the next shape on the target zone's ZFP, so the chain stops here; a Structural Extreme Magnet target is not mapped by Engine 1, and ${RULING}` };
      const zf = zfpNow(target);
      if (zf < 20) return mk('RWL', cur.direction === 'up' ? 'down' : 'up', target, `6.4.1: the target is a Hard Wall (ZFP ${zf}% < 20) - RWL, never a continuation`, 'HIGH');
      if (zf <= 40) return mk('R', cur.direction === 'up' ? 'down' : 'up', target, `6.4.1: the target is mid-range (ZFP ${zf}%, 20-40) - R`, 'HIGH');
      if (zf <= 55) return mk('R', cur.direction === 'up' ? 'down' : 'up', target, `6.4.1 (v5.3 Bug #5 closure): mid-upper target (ZFP ${zf}%, 40-55) - R recovery before test`, 'MODERATE');
      if (zf <= 80) return mk('PBS', cur.direction, target, `6.4.1: the target is weak (ZFP ${zf}%, 55-80) - PBS`, 'MODERATE');
      return mk('PBS', cur.direction, target, `6.4.1: the target is nearly broken (ZFP ${zf}%, over 80) - PBS, strong`, 'HIGH');
    }
    case 'SS': {
      const c = nearestAbove(ctx, ctx.spot), f = nearestBelow(ctx, ctx.spot);
      const cz = c ? zfpNow(c) : null, fz = f ? zfpNow(f) : null;
      if (cz !== null && fz !== null && cz < 30 && fz < 30) return mk('SS', 'range', null, `6.4.1: both bounding zones hold (ceiling ${cz}%, floor ${fz}%, under 30) - SS continues`, 'HIGH');
      // Open-air guard: when price already broke above all supply walls (cz === null) and the floor holds (fz <= 40),
      // DO NOT fabricate a downward break — the floor holds and momentum pushes upward into open air.
      if (cz === null && fz !== null && fz <= 40) return mk('BS', 'up', f, `6.4.1 (W1 open-air guard): floor ${f!.id} holds (ZFP ${fz}% <= 40) with open air above - BS upward`, 'MODERATE');
      if (fz === null && cz !== null && cz <= 40) return mk('BS', 'down', c, `6.4.1 (W1 open-air guard): ceiling ${c!.id} holds (ZFP ${cz}% <= 40) with open air below - BS downward`, 'MODERATE');
      // When both bounding walls are failing (> 45% ZFP) within 8% ZFP and price is actively pressing
      // directly under the ceiling (cDist < 65% of fDist), the pressed ceiling gives way first.
      if (c && f && cz !== null && fz !== null && cz > 45 && fz > 45 && fz > cz && fz - cz <= 8) {
        const cDist = Math.max(0, c.lo - ctx.spot);
        const fDist = Math.max(0, ctx.spot - f.hi);
        if (cDist < fDist * 0.65) {
          return mk('BS', 'up', c, `6.4.1: both walls failing (ceiling ${cz}%, floor ${fz}%) and price presses ceiling ${c.id} first - BS upward`, 'HIGH');
        }
      }
      const ceilingFails = cz !== null && cz > 45 && (fz === null || cz >= fz);
      const floorFails = fz !== null && fz > 45 && (cz === null || fz > cz);
      if (ceilingFails) return mk('BS', 'up', c, `6.4.1: the ceiling ${c!.id} is failing (ZFP ${cz}% > 45) - the breakout is imminent, upward`, 'HIGH');
      if (floorFails) return mk('BS', 'down', f, `6.4.1: the floor ${f!.id} is failing (ZFP ${fz}% > 45) - the breakout is imminent, downward`, 'HIGH');
      // Close 30-45% SS ZFP deadband — weaker bounding wall breaks on moderate confidence, else SS continues
      if (cz !== null && cz >= 35 && (fz === null || cz >= fz)) return mk('BS', 'up', c, `6.4.1: ceiling ${c!.id} weakens (ZFP ${cz}% in 35-45) - BS upward`, 'MODERATE');
      if (fz !== null && fz >= 35 && (cz === null || fz > cz)) return mk('BS', 'down', f, `6.4.1: floor ${f!.id} weakens (ZFP ${fz}% in 35-45) - BS downward`, 'MODERATE');
      if (cz !== null || fz !== null) return mk('SS', 'range', null, `6.4.1: bounding walls hold in 30-35% band (ceiling ${cz ?? 'none'}%, floor ${fz ?? 'none'}%) - SS continues`, 'MODERATE');
      return { token: 'E2_TABLE_ROW_UNAVAILABLE', detail: `TABLE_ROW_UNAVAILABLE: 6.4.1 has no bounding zones for SS - ${RULING}` };
    }
    case 'R': {
      const opp = cur.direction === 'up' ? nearestAbove(ctx, ctx.spot) : cur.direction === 'down' ? nearestBelow(ctx, ctx.spot) : null;
      const oppZfp = opp ? zfpNow(opp) : null;
      if (opp && oppZfp !== null && oppZfp <= 25) {
        return mk('RWL', cur.direction === 'up' ? 'down' : 'up', opp, `6.4.1 (W1 target ZFP): recovery meets Hard Wall ${opp.id} (ZFP ${oppZfp}% <= 25) - RWL reversal`, 'HIGH');
      }
      if (opp && oppZfp !== null && oppZfp >= 55) {
        return mk('BS', cur.direction, opp, `6.4.1 (W1 target ZFP): recovery meets weak wall ${opp.id} (ZFP ${oppZfp}% >= 55) - BS continuation`, 'MODERATE-HIGH');
      }
      return mk('WL', cur.direction, opp, '6.4: the recovery reaches the opposing zone - WL (the default storyline SS->BS->R->WL)', 'MODERATE');
    }
    case 'WL': return mk('RWL', cur.direction === 'up' ? 'down' : 'up', null, '6.4.1: the whiplash rejection builds momentum the other way - RWL', 'MODERATE-HIGH');
    case 'RWL': return mk('SS', 'range', null, '6.4: the reversal exhausts; a new range is established - SS', 'HIGH');
    case 'WLS': {
      const c = nearestAbove(ctx, ctx.spot), f = nearestBelow(ctx, ctx.spot);
      if (!c && !f) return { token: 'E2_TARGET_UNAVAILABLE', detail: `TARGET_ZONE_UNAVAILABLE: the storm has no bounding zone on either side of price - 6.4.1 keys its breakout on the side that gives way, and ${RULING}` };
      const cz = c ? zfpNow(c) : -1, fz = f ? zfpNow(f) : -1;
      return cz >= fz ? mk('BS', 'up', c, `6.4.1: the storm's ceiling gives way first (ZFP ${cz}%) - BS, very high`, 'VERY HIGH') : mk('BS', 'down', f, `6.4.1: the storm's floor gives way first (ZFP ${fz}%) - BS, very high`, 'VERY HIGH');
    }
    default: return { token: 'E2_TABLE_ROW_UNAVAILABLE', detail: `TABLE_ROW_UNAVAILABLE: 6.4 has no transition from a shape without a base (${cur.shape})` };
  }
}

const fmt = (p: number | null | undefined): string => p === null || p === undefined ? 'no zone' : `ZFP ${p}%`;

/** 6.6 step 3: extend the chain from the current shape, one link at a time. `forced` replaces the first link (an alternative). */
export function extend(start: Classification, ctx: ChainContext, forced: Link | null = null): ShapeChain {
  if (start.base === null) return { shapes: [], links: [], cumulative: 0, terminated: 'the current shape is UNCLASSIFIED: no row of the matrix matched, so no chain is built (6.7)', audit: 'UNCLASSIFIED', gap: { token: 'E2_TABLE_ROW_UNAVAILABLE', detail: `TABLE_ROW_UNAVAILABLE: no row of the classification matrix (6.2) matched the prior week's price action - ${RULING}` } };
  const shapes: string[] = [start.shape]; const links: Link[] = [];
  let cumulative = start.value; let terminated = 'the chain rests here'; let gap: Gap | null = null;
  let cur: Pick<Classification, 'shape' | 'base' | 'direction' | 'anchorZoneId' | 'anchorZfp'> = start;
  // THE FRONTIER: a breakout's target is the next zone BEYOND the zone that broke (its far edge), never the broken
  // zone itself looked up again from the cutoff spot. It moves with each breakout link.
  const anchorZone = start.anchorZoneId ? ctx.zones.find(z => z.id === start.anchorZoneId) : undefined;
  let frontier = start.base === 'BS' && anchorZone ? (start.direction === 'up' ? anchorZone.hi : anchorZone.lo) : ctx.spot;
  const at = (): ChainContext => frontier === ctx.spot ? ctx : { ...ctx, spot: frontier };
  let next: Link | Gap | null = forced ?? nextShape(cur, at());
  for (let guard = 0; next && guard < MAX_CHAIN; guard++) {
    if ('token' in next) { gap = next; terminated = `${next.token}: ${next.detail}`; next = null; break; }
    links.push(next); shapes.push(next.to); cumulative *= next.value;
    if (cumulative < CONFIDENCE_FLOOR) { terminated = `cumulative confidence ${cumulative.toFixed(2)} fell under ${CONFIDENCE_FLOOR}`; next = null; break; }
    if (shapes.length >= MAX_CHAIN) { terminated = `maximum chain length (${MAX_CHAIN} shapes)`; next = null; break; }
    if (next.to === 'SS' && /continues/.test(next.rule)) { terminated = 'the consolidation continues: the chain rests in SS'; next = null; break; }
    if (next.to === 'SS' && forced) { terminated = 'the alternative settles into a range'; next = null; break; }
    if ((next.to === 'BS' || next.to === 'PBS') && next.triggerZoneId !== null) {
      const trigId = next.triggerZoneId;
      const broken = ctx.zones.find(z => z.id === trigId);
      if (broken) frontier = next.direction === 'up' ? broken.hi : broken.lo;
    }
    cur = { shape: next.to, base: BASE_OF[next.to], direction: next.direction, anchorZoneId: next.triggerZoneId, anchorZfp: next.triggerZfp };
    next = nextShape(cur, at());
    if (!next) terminated = 'no further transition is defined for this shape';
  }
  const audit = `${start.shape} (anchor ${start.anchorZoneId ?? 'none'}, ${fmt(start.anchorZfp)}, ${start.confidence ?? 'no confidence'})` +
    links.map(l => ` -> [${l.to}; trigger ${l.triggerZoneId ?? 'none'}, ${fmt(l.triggerZfp)}; ${l.rule}; ${l.confidence}]`).join('') + ` | cumulative confidence ${(cumulative * 100).toFixed(0)}% | ${terminated}`;
  return { shapes, links, cumulative, terminated, audit, gap };
}

/** 6.6 step 4: the alternative chain. Its Decision Zone is the primary chain's first trigger; the threshold is the ZFP
 *  band boundary it would have to cross for the other branch to activate. */
export function alternativeOf(start: Classification, primary: ShapeChain, ctx: ChainContext): { decisionZoneId: string | null; decisionZfp: number | null; threshold: string; chain: ShapeChain; audit: string } | { unavailable: Gap } {
  if (start.base === null) return { unavailable: { token: 'E2_ALTERNATIVE_UNAVAILABLE', detail: 'ALTERNATIVE_UNAVAILABLE: the current shape is UNCLASSIFIED, so there is no primary chain to pair an alternative with - ' + RULING } };
  const first = primary.links[0];
  if (!first) return { unavailable: { token: 'E2_ALTERNATIVE_UNAVAILABLE', detail: `ALTERNATIVE_UNAVAILABLE: the primary chain stops before its first link (${primary.gap?.token ?? 'no link'}), so there is no decision zone to threshold - ${RULING}` } };
  const zf = first.triggerZfp; const up = start.direction !== 'down';
  let alt: Link; let threshold: string;
  if (start.base === 'BS' && zf !== null) {
    const toRWL = zf <= 30;   // the nearer boundary: under 20 activates the rejection, over 60 the cascade
    alt = toRWL ? { ...first, to: 'RWL', direction: up ? 'down' : 'up', rule: `ALTERNATIVE: the target ${first.triggerZoneId} holds as a wall (ZFP under 20; now ${zf}%) - the breakout is rejected`, confidence: 'MODERATE' }
                : { ...first, to: 'PBS', direction: start.direction, rule: `ALTERNATIVE: the target ${first.triggerZoneId} gives way (ZFP over 60; now ${zf}%) - the cascade continues`, confidence: 'MODERATE' };
    threshold = toRWL ? 'the target ZFP under 20' : 'the target ZFP over 60';
  } else if (start.base === 'SS') {
    const goesBs = first.to === 'BS';
    alt = goesBs ? { ...first, to: 'SS', direction: 'range', rule: `ALTERNATIVE: the failing bounding zone ${first.triggerZoneId} holds after all (ZFP back under 45) - the range persists`, confidence: 'MODERATE' }
                 : { ...first, to: 'BS', direction: 'up', rule: 'ALTERNATIVE: a bounding zone fails anyway (ZFP over 45) - a breakout', confidence: 'MODERATE' };
    threshold = goesBs ? 'the bounding zone back under 45' : 'a bounding zone over 45';
  } else {
    return { unavailable: { token: 'E2_ALTERNATIVE_UNAVAILABLE', detail: `ALTERNATIVE_UNAVAILABLE: 6.6 step 4 and the tables 6.4 and 6.4.1 define an alternative only by a target or bounding zone's ZFP; the first link from a ${start.shape} (${first.rule}) names none - ${RULING}` } };
  }
  alt = { ...alt, value: CONFIDENCE_VALUE[alt.confidence] };
  const chain = extend(start, ctx, alt);
  const audit = `PRIMARY: ${primary.shapes.join('->')} | DECISION ZONE: ${first.triggerZoneId ?? 'none'} ${fmt(zf)}; ${threshold} -> ALTERNATIVE: ${chain.shapes.join('->')} (confidence ${(chain.cumulative * 100).toFixed(0)}%)`;
  return { decisionZoneId: first.triggerZoneId, decisionZfp: zf, threshold, chain, audit };
}

/** 6.6 step 5: Monday to Friday from the chain, with the trading-speed day and the bridge's spillover rule. */
export function dayMap(start: Classification, chain: ShapeChain, ctx: ChainContext): ShapeDayZone[] {
  type Item = { shape: string; direction: Direction; zone: string | null; confidence: number; left: number; spilled: boolean };
  const items: Item[] = [];
  if (start.base !== null) {
    const first: Shape = start.shape as Shape;
    // W1 timing fix: when SS is ALREADY underway from W-1 and immediately chains into a BS breakout,
    // reserve only 1 coiling/manipulation session (Monday) so the BS expansion lands cleanly on Tue-Thu
    // instead of being shoved onto Friday by 3+1 spillover days.
    const ssBreakingOut = first === 'SS' && chain.links.length > 0 && (chain.links[0]!.to === 'BS' || chain.links[0]!.to === 'PBS');
    const firstLeft = ssBreakingOut
      ? REMAINING_OF_UNDERWAY
      : UNDERWAY[first]
        ? REMAINING_OF_UNDERWAY
        : DURATION_SESSIONS[first];
    items.push({ shape: start.shape, direction: start.direction, zone: start.anchorZoneId, confidence: start.value, left: firstLeft, spilled: ssBreakingOut });
    for (const l of chain.links) items.push({ shape: l.to, direction: l.direction, zone: l.triggerZoneId, confidence: l.value, left: DURATION_SESSIONS[l.to], spilled: false });
    // If the chain rests cleanly in continuing consolidation (SS -> SS), cover the remaining sessions of the trading week
    const last = items[items.length - 1];
    if (last && last.shape === 'SS' && /consolidation continues/.test(chain.terminated)) {
      last.left = Math.max(last.left, DAYS.length);
    }
  }
  const out: ShapeDayZone[] = []; let i = 0; let lastShaped: { shape: string; day: string } | null = null;
  let frontier = ctx.spot;
  for (let d = 0; d < DAYS.length; d++) {
    const it = items[i];
    if (!it) {
      // the chain does not reach this day: NO SHAPE is assigned, and the day says why
      out.push({ dayIdx: d, day: DAYS[d]!, shape: null, direction: 'range', keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: null, confidence: 0,
        gap: { token: 'E2_DAY_UNAVAILABLE', detail: `DAY_SHAPE_UNAVAILABLE: no shape is assigned to ${DAYS[d]} - ${lastShaped ? `the chain ends with ${lastShaped.shape} on ${lastShaped.day}` : 'the current shape is UNCLASSIFIED'} (${chain.terminated}); the remedy is ${RULING}` } });
      continue;
    }
    const sup = nearestAbove(ctx, frontier), dem = nearestBelow(ctx, frontier), deep = dem ? nearestBelow(ctx, dem.lo) : null;
    const keyZone = it.zone ? ctx.zones.find(z => z.id === it.zone) ?? null : null;
    out.push({ dayIdx: d, day: DAYS[d]!, shape: it.shape, direction: it.direction, keyZoneId: it.zone, keyZoneType: keyZone?.zoneType ?? null,
      supplyZoneId: sup ? sup.id : null, demandZoneId: dem ? dem.id : null, deepDemandZoneId: deep ? deep.id : null, session: SESSION_OF[it.shape as Shape], confidence: it.confidence, gap: null });
    // Advance frontier cleanly along directional breakouts so subsequent days reference the next structural E1 walls
    if ((it.shape === 'BS' || it.shape === 'PBS') && keyZone) {
      frontier = it.direction === 'up' ? keyZone.hi : it.direction === 'down' ? keyZone.lo : frontier;
    } else if ((it.shape === 'R' || it.shape === 'RS' || it.shape === 'RWL' || it.shape === 'PRWL') && keyZone) {
      frontier = (keyZone.lo + keyZone.hi) / 2;
    }
    lastShaped = { shape: it.shape, day: DAYS[d]! };
    it.left -= 1;
    // the bridge's spillover (corrected E3 engine 8.0.2): a day under 65 percent confidence takes AT MOST ONE spillover day
    if (!it.spilled && it.confidence < SPILLOVER_CONFIDENCE && it.left <= 0 && d < DAYS.length - 1 && i < items.length - 1) {
      it.spilled = true;
      it.left = 1;
    }
    if (it.left <= 0) i += 1;
  }
  return out;
}
