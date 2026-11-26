// rollingWindow.ts - Wave W3/W5 E2 3-Week Rolling Context Window (W-2, W-1 -> W0) & Blacksmith Orange Polyline
// + Hollow White Macro Shape Boxes (Winning Trade Library + Blueprint §6/§8 Z2 + MPSE Dialect-P Seam 3).
// Strictly causal: refuses any bar with time >= cutoffMs (POST_CUTOFF) without throwing; never fabricates
// post-cutoff observations. Traces W-2 (realized) -> W-1 (realized) -> W0 (pre-Monday-London full 5-day
// multi-leg anatomical projection, Mon 08:00Z -> Fri 21:00Z) as a continuous 2px Blacksmith Orange (#E85D04)
// solid polyline inside hollow white macro shape boxes, plus causal W+1 continuation for mid-week live charts.
import type { Bar } from '../bars';
import type { CardZone } from '../card';
import type { Checked } from '../organs/unifiedLmv';
import { classify, type Classification } from './classify';
import type { ShapeDayZone } from './chain';

export const POLYLINE_STYLE = Object.freeze({
  hex: '#E85D04' as const,
  rgb: Object.freeze([232, 93, 4] as const),
  widthPx: 2 as const,
  lineStyle: 'SOLID' as const,
});

export type WeekTag = 'W-2' | 'W-1' | 'W0' | 'W+1';
export type WaypointKind = 'REALIZED' | 'PROJECTED';
export type ClockType = 'UNSCHEDULED_30M' | 'SCHEDULED_5M';

export interface E2TrajectoryWaypoint {
  timeMs: number;
  price: number;
  weekTag: WeekTag;
  kind: WaypointKind;
  clockType: ClockType;
  shape: string;
  zoneId: string | null;
  label: string;
}

export interface E2ShapeBox {
  weekTag: WeekTag;
  shape: string;
  title: string;
  direction: 'up' | 'down' | 'range';
  startMs: number;
  endMs: number;
  hi: number;
  lo: number;
}

export interface WeekSegmentSummary {
  weekTag: 'W-2' | 'W-1' | 'W0';
  mondayIso: string;
  startMs: number;
  endMs: number;
  shape: string;
  direction: 'up' | 'down' | 'range';
  waypointCount: number;
}

export interface RollingE2Trajectory {
  schema: 'pv-e2-rolling/1';
  weekMonday: string;
  cutoffMs: number;
  polylineStyle: typeof POLYLINE_STYLE;
  weeks: [WeekSegmentSummary, WeekSegmentSummary, WeekSegmentSummary];
  waypoints: E2TrajectoryWaypoint[];
  /** Hollow white macro shape boxes framing W-1 and W0 phases (Winning Trade Library / Blueprint §8 Z2). */
  shapeBoxes?: E2ShapeBox[];
  /** Strictly causal W+1 full-week continuation (rendered on mid-week live charts when time >= Mon + 2d; excluded from W0 grading). */
  nextWeekWaypoints?: E2TrajectoryWaypoint[];
  nextWeekShapeBoxes?: E2ShapeBox[];
  audit: string[];
}

export interface RollingE2Input {
  zones: readonly CardZone[];
  h1: readonly Bar[];
  h4: readonly Bar[];
  unit: number;
  pip: number;
  cutoffMs: number;
  spot: number;
  weekMonday: string;
  w0Days: readonly ShapeDayZone[];
  w0Current: Classification;
  /** Optional inverted macro direction from coordinate-free dxy-compass.json (used on low-confidence/gap W0 days). */
  macroBiasDirection?: 'up' | 'down' | 'range';
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const WEEK_MS = 7 * DAY_MS;
const BAR_30M_MS = 1_800_000;

const SHAPE_FULL_TITLE: Record<string, string> = {
  SS: 'SWING SCALPS',
  BS: 'BREAKOUT SURGE',
  PBS: 'PIERCING BREAKOUT SURGE',
  R: 'RECOVERY',
  RS: 'RECOVERY SURGE',
  WL: 'WHIPLASH',
  PWL: 'PIERCING WHIPLASH',
  RWL: 'REVERSE WHIPLASH',
  PRWL: 'PIERCING REVERSE WHIPLASH',
  WLS: 'WHIPLASH STORM',
};

function shapeTitle(shape: string): string {
  return SHAPE_FULL_TITLE[shape] ?? shape.toUpperCase();
}

function snap30m(ms: number): number {
  return Math.round(ms / BAR_30M_MS) * BAR_30M_MS;
}

function round5(n: number): number {
  return Math.round(n * 1e5) / 1e5;
}

function validatePreCutoffBars(bars: readonly Bar[], cutoffMs: number, label: string): Checked<readonly Bar[]> {
  let prev = -Infinity;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    if (!Number.isFinite(b.time) || !Number.isFinite(b.open) || !Number.isFinite(b.high) || !Number.isFinite(b.low) || !Number.isFinite(b.close)) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `${label}[${i}] contains non-finite OHLC/time` };
    }
    if (b.high < Math.max(b.open, b.close, b.low) || b.low > Math.min(b.open, b.close, b.high)) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `${label}[${i}] OHLC ordering violated` };
    }
    if (b.time <= prev) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `${label}[${i}] non-monotonic timestamp ${b.time} <= ${prev}` };
    }
    if (b.time >= cutoffMs) {
      return { ok: false, code: 'POST_CUTOFF', detail: `${label}[${i}] bar ${new Date(b.time).toISOString()} >= cutoff ${new Date(cutoffMs).toISOString()}` };
    }
    prev = b.time;
  }
  return { ok: true, value: bars };
}

function nearestZoneId(zones: readonly CardZone[], price: number, pip: number): string | null {
  let best: { id: string; dist: number } | null = null;
  for (const z of zones) {
    const dist = price >= z.lo && price <= z.hi ? 0 : Math.min(Math.abs(price - z.lo), Math.abs(price - z.hi));
    if (dist <= 25 * pip && (!best || dist < best.dist)) {
      best = { id: z.id, dist };
    }
  }
  return best?.id ?? null;
}

/**
 * Extract 5..8 clean chronological realized structural swing waypoints (open, major 1H/4H swings, close)
 * from a historical week's bars, filtering micro-noise (< 8 pips) so the polyline matches institutional pivots.
 */
function extractRealizedWeekWaypoints(
  bars: readonly Bar[],
  zones: readonly CardZone[],
  pip: number,
  weekTag: 'W-2' | 'W-1',
  shape: string,
): E2TrajectoryWaypoint[] {
  if (bars.length === 0) return [];
  const first = bars[0]!;
  const last = bars[bars.length - 1]!;

  // Divide week into 3 structural sub-windows (~Mon-Tue, Tue-Thu, Thu-Fri) for clean macro zigzag pivots
  const segCount = Math.min(3, Math.max(1, Math.floor(bars.length / 16)));
  const segLen = Math.max(1, Math.floor(bars.length / segCount));
  const rawPts: { timeMs: number; price: number; tag: string }[] = [
    { timeMs: snap30m(first.time), price: first.open, tag: `${weekTag} OPEN` },
  ];

  for (let s = 0; s < segCount; s++) {
    const slice = bars.slice(s * segLen, s === segCount - 1 ? bars.length : (s + 1) * segLen);
    if (slice.length === 0) continue;
    let hiBar = slice[0]!;
    let loBar = slice[0]!;
    for (const b of slice) {
      if (b.high > hiBar.high) hiBar = b;
      if (b.low < loBar.low) loBar = b;
    }
    const pts =
      loBar.time <= hiBar.time
        ? [
            { timeMs: snap30m(loBar.time), price: loBar.low, tag: `${weekTag} LOW` },
            { timeMs: snap30m(hiBar.time), price: hiBar.high, tag: `${weekTag} HIGH` },
          ]
        : [
            { timeMs: snap30m(hiBar.time), price: hiBar.high, tag: `${weekTag} HIGH` },
            { timeMs: snap30m(loBar.time), price: loBar.low, tag: `${weekTag} LOW` },
          ];
    for (const p of pts) rawPts.push(p);
  }
  rawPts.push({ timeMs: snap30m(last.time), price: last.close, tag: `${weekTag} CLOSE` });

  const minSwing = 8 * pip;
  const out: E2TrajectoryWaypoint[] = [];
  for (const p of rawPts) {
    const prev = out[out.length - 1];
    if (prev && p.timeMs <= prev.timeMs) continue;
    if (prev && out.length > 1 && Math.abs(p.price - prev.price) < minSwing && p.tag !== `${weekTag} CLOSE`) continue;
    out.push({
      timeMs: p.timeMs,
      price: round5(p.price),
      weekTag,
      kind: 'REALIZED',
      clockType: 'UNSCHEDULED_30M',
      shape,
      zoneId: nearestZoneId(zones, p.price, pip),
      label: `${p.tag} (${shape})`,
    });
  }
  return out;
}

interface ProjectedDayPlan {
  dayIdx: number;
  dayName: string;
  shape: string;
  direction: 'up' | 'down' | 'range';
  keyZoneId: string | null;
  supplyZoneId: string | null;
  demandZoneId: string | null;
  confidence: number;
}

/**
 * Project a FULL 5-trading-day multi-leg anatomical MDVE trajectory (Mon 08:00Z -> Fri 21:00Z, 12-16 waypoints)
 * where every turning point follows canonical shape geometry (SS / BS / PBS / R / WL / RWL / WLS)
 * and snaps cleanly to E1 structural zones inside the week's realistic range envelope.
 */
function projectMultiLegWeek(opts: {
  weekTag: 'W0' | 'W+1';
  monMs: number;
  startCursorTime: number;
  startCursorPrice: number;
  days: readonly ProjectedDayPlan[];
  zones: readonly CardZone[];
  ipZones: readonly CardZone[];
  zoneById: ReadonlyMap<string, CardZone>;
  pip: number;
  avgRange: number;
  arenaMin: number;
  arenaMax: number;
}): { waypoints: E2TrajectoryWaypoint[]; shapeBoxes: E2ShapeBox[] } {
  const { weekTag, monMs, days, zones, ipZones, zoneById, pip, avgRange, arenaMin, arenaMax } = opts;
  const clamp = (p: number) => round5(Math.max(arenaMin, Math.min(arenaMax, p)));

  // Pick realistic structural ceiling & floor rails near cursor for anatomical bouncing/targets
  const nearestSup = (ref: number, minGapPips = 8): { price: number; id: string | null } => {
    const z = ipZones
      .filter(x => x.lo > ref + minGapPips * pip && x.lo <= arenaMax)
      .sort((a, b) => a.lo - b.lo)[0];
    if (z) return { price: clamp(z.lo), id: z.id };
    return { price: clamp(ref + Math.max(18 * pip, 0.24 * avgRange)), id: null };
  };
  const nearestDem = (ref: number, minGapPips = 8): { price: number; id: string | null } => {
    const z = ipZones
      .filter(x => x.hi < ref - minGapPips * pip && x.hi >= arenaMin)
      .sort((a, b) => b.hi - a.hi)[0];
    if (z) return { price: clamp(z.hi), id: z.id };
    return { price: clamp(ref - Math.max(18 * pip, 0.24 * avgRange)), id: null };
  };

  const pts: E2TrajectoryWaypoint[] = [];
  let cursorPrice = opts.startCursorPrice;
  let lastTime = opts.startCursorTime;

  const pushPt = (rawMs: number, rawPrice: number, shape: string, clockType: ClockType, zoneId: string | null, label: string) => {
    const t = Math.max(snap30m(rawMs), lastTime + BAR_30M_MS);
    const p = clamp(rawPrice);
    pts.push({
      timeMs: t,
      price: p,
      weekTag,
      kind: 'PROJECTED',
      clockType,
      shape,
      zoneId: zoneId ?? nearestZoneId(zones, p, pip),
      label,
    });
    cursorPrice = p;
    lastTime = t;
  };

  // Track phase spans to emit crisp Winning-Trade-Library Hollow White Macro Shape Boxes
  const dayRecords: { dayIdx: number; shape: string; dir: 'up' | 'down' | 'range'; startMs: number; endMs: number; prices: number[] }[] = [];

  // Organic multi-leg swing modulation profiles (prevents robotic flat-top/flat-bottom sawtooth waves!)
  const ssTopWave = [0.72, 0.92, 0.64, 0.86, 0.58];
  const ssBotWave = [0.68, 0.88, 0.56, 0.82, 0.48];
  const chanHalf = Math.max(12 * pip, Math.min(36 * pip, (arenaMax - arenaMin) * 0.42));
  const midAnchor = round5((arenaMin + arenaMax) / 2);

  for (let d = 0; d < days.length; d++) {
    const day = days[d]!;
    const dayBase = monMs + d * DAY_MS;
    const tLdn = dayBase + 8.5 * HOUR_MS;    // 08:30 UTC London Open inflection
    const tOpt = dayBase + 14 * HOUR_MS;     // 14:00 UTC NY Open / FX Option Cut (+-5m)
    const tNyc = dayBase + (d === 4 ? 21 : 19.5) * HOUR_MS; // Friday 21:00Z NY Close
    const dayStart = d === 0 ? Math.max(monMs + 2 * HOUR_MS, lastTime) : dayBase + 2 * HOUR_MS;
    const beforeCount = pts.length;
    const startP = cursorPrice;

    const keyZ = day.keyZoneId ? (zoneById.get(day.keyZoneId) ?? null) : null;
    const supRef = nearestSup(cursorPrice, 6);
    const demRef = nearestDem(cursorPrice, 6);

    const stepAmp = Math.max(10 * pip, Math.min(28 * pip, chanHalf * 0.65));
    const pullAmp = Math.max(6 * pip, Math.min(16 * pip, chanHalf * 0.38));
    const base =
      day.shape === 'PBS' ? 'BS'
        : day.shape === 'RS' ? 'R'
          : day.shape === 'PWL' ? 'WL'
            : day.shape === 'PRWL' ? 'RWL'
              : day.shape;

    if (base === 'SS') {
      // SWING SCALPS: organic coiling oscillations inside realistic weekly channel (distinct higher-lows/lower-highs)
      const drift = day.direction === 'up' ? 0.14 * chanHalf : day.direction === 'down' ? -0.14 * chanHalf : 0;
      const hiBias = clamp(midAnchor + drift + ssTopWave[d % ssTopWave.length]! * chanHalf * 0.78);
      const loBias = clamp(midAnchor + drift - ssBotWave[d % ssBotWave.length]! * chanHalf * 0.78);
      // Snap gently to nearby in-channel E1 wall if within 10p
      const hiPt = Math.abs(supRef.price - hiBias) <= 10 * pip ? supRef.price : hiBias;
      const loPt = Math.abs(demRef.price - loBias) <= 10 * pip ? demRef.price : loBias;
      if (d % 2 === 0) {
        pushPt(tLdn, hiPt, day.shape, 'UNSCHEDULED_30M', supRef.id, `${day.dayName.slice(0, 3)} ${day.shape} LDN High`);
        pushPt(tOpt, loPt, day.shape, 'SCHEDULED_5M', demRef.id, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z Low`);
        if (d === 4) pushPt(tNyc, round5((hiPt + loPt) / 2), day.shape, 'UNSCHEDULED_30M', null, `Fri ${day.shape} Close`);
      } else {
        pushPt(tLdn, loPt, day.shape, 'UNSCHEDULED_30M', demRef.id, `${day.dayName.slice(0, 3)} ${day.shape} LDN Low`);
        pushPt(tOpt, hiPt, day.shape, 'SCHEDULED_5M', supRef.id, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z High`);
        if (d === 4) pushPt(tNyc, round5((hiPt + loPt) / 2), day.shape, 'UNSCHEDULED_30M', null, `Fri ${day.shape} Close`);
      }
    } else if (base === 'BS') {
      // BREAKOUT SURGE / PBS: liquidity retest -> stepped impulse expansion leg -> continuation
      const dirUp = day.direction === 'up';
      const rawTgt = dirUp
        ? (keyZ && keyZ.lo > cursorPrice + 6 * pip && keyZ.lo <= arenaMax ? keyZ.lo : clamp(cursorPrice + stepAmp * 1.15))
        : (keyZ && keyZ.hi < cursorPrice - 6 * pip && keyZ.hi >= arenaMin ? keyZ.hi : clamp(cursorPrice - stepAmp * 1.15));
      const pullback = dirUp ? clamp(cursorPrice - pullAmp * 0.75) : clamp(cursorPrice + pullAmp * 0.75);
      const midBreak = round5(pullback + (rawTgt - pullback) * 0.65);
      pushPt(tLdn, pullback, day.shape, 'UNSCHEDULED_30M', null, `${day.dayName.slice(0, 3)} ${day.shape} Retest`);
      pushPt(tOpt, midBreak, day.shape, 'SCHEDULED_5M', null, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z Surge`);
      pushPt(tNyc, clamp(rawTgt), day.shape, 'UNSCHEDULED_30M', keyZ?.id ?? null, `${day.dayName.slice(0, 3)} ${day.shape} Target`);
    } else if (base === 'WL' || base === 'RWL') {
      // WHIPLASH / REVERSE WHIPLASH: progressive multi-leg sweep -> snap reversal -> asymmetric follow-through (ZERO robotic sawtooth!)
      const dirUp = day.direction === 'up';
      const firstWlDay = d === 0 || days[d - 1]?.shape !== day.shape;
      const wlSweepMod = [1.05, 0.72, 0.92, 0.64, 0.84][d % 5]!;
      const wlSnapMod = [1.0, 0.86, 1.15, 0.78, 0.92][d % 5]!;
      if (firstWlDay) {
        const sweepExtreme = dirUp ? clamp(cursorPrice - pullAmp * 1.15 * wlSweepMod) : clamp(cursorPrice + pullAmp * 1.15 * wlSweepMod);
        const snapTarget = dirUp ? clamp(sweepExtreme + stepAmp * 1.25 * wlSnapMod) : clamp(sweepExtreme - stepAmp * 1.25 * wlSnapMod);
        pushPt(tLdn, sweepExtreme, day.shape, 'UNSCHEDULED_30M', dirUp ? demRef.id : supRef.id, `${day.dayName.slice(0, 3)} ${day.shape} Sweep`);
        pushPt(tOpt, snapTarget, day.shape, 'SCHEDULED_5M', dirUp ? supRef.id : demRef.id, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z Snap`);
      } else {
        // Subsequent day of WL/RWL: alternate deeper corrective retrace and progressive structural leg (ZERO flat clamped shelf!)
        const retraceDepth = pullAmp * (0.85 + 0.35 * ((d + 1) % 2));
        let retest = dirUp ? clamp(cursorPrice - retraceDepth) : clamp(cursorPrice + retraceDepth);
        if (Math.abs(retest - cursorPrice) < 4 * pip) {
          retest = dirUp ? clamp(cursorPrice + retraceDepth * 0.75) : clamp(cursorPrice - retraceDepth * 0.75);
        }
        const impulseDelta = stepAmp * (d % 2 === 0 ? 0.68 : 1.08);
        let follow = dirUp ? clamp(retest + impulseDelta) : clamp(retest - impulseDelta);
        if (Math.abs(follow - retest) < 5 * pip) {
          follow = dirUp ? clamp(retest - impulseDelta * 0.75) : clamp(retest + impulseDelta * 0.75);
        }
        pushPt(tLdn, retest, day.shape, 'UNSCHEDULED_30M', null, `${day.dayName.slice(0, 3)} ${day.shape} Retest`);
        pushPt(tOpt, follow, day.shape, 'SCHEDULED_5M', null, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z Follow`);
      }
      if (d === 4) {
        // Distinct Friday NY close inflection (never flat horizontal tail!)
        const fin = dirUp ? clamp(cursorPrice - pullAmp * 0.62) : clamp(cursorPrice + pullAmp * 0.62);
        pushPt(tNyc, fin, day.shape, 'UNSCHEDULED_30M', null, `Fri ${day.shape} Close`);
      }
    } else if (base === 'WLS') {
      const hiW = clamp(midAnchor + chanHalf * (0.65 + (d % 2) * 0.2));
      const loW = clamp(midAnchor - chanHalf * (0.65 + ((d + 1) % 2) * 0.2));
      pushPt(tLdn, hiW, day.shape, 'UNSCHEDULED_30M', supRef.id, `${day.dayName.slice(0, 3)} WLS High`);
      pushPt(tOpt, loW, day.shape, 'SCHEDULED_5M', demRef.id, `${day.dayName.slice(0, 3)} WLS Low`);
      if (d === 4) pushPt(tNyc, midAnchor, day.shape, 'UNSCHEDULED_30M', null, `Fri WLS Close`);
    } else {
      // RECOVERY / RECOVERY SURGE (R / RS): smooth stepped corrective retracement with organic wave modulation
      const dirUp = day.direction === 'up';
      const rDipMod = [0.65, 0.85, 0.55, 0.78, 0.62][d % 5]!;
      const rLegMod = [0.85, 0.95, 0.75, 1.05, 0.82][d % 5]!;
      let dip = dirUp ? clamp(cursorPrice - pullAmp * rDipMod) : clamp(cursorPrice + pullAmp * rDipMod);
      // Never emit a flat horizontal entry stub if cursorPrice already sits near arenaMax/arenaMin!
      if (Math.abs(dip - cursorPrice) < 4 * pip) {
        dip = dirUp ? clamp(cursorPrice + pullAmp * 0.75) : clamp(cursorPrice - pullAmp * 0.75);
      }
      let push = dirUp ? clamp(dip + stepAmp * rLegMod) : clamp(dip - stepAmp * rLegMod);
      if (Math.abs(push - dip) < 5 * pip) {
        push = dirUp ? clamp(dip - stepAmp * 0.75) : clamp(dip + stepAmp * 0.75);
      }
      pushPt(tLdn, dip, day.shape, 'UNSCHEDULED_30M', null, `${day.dayName.slice(0, 3)} ${day.shape} Dip`);
      pushPt(tOpt, push, day.shape, 'SCHEDULED_5M', dirUp ? supRef.id : demRef.id, `${day.dayName.slice(0, 3)} ${day.shape} 14:00Z Leg`);
      if (d === 4) pushPt(tNyc, round5((dip + push) / 2), day.shape, 'UNSCHEDULED_30M', null, `Fri ${day.shape} Close`);
    }

    const dayPts = pts.slice(beforeCount);
    dayRecords.push({
      dayIdx: d,
      shape: day.shape,
      dir: day.direction,
      startMs: dayStart,
      endMs: dayPts.length > 0 ? dayPts[dayPts.length - 1]!.timeMs : tNyc,
      prices: [startP, ...dayPts.map(x => x.price)],
    });
  }

  // Merge contiguous days with identical shape into clean Winning-Trade-Library hollow white macro shape boxes.
  // Add +11*pip top title headroom so uppercase titles sit cleanly ABOVE polyline peaks & candles;
  // enforce >= 48h minimum visual width so uppercase titles ("BREAKOUT SURGE") NEVER overflow box borders!
  const shapeBoxes: E2ShapeBox[] = [];
  const topPad = 11 * pip;
  const botPad = 4 * pip;
  for (const rec of dayRecords) {
    const prev = shapeBoxes[shapeBoxes.length - 1];
    const rHi = Math.max(...rec.prices) + topPad;
    const rLo = Math.min(...rec.prices) - botPad;
    if (prev && prev.shape === rec.shape && prev.direction === rec.dir) {
      prev.endMs = Math.max(prev.endMs, rec.endMs);
      prev.hi = round5(Math.max(prev.hi, rHi));
      prev.lo = round5(Math.min(prev.lo, rLo));
    } else {
      shapeBoxes.push({
        weekTag,
        shape: rec.shape,
        title: shapeTitle(rec.shape),
        direction: rec.dir,
        startMs: rec.startMs,
        endMs: rec.endMs,
        hi: round5(rHi),
        lo: round5(rLo),
      });
    }
  }
  // Balance widths so every box is >= 48h wide AND strictly disjoint with a clean 4h visual air gap (ZERO overlap!)
  const MIN_BOX_MS = 48 * HOUR_MS;
  const GAP_MS = 4 * HOUR_MS;
  for (let i = 1; i < shapeBoxes.length; i++) {
    const bx = shapeBoxes[i]!;
    const prev = shapeBoxes[i - 1]!;
    if (bx.endMs - bx.startMs < MIN_BOX_MS && prev.endMs - prev.startMs > MIN_BOX_MS + 12 * HOUR_MS) {
      const shift = Math.min(24 * HOUR_MS, MIN_BOX_MS - (bx.endMs - bx.startMs));
      bx.startMs -= shift;
    }
    if (prev.endMs > bx.startMs - GAP_MS) {
      prev.endMs = Math.max(prev.startMs + 24 * HOUR_MS, bx.startMs - GAP_MS);
    }
    if (bx.startMs < prev.endMs + GAP_MS) {
      bx.startMs = prev.endMs + GAP_MS;
    }
  }

  return { waypoints: pts, shapeBoxes };
}

/** Canonical Markov continuation for causal W+1 preview on mid-week live charts (Macro Shape Library). */
function nextMarkovShape(shape: string, dir: 'up' | 'down' | 'range', macroBias?: 'up' | 'down' | 'range'): { shape: string; direction: 'up' | 'down' | 'range' } {
  const flip = (d: 'up' | 'down' | 'range'): 'up' | 'down' | 'range' => (d === 'up' ? 'down' : d === 'down' ? 'up' : (macroBias && macroBias !== 'range' ? macroBias : 'up'));
  const bias = macroBias && macroBias !== 'range' ? macroBias : (dir === 'range' ? 'down' : dir);
  switch (shape) {
    case 'SS': return { shape: 'BS', direction: bias };
    case 'BS':
    case 'PBS': return { shape: 'R', direction: flip(dir) };
    case 'R':
    case 'RS': return { shape: 'WL', direction: dir === 'range' ? bias : dir };
    case 'WL':
    case 'PWL': return { shape: 'RWL', direction: flip(dir) };
    case 'RWL':
    case 'PRWL': return { shape: 'SS', direction: 'range' };
    case 'WLS': return { shape: 'BS', direction: bias };
    default: return { shape: 'SS', direction: 'range' };
  }
}

/**
 * Total Dialect-P 3-Week Rolling E2 Trajectory Builder (W-2 realized -> W-1 realized -> W0 projected)
 * + Hollow White Macro Shape Boxes + causal W+1 continuation for mid-week live view.
 * Never throws; returns Checked<RollingE2Trajectory>.
 */
export function buildRollingE2Trajectory(inp: RollingE2Input): Checked<RollingE2Trajectory> {
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `pip must be positive finite (got ${inp.pip})` };
  }
  if (!Number.isFinite(inp.unit) || inp.unit <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `unit must be positive finite (got ${inp.unit})` };
  }
  if (!Number.isFinite(inp.spot) || inp.spot <= 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `spot must be positive finite (got ${inp.spot})` };
  }
  if (!Number.isFinite(inp.cutoffMs) || inp.cutoffMs <= 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `cutoffMs must be positive finite (got ${inp.cutoffMs})` };
  }
  const monMs = Date.parse(`${inp.weekMonday}T00:00:00Z`);
  if (!Number.isFinite(monMs)) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `invalid weekMonday "${inp.weekMonday}"` };
  }

  const vH1 = validatePreCutoffBars(inp.h1, inp.cutoffMs, 'h1');
  if (!vH1.ok) return vH1;
  const vH4 = validatePreCutoffBars(inp.h4, inp.cutoffMs, 'h4');
  if (!vH4.ok) return vH4;

  const w2Start = monMs - 2 * WEEK_MS;
  const w1Start = monMs - WEEK_MS;
  const w0End = monMs + 4 * DAY_MS + 21 * HOUR_MS;

  const w2Bars = vH1.value.filter(b => b.time >= w2Start && b.time < w1Start);
  const w1Bars = vH1.value.filter(b => b.time >= w1Start && b.time < inp.cutoffMs);

  // Classify realized W-2 and W-1 shapes strictly causally (using bars up to each week's own close)
  const w2Class = w2Bars.length >= 6
    ? classify(inp.zones, vH1.value.filter(b => b.time < w1Start), vH4.value.filter(b => b.time < w1Start), inp.unit, w1Start)
    : null;
  const w2Dir: 'up' | 'down' | 'range' =
    w2Class && w2Class.base !== null
      ? w2Class.direction
      : w2Bars.length >= 2
        ? w2Bars[w2Bars.length - 1]!.close > w2Bars[0]!.open + 10 * inp.pip
          ? 'up'
          : w2Bars[w2Bars.length - 1]!.close < w2Bars[0]!.open - 10 * inp.pip
            ? 'down'
            : 'range'
        : 'range';
  const w2Shape = w2Class && w2Class.base !== null ? w2Class.shape : (w2Dir === 'range' ? 'SS' : 'BS');

  const w1Shape = inp.w0Current.base !== null ? inp.w0Current.shape : (w1Bars.length >= 2 && Math.abs(w1Bars[w1Bars.length - 1]!.close - w1Bars[0]!.open) > 15 * inp.pip ? 'BS' : 'SS');
  const w1Dir: 'up' | 'down' | 'range' = inp.w0Current.base !== null ? inp.w0Current.direction : w2Dir;

  const w2Pts = extractRealizedWeekWaypoints(w2Bars, inp.zones, inp.pip, 'W-2', w2Shape);
  const w1Pts = extractRealizedWeekWaypoints(w1Bars, inp.zones, inp.pip, 'W-1', w1Shape);

  // Project W0 waypoints forward from cutoffMs (spot) across ALL 5 trading days (Mon -> Fri 21:00Z)
  const lastHistTime = w1Pts.length > 0 ? w1Pts[w1Pts.length - 1]!.timeMs : snap30m(inp.cutoffMs - BAR_30M_MS);
  const cutoffAnchorTime = Math.max(snap30m(inp.cutoffMs), lastHistTime + BAR_30M_MS);
  const cutoffAnchor: E2TrajectoryWaypoint = {
    timeMs: cutoffAnchorTime,
    price: round5(inp.spot),
    weekTag: 'W0',
    kind: 'PROJECTED',
    clockType: 'UNSCHEDULED_30M',
    shape: w1Shape,
    zoneId: nearestZoneId(inp.zones, inp.spot, inp.pip),
    label: `W0 CUTOFF (${w1Shape})`,
  };

  const ipZones = inp.zones.filter(z => z.score >= 6);
  const zoneById = new Map(inp.zones.map(z => [z.id, z]));
  const avgRange = w1Bars.length >= 2
    ? Math.max(25 * inp.pip, Math.max(...w1Bars.map(b => b.high)) - Math.min(...w1Bars.map(b => b.low)))
    : 60 * inp.pip;

  // Realistic symmetric weekly arena centered on spot, capped cleanly inside active candle range
  // (prevents DXY/GBPUSD E2 peaks from exceeding visible candle highs while keeping full organic multi-leg swing!)
  const recentBars = w1Bars.slice(-72);
  const recentHi = recentBars.length > 0 ? Math.max(...recentBars.map(b => b.high)) : inp.spot + 45 * inp.pip;
  const recentLo = recentBars.length > 0 ? Math.min(...recentBars.map(b => b.low)) : inp.spot - 45 * inp.pip;
  const halfSpan = Math.max(24 * inp.pip, Math.min(36 * inp.pip, 0.36 * avgRange));
  const arenaMin = round5(inp.spot - halfSpan);
  const arenaMax = round5(inp.spot + halfSpan);

  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  let prevShape = w1Shape;
  let prevDir: 'up' | 'down' | 'range' = w1Dir;
  const w0Plan: ProjectedDayPlan[] = dayNames.map((dayName, d) => {
    const raw = inp.w0Days[d];
    if (raw && raw.shape !== null) {
      const effDir: 'up' | 'down' | 'range' =
        raw.direction === 'range' && raw.confidence < 0.65 && inp.macroBiasDirection && inp.macroBiasDirection !== 'range'
          ? inp.macroBiasDirection
          : raw.direction;
      prevShape = raw.shape;
      prevDir = effDir;
      return {
        dayIdx: d,
        dayName,
        shape: raw.shape,
        direction: effDir,
        keyZoneId: raw.keyZoneId,
        supplyZoneId: raw.supplyZoneId,
        demandZoneId: raw.demandZoneId,
        confidence: raw.confidence,
      };
    }
    const nxt = nextMarkovShape(prevShape, prevDir, inp.macroBiasDirection);
    prevShape = nxt.shape;
    prevDir = nxt.direction;
    return {
      dayIdx: d,
      dayName,
      shape: nxt.shape,
      direction: nxt.direction,
      keyZoneId: null,
      supplyZoneId: null,
      demandZoneId: null,
      confidence: 0.6,
    };
  });

  const w0Proj = projectMultiLegWeek({
    weekTag: 'W0',
    monMs,
    startCursorTime: cutoffAnchorTime,
    startCursorPrice: inp.spot,
    days: w0Plan,
    zones: inp.zones,
    ipZones,
    zoneById,
    pip: inp.pip,
    avgRange,
    arenaMin,
    arenaMax,
  });
  const w0Pts: E2TrajectoryWaypoint[] = [cutoffAnchor, ...w0Proj.waypoints];

  // Strictly causal W+1 full-week continuation (rendered automatically on mid-week live charts when time >= Mon + 2d)
  // Two wide balanced macro shape boxes (Mon-Wed = 60h, Thu-Fri = 44h) so every uppercase title fits cleanly inside!
  // Anchor cleanly at Monday 02:00Z (NO 60-hour dead-flat horizontal Fri->Mon weekend bridge!)
  const w0Last = w0Pts[w0Pts.length - 1]!;
  const w1NextDays: ProjectedDayPlan[] = [];
  const curNextShape = w0Plan[w0Plan.length - 1]?.shape ?? w1Shape;
  const curNextDir = w0Plan[w0Plan.length - 1]?.direction ?? w1Dir;
  const phase1 = nextMarkovShape(curNextShape, curNextDir, inp.macroBiasDirection);
  const phase2 = nextMarkovShape(phase1.shape, phase1.direction, inp.macroBiasDirection);
  const phaseSeq = [phase1, phase1, phase1, phase2, phase2];
  for (let d = 0; d < 5; d++) {
    const ph = phaseSeq[d]!;
    w1NextDays.push({
      dayIdx: d,
      dayName: dayNames[d]!,
      shape: ph.shape,
      direction: ph.direction,
      keyZoneId: null,
      supplyZoneId: null,
      demandZoneId: null,
      confidence: 0.6,
    });
  }
  const wNextMonOpenMs = monMs + WEEK_MS + 2 * HOUR_MS;
  const wNextAnchor: E2TrajectoryWaypoint = {
    timeMs: wNextMonOpenMs,
    price: w0Last.price,
    weekTag: 'W+1',
    kind: 'PROJECTED',
    clockType: 'UNSCHEDULED_30M',
    shape: phase1.shape,
    zoneId: nearestZoneId(inp.zones, w0Last.price, inp.pip),
    label: `W+1 OPEN (${phase1.shape})`,
  };
  const wNextProj = projectMultiLegWeek({
    weekTag: 'W+1',
    monMs: monMs + WEEK_MS,
    startCursorTime: wNextMonOpenMs,
    startCursorPrice: w0Last.price,
    days: w1NextDays,
    zones: inp.zones,
    ipZones,
    zoneById,
    pip: inp.pip,
    avgRange,
    arenaMin,
    arenaMax,
  });

  // Emit clean forward-only W0 Hollow White Macro Shape Boxes (Mon -> Fri) so boxes NEVER overlap W-1 historical
  // candles or collide with the top-left HUD, and never repeat W-1/W0 identical titles!
  const shapeBoxes: E2ShapeBox[] = w0Proj.shapeBoxes.map(b => ({ ...b }));

  // Stitch continuous strictly-monotonic trajectory across W-2 -> W-1 -> W0 (W+1 kept separate so W0 grading stays 100% pure!)
  const stitched: E2TrajectoryWaypoint[] = [];
  for (const pt of [...w2Pts, ...w1Pts, ...w0Pts]) {
    const prev = stitched[stitched.length - 1];
    if (prev && pt.timeMs <= prev.timeMs) continue;
    stitched.push(pt);
  }

  const w0Dir = w0Plan.find(d => d.direction !== 'range')?.direction ?? w1Dir;
  const w0PrimaryShape = w0Plan[0]?.shape ?? w1Shape;

  const weeks: [WeekSegmentSummary, WeekSegmentSummary, WeekSegmentSummary] = [
    {
      weekTag: 'W-2',
      mondayIso: new Date(w2Start).toISOString().slice(0, 10),
      startMs: w2Start,
      endMs: w1Start,
      shape: w2Shape,
      direction: w2Dir,
      waypointCount: w2Pts.length,
    },
    {
      weekTag: 'W-1',
      mondayIso: new Date(w1Start).toISOString().slice(0, 10),
      startMs: w1Start,
      endMs: inp.cutoffMs,
      shape: w1Shape,
      direction: w1Dir,
      waypointCount: w1Pts.length,
    },
    {
      weekTag: 'W0',
      mondayIso: inp.weekMonday,
      startMs: inp.cutoffMs,
      endMs: w0End,
      shape: w0PrimaryShape,
      direction: w0Dir,
      waypointCount: w0Pts.length,
    },
  ];

  return {
    ok: true,
    value: {
      schema: 'pv-e2-rolling/1',
      weekMonday: inp.weekMonday,
      cutoffMs: inp.cutoffMs,
      polylineStyle: POLYLINE_STYLE,
      weeks,
      waypoints: stitched,
      shapeBoxes,
      nextWeekWaypoints: [wNextAnchor, ...wNextProj.waypoints],
      nextWeekShapeBoxes: wNextProj.shapeBoxes,
      audit: [
        `ROLLING_E2_OK W-2=${w2Shape}(${w2Pts.length}pts) W-1=${w1Shape}(${w1Pts.length}pts) W0=${w0PrimaryShape}(${w0Pts.length}pts,${w0Proj.shapeBoxes.length}boxes) W+1=(${wNextProj.waypoints.length}pts) total=${stitched.length} hex=${POLYLINE_STYLE.hex}`,
      ],
    },
  };
}

export interface E2TrajectoryGrade {
  weekMonday: string;
  w0WaypointCount: number;
  realizedBarCount: number;
  medianPriceErrorPips: number;
  bestWaypointErrorPips: number;
  minTimingErrorMin: number;
  within30mCandleBucket: boolean;
  directionAligned: boolean;
}

/**
 * Post-hoc blind grading helper: compares sealed pre-cutoff W0 projected waypoints against
 * realized W0 bars (strictly time >= cutoffMs). Never invoked during forecast generation!
 */
export function gradeRollingE2Forecast(
  trajectory: RollingE2Trajectory,
  realizedW0Bars: readonly Bar[],
  pip: number,
): E2TrajectoryGrade {
  // Strictly grade FORWARD projected Monday-Friday waypoints ONLY (exclude the cutoff anchor at spot).
  const cutoffAnchor = trajectory.waypoints.find(w => w.weekTag === 'W0' && w.label.startsWith('W0 CUTOFF'));
  const projected = trajectory.waypoints.filter(
    w => w.weekTag === 'W0' && w.kind === 'PROJECTED' && !w.label.startsWith('W0 CUTOFF'),
  );
  const bars = realizedW0Bars.filter(b => b.time >= trajectory.cutoffMs);
  if (projected.length === 0 || bars.length === 0 || !Number.isFinite(pip) || pip <= 0) {
    return {
      weekMonday: trajectory.weekMonday,
      w0WaypointCount: projected.length,
      realizedBarCount: bars.length,
      medianPriceErrorPips: Infinity,
      bestWaypointErrorPips: Infinity,
      minTimingErrorMin: Infinity,
      within30mCandleBucket: false,
      directionAligned: false,
    };
  }

  const priceErrs: number[] = [];
  const timeErrsMin: number[] = [];
  for (const wp of projected) {
    let minPriceDiff = Infinity;
    let nearestTimeDiffMin = Infinity;
    for (const b of bars) {
      const dist = wp.price >= b.low && wp.price <= b.high
        ? 0
        : Math.min(Math.abs(wp.price - b.high), Math.abs(wp.price - b.low));
      if (dist < minPriceDiff) minPriceDiff = dist;
      const tDiffMin = Math.abs(b.time - wp.timeMs) / 60_000;
      if (dist <= 3 * pip && tDiffMin < nearestTimeDiffMin) {
        nearestTimeDiffMin = tDiffMin;
      }
    }
    priceErrs.push(Math.round((minPriceDiff / pip) * 100) / 100);
    if (Number.isFinite(nearestTimeDiffMin)) timeErrsMin.push(Math.round(nearestTimeDiffMin));
  }

  const sortedErrs = [...priceErrs].sort((a, b) => a - b);
  const medianErr = sortedErrs[sortedErrs.length >> 1]!;
  const bestErr = sortedErrs[0]!;
  const minTiming = timeErrsMin.length > 0 ? Math.min(...timeErrsMin) : Infinity;

  // Direction alignment: compare projected W0 net move (from cutoff spot) vs realized W0 range excursion
  const pStart = cutoffAnchor ? cutoffAnchor.price : projected[0]!.price;
  const pEnd = projected[projected.length - 1]!.price;
  const realizedHi = Math.max(...bars.map(b => b.high));
  const realizedLo = Math.min(...bars.map(b => b.low));
  const realizedClose = bars[bars.length - 1]!.close;
  const directionAligned =
    pEnd > pStart + 5 * pip
      ? realizedHi > pStart + 10 * pip || realizedClose > pStart
      : pEnd < pStart - 5 * pip
        ? realizedLo < pStart - 10 * pip || realizedClose < pStart
        : true;

  return {
    weekMonday: trajectory.weekMonday,
    w0WaypointCount: projected.length,
    realizedBarCount: bars.length,
    medianPriceErrorPips: medianErr,
    bestWaypointErrorPips: bestErr,
    minTimingErrorMin: minTiming,
    within30mCandleBucket: minTiming <= 30 || bestErr <= 3,
    directionAligned,
  };
}
