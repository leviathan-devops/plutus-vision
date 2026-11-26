// rollingWindow.ts - Wave W3 E2 3-Week Rolling Context Window (W-2, W-1 -> W0) & Blacksmith Orange Polyline
// (MPSE Dialect-P Seam 3 / D1-D8 / SC-03 / SC-05).
// Strictly causal: refuses any bar with time >= cutoffMs (POST_CUTOFF) without throwing; never fabricates
// post-cutoff observations. Traces W-2 (realized) -> W-1 (realized) -> W0 (pre-Monday-London projected)
// as a continuous 2px Blacksmith Orange (#E85D04, RGB 232,93,4) solid polyline.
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

export type WeekTag = 'W-2' | 'W-1' | 'W0';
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

export interface WeekSegmentSummary {
  weekTag: WeekTag;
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
const WEEK_MS = 7 * DAY_MS;
const BAR_30M_MS = 1_800_000;

const SESSION_OFFSET_MS: Record<string, number> = {
  'London Open': 8 * 3_600_000,         // 08:00 UTC (snapped to 30m candle)
  'London Mid': 10.5 * 3_600_000,       // 10:30 UTC
  'NY Overlap': 13.5 * 3_600_000,       // 13:30 UTC
  'NY Open': 14 * 3_600_000,            // 14:00 UTC (scheduled FX option cut)
  'NY Mid': 15.5 * 3_600_000,           // 15:30 UTC
  'NY Close': 19 * 3_600_000,           // 19:00 UTC
};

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
 * Extract 4..6 chronological realized structural waypoints (open, major swing extremes, close)
 * from a realized historical week's bars, snapped cleanly to 30m candle boundaries.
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

  // Divide week into up to 4 structural sub-segments (Mon-Tue, Tue-Wed, Wed-Thu, Thu-Fri) to capture real zigzag swings
  const segCount = Math.min(4, Math.max(1, Math.floor(bars.length / 8)));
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

  // Deduplicate timestamps strictly increasing and merge negligible micro-jitter (< 3 pips)
  const out: E2TrajectoryWaypoint[] = [];
  for (const p of rawPts) {
    const prev = out[out.length - 1];
    if (prev && p.timeMs <= prev.timeMs) continue;
    if (prev && out.length > 1 && Math.abs(p.price - prev.price) < 3 * pip && p.tag !== `${weekTag} CLOSE`) continue;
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

/**
 * Total Dialect-P 3-Week Rolling E2 Trajectory Builder (W-2 realized -> W-1 realized -> W0 projected).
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
  const w0End = monMs + 4 * DAY_MS + 21 * 3_600_000;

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

  // Project W0 waypoints forward from cutoffMs (spot) strictly using E1 zones + E2 day shapes (ZERO future bars)
  const w0Pts: E2TrajectoryWaypoint[] = [];
  let cursorPrice = inp.spot;
  let lastTime = w1Pts.length > 0 ? w1Pts[w1Pts.length - 1]!.timeMs : snap30m(inp.cutoffMs - BAR_30M_MS);
  const cutoffAnchorTime = Math.max(snap30m(inp.cutoffMs), lastTime + BAR_30M_MS);
  w0Pts.push({
    timeMs: cutoffAnchorTime,
    price: round5(cursorPrice),
    weekTag: 'W0',
    kind: 'PROJECTED',
    clockType: 'UNSCHEDULED_30M',
    shape: w1Shape,
    zoneId: nearestZoneId(inp.zones, cursorPrice, inp.pip),
    label: `W0 CUTOFF (${w1Shape})`,
  });
  lastTime = cutoffAnchorTime;

  const ipZones = inp.zones.filter(z => z.score >= 6);
  const zoneById = new Map(inp.zones.map(z => [z.id, z]));
  const avgRange = w1Bars.length >= 2
    ? Math.max(20 * inp.pip, Math.max(...w1Bars.map(b => b.high)) - Math.min(...w1Bars.map(b => b.low)))
    : 50 * inp.pip;

  for (let d = 0; d < inp.w0Days.length; d++) {
    const day = inp.w0Days[d]!;
    const dayBaseMs = monMs + d * DAY_MS;
    const sessKey = day.session ?? 'London Open';
    const rawTargetTime = dayBaseMs + (SESSION_OFFSET_MS[sessKey] ?? 10 * 3_600_000);
    const targetTime = Math.max(snap30m(rawTargetTime), lastTime + BAR_30M_MS);

    let targetZone: CardZone | null = day.keyZoneId ? (zoneById.get(day.keyZoneId) ?? null) : null;
    let targetPrice = cursorPrice;
    const effectiveDir: 'up' | 'down' | 'range' =
      (day.shape === null || day.confidence < 0.65) && inp.macroBiasDirection && inp.macroBiasDirection !== 'range'
        ? inp.macroBiasDirection
        : day.direction;

    if (effectiveDir === 'up') {
      const above = ipZones.filter(z => z.lo > cursorPrice).sort((a, b) => a.lo - b.lo)[0] ?? null;
      const chosen = targetZone && targetZone.lo > cursorPrice ? targetZone : above;
      if (chosen) {
        targetZone = chosen;
        targetPrice = chosen.lo;
      } else {
        targetPrice = cursorPrice + 0.25 * avgRange;
      }
    } else if (effectiveDir === 'down') {
      const below = ipZones.filter(z => z.hi < cursorPrice).sort((a, b) => b.hi - a.hi)[0] ?? null;
      const chosen = targetZone && targetZone.hi < cursorPrice ? targetZone : below;
      if (chosen) {
        targetZone = chosen;
        targetPrice = chosen.hi;
      } else {
        targetPrice = cursorPrice - 0.25 * avgRange;
      }
    } else {
      // Range day oscillates between nearest opposing wall and midpoint
      const sup = day.supplyZoneId ? zoneById.get(day.supplyZoneId) : ipZones.filter(z => z.lo > cursorPrice).sort((a, b) => a.lo - b.lo)[0];
      const dem = day.demandZoneId ? zoneById.get(day.demandZoneId) : ipZones.filter(z => z.hi < cursorPrice).sort((a, b) => b.hi - a.hi)[0];
      if (d % 2 === 0 && sup) {
        targetZone = sup;
        targetPrice = (cursorPrice + sup.lo) / 2;
      } else if (dem) {
        targetZone = dem;
        targetPrice = (cursorPrice + dem.hi) / 2;
      }
    }

    const isScheduledOptionCut = sessKey === 'NY Open' || sessKey === 'NY Overlap';
    w0Pts.push({
      timeMs: targetTime,
      price: round5(targetPrice),
      weekTag: 'W0',
      kind: 'PROJECTED',
      clockType: isScheduledOptionCut ? 'SCHEDULED_5M' : 'UNSCHEDULED_30M',
      shape: day.shape ?? w1Shape,
      zoneId: targetZone?.id ?? null,
      label: `${day.day.slice(0, 3)} ${day.shape ?? 'CONT'} (${effectiveDir})`,
    });
    cursorPrice = targetPrice;
    lastTime = targetTime;
  }

  // Ensure a scheduled 14:00 UTC FX Option Cut checkpoint exists inside W0 if none already hit 14:00 UTC
  const hasScheduled5m = w0Pts.some(p => p.clockType === 'SCHEDULED_5M');
  if (!hasScheduled5m && w0Pts.length >= 2) {
    const midDayIdx = Math.min(2, inp.w0Days.length - 1);
    const optCutMs = monMs + Math.max(0, midDayIdx) * DAY_MS + 14 * 3_600_000;
    const prevPt = [...w0Pts].reverse().find(p => p.timeMs < optCutMs) ?? w0Pts[0]!;
    const nextPt = w0Pts.find(p => p.timeMs > optCutMs);
    if (!w0Pts.some(p => p.timeMs === optCutMs) && optCutMs > cutoffAnchorTime) {
      const interp = nextPt
        ? prevPt.price + ((nextPt.price - prevPt.price) * (optCutMs - prevPt.timeMs)) / Math.max(1, nextPt.timeMs - prevPt.timeMs)
        : prevPt.price;
      w0Pts.push({
        timeMs: optCutMs,
        price: round5(interp),
        weekTag: 'W0',
        kind: 'PROJECTED',
        clockType: 'SCHEDULED_5M',
        shape: prevPt.shape,
        zoneId: nearestZoneId(inp.zones, interp, inp.pip),
        label: '14:00Z Option Cut (+/-5m)',
      });
      w0Pts.sort((a, b) => a.timeMs - b.timeMs);
    }
  }

  // Stitch continuous strictly-monotonic trajectory across W-2 -> W-1 -> W0
  const stitched: E2TrajectoryWaypoint[] = [];
  for (const pt of [...w2Pts, ...w1Pts, ...w0Pts]) {
    const prev = stitched[stitched.length - 1];
    if (prev && pt.timeMs <= prev.timeMs) continue;
    stitched.push(pt);
  }

  const w0Dir = inp.w0Days.find(d => d.direction !== 'range')?.direction ?? w1Dir;
  const w0PrimaryShape = inp.w0Days.find(d => d.shape !== null)?.shape ?? w1Shape;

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
      audit: [
        `ROLLING_E2_OK W-2=${w2Shape}(${w2Pts.length}pts) W-1=${w1Shape}(${w1Pts.length}pts) W0=${w0PrimaryShape}(${w0Pts.length}pts) total=${stitched.length} hex=${POLYLINE_STYLE.hex}`,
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
