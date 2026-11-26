// index.ts - the corrected E3 engine over one E1 card and one E2 plan (MASTER_CONTEXT/TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md).
//   Phase 1  the day-level bridge over Engine 2's five days (bridge.ts)
//   Phase 2  the zone map: the entry sources and the IP confluence (zones.ts)
//   Phase 2-5 every (day, structural zone, direction) candidate built or refused with the engine's reason (setup.ts)
//   Phase 6  the Trade Setup Matrix: the trade flow chains (TP of one = entry of the next within 3 pips, depth 3),
//            conflicts (opposite directions within 15 pips on one day: the higher confidence survives), duplicates
//            (one category within 5 pips: one setup)
//   Phase 7  the trading-speed move (a day under 65 percent confidence takes its setups one day later, never past Friday)
//   Phase 8  the label law BE1-BE12: a setup missing one of its own labels is REJECTED
//   output   the weekly execution calendar: five rows, each covered or "No qualifying setups - <reason>"
// "E3 is NOT a trade generator. E3 is a classification + precision alignment engine" (8.0); "E2 DESIGNATES, E3 OBEYS"
// (the R3 law). NOTHING IS FABRICATED: a day Engine 2 left without a shape yields no setups and says so; a rule the
// spine cannot evaluate is a named gap on every setup it touches (the economic calendar, the liquidity score), never a
// value standing in for the datum.
// NOT BUILT IN THIS VERSION, and named as gaps on the card: Phase 9 reinforcements, Phase 10 the cascade mirror (it needs
// the pairs' own E1 cards), Phase 11 master setups (they need a vision-sourced zone, which the spine has none of), and
// the twelve-step day assignment's category tie-break (every candidate here is born on its day).
import type { Bar } from '../bars';
import type { Card } from '../card';
import type { DxyCompass } from '../dxyCompass';
import type { E2Plan } from '../e2/index';
import { bridge, type WorkingDay } from './bridge';
import { buildZoneMap } from './zones';
import { buildSetup, type Refusal, type Setup } from './setup';

export const E3_SCHEMA = 'pv-e3-card/1';
export const SPILLOVER = 0.65;             // the trading-speed move: a day under 65 percent confidence
export const CHAIN_PIPS = 3;               // TP of one = entry of the next within 3 pips
export const CHAIN_DEPTH = 3;
export const CONFLICT_PIPS = 15;           // opposite directions within 15 pips on one day
export const DUPLICATE_PIPS = 5;           // one category within 5 pips

export interface CalendarRow { day: string; setups: number; note: string | null }
export interface TradeFlowChain { chainId: string; setups: Setup[]; direction: 'LONG' | 'SHORT' }
export interface E3Card {
  schema: typeof E3_SCHEMA;
  statement: string;
  bridge: { map: WorkingDay[]; refusals: string[] };
  setups: Setup[];
  refusals: Refusal[];
  calendar: CalendarRow[];
  chains: TradeFlowChain[];
  conflictsRemoved: Refusal[];
  gaps: string[];
  counts: { days: number; daysWithShape: number; candidates: number; setups: number; refused: number };
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** 6.5's conflicts: of two opposite setups within 15 pips on one day, the lower confidence is discarded (EMISSION_CAPPED). */
function resolveConflicts(setups: readonly Setup[], pip: number): { kept: Setup[]; removed: Refusal[] } {
  const removed: Refusal[] = []; const capped = new Set<string>();
  for (let i = 0; i < setups.length; i++) for (let j = i + 1; j < setups.length; j++) {
    const a = setups[i]!, b = setups[j]!;
    // W0 Bug #7 fix: use card.pip instead of hardcoded 0.01 (prevents 100x over-deletion on EURUSD/GBPUSD).
    if (a.dayIdx !== b.dayIdx || a.direction === b.direction || Math.abs(a.entry - b.entry) > CONFLICT_PIPS * pip) continue;
    const lose = a.confidenceScore < b.confidenceScore ? a : b;
    capped.add(lose.setupId);
    removed.push({ setupId: lose.setupId, reason: 'NARRATIVE_MISALIGNED', detail: `CONFLICT: ${lose.setupId} (${lose.direction} at ${lose.entry}, confidence ${lose.confidenceScore}) opposes a setup within ${CONFLICT_PIPS} pips on ${lose.day} with the higher confidence - EMISSION_CAPPED` });
  }
  return { kept: setups.filter(s => !capped.has(s.setupId)), removed };
}
/** 6.5's duplicates: one category within 5 pips keeps one setup (the higher confidence). */
function resolveDuplicates(setups: readonly Setup[], pip: number): { kept: Setup[]; removed: Refusal[] } {
  const removed: Refusal[] = []; const capped = new Set<string>();
  for (let i = 0; i < setups.length; i++) for (let j = i + 1; j < setups.length; j++) {
    const a = setups[i]!, b = setups[j]!;
    if (a.dayIdx !== b.dayIdx || a.direction !== b.direction || a.category !== b.category || Math.abs(a.entry - b.entry) > DUPLICATE_PIPS * pip) continue;
    const lose = a.confidenceScore <= b.confidenceScore ? a : b;
    capped.add(lose.setupId);
    removed.push({ setupId: lose.setupId, reason: 'NARRATIVE_MISALIGNED', detail: `DUPLICATE: ${lose.setupId} shares its category, side and 5-pip band with a setup of equal or higher confidence on ${lose.day} - EMISSION_CAPPED` });
  }
  return { kept: setups.filter(s => !capped.has(s.setupId)), removed };
}
/** 6.5's trade flow chains: TP of one = entry of the next within 3 pips, the same direction, depth at most 3. */
function buildChains(setups: readonly Setup[], pip: number): TradeFlowChain[] {
  const chains: TradeFlowChain[] = []; const used = new Set<string>();
  const sorted = [...setups].sort((a, b) => a.dayIdx - b.dayIdx || a.entry - b.entry);
  for (const first of sorted) {
    if (used.has(first.setupId)) continue;
    const line: Setup[] = [first]; used.add(first.setupId);
    let cur = first;
    while (line.length < CHAIN_DEPTH) {
      const next = sorted.find(s => !used.has(s.setupId) && s.direction === cur.direction && s.dayIdx >= cur.dayIdx && Math.abs(s.entry - cur.tp) <= CHAIN_PIPS * pip);
      if (!next) break;
      line.push(next); used.add(next.setupId); cur = next;
    }
    if (line.length >= 2) chains.push({ chainId: `CHAIN-${first.setupId}-D${line.length}`, setups: line, direction: first.direction });
    else used.delete(first.setupId);
  }
  return chains;
}

/** Engine 3 over (E1 card, E2 plan, pre-cutoff bars). Always a card: whatever could not be built is named in it. */
export function runE3(
  card: Card,
  plan: E2Plan,
  h1: readonly Bar[],
  h4: readonly Bar[],
  opts: { dxyCompass?: Readonly<DxyCompass> } = {},
): E3Card {
  const cutoff = Date.parse(card.window.cutoff);
  const gaps: string[] = [
    'E3_CALENDAR_UNAVAILABLE: the week economic calendar is not harvested - no day catalysts are listed and the 30-minute Red Folder deferral (7.1 step 6) is not evaluated',
    'E3_LIQUIDITY_SCORE_UNAVAILABLE: the spine carries no liquidity score for a zone - the conditional session filter (7.2) is not applied',
    'E3_CASCADE_UNAVAILABLE: the cascade mirror (Phase 10) needs the EUR/USD and GBP/USD E1 cards of the same week; this run has the DXY card only - the mirror lane is not produced',
    'E3_REINFORCEMENT_NOT_BUILT: Phase 9 (reinforcement entries) is hard-locked behind E4_LOCKED_PENDING_E3_MASTERY - no rocket is emitted',
    'E3_MASTER_NOT_BUILT: Phase 11 (master setups) needs a vision-sourced zone; the spine has none - no master setup is emitted',
    'E3_VISION_READ_UNAVAILABLE: no vision-read bonus applied (GOD_TIER remains mechanically reachable via BoM/4H high-confluence + RRR >= 4.0 and 0 disagree)',
  ];
  const b = bridge(plan.days, card.zones);
  const map = buildZoneMap(card, h1, card.unit, cutoff);
  const refusals: Refusal[] = [...b.refusals.map(r => ({ setupId: r.split(':')[0] ?? 'day', reason: 'NO_DAY_ASSIGNABLE' as const, detail: r }))];
  const built: Setup[] = [];
  const ctxOf = (prevShape: string | null, storyline: WorkingDay['direction']) => ({ card, map, h1, h4, unit: card.unit, pip: card.pip, cutoff, spot: card.spot_at_cutoff, pair: card.asset, storyline, prevShape, dxyCompass: opts.dxyCompass });
  let candidates = 0;
  b.map.forEach((day, i) => {
    if (day.shape === null) return;
    const prevShape = i > 0 ? b.map[i - 1]!.shape : null;
    const directions: ('LONG' | 'SHORT')[] = day.direction === 'range' ? ['LONG', 'SHORT'] : day.direction === 'up' ? ['LONG'] : ['SHORT'];
    for (const direction of directions) {
      // "on the correct side of spot per the day's direction": a long's demand lies at or below price, a short's supply at or above
      const zones = map.entries.filter(z => (direction === 'LONG' ? z.hi <= card.spot_at_cutoff + 1e-9 : z.lo >= card.spot_at_cutoff - 1e-9));
      for (const zone of zones) {
        candidates += 1;
        const out = buildSetup(day, zone, direction, ctxOf(prevShape, day.direction));
        if ('reason' in out) refusals.push(out); else built.push(out);
      }
    }
  });
  // Phase 7: the trading-speed move - a day under 65 percent confidence takes its setups one day later, never past Friday
  for (const s of built) {
    const day = b.map[s.dayIdx]!;
    if (day.confidence < SPILLOVER && s.dayIdx < DAY_NAMES.length - 1) { s.dayIdx += 1; s.day = DAY_NAMES[s.dayIdx]!; s.gaps.push(`TRADING_SPEED_MOVED: built for ${day.day} (confidence ${day.confidence}), moved one day later by the trading-speed rule (7.1)`); }
  }
  // Phase 6: the matrix - conflicts, duplicates, chains (strictly scaled by card.pip)
  const noConflicts = resolveConflicts(built, card.pip);
  const noDuplicates = resolveDuplicates(noConflicts.kept, card.pip);
  const conflictsRemoved = [...noConflicts.removed, ...noDuplicates.removed];
  refusals.push(...conflictsRemoved);
  const kept = noDuplicates.kept;
  const chains = buildChains(kept, card.pip);
  // Phase 8: the label law BE1-BE4, BE6 - a setup missing one of its own labels is rejected
  const labelled = kept.filter(s => Boolean(s.day && s.sessionWindow && s.shapeTrigger && s.category && s.anchorZoneId && s.anchorHitWindow.start && s.anchorHitWindow.end));
  for (const s of kept) if (!labelled.includes(s)) refusals.push({ setupId: s.setupId, reason: 'LABEL_MISSING', detail: `${s.setupId}: a label of BE1-BE4 or BE6 is missing - REJECTED` });
  // the weekly execution calendar: five rows, each covered or "No qualifying setups - <reason>"
  const calendar: CalendarRow[] = DAY_NAMES.map((day, d) => {
    const n = labelled.filter(s => s.dayIdx === d).length;
    const wd = b.map[d]!;
    return { day, setups: n, note: n > 0 ? null : `No qualifying setups - ${wd.shape === null ? (wd.refusal ?? 'Engine 2 gave no shape') : `a ${wd.shape} day (${wd.direction}): ${refusals.filter(r => r.detail.startsWith(day) || r.setupId.startsWith(day.slice(0, 3).toUpperCase())).length} candidate(s) refused, none emitted`}` };
  });
  return {
    schema: E3_SCHEMA,
    statement: 'E2 designates, E3 obeys. Every setup is anchored to an E1 zone and an E2 shape day. Close all positions by the New York close on Friday. The trading-speed adjustment is shown on every moved setup.',
    bridge: b, setups: labelled, refusals, calendar, chains, conflictsRemoved, gaps,
    counts: { days: b.map.length, daysWithShape: b.map.filter(d => d.shape !== null).length, candidates, setups: labelled.length, refused: refusals.length },
  };
}
