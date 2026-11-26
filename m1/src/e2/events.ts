// events.ts - Engine 2's event grammar: how price behaved at each IP zone, read from the 1H bars as EPISODES.
// The canon states Engine 2's conditions in words (Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md, 6.2 at 1770: "price
// breaks through zone with ZFP > 45% AND confirms 15+ min", "price surges to zone with ZFP < 20%, briefly pierces,
// then rejects"). The detector of each condition is the organ the blueprint names as the substrate's source grammar
// (DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md section 19): the touch classifier m1/src/organs/candlePressure.ts.
//   a break through a zone            PASS_THROUGH with pierce (the body closes through the defended edge)
//   a surge that pierces and rejects  SWEEP (the wick crosses the defended edge, the body reclaims)
//   a rejection at the zone           WICK_REJECT or BODY_DEFEND
//   a stabilization                   CONSOL_DWELL
// The organ labels EVERY bar. A shape is made of crossings, not of labels: an episode is emitted only when price's
// position relative to the zone changes (a new crossing of the defended edge), and a run of the same label is ONE
// episode stamped with its first bar. A zone's defended edge is the edge price faces: a resistance zone (supply)
// defends its top, a support zone (demand) its bottom; an equilibrium zone is read once per side.
import { classifyTouch, type OrganZone, type TouchEvent, type TouchKind, type ZoneSide } from '../organs/candlePressure';
import type { Bar } from '../bars';
import type { CardZone } from '../card';

export type { TouchEvent, TouchKind };
/** One episode at a zone: the kind, the bar it began, the side tested, and whether it is a break. */
export interface Episode {
  kind: TouchKind;
  time: number;            // the first bar of the episode
  lastTime: number;        // the last bar of the episode
  pierce: boolean;
  reclaim: boolean;
}
/** One zone's episodes inside the lookback window, oldest first. */
export interface ZoneTouches {
  zoneId: string;
  side: ZoneSide;
  episodes: Episode[];
  /** price is beyond the defended edge at the window's end: for a supply zone the last close is above it, for a demand zone below */
  pierced: boolean;
  piercedAt: number | null;     // the most recent crossing of the defended edge
  firstPiercedAt: number | null;
  /** the last episode that held the zone (a sweep, a wick reject, a body defend, a dwell) */
  lastHeldAt: number | null;
}

/** The side a zone is tested from for Engine 2: resistance defends its top, support its bottom, equilibrium both. */
export function sidesOf(z: Pick<CardZone, 'role'>): ZoneSide[] {
  return z.role === 'resistance' ? ['supply'] : z.role === 'support' ? ['demand'] : ['demand', 'supply'];
}

/** Read every zone's episodes in the window. bars are 1H bars at or before the cutoff (the organ refuses a later one). */
export function zoneTouches(zones: readonly Pick<CardZone, 'id' | 'lo' | 'hi' | 'role'>[], bars: readonly Bar[], unit: number, cutoff: number, fromMs: number): ZoneTouches[] {
  const win = bars.filter(b => b.time >= fromMs && b.time < cutoff);
  const out: ZoneTouches[] = [];
  for (const z of zones) {
    for (const side of sidesOf(z)) {
      const zone: OrganZone = { lo: z.lo, hi: z.hi, side };
      const beyond = side === 'supply' ? (c: number) => c > z.hi : (c: number) => c < z.lo;
      const episodes: Episode[] = [];
      let wasBeyond = false;           // the previous bar closed beyond the defended edge
      let lastEmitted: TouchKind | null = null;
      let piercedAt: number | null = null; let firstPiercedAt: number | null = null; let lastHeldAt: number | null = null;
      for (let i = 0; i < win.length; i++) {
        const b = win[i]!;
        const isBeyond = beyond(b.close);
        if (b.low <= z.hi && b.high >= z.lo) {                     // only a bar that touches the zone can open an episode
          const ev = classifyTouch(zone, win[i - 1] ?? null, b, win[i + 1] ?? null, win.slice(Math.max(0, i - 2), i + 1), unit, cutoff);
          if (ev.kind !== 'UNCLASSIFIED_REFUSED') {
            const isBreak = ev.kind === 'PASS_THROUGH' && ev.pierce;
            // a new episode when the label changes, or when a break is a NEW crossing of the defended edge
            const fresh = isBreak ? !wasBeyond : ev.kind !== lastEmitted;
            if (fresh) {
              const last = episodes[episodes.length - 1];
              if (last && last.kind === ev.kind && !isBreak && last.lastTime >= (win[i - 1]?.time ?? -1)) {
                last.lastTime = b.time;                               // the same label on the very next bar extends the episode
              } else {
                episodes.push({ kind: ev.kind, time: b.time, lastTime: b.time, pierce: ev.pierce, reclaim: ev.reclaim });
              }
              lastEmitted = ev.kind;
            } else if (episodes.length) {
              episodes[episodes.length - 1]!.lastTime = b.time;
            }
            if (isBreak && !wasBeyond) { piercedAt = b.time; firstPiercedAt ??= b.time; }
            if (ev.kind === 'SWEEP' || ev.kind === 'WICK_REJECT' || ev.kind === 'BODY_DEFEND' || ev.kind === 'CONSOL_DWELL') lastHeldAt = b.time;
          }
        }
        wasBeyond = isBeyond;
      }
      out.push({ zoneId: z.id, side, episodes, pierced: win.length ? beyond(win[win.length - 1]!.close) : false, piercedAt: win.length && beyond(win[win.length - 1]!.close) ? piercedAt : null, firstPiercedAt, lastHeldAt });
    }
  }
  return out;
}

/** The episodes of one zone from one side, or null when the zone has none on that side. */
export function touchesOf(all: readonly ZoneTouches[], zoneId: string, side: ZoneSide): ZoneTouches | null {
  return all.find(t => t.zoneId === zoneId && t.side === side) ?? null;
}
