// classify.ts - Engine 2, step 1 (Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md 6.6 :1889): the CURRENT macro shape, by the
// classification matrix (6.2 :1770-1777), applied IN SEQUENCE with the first match winning.
//
// THE NUMBERS ARE THE CANON'S: ZFP over 45, under 20, 20-40, under 30 (:1772-1777); "confirms 15+ min" = the next 1H
// bar closes beyond the zone too (:1747, :1772); "0.30-0.50 DXY" (:1775); "one session" = 24 one-hour bars; the lookback
// is the prior week's five sessions, the longest duration the taxonomy names for a shape in progress (WLS :1763).
// WHERE THE CANON GIVES A WORD, THE READING IS MARKED "READING" and uses the organ's event grammar (./events.ts):
//   "breaks through"        PASS_THROUGH with pierce (the body closes through the defended edge)
//   "briefly pierces, then rejects"   SWEEP (the wick crosses the defended edge, the body reclaims)
//   "surges" (READING)      the net move of the five bars before the event is at least three times the window's median
//                           1H range, toward the zone
//   "stabilizes"            CONSOL_DWELL
//   "oscillating violently" (READING)   touches on three or more zones across both sides within two sessions
//   "violent reversal" (READING)        a reversal of at least three times the median range from the surge's extreme
//   "Heavy/Extreme ceiling and floor" (:1776)  the spine's degree HEAVY or EXTREME on both bounding zones
// The confidence levels are the matrix's words; their numbers (CONFIDENCE_VALUE) are a READING for the chain's
// cumulative arithmetic. An unclassified state is UNCLASSIFIED: the engine never invents a shape without a zone (6.7).
import type { Bar } from '../bars';
import type { CardZone } from '../card';
import { touchesOf, zoneTouches, type ZoneTouches } from './events';
import type { ZoneSide } from '../organs/candlePressure';

export type Shape = 'SS' | 'BS' | 'PBS' | 'R' | 'RS' | 'WL' | 'PWL' | 'RWL' | 'PRWL' | 'WLS';
export type Direction = 'up' | 'down' | 'range';
export type Confidence = 'HIGH' | 'MODERATE-HIGH' | 'MODERATE' | 'VERY HIGH';
/** READING: the matrix names its levels; the chain needs numbers to accumulate. */
export const CONFIDENCE_VALUE: Record<Confidence, number> = { 'VERY HIGH': 0.95, HIGH: 0.85, 'MODERATE-HIGH': 0.75, MODERATE: 0.6 };
export const SESSION_BARS = 24;
export const LOOKBACK_SESSIONS = 5;
const HOUR = 3_600_000;

export interface Classification {
  shape: Shape | 'UNCLASSIFIED';
  /** the base shape a variant belongs to (PBS -> BS, PWL -> WL, RS -> R, PRWL -> RWL); a base shape maps to itself */
  base: 'SS' | 'BS' | 'R' | 'WL' | 'RWL' | 'WLS' | null;
  direction: Direction;
  confidence: Confidence | null;
  value: number;
  anchorZoneId: string | null;
  anchorZfp: number | null;
  rule: number | null;
  evidence: string[];
}

interface Ev { time: number; kind: string; pierce: boolean; zoneId: string; side: ZoneSide }

/** The ZFP in force at instant t, by the rule M1's evaluator applies at a test (m1/src/evaluate.ts): the card's ZFP,
 *  plus the spring release once the driving option has expired, plus the cascade once the nearer same-side zone broke
 *  before t; capped at 99. */
export function zfpAt(z: CardZone, t: number, piercedAt: ReadonlyMap<string, number | null>): number {
  let v = z.zfp; const r = z.zfpRules;
  if (r.springReleaseAt !== null && t >= r.springReleaseAt) v += r.springRelease;
  const src = r.cascadeAfter ? piercedAt.get(r.cascadeAfter) ?? null : null;
  if (src !== null && src <= t) v += r.cascade;
  return Math.min(99, v);
}

function median(xs: number[]): number {
  if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
const isRejection = (e: Ev): boolean => e.kind === 'SWEEP' || e.kind === 'WICK_REJECT' || e.kind === 'BODY_DEFEND';

/** The current shape of (zones, pre-cutoff 1H bars). bars at or after the cutoff are refused by the organ itself. */
export function classify(zones: readonly CardZone[], bars: readonly Bar[], h4: readonly Bar[], unit: number, cutoff: number): Classification {
  const win = bars.filter(b => b.time < cutoff).slice(-LOOKBACK_SESSIONS * SESSION_BARS);
  const ip = zones.filter(z => z.score >= 6 && z.hi > z.lo && Number.isFinite(z.lo) && Number.isFinite(z.hi));
  const unclassified = (evidence: string[]): Classification => ({ shape: 'UNCLASSIFIED', base: null, direction: 'range', confidence: null, value: 0, anchorZoneId: null, anchorZfp: null, rule: null, evidence });
  if (!win.length) return unclassified(['no pre-cutoff 1H bars']);
  const T: ZoneTouches[] = zoneTouches(ip, win, unit, cutoff, win[0]!.time);
  const piercedAt = new Map<string, number | null>();
  for (const z of ip) piercedAt.set(z.id, T.find(t => t.zoneId === z.id && t.pierced)?.piercedAt ?? null);
  const zOf = (id: string): CardZone => ip.find(z => z.id === id)!;
  const ev = (id: string, side: ZoneSide) => touchesOf(T, id, side)?.episodes ?? [];
  const all: Ev[] = T.flatMap(t => t.episodes.map(e => ({ time: e.time, kind: e.kind, pierce: e.pierce, zoneId: t.zoneId, side: t.side }))).sort((a, b) => a.time - b.time);
  const last = all[all.length - 1];
  const medRange = median(win.map(b => b.high - b.low));
  const toward = (side: ZoneSide): Direction => side === 'supply' ? 'up' : 'down';
  const against = (d: Direction): Direction => d === 'up' ? 'down' : d === 'down' ? 'up' : 'range';
  /** READING "surges": the net move of the five bars before t toward the zone is at least three median ranges. */
  const surgeInto = (t: number, side: ZoneSide): boolean => {
    const bs = win.filter(b => b.time < t && b.time >= t - 5 * HOUR); if (bs.length < 3) return false;
    const net = bs[bs.length - 1]!.close - bs[0]!.open;
    return (side === 'supply' ? net > 0 : net < 0) && Math.abs(net) >= 3 * medRange && medRange > 0;
  };

  // 1. "Price breaks through zone with ZFP >= 45% AND confirms 15+ min; Measured Move target exists" (:1772)
  // W0 Bug #5 fix: >= 45 closes the exact 45 boundary deadband.
  const breaks = all.filter(e => e.kind === 'PASS_THROUGH' && e.pierce && zfpAt(zOf(e.zoneId), e.time, piercedAt) >= 45);
  for (const b of [...breaks].reverse()) {
    const z = zOf(b.zoneId); const side = b.side;
    const after = win.filter(x => x.time > b.time);
    // a breakout IN PROGRESS: nothing but the move's own continuation through further zones happened since it
    // (a later stabilization or rejection belongs to the next rows of the matrix: R, WL, RWL)
    const laterEpisode = all.some(e => e.time > b.time && !(e.kind === 'PASS_THROUGH' && e.pierce));
    if (laterEpisode) continue;
    const beyond = (x: Bar) => side === 'supply' ? x.close > z.hi : x.close < z.lo;
    if (after.length >= 1 && after.every(beyond) && (touchesOf(T, z.id, side)?.pierced ?? false) && z.measuredMove !== null) {
      // "PBS if pierces multiple zones": the same move pierced a second zone of ZFP over 45 in the same direction
      const sameMove = breaks.filter(o => o.side === side && o.time >= (all.filter(e => e.kind === 'PASS_THROUGH' && e.pierce && o.time - e.time < LOOKBACK_SESSIONS * SESSION_BARS * HOUR)[0]?.time ?? o.time));
      const pbs = new Set(sameMove.map(o => o.zoneId)).size >= 2;
      return { shape: pbs ? 'PBS' : 'BS', base: 'BS', direction: toward(side), confidence: 'HIGH', value: CONFIDENCE_VALUE.HIGH, anchorZoneId: z.id, anchorZfp: zfpAt(z, b.time, piercedAt), rule: 1,
        evidence: [`break through ${z.id} (${z.name}) from the ${side} side at ${new Date(b.time).toISOString()}, ZFP in force ${zfpAt(z, b.time, piercedAt)}% >= 45`, `confirmed: ${after.length} bar(s) after it all close beyond the defended edge`, `measured move target ${z.measuredMove}`, pbs ? `pierced ${sameMove.length} zones in the same move -> PBS` : 'one zone pierced -> BS'] };
    }
  }

  // 2. "Price surges to zone with ZFP <= 25% (or SWEEP <= 35%), briefly pierces, then rejects; Liquidity Sweep Target identified" (:1773)
  const rejections = all.filter(e => {
    if (!isRejection(e)) return false;
    const zf = zfpAt(zOf(e.zoneId), e.time, piercedAt);
    return zf <= 25 || (e.kind === 'SWEEP' && zf <= 35);
  });
  const r = rejections[rejections.length - 1];
  if (r) {
    const z = zOf(r.zoneId); const sweepTarget = r.kind === 'SWEEP' || z.members.some(m => m.kind === 'lsz') || z.name === 'LIQUIDITY SWEEP ZONE';   // "Liquidity Sweep Target identified"
    const surged = surgeInto(r.time, r.side);
    if (sweepTarget && surged && last === r) {
      const swept = new Set(rejections.filter(o => o.side === r.side && Math.abs(o.time - r.time) <= 5 * HOUR && o.kind === 'SWEEP').map(o => o.zoneId)).size >= 2;
      return { shape: swept ? 'PWL' : 'WL', base: 'WL', direction: against(toward(r.side)), confidence: 'HIGH', value: CONFIDENCE_VALUE.HIGH, anchorZoneId: z.id, anchorZfp: zfpAt(z, r.time, piercedAt), rule: 2,
        evidence: [`${r.kind} at ${z.id} (${z.name}) at ${new Date(r.time).toISOString()}, ZFP in force ${zfpAt(z, r.time, piercedAt)}% (<= 25 / SWEEP <= 35)`, sweepTarget ? 'a liquidity sweep target is identified' : '', 'the five bars before it surged toward the zone (READING) at least three median ranges', swept ? 'two or more zones swept in the move -> PWL' : 'one zone -> WL'].filter(Boolean) };
    }
  }

  // 3. "After BS/WL: price stabilizes at mid-range zone (ZFP 15-45%); duration < 1 session" (:1774)
  // W0 Bug #5 fix: widened [15, 45] closes the 40-45% ZFP deadband.
  const lastBreakOrWhiplash = [...all].reverse().find(e => (e.kind === 'PASS_THROUGH' && e.pierce && zfpAt(zOf(e.zoneId), e.time, piercedAt) >= 45) || (isRejection(e) && zfpAt(zOf(e.zoneId), e.time, piercedAt) <= 35));
  if (lastBreakOrWhiplash && last && last.kind === 'CONSOL_DWELL' && last.time > lastBreakOrWhiplash.time && last.time - lastBreakOrWhiplash.time < SESSION_BARS * HOUR) {
    const z = zOf(last.zoneId); const zf = zfpAt(z, last.time, piercedAt);
    if (zf >= 15 && zf <= 45) {
      // READING "sharp retracement" (RS): from the extreme after the break or whiplash, price retraced half of that move
      const since = win.filter(b => b.time >= lastBreakOrWhiplash.time && b.time <= last.time);
      const hi = Math.max(...since.map(b => b.high)), lo = Math.min(...since.map(b => b.low));
      const moveDir = lastBreakOrWhiplash.kind === 'PASS_THROUGH' ? toward(lastBreakOrWhiplash.side) : toward(lastBreakOrWhiplash.side);
      const extreme = moveDir === 'up' ? hi : lo; const back = moveDir === 'up' ? extreme - since[since.length - 1]!.close : since[since.length - 1]!.close - extreme;
      const sharp = back >= 0.5 * (hi - lo) && hi > lo;
      return { shape: sharp ? 'RS' : 'R', base: 'R', direction: against(moveDir), confidence: 'MODERATE', value: CONFIDENCE_VALUE.MODERATE, anchorZoneId: z.id, anchorZfp: zf, rule: 3,
        evidence: [`after the ${lastBreakOrWhiplash.kind === 'PASS_THROUGH' ? 'breakout' : 'whiplash'} at ${new Date(lastBreakOrWhiplash.time).toISOString()}, price dwells at ${z.id} (${z.name}), ZFP in force ${zf}% (15-45)`, `${Math.round((last.time - lastBreakOrWhiplash.time) / HOUR)} bars since, under one session`, sharp ? 'retraced half of the move -> RS (READING)' : 'retraced less than half -> R'] };
    }
  }

  // 4. "3+ IP zones in narrow range (0.30-0.50 DXY); price oscillating violently; 4H shows consolidation" (:1775)
  const near = ip.filter(z => z.hi >= win[0]!.low && z.lo <= win[win.length - 1]!.close && z.hi - z.lo > 0);
  const cage = (() => {
    const cands = near.filter(z => z.hi >= Math.min(...win.slice(-2 * SESSION_BARS).map(b => b.low)) - 0.25 * unit && z.lo <= Math.max(...win.slice(-2 * SESSION_BARS).map(b => b.high)) + 0.25 * unit);
    if (cands.length < 3) return null;
    const lo = Math.min(...cands.map(z => z.lo)), hi = Math.max(...cands.map(z => z.hi));
    return hi - lo <= 0.50 * unit ? { zones: cands, lo, hi } : null;
  })();
  if (cage) {
    const recent = all.filter(e => e.time >= cutoff - 2 * SESSION_BARS * HOUR);
    const touched = new Set(recent.map(e => e.zoneId)); const bothSides = new Set(recent.map(e => e.side)).size === 2;
    const eachZfp = cage.zones.every(z => { const v = zfpAt(z, cutoff, piercedAt); return v >= 15 && v <= 40; });
    const h4recent = h4.filter(b => b.time < cutoff).slice(-6);
    const consolidates4h = h4recent.length === 6 && Math.max(...h4recent.map(b => b.high)) <= cage.hi + 0.10 * unit && Math.min(...h4recent.map(b => b.low)) >= cage.lo - 0.10 * unit;
    if (touched.size >= 3 && bothSides && eachZfp && consolidates4h) {
      const sessions = Math.round((cutoff - recent[0]!.time) / (SESSION_BARS * HOUR));
      return { shape: 'WLS', base: 'WLS', direction: 'range', confidence: 'HIGH', value: CONFIDENCE_VALUE.HIGH, anchorZoneId: cage.zones[0]!.id, anchorZfp: zfpAt(cage.zones[0]!, cutoff, piercedAt), rule: 4,
        evidence: [`${cage.zones.length} IP zones within ${(cage.hi - cage.lo).toFixed(3)} (0.30-0.50)`, `touches on ${touched.size} zones across both sides in two sessions (READING: oscillating violently)`, 'each cage zone ZFP 15-40 (6.5)', 'the last six 4H bars stay inside the cage (READING: 4H shows consolidation)', `about ${sessions} session(s) in storm${sessions <= 2 ? ' -> Minor WLS' : ''}`] };
    }
  }

  // 5. "Price oscillating between ceiling and floor zones; both ZFP <= 40%; duration > 1 session" (:1776)
  const touchedRes = ip.filter(z => z.role === 'resistance' && ev(z.id, 'supply').length > 0 && !touchesOf(T, z.id, 'supply')?.pierced);
  const touchedSup = ip.filter(z => z.role === 'support' && ev(z.id, 'demand').length > 0 && !touchesOf(T, z.id, 'demand')?.pierced);
  const ceiling = touchedRes.filter(z => z.lo >= win[0]!.low).sort((a, b) => a.lo - b.lo)[0];
  const floor = touchedSup.filter(z => z.hi <= win[0]!.high).sort((a, b) => b.hi - a.hi)[0];
  const strong = (z: CardZone) => (z.degree === 'MODERATE-HEAVY' || z.degree === 'HEAVY' || z.degree === 'EXTREME') && zfpAt(z, cutoff, piercedAt) <= 40;
  if (ceiling && floor && strong(ceiling) && strong(floor)) {
    return { shape: 'SS', base: 'SS', direction: 'range', confidence: 'HIGH', value: CONFIDENCE_VALUE.HIGH, anchorZoneId: ceiling.id, anchorZfp: zfpAt(ceiling, cutoff, piercedAt), rule: 5,
      evidence: [`ceiling ${ceiling.id} (${ceiling.name}, ${ceiling.degree}, ZFP ${zfpAt(ceiling, cutoff, piercedAt)}%) and floor ${floor.id} (${floor.name}, ${floor.degree}, ZFP ${zfpAt(floor, cutoff, piercedAt)}%) both hold`, `price oscillated between them over ${LOOKBACK_SESSIONS} sessions without piercing either`] };
  }

  // 6. "After BS: violent reversal in opposite direction through prior origin; Hard Wall rejection" (:1777)
  for (const firstBreak of [...breaks].reverse()) {
    const z = zOf(firstBreak.zoneId);
    const wall = all.find(e => isRejection(e) && e.time > firstBreak.time && zfpAt(zOf(e.zoneId), e.time, piercedAt) < 20 && zOf(e.zoneId).score >= 8);
    if (!wall) continue;
    // "violent reversal in opposite direction through prior origin": the first close back through the edge that broke,
    // after the wall's rejection. On a resistance zone that return is a traversal, not a pierce, so it is read from the bars.
    const backBar = win.find(x => x.time > wall.time && (firstBreak.side === 'supply' ? x.close < z.lo : x.close > z.hi));
    if (backBar) {
      const since = win.filter(b => b.time >= firstBreak.time && b.time <= backBar.time);
      const reversal = Math.max(...since.map(b => b.high)) - Math.min(...since.map(b => b.low));
      if (reversal >= 3 * medRange) {
        const piercedMore = all.some(o => o.kind === 'PASS_THROUGH' && o.pierce && o.side !== firstBreak.side && o.time > wall.time && o.time <= backBar.time && o.zoneId !== firstBreak.zoneId);
        return { shape: piercedMore ? 'PRWL' : 'RWL', base: 'RWL', direction: firstBreak.side === 'supply' ? 'down' : 'up', confidence: 'MODERATE-HIGH', value: CONFIDENCE_VALUE['MODERATE-HIGH'], anchorZoneId: wall.zoneId, anchorZfp: zfpAt(zOf(wall.zoneId), wall.time, piercedAt), rule: 6,
          evidence: [`breakout through ${z.id} from the ${firstBreak.side} side at ${new Date(firstBreak.time).toISOString()}`, `rejected at the Hard Wall ${wall.zoneId} (${zOf(wall.zoneId).name}, ZFP in force ${zfpAt(zOf(wall.zoneId), wall.time, piercedAt)}%, confluence ${zOf(wall.zoneId).score})`, `reversed back through ${z.id} at ${new Date(backBar.time).toISOString()}`, `reversal span ${(reversal / unit).toFixed(3)}, at least three median ranges (READING: violent)`, piercedMore ? 'a further zone pierced on the way back -> PRWL' : 'no further zone pierced -> RWL'] };
      }
    }
  }

  // 7. W0 Bug #5 fix (D8 Exhaustive MicroTransition Partition): close all ZFP-midpoint deadbands when
  // genuine pre-cutoff IP zone episodes exist (prevents false UNCLASSIFIED on valid weeks like 2026-11-09).
  // Still returns UNCLASSIFIED honestly when zero IP zones or zero pre-cutoff episodes exist.
  const lastActive = [...all].reverse().find(e => e.kind !== 'PASS_THROUGH' || e.pierce);
  if (lastActive) {
    const z = zOf(lastActive.zoneId);
    const zf = zfpAt(z, lastActive.time, piercedAt);
    if (lastActive.kind === 'PASS_THROUGH' && lastActive.pierce) {
      return { shape: 'BS', base: 'BS', direction: toward(lastActive.side), confidence: 'MODERATE', value: CONFIDENCE_VALUE.MODERATE, anchorZoneId: z.id, anchorZfp: zf, rule: 7,
        evidence: [`D8 deadband closure: active pierce through ${z.id} (${z.name}, ZFP ${zf}%) at ${new Date(lastActive.time).toISOString()} -> BS ${toward(lastActive.side)}`] };
    }
    if (lastActive.kind === 'SWEEP') {
      const dir = against(toward(lastActive.side));
      const shape = zf <= 35 ? 'WL' : 'R';
      const base = shape === 'WL' ? 'WL' : 'R';
      return { shape, base, direction: dir, confidence: 'MODERATE', value: CONFIDENCE_VALUE.MODERATE, anchorZoneId: z.id, anchorZfp: zf, rule: 7,
        evidence: [`D8 deadband closure: active SWEEP rejection at ${z.id} (${z.name}, ZFP ${zf}%) at ${new Date(lastActive.time).toISOString()} -> ${shape} ${dir}`] };
    }
    if (lastActive.kind === 'WICK_REJECT' || lastActive.kind === 'BODY_DEFEND') {
      const dir = against(toward(lastActive.side));
      return { shape: 'R', base: 'R', direction: dir, confidence: 'MODERATE', value: CONFIDENCE_VALUE.MODERATE, anchorZoneId: z.id, anchorZfp: zf, rule: 7,
        evidence: [`D8 deadband closure: active ${lastActive.kind} at ${z.id} (${z.name}, ZFP ${zf}%) at ${new Date(lastActive.time).toISOString()} -> R ${dir}`] };
    }
    if (lastActive.kind === 'CONSOL_DWELL') {
      return { shape: 'SS', base: 'SS', direction: 'range', confidence: 'MODERATE', value: CONFIDENCE_VALUE.MODERATE, anchorZoneId: z.id, anchorZfp: zf, rule: 7,
        evidence: [`D8 deadband closure: active CONSOL_DWELL at ${z.id} (${z.name}, ZFP ${zf}%) at ${new Date(lastActive.time).toISOString()} -> SS range`] };
    }
  }

  return unclassified([`${ip.length} IP zones, ${all.length} episode(s) in ${LOOKBACK_SESSIONS} sessions`, `breaks through a zone >= 45 ZFP that hold: ${breaks.length}`, `latest rejection at a low-ZFP zone: ${r ? `${r.kind} at ${r.zoneId}` : 'none'}${r && !(last === r) ? ' (not the latest event)' : ''}${r && !surgeInto(r.time, r.side) ? ' (no surge into it)' : ''}`, `cage of 3+ zones within 0.50: ${cage ? `${cage.zones.length} zones` : 'none'}`, `ceiling ${ceiling?.id ?? '-'} / floor ${floor?.id ?? '-'}`]);
}
