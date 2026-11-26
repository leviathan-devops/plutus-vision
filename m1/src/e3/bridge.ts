// bridge.ts - the corrected E3 engine, Phases 0 and 1 (MASTER_CONTEXT/TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md:
// 8.0.1 at line 88, the setup universe; 8.0.2 at line 109, the day-level bridge).
//   Phase 0: a matrix of twelve E2 shapes -> the valid setup types -> the timeframe stack -> the expected count.
//   Phase 1: input E2's day-by-day block; output WorkingDayMap[5], each {dayIdx, day, shape, direction, keyZoneId,
//            keyZoneType, supplyZoneId, demandZoneId, deepDemandZoneId, dayOpenSpot, session, confidence}.
//            "The day-by-day decomposition is the DIRECT INPUT to Engine 3's Day-Level Bridge" (E2 6.9).
// THE BRIDGE REFUSES WHAT DOES NOT RESOLVE. A day Engine 2 left without a shape (a typed gap) carries no shape here
// either: it is a refused day with Engine 2's own reason, and Engine 3 emits "No qualifying setups - <reason>" for
// it (the label law's BE10). A key zone that is not an E1 zone is refused by name. dayOpenSpot is null at prediction
// time (the week has not opened): the CS-1 guard reads that as UNCHECKED, an honest flag, never as a pass.
import type { CardZone } from '../card';
import type { ShapeDayZone } from '../e2/chain';

export type E2Shape = 'SS' | 'BS' | 'PBS' | 'R' | 'RS' | 'WL' | 'RWL' | 'PWL' | 'PRWL' | 'WLS';
export type SetupCategory = 'HTF Swing' | 'Swing Scalp' | 'Breakout Search' | 'Reinforcement' | 'Transition';
export type TimeframeStack = 'Swing' | 'Scalp';
export type Direction = 'up' | 'down' | 'range';
export type SessionWindow = 'London Open' | 'London Mid' | 'NY Overlap' | 'NY Open' | 'NY Mid' | 'NY Close';

export interface UniverseRow {
  shape: E2Shape | 'SS(DWL)' | 'SS->BS';
  setups: SetupCategory[];
  stack: TimeframeStack;
  expected: string;
  source: string;
}
/** 8.0.1: the setup universe. The counts and stacks are the engine's own words. */
export const SETUP_UNIVERSE: Record<UniverseRow['shape'], Omit<UniverseRow, 'shape'>> = {
  SS: { setups: ['Swing Scalp'], stack: 'Scalp', expected: '4-8', source: '8.0.1: SS -> swing scalps both ways (30m/15m/5m), 4-8' },
  'SS(DWL)': { setups: ['Swing Scalp'], stack: 'Scalp', expected: '4-8', source: '8.0.1: SS (Double Whiplash) -> swing scalps both ways, 4-8' },
  BS: { setups: ['HTF Swing', 'Reinforcement'], stack: 'Swing', expected: 'one HTF swing plus 2-3 reinforcements (4H/1H/30m)', source: '8.0.1: BS -> one HTF swing plus 2-3 reinforcements (4H/1H/30m)' },
  PBS: { setups: ['HTF Swing', 'Reinforcement'], stack: 'Swing', expected: 'one HTF swing plus 2-3 reinforcements, deeper targets (4H/1H/30m)', source: '8.0.1: PBS -> the same with deeper targets' },
  R: { setups: ['Swing Scalp', 'HTF Swing'], stack: 'Scalp', expected: 'swing scalps plus a recovery surge', source: '8.0.1: R -> swing scalps plus a recovery surge' },
  RS: { setups: ['HTF Swing'], stack: 'Swing', expected: 'one HTF swing', source: '8.0.1: RS -> one HTF swing' },
  WL: { setups: ['HTF Swing'], stack: 'Swing', expected: 'one HTF swing', source: '8.0.1: WL -> one HTF swing' },
  RWL: { setups: ['HTF Swing'], stack: 'Swing', expected: 'one HTF swing', source: '8.0.1: RWL -> one HTF swing' },
  PWL: { setups: ['HTF Swing'], stack: 'Swing', expected: 'one HTF swing', source: '8.0.1: PWL -> one HTF swing' },
  PRWL: { setups: ['HTF Swing', 'Reinforcement'], stack: 'Swing', expected: 'one swing plus 1-2 reinforcements', source: '8.0.1: PRWL -> one swing plus 1-2 reinforcements' },
  WLS: { setups: ['Swing Scalp', 'HTF Swing'], stack: 'Scalp', expected: 'scalps plus the inverse', source: '8.0.1: WLS -> scalps plus the inverse' },
  'SS->BS': { setups: ['Transition', 'Reinforcement'], stack: 'Swing', expected: 'one transition entry plus reinforcements', source: '8.0.1: the SS->BS transition -> one transition entry plus reinforcements' },
};

/** The universe row for a day: its shape, or the transition when the day's shape is a breakout out of a range. */
export function universeOf(shape: E2Shape, previous: E2Shape | null): UniverseRow {
  if (shape === 'BS' && previous === 'SS') return { shape: 'SS->BS', ...SETUP_UNIVERSE['SS->BS'] };
  return { shape, ...SETUP_UNIVERSE[shape] };
}

/** The working day: one entry of the bridge. IDs, never prices (the blueprint's E2 anchor contract, 16.8). */
export interface WorkingDay {
  dayIdx: number;                 // 0-4
  day: string;
  shape: E2Shape | null;         // null: Engine 2 left this day without a shape
  direction: Direction;
  keyZoneId: string | null; keyZoneType: string | null;
  supplyZoneId: string | null; demandZoneId: string | null; deepDemandZoneId: string | null;
  dayOpenSpot: number | null;    // unknown at prediction time: CS-1 reads it as UNCHECKED
  session: SessionWindow | null;
  confidence: number;            // 0-1
  spillover: boolean;            // the trading-speed spillover took the next day's shape (confidence under 65)
  refusal: string | null;        // why this day yields no setups (Engine 2's own gap, or an unresolved zone)
}

/** 8.0.2: the day-level bridge, in eight steps over Engine 2's five days. */
export function bridge(days: readonly ShapeDayZone[], zones: readonly CardZone[]): { map: WorkingDay[]; refusals: string[] } {
  const refusals: string[] = [];
  if (days.length !== 5) refusals.push(`BRIDGE_DAYS_INVALID: Engine 2 gave ${days.length} day(s), the bridge needs five (Monday to Friday)`);
  const zoneIds = new Set(zones.map(z => z.id));
  const map: WorkingDay[] = days.slice(0, 5).map((d, dayIdx) => {
    const next = days[dayIdx + 1];
    // step 2, the trading-speed spillover: a day with confidence under 65 percent takes the next day's shape too
    // only a day that HAS a shape can take the next day's: a day Engine 2 left without one is never filled from its neighbour
    const spillover = d.shape !== null && d.confidence < 0.65 && next !== undefined && next.shape !== null && next.shape !== d.shape;
    const shape = spillover ? next.shape as E2Shape : d.shape as E2Shape | null;
    const direction = (spillover ? next.direction : d.direction) as Direction;
    // steps 3-5, validation: a day without a shape is refused with Engine 2's own reason; every key, supply,
    // demand and deep demand id must resolve to an E1 zone
    let refusal: string | null = null;
    if (shape === null) refusal = d.gap ? `${d.gap.token}: ${d.gap.detail}` : 'BRIDGE_SHAPE_UNAVAILABLE: Engine 2 gave this day no shape and no reason';
    for (const [name, id] of [['keyZoneId', d.keyZoneId], ['supplyZoneId', d.supplyZoneId], ['demandZoneId', d.demandZoneId], ['deepDemandZoneId', d.deepDemandZoneId]] as const)
      if (id !== null && !zoneIds.has(id)) refusal = `KEY_ZONE_UNRESOLVED: the day's ${name} '${id}' is not an E1 zone`;
    if (refusal !== null) refusals.push(`${d.day}: ${refusal}`);
    return {
      dayIdx, day: d.day, shape, direction,
      keyZoneId: d.keyZoneId, keyZoneType: d.keyZoneType, supplyZoneId: d.supplyZoneId, demandZoneId: d.demandZoneId, deepDemandZoneId: d.deepDemandZoneId,
      dayOpenSpot: null, session: d.session as SessionWindow | null, confidence: d.confidence, spillover, refusal,
    };
  });
  return { map, refusals };
}
