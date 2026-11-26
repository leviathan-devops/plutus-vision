// zones.ts - the corrected E3 engine's zone map (MASTER_CONTEXT/TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md): what a trade
// may be built on, read from the E1 card and the prior week's 1H bars.
// THE LAW OF THE ENTRY SOURCES (8.1, line 127): "Structural entry sources are ORDER_BLOCK and LQZ only: IP zones
// (source PILLAR) are confluence, ZFP, context and stop or target rungs, NEVER entries; their classification is
// CONFLUENCE, never MoM." So an entry anchors at a canonical S/D zone (4H/1H, BoM or MoM) or a D1 order block
// (ORDER_BLOCK), or at a liquidity sweep zone (LQZ); an IP zone never.
// THE LIFECYCLE FOR ENTRY (8.1) follows the ENGINE's meaning: BROKEN when a bar closed through the zone's DEFENDED
// edge (the organ's PASS_THROUGH with pierce, or the card's own brokenAt); otherwise by the battles fought - a run of
// held touches is one battle - VIRGIN (0), ACTIVE_1, ACTIVE_2, DEPLETED (three: a target only), FORTRESS (four or
// more held: an entry, and the strongest). FORK FOR THE OPERATOR, measured: in the organs (m1/src/organs, M1's port of
// the donor's classifier) `pierce` on a SWEEP means the close landed beyond the zone's FAR edge - a decisive rejection -
// and both organs read any pierce as VIOLATED / BROKEN; four such sweeps on a supply zone answered BROKEN there while
// the canon's reaction counter calls each a reaction the zone held ("enters from one side and leaves to the same
// side"). Engine 3 counts that sweep as a battle WON; the organ's absorption and operative defense (the stop
// doctrine's inputs) are carried as the organ gives them, unchanged.
import type { Bar } from '../bars';
import type { Card } from '../card';
import { buildPressure, type PressureOut } from '../organs/pressure';
import { buildFreshness } from '../organs/freshness';
import { buildLmvRungs, type LmvRung } from '../organs/lmv';
import { buildUnifiedLmvMatrix } from '../organs/unifiedLmv';
import type { OrganZone, TouchEvent, ZoneSide } from '../organs/candlePressure';

export type EntrySource = 'ORDER_BLOCK' | 'LQZ';
export type EntryLifecycle = 'VIRGIN' | 'ACTIVE_1' | 'ACTIVE_2' | 'DEPLETED' | 'FORTRESS' | 'BROKEN';
export type { ZoneSide };
/** A structural zone a trade may anchor at, with its organ state read from the bars. */
export interface StructuralZone {
  id: string;
  source: EntrySource;
  side: ZoneSide;
  lo: number; hi: number;
  timeframe: string;                       // 4H, 1H, D1 (an order block), D1 (an LSZ at a daily swing)
  classification: 'BoM' | 'MoM' | 'LSZ';  // the S/D zone's own; an LSZ is never BoM or MoM
  mitigations: number;                    // the S/D zone's mitigation count (0 for an LSZ)
  formedAt: number;
  move: number | null;                    // the S/D zone's move in price; null for an LSZ
  /** the spine's own record of a break (the S/D scan: a close through the far edge); null for the other sources.
   *  THE ORGAN DOES NOT CARRY IT: the pressure organ counts a pierce only on a BATTLE event, and a close straight
   *  through a zone is classified PASS_THROUGH, audit-only - such a zone stays VIRGIN in the organ (measured). */
  brokenAt: number | null;
  pressure: PressureOut;               // the organ's own output: absorption and operative defense for the stop doctrine
  lifecycle: EntryLifecycle;          // for entry eligibility, by the engine's meaning (above)
  battles: number;                    // battles fought: the freshness events that are not a lost defended edge
  freshnessEvents: TouchEvent[];
  rungs: LmvRung[];                       // the LMV defended-edge rungs inside the zone (precision)
  /** Real UnifiedLMV reactionExtreme (outer wick extreme) & defendedEdge (inner body edge) when available. */
  reactionExtreme?: number;
  defendedEdge?: number;
}
export interface ZoneMap {
  entries: StructuralZone[];
  /** the IP zones: confluence, ZFP and the stop or target rungs - never entries */
  confluence: Card['zones'];
  /** the liquidity edges the pressure organ reads: a demand LSZ's low, a supply LSZ's high */
  liquidity: number[];
  /** the 1H Fibonacci levels of the latest completed swing leg before the cutoff (the spiderweb's 1H context) */
  fib1h: number[];
}

/** The latest completed swing leg on 1H before the cutoff: from the last strict fractal high and low. */
export function fibLevels1h(h1: readonly Bar[]): number[] {
  const pre = h1.filter(b => b.time < (h1[h1.length - 1]?.time ?? Infinity));
  const swings: { price: number; t: number; side: 'high' | 'low' }[] = [];
  for (let i = 2; i + 2 < pre.length; i++) {
    const b = pre[i]!;
    if ([i - 2, i - 1, i + 1, i + 2].every(k => pre[k]!.high <= b.high)) swings.push({ price: b.high, t: b.time, side: 'high' });
    if ([i - 2, i - 1, i + 1, i + 2].every(k => pre[k]!.low >= b.low)) swings.push({ price: b.low, t: b.time, side: 'low' });
  }
  const lastHigh = [...swings].reverse().find(s => s.side === 'high'), lastLow = [...swings].reverse().find(s => s.side === 'low');
  if (!lastHigh || !lastLow) return [];
  const up = lastHigh.t > lastLow.t; const from = up ? lastLow.price : lastHigh.price, to = up ? lastHigh.price : lastLow.price;
  // the spiderweb's standard levels (8R.2): the entry 0.618-0.786 retraced from the leg's end, the extensions beyond it
  const span = Math.abs(to - from);
  return [0.382, 0.5, 0.618, 0.786, 1.0, 1.382, 1.618, 2.0, 2.382, 2.618].flatMap(r => {
    const price = r <= 1 ? to - Math.sign(to - from) * r * span : from + Math.sign(to - from) * (r - 1) * span;
    return Number.isFinite(price) ? [Math.round(price * 1e6) / 1e6] : [];
  });
}

/** Build the zone map from the E1 card and the pre-cutoff 1H bars (every bar before the cutoff). */
export function buildZoneMap(card: Card, h1: readonly Bar[], unit: number, cutoff: number): ZoneMap {
  const pre = h1.filter(b => b.time < cutoff);
  const p5 = card.pillars.P5;
  // the card's type declares these; a card that lacks them is refused by name, never read as empty
  if (!Array.isArray(p5.orderBlocks) || !Array.isArray(p5.sd) || !Array.isArray(p5.lsz))
    throw new Error(`E3_CARD_FIELD_UNAVAILABLE: the card of (${card.asset}, ${card.week_monday}) lacks pillars.P5.sd, .lsz or .orderBlocks - regenerate the card with bun m1/src/run.ts ${card.asset} ${card.week_monday}`);
  const ulmvRows = Array.isArray(card.unified_lmv) && card.unified_lmv.length > 0
    ? card.unified_lmv
    : (() => {
        const computed = buildUnifiedLmvMatrix({ asset: card.asset, pip: card.pip, cutoff, lanes: { '1H': pre } });
        return computed.ok ? computed.value.rows : [];
      })();
  const liquidity: number[] = ulmvRows.length > 0
    ? ulmvRows.map(u => u.frontEdge)
    : p5.lsz.map(l => l.side === 'demand' ? l.lo : l.hi);
  const allRungs = buildLmvRungs(pre, unit, cutoff).rungs;
  const read = (
    z: Omit<OrganZone, 'side'> & { side: ZoneSide },
    source: EntrySource,
    id: string,
    timeframe: string,
    classification: StructuralZone['classification'],
    mitigations: number,
    formedAt: number,
    move: number | null,
    brokenAt: number | null,
    extras?: { reactionExtreme?: number; defendedEdge?: number },
  ): StructuralZone => {
    const zone: OrganZone = { lo: z.lo, hi: z.hi, side: z.side };
    // Causal freshness: ONLY evaluate bars strictly AFTER the zone formed (never bars from months before origin!).
    const postOrigin = Number.isFinite(formedAt) ? pre.filter(b => b.time > formedAt) : pre;
    const freshness = buildFreshness(zone, postOrigin, unit, cutoff);
    const pressure = buildPressure(zone, freshness.events, liquidity, unit);
    const lostDefendedEdge = freshness.events.some(e => e.kind === 'PASS_THROUGH' && e.pierce);
    const battles = freshness.events.filter(e => !(e.kind === 'PASS_THROUGH' && e.pierce)).length;
    const lifecycle: EntryLifecycle = brokenAt !== null || lostDefendedEdge ? 'BROKEN' : battles >= 4 ? 'FORTRESS' : battles === 3 ? 'DEPLETED' : battles === 2 ? 'ACTIVE_2' : battles === 1 ? 'ACTIVE_1' : 'VIRGIN';
    const rungs = allRungs.filter(r => r.top >= z.lo && r.bottom <= z.hi);
    return {
      id, source, side: z.side, lo: z.lo, hi: z.hi, timeframe, classification, mitigations, formedAt, move, brokenAt,
      pressure, lifecycle, battles, freshnessEvents: freshness.events, rungs,
      ...(extras?.reactionExtreme !== undefined ? { reactionExtreme: extras.reactionExtreme } : {}),
      ...(extras?.defendedEdge !== undefined ? { defendedEdge: extras.defendedEdge } : {}),
    };
  };
  const entries: StructuralZone[] = [];
  for (const z of p5.sd) {
    const cls: StructuralZone['classification'] = z.type === 'BoM' ? 'BoM' : 'MoM';
    entries.push(read(z, 'ORDER_BLOCK', `SD ${z.tf} ${z.type} ${z.side} ${z.date}`, z.tf, cls, z.mitigations, z.t, z.move, z.brokenAt));
  }
  for (const o of p5.orderBlocks) entries.push(read({ lo: o.lo, hi: o.hi, side: o.side }, 'ORDER_BLOCK', `OB D1 ${o.side} ${o.from}`, 'D1', 'BoM', 0, Date.parse(o.from), o.move, null));
  if (ulmvRows.length > 0) {
    for (const u of ulmvRows) {
      const side: ZoneSide = u.side === 'BUY_SIDE' ? 'demand' : 'supply';
      entries.push(read(
        { lo: u.lo, hi: u.hi, side },
        'LQZ',
        u.id,
        u.tf,
        'LSZ',
        u.touches,
        u.originTime,
        null,
        null,
        { reactionExtreme: u.reactionExtreme, defendedEdge: u.defendedEdge },
      ));
    }
  } else {
    for (const l of p5.lsz) entries.push(read({ lo: l.lo, hi: l.hi, side: l.side }, 'LQZ', `LSZ ${l.side} ${l.date}`, 'D1', 'LSZ', 0, Date.parse(l.date), null, null));
  }
  return { entries, confluence: card.zones, liquidity, fib1h: fibLevels1h(h1) };
}

/** The IP zone that confluences with a structural zone: the greatest overlap with it. */
export function confluenceOf(zones: readonly Card['zones'], zone: { lo: number; hi: number }): Card['zones'][number] | null {
  let best: { z: Card['zones'][number]; overlap: number } | null = null;
  for (const ip of zones) {
    const overlap = Math.min(ip.hi, zone.hi) - Math.max(ip.lo, zone.lo);
    if (overlap > 0 && (!best || overlap > best.overlap)) best = { z: ip, overlap };
  }
  return best ? best.z : null;
}

/** a zone an entry may anchor at: not broken (a close through the defended edge, by the card's record or the bars); a
 *  fortress is an entry (8.1: four or more held battles), a depleted zone a target only */
export function isEntryCandidate(z: StructuralZone): boolean {
  return z.lifecycle !== 'BROKEN' && z.lifecycle !== 'DEPLETED';
}
