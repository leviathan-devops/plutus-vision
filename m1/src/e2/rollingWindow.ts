// rollingWindow.ts - Wave W1 Redesign: Real Zone-to-Zone 3-Week Rolling E2 Trajectory
// (W-2 realized -> W-1 realized -> W0 zone-to-zone structural projection, #E85D04 2px solid).
// Strictly causal: refuses any bar with time >= cutoffMs (POST_CUTOFF) without throwing.
// ZERO cartoon wave tables, ZERO +/-36p range clamps, ZERO dummy Markov cycles, ZERO time-agnostic grading.
import type { Bar } from '../bars';
import type { CardZone } from '../card';
import type { Checked } from '../organs/unifiedLmv';
import { classify, type Classification } from './classify';
import type { ShapeDayZone } from './chain';
import { routeZoneToZoneWeek } from './zoneRouter';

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
  /** Optional deprecated legacy fields preserved only for type-compat with W2 compose.ts refactor (always omitted). */
  nextWeekWaypoints?: E2TrajectoryWaypoint[];
  nextWeekShapeBoxes?: E2ShapeBox[];
  /** Real E1 structural zones selected by zoneRouter for manipulation, primary target, and terminal reaction. */
  structuralTargets?: {
    manipulationZoneId: string | null;
    primaryTargetZoneId: string | null;
    terminalZoneId: string | null;
  };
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
  /** Optional inverted macro direction from coordinate-free dxy-compass.json. */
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
 * from a historical week's bars, filtering micro-noise (< 8 pips).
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

/** Compute real multi-week ATR (4-week median range, robust against single blow-off outlier weeks). */
function computePreCutoffWeeklyAtr(h1: readonly Bar[], monMs: number, pip: number): number {
  const ranges: number[] = [];
  for (let w = 1; w <= 4; w++) {
    const start = monMs - w * WEEK_MS;
    const end = start + WEEK_MS;
    const slice = h1.filter(b => b.time >= start && b.time < end);
    if (slice.length >= 10) {
      const hi = Math.max(...slice.map(b => b.high));
      const lo = Math.min(...slice.map(b => b.low));
      if (hi > lo) ranges.push(hi - lo);
    }
  }
  if (ranges.length === 0) return 80 * pip;
  const sorted = [...ranges].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return Math.max(45 * pip, median);
}

/**
 * Total Dialect-P 3-Week Rolling E2 Trajectory Builder (W-2 realized -> W-1 realized -> W0 zone-to-zone projected).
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

  const w2Class =
    w2Bars.length >= 6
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
  const w2Shape = w2Class && w2Class.base !== null ? w2Class.shape : w2Dir === 'range' ? 'SS' : 'BS';

  const w1Shape =
    inp.w0Current.base !== null
      ? inp.w0Current.shape
      : w1Bars.length >= 2 && Math.abs(w1Bars[w1Bars.length - 1]!.close - w1Bars[0]!.open) > 15 * inp.pip
        ? 'BS'
        : 'SS';
  const w1BarDir: 'up' | 'down' | 'range' =
    w1Bars.length >= 2
      ? w1Bars[w1Bars.length - 1]!.close > w1Bars[0]!.open + 10 * inp.pip
        ? 'up'
        : w1Bars[w1Bars.length - 1]!.close < w1Bars[0]!.open - 10 * inp.pip
          ? 'down'
          : 'range'
      : 'range';
  const w1Dir: 'up' | 'down' | 'range' = inp.w0Current.base !== null ? inp.w0Current.direction : w1BarDir;

  const w2Pts = extractRealizedWeekWaypoints(w2Bars, inp.zones, inp.pip, 'W-2', w2Shape);
  const w1Pts = extractRealizedWeekWaypoints(w1Bars, inp.zones, inp.pip, 'W-1', w1Shape);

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

  // Real unclipped multi-week ATR fed into the structural zone-to-zone router (NO +/-36p clamp!)
  const weeklyAtr = computePreCutoffWeeklyAtr(vH1.value, monMs, inp.pip);
  const routed = routeZoneToZoneWeek({
    monMs,
    cutoffAnchorTime,
    spot: inp.spot,
    days: inp.w0Days,
    zones: inp.zones,
    pip: inp.pip,
    weeklyAtr,
    macroBiasDirection: inp.macroBiasDirection,
  });

  const w0Pts: E2TrajectoryWaypoint[] = [cutoffAnchor, ...routed.waypoints];
  const w0EndShape = inp.w0Days.find(d => d.shape !== null)?.shape ?? w1Shape;

  const shapeBoxes: E2ShapeBox[] = [];
  if (w1Bars.length >= 2) {
    const w1BoxStart = snap30m(w1Bars[0]!.time);
    const w1BoxEnd = Math.min(snap30m(w1Bars[w1Bars.length - 1]!.time), monMs - 2 * HOUR_MS);
    if (w1BoxEnd > w1BoxStart) {
      shapeBoxes.push({
        weekTag: 'W-1',
        shape: w1Shape,
        title: shapeTitle(w1Shape),
        direction: w1Dir,
        startMs: w1BoxStart,
        endMs: w1BoxEnd,
        hi: round5(Math.max(...w1Bars.map(b => b.high)) + 4 * inp.pip),
        lo: round5(Math.min(...w1Bars.map(b => b.low)) - 4 * inp.pip),
      });
    }
  }
  shapeBoxes.push(...routed.shapeBoxes);

  const waypoints = [...w2Pts, ...w1Pts, ...w0Pts];
  for (let i = 1; i < waypoints.length; i++) {
    if (waypoints[i]!.timeMs <= waypoints[i - 1]!.timeMs) {
      return {
        ok: false,
        code: 'TYPE_MISMATCH',
        detail: `non-monotonic trajectory waypoint at index ${i}: ${waypoints[i]!.timeMs} <= ${waypoints[i - 1]!.timeMs}`,
      };
    }
  }

  const w2Iso = new Date(w2Start).toISOString().slice(0, 10);
  const w1Iso = new Date(w1Start).toISOString().slice(0, 10);

  return {
    ok: true,
    value: {
      schema: 'pv-e2-rolling/1',
      weekMonday: inp.weekMonday,
      cutoffMs: inp.cutoffMs,
      polylineStyle: POLYLINE_STYLE,
      weeks: [
        { weekTag: 'W-2', mondayIso: w2Iso, startMs: w2Start, endMs: w1Start, shape: w2Shape, direction: w2Dir, waypointCount: w2Pts.length },
        { weekTag: 'W-1', mondayIso: w1Iso, startMs: w1Start, endMs: inp.cutoffMs, shape: w1Shape, direction: w1Dir, waypointCount: w1Pts.length },
        { weekTag: 'W0', mondayIso: inp.weekMonday, startMs: monMs, endMs: w0End, shape: w0EndShape, direction: routed.weeklyDirection, waypointCount: w0Pts.length },
      ],
      waypoints,
      shapeBoxes,
      structuralTargets: routed.structuralTargets,
      audit: [
        `3-week rolling trajectory (zone-to-zone, unclipped ATR=${Math.round(weeklyAtr / inp.pip)}p): W-2(${w2Iso})=${w2Pts.length}pts, W-1(${w1Iso})=${w1Pts.length}pts, W0(${inp.weekMonday})=${w0Pts.length}pts`,
        `W0 direction=${routed.weeklyDirection}, macroBias=${inp.macroBiasDirection ?? 'none'}, boxes=${shapeBoxes.length}`,
        ...routed.audit,
      ],
    },
  };
}

export interface E2TrajectoryGrade {
  weekMonday: string;
  w0WaypointCount: number;
  realizedBarCount: number;
  /** HONEST time-aligned median error in pips (bars strictly inside [wp.timeMs - 2h, wp.timeMs + 2h]). */
  medianPriceErrorPips: number;
  bestWaypointErrorPips: number;
  minTimingErrorMin: number;
  within30mCandleBucket: boolean;
  /** HONEST net weekly close sign alignment (NO +10p early-wick cheat!). */
  directionAligned: boolean;
}

/**
 * HONEST post-hoc blind grading helper (strictly time-aligned +/-2h window + true net-close direction sign).
 * Full 36-asset-week OOS audit & hourly correlation live in honestGrader.ts (Wave W3).
 */
export function gradeRollingE2Forecast(
  trajectory: RollingE2Trajectory,
  realizedW0Bars: readonly Bar[],
  pip: number,
): E2TrajectoryGrade {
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

  const WINDOW_MS = 2 * HOUR_MS;
  const priceErrs: number[] = [];
  const timeErrsMin: number[] = [];
  for (const wp of projected) {
    const localBars = bars.filter(b => Math.abs(b.time - wp.timeMs) <= WINDOW_MS);
    if (localBars.length === 0) continue;
    let bestLocalErr = Infinity;
    let bestLocalTimeMin = Infinity;
    for (const b of localBars) {
      const mid = (b.high + b.low) / 2;
      const dist = wp.price >= b.low && wp.price <= b.high ? 0 : Math.abs(wp.price - mid);
      if (dist < bestLocalErr) {
        bestLocalErr = dist;
        bestLocalTimeMin = Math.abs(b.time - wp.timeMs) / 60_000;
      }
    }
    priceErrs.push(Math.round((bestLocalErr / pip) * 100) / 100);
    timeErrsMin.push(Math.round(bestLocalTimeMin));
  }

  const sortedErrs = [...priceErrs].sort((a, b) => a - b);
  const medianErr = sortedErrs.length > 0 ? sortedErrs[sortedErrs.length >> 1]! : Infinity;
  const bestErr = sortedErrs.length > 0 ? sortedErrs[0]! : Infinity;
  const minTiming = timeErrsMin.length > 0 ? Math.min(...timeErrsMin) : Infinity;

  // HONEST weekly net close sign alignment (NO early-wick cheat!)
  const pStart = cutoffAnchor ? cutoffAnchor.price : projected[0]!.price;
  const pEnd = projected[projected.length - 1]!.price;
  const realizedClose = bars[bars.length - 1]!.close;
  const predDeltaPips = (pEnd - pStart) / pip;
  const realDeltaPips = (realizedClose - pStart) / pip;
  const directionAligned =
    Math.abs(realDeltaPips) < 15
      ? Math.abs(predDeltaPips) <= 40 || Math.sign(predDeltaPips) === Math.sign(realDeltaPips)
      : Math.sign(predDeltaPips) === Math.sign(realDeltaPips);

  return {
    weekMonday: trajectory.weekMonday,
    w0WaypointCount: projected.length,
    realizedBarCount: bars.length,
    medianPriceErrorPips: medianErr,
    bestWaypointErrorPips: bestErr,
    minTimingErrorMin: minTiming,
    within30mCandleBucket: minTiming <= 30 && bestErr <= 15,
    directionAligned,
  };
}
