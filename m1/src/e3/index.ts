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

interface E2WaypointLike {
  weekTag: string;
  timeMs: number;
  price: number;
}

/** Anchor every surviving setup directly to its real W0 E2 inflection timestamp inside Mon->Fri (ZERO W+1 shift). */
function anchorSetupsToE2(
  setups: Setup[],
  w0Waypoints: readonly E2WaypointLike[],
  monMs: number,
  friCloseMs: number,
): void {
  const entryCandidates = w0Waypoints.filter(w => w.timeMs >= monMs && w.timeMs <= monMs + 3 * 86_400_000 + 12 * 3_600_000);
  const targetCandidates = w0Waypoints.filter(w => w.timeMs >= monMs + 86_400_000);
  for (const s of setups) {
    let bestEntryWp = entryCandidates[0] ?? null;
    let bestEntryDist = Infinity;
    for (const wp of entryCandidates) {
      const d = Math.abs(wp.price - s.entry);
      if (d < bestEntryDist) { bestEntryDist = d; bestEntryWp = wp; }
    }
    const baseStart = bestEntryWp
      ? Math.max(monMs + 4 * 3_600_000, Math.min(monMs + 3 * 86_400_000 + 6 * 3_600_000, bestEntryWp.timeMs))
      : monMs + Math.min(3, s.dayIdx) * 86_400_000 + 8 * 3_600_000;
    let bestTargetWp = targetCandidates[targetCandidates.length - 1] ?? null;
    let bestTargetDist = Infinity;
    for (const wp of targetCandidates) {
      if (wp.timeMs < baseStart + 18 * 3_600_000) continue;
      const d = Math.abs(wp.price - s.tp);
      if (d < bestTargetDist) { bestTargetDist = d; bestTargetWp = wp; }
    }
    s.entryWindowMs = baseStart;
    s.targetWindowMs = bestTargetWp
      ? Math.min(friCloseMs, Math.max(baseStart + 22 * 3_600_000, bestTargetWp.timeMs))
      : Math.min(friCloseMs, baseStart + 36 * 3_600_000);
    s.ladderOf = null;
  }
}

/** Score a setup by institutional BoM/OB defense, sweep corridor [16..44p], shield SL [10..18p], and weekly ATR reach. */
function scoreSetup(s: Setup, spot: number, pip: number): number {
  const slPips = Math.abs(s.entry - s.sl) / pip;
  const distSpot = Math.abs(s.entry - spot) / pip;
  const tpPips = Math.abs(s.tp - s.entry) / pip;
  let sc = 0;
  if (s.entrySource === 'ORDER_BLOCK') sc += 52;
  else if (s.anchorZoneClassification === 'BoM') sc += 40;
  if (distSpot >= 16 && distSpot <= 44) sc += 48 - Math.abs(distSpot - 28) * 0.5;
  else if (distSpot >= 12 && distSpot < 16) sc += 18;
  else if (distSpot < 12) sc -= 65;
  else sc -= (distSpot - 44) * 1.05;
  if (slPips >= 10.0 && slPips <= 13.5) sc += 32;
  else if (slPips > 13.5 && slPips <= 18.01) sc += 20;
  else sc -= 45;
  if (tpPips <= 85) sc += 22;
  else if (tpPips > 105) sc -= 18;
  if (s.quality === 'GOD_TIER') sc += 10;
  return sc + Math.min(8, s.primaryRrr);
}

/** Institutional HTF-anchor & sweep-corridor gate, ranking, and cross-day 6-pip deduplication. */
function filterAndRankSetups(
  labelled: Setup[],
  refusals: Refusal[],
  spot: number,
  pip: number,
  hasWeeklyHorizon: boolean,
  sdEntries: readonly { side: 'demand' | 'supply'; timeframe: string; lo: number; hi: number; classification: string }[],
): Setup[] {
  const h4Sd = sdEntries.filter(z => z.timeframe === '4H');
  const qualified: Setup[] = [];
  for (const s of labelled) {
    const slPips = Math.abs(s.entry - s.sl) / pip;
    const distSpot = Math.abs(s.entry - spot) / pip;
    const tpPips = Math.abs(s.tp - s.entry) / pip;
    if (hasWeeklyHorizon) {
      // Matrix Vision HTF Anchor Law: every weekly E3 setup MUST anchor to a 4H/1H BoM Order Block directly,
      // OR a UnifiedLMV liquidity shield nested inside/in-front of a parent 4H S/D Order Block (<= 12p).
      // Rejects naked floating 15m/30m micro-wicks (23% WR) and < 7p Sunday-open Judas traps.
      const isBomOb = s.entrySource === 'ORDER_BLOCK' && s.anchorZoneClassification === 'BoM';
      const wantSide = s.direction === 'LONG' ? 'demand' : 'supply';
      const has4hParent = h4Sd.some(
        sd => sd.side === wantSide && s.entry >= sd.lo - 12 * pip && s.entry <= sd.hi + 12 * pip,
      );
      if (!isBomOb && !has4hParent) {
        refusals.push({ setupId: s.setupId, reason: 'UNBACKED_ENTRY', detail: `UNBACKED_LTF_ZONE: ${s.setupId} (${s.entrySource} ${s.anchorZoneClassification}) lacks 4H/1H BoM OB or 4H parent S/D backing` });
        continue;
      }
      if (distSpot < 7.0) {
        refusals.push({ setupId: s.setupId, reason: 'NARRATIVE_MISALIGNED', detail: `JUDAS_CORRIDOR_TOO_CLOSE: entry ${distSpot.toFixed(1)}p from cutoff spot (<7p Sunday/Monday open trap)` });
        continue;
      }
      const maxReach = has4hParent ? 46 : 42;
      if (distSpot > maxReach) {
        refusals.push({ setupId: s.setupId, reason: 'NO_DAY_ASSIGNABLE', detail: `ENTRY_BEYOND_SWEEP_CORRIDOR: entry ${distSpot.toFixed(1)}p from cutoff spot (>${maxReach}p weekly reach)` });
        continue;
      }
      const minSl = has4hParent ? 8.0 : 10.0;
      if (slPips < minSl) {
        refusals.push({ setupId: s.setupId, reason: 'SL_ENVELOPE_EXCEEDED', detail: `SL_BELOW_NOISE_SHIELD: SL ${slPips.toFixed(1)}p under ${minSl}p institutional sweep floor` });
        continue;
      }
      if (tpPips > 95) {
        refusals.push({ setupId: s.setupId, reason: 'NO_OPPOSING_ZONE', detail: `TP_BEYOND_WEEKLY_ATR: TP ${tpPips.toFixed(1)}p exceeds 95p weekly expansion cap` });
        continue;
      }
    } else if (slPips < 10.0) {
      refusals.push({ setupId: s.setupId, reason: 'SL_ENVELOPE_EXCEEDED', detail: `SL_BELOW_NOISE_SHIELD: SL ${slPips.toFixed(1)}p under 10.0p institutional sweep floor` });
      continue;
    }
    qualified.push(s);
  }
  qualified.sort((a, b) => scoreSetup(b, spot, pip) - scoreSetup(a, spot, pip));
  const deduped: Setup[] = [];
  for (const s of qualified) {
    const existing = deduped.find(k => k.direction === s.direction && Math.abs(k.entry - s.entry) < 6 * pip);
    if (existing) {
      refusals.push({
        setupId: s.setupId,
        reason: 'NARRATIVE_MISALIGNED',
        detail: `CROSS_DAY_DUPLICATE: ${s.setupId} shares ${s.direction} entry band (<6p) with higher-ranked ${existing.setupId}`,
      });
    } else {
      deduped.push(s);
    }
  }
  return deduped;
}

/** Tag conditional continuation setups along the primary setup's E2 expansion leg. */
function tagConditionalLadders(setups: Setup[], pip: number): void {
  if (setups.length < 2) return;
  const primary = setups[0]!;
  for (let idx = 1; idx < setups.length; idx++) {
    const s = setups[idx]!;
    if (s.direction !== primary.direction || (s.entryWindowMs ?? 0) < (primary.entryWindowMs ?? 0)) continue;
    const furtherAlong = s.direction === 'LONG' ? s.entry >= primary.entry + 6 * pip : s.entry <= primary.entry - 6 * pip;
    if (furtherAlong || (s.entryWindowMs ?? 0) >= (primary.entryWindowMs ?? 0) + 18 * 3_600_000) {
      s.ladderOf = primary.setupId;
    }
  }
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
  const w0Dir = plan.rolling_trajectory?.weeks[2]?.direction ?? 'range';
  const w0Waypoints = (plan.rolling_trajectory?.waypoints ?? []).filter(w => w.weekTag === 'W0');
  const monMs = Date.parse(`${card.week_monday}T00:00:00Z`);
  const friCloseMs = monMs + 4 * 86_400_000 + 20 * 3_600_000;
  const ctxOf = (prevShape: string | null, storyline: WorkingDay['direction']) => ({ card, map, h1, h4, unit: card.unit, pip: card.pip, cutoff, spot: card.spot_at_cutoff, pair: card.asset, storyline, prevShape, dxyCompass: opts.dxyCompass, w0Direction: w0Dir });
  let candidates = 0;
  b.map.forEach((day, i) => {
    if (day.shape === null) return;
    const prevShape = i > 0 ? b.map[i - 1]!.shape : null;
    // Wave W2: E2 designates, E3 obeys — when W0 trajectory is directional, emit ONLY aligned-direction setups (0 conflicts!)
    const rawDirs: ('LONG' | 'SHORT')[] = day.direction === 'range' ? ['LONG', 'SHORT'] : day.direction === 'up' ? ['LONG'] : ['SHORT'];
    const directions: ('LONG' | 'SHORT')[] =
      w0Dir === 'up'
        ? ['LONG']
        : w0Dir === 'down'
          ? ['SHORT']
          : rawDirs;
    for (const direction of directions) {
      // "on the correct side of spot per the day's direction": a long's demand lies at or below price, a short's supply at or above
      const zones = map.entries.filter(z => (direction === 'LONG' ? z.hi <= card.spot_at_cutoff + 1e-9 : z.lo >= card.spot_at_cutoff - 1e-9));
      for (const zone of zones) {
        candidates += 1;
        const out = buildSetup(day, zone, direction, ctxOf(prevShape, w0Dir !== 'range' ? w0Dir : day.direction));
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

  // Wave W2: Anchor every surviving setup directly to its real W0 E2 inflection timestamp (ZERO W+1 shift),
  // apply institutional sweep-corridor & weekly-ATR reachability gate + cross-day dedup, and tag conditional Ladders.
  anchorSetupsToE2(labelled, w0Waypoints, monMs, friCloseMs);
  const sdEntries = map.entries.filter(z => z.source === 'ORDER_BLOCK');
  const ranked = filterAndRankSetups(labelled, refusals, card.spot_at_cutoff, card.pip, Boolean(plan.rolling_trajectory), sdEntries);
  tagConditionalLadders(ranked, card.pip);
  labelled.length = 0;
  labelled.push(...ranked);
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
