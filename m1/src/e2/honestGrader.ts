// honestGrader.ts - Wave W3 Honest Walk-Forward Out-of-Sample Grader & Future-Leakage Shock Harness.
// ZERO shortcuts:
//   - Strict ±2h time-aligned waypoint error (NEVER scans 120h of the week for nearest bar)
//   - Hourly piecewise-linear interpolated Pearson r over realized post-cutoff 1H bars
//   - True net-close direction sign on moves >= 15p (NEVER counts a +10p early wick as aligned)
//   - Conservative 15m bar-by-bar E3 trade simulator (strictly post-cutoff, SL evaluated BEFORE TP on same bar)
//   - +500p post-cutoff BarSource shock wrapper for 0-byte future-leakage verification (ST-05)
import type { Bar, BarSource } from '../bars';
import { pipFor } from '../units';
import type { E2TrajectoryWaypoint, RollingE2Trajectory } from './rollingWindow';
import type { Setup } from '../e3/setup';

const HOUR_MS = 3_600_000;
const SYMBOL_TO_ASSET: Record<string, string> = {
  TVC_DXY: 'DXY',
  FX_EURUSD: 'EURUSD',
  FX_GBPUSD: 'GBPUSD',
  FX_USDJPY: 'USDJPY',
};

export interface E2HonestWeekGrade {
  w0WaypointCount: number;
  timeAlignedWindowHours: number;
  waypointErrorsPips: number[];
  meanWaypointMaePips: number | null;
  medianWaypointMaePips: number | null;
  worstWaypointErrorPips: number | null;
  hourlySamples: number;
  hourlyPearsonR: number | null;
  predNetPips: number;
  realNetPips: number;
  isDirectionalWeek: boolean;
  directionAligned: boolean | null;
}

export interface E3TradeLedgerRow {
  setupId: string;
  direction: 'LONG' | 'SHORT';
  quality: string;
  entry: number;
  sl: number;
  tp: number;
  slPips: number;
  primaryRrr: number;
  outcome: 'TP' | 'SL' | 'OPEN' | 'UNFILLED';
  rMultiple: number;
  fillTimeMs: number | null;
  exitTimeMs: number | null;
}

export interface E3ExecutionSummary {
  totalSetups: number;
  filled: number;
  unfilled: number;
  tp: number;
  sl: number;
  open: number;
  fillRatePct: number;
  winRateClosedPct: number | null;
  winRateFilledPct: number | null;
  totalR: number;
  expectancyPerFilledR: number | null;
  trades: E3TradeLedgerRow[];
}

export function medianOf(values: readonly number[]): number | null {
  const clean = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 1 ? clean[mid]! : (clean[mid - 1]! + clean[mid]!) / 2;
}

/** Piecewise-linear interpolation of the W0 predicted polyline at timestamp tMs. Returns null outside W0 span. */
export function interpolatePolylinePrice(w0Waypoints: readonly E2TrajectoryWaypoint[], tMs: number): number | null {
  if (w0Waypoints.length < 2) return null;
  const first = w0Waypoints[0]!;
  const last = w0Waypoints[w0Waypoints.length - 1]!;
  if (tMs < first.timeMs || tMs > last.timeMs) return null;
  for (let i = 0; i + 1 < w0Waypoints.length; i++) {
    const a = w0Waypoints[i]!;
    const b = w0Waypoints[i + 1]!;
    if (tMs >= a.timeMs && tMs <= b.timeMs) {
      const span = b.timeMs - a.timeMs;
      if (span <= 0) return a.price;
      const frac = (tMs - a.timeMs) / span;
      return a.price + (b.price - a.price) * frac;
    }
  }
  return last.price;
}

/** Sample Pearson correlation r between two equal-length finite series; returns null if < 6 samples or zero variance. */
export function computePearsonR(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length || xs.length < 6) return null;
  const n = xs.length;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) return null;
    sx += xs[i]!;
    sy += ys[i]!;
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    num += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  if (vx <= 1e-18 || vy <= 1e-18) return null;
  return num / Math.sqrt(vx * vy);
}

/**
 * Honest E2 forecast grader:
 *   - Compares each forward W0 waypoint strictly against realized 1H bars within ±2 hours (windowHours = 2).
 *   - Computes hourly Pearson r between piecewise-linear interpolated W0 forecast and realized 1H closes.
 *   - Grades net weekly direction sign ONLY when |realNetPips| >= 15p (true Fri-close minus cutoff-spot sign).
 */
export function gradeE2TimeAligned(
  rt: RollingE2Trajectory,
  realizedH1: readonly Bar[],
  pip: number,
  windowHours = 2,
): E2HonestWeekGrade {
  const allW0 = rt.waypoints.filter(w => w.weekTag === 'W0');
  const fwdW0 = allW0.filter(w => !w.label.startsWith('W0 CUTOFF'));
  const postBars = realizedH1.filter(b => b.time >= rt.cutoffMs);
  if (allW0.length < 2 || fwdW0.length === 0 || postBars.length < 2) {
    return {
      w0WaypointCount: fwdW0.length,
      timeAlignedWindowHours: windowHours,
      waypointErrorsPips: [],
      meanWaypointMaePips: null,
      medianWaypointMaePips: null,
      worstWaypointErrorPips: null,
      hourlySamples: 0,
      hourlyPearsonR: null,
      predNetPips: 0,
      realNetPips: 0,
      isDirectionalWeek: false,
      directionAligned: null,
    };
  }

  const windowMs = windowHours * HOUR_MS;
  const errors: number[] = [];
  for (const wp of fwdW0) {
    const near = postBars.filter(b => Math.abs(b.time - wp.timeMs) <= windowMs);
    if (near.length === 0) continue;
    let bestPips = Infinity;
    for (const b of near) {
      const dist = wp.price >= b.low && wp.price <= b.high
        ? 0
        : Math.min(Math.abs(b.high - wp.price), Math.abs(b.low - wp.price), Math.abs(b.close - wp.price));
      const p = dist / pip;
      if (p < bestPips) bestPips = p;
    }
    if (Number.isFinite(bestPips)) errors.push(Math.round(bestPips * 100) / 100);
  }

  // Hourly Pearson r across every realized post-cutoff bar inside the W0 forecast time span
  const predSeries: number[] = [];
  const realSeries: number[] = [];
  for (const b of postBars) {
    const predPx = interpolatePolylinePrice(allW0, b.time);
    if (predPx !== null && Number.isFinite(predPx)) {
      predSeries.push(predPx);
      realSeries.push(b.close);
    }
  }
  const rRaw = computePearsonR(predSeries, realSeries);
  const hourlyPearsonR = rRaw === null ? null : Math.round(rRaw * 1000) / 1000;

  const startSpot = allW0[0]!.price;
  const predEnd = allW0[allW0.length - 1]!.price;
  const realEnd = postBars[postBars.length - 1]!.close;
  const predNetPips = Math.round(((predEnd - startSpot) / pip) * 100) / 100;
  const realNetPips = Math.round(((realEnd - startSpot) / pip) * 100) / 100;
  const isDirectionalWeek = Math.abs(realNetPips) >= 15;
  const directionAligned = isDirectionalWeek ? Math.sign(predNetPips) === Math.sign(realNetPips) : null;

  const meanMae = errors.length > 0 ? Math.round((errors.reduce((s, e) => s + e, 0) / errors.length) * 100) / 100 : null;
  const medMae = medianOf(errors);
  const worstErr = errors.length > 0 ? Math.max(...errors) : null;

  return {
    w0WaypointCount: fwdW0.length,
    timeAlignedWindowHours: windowHours,
    waypointErrorsPips: errors,
    meanWaypointMaePips: meanMae,
    medianWaypointMaePips: medMae === null ? null : Math.round(medMae * 100) / 100,
    worstWaypointErrorPips: worstErr,
    hourlySamples: predSeries.length,
    hourlyPearsonR,
    predNetPips,
    realNetPips,
    isDirectionalWeek,
    directionAligned,
  };
}

/**
 * Conservative causal 15m bar-by-bar E3 trade simulator.
 *   - Executes ONLY on bars strictly `b.time >= cutoffMs`.
 *   - Limit fill occurs on first bar where `b.low <= entry <= b.high`.
 *   - Tie-break law: SL is ALWAYS evaluated BEFORE TP on the same bar (including the fill bar).
 *   - Trades still open at Friday close mark to market at the final bar's close.
 */
export function simulateE3Execution(
  setups: readonly Setup[],
  m15Bars: readonly Bar[],
  pip: number,
  cutoffMs: number,
  maxPerWeek = 2,
): E3ExecutionSummary {
  const postM15 = m15Bars.filter(b => b.time >= cutoffMs);
  const selected = setups.slice(0, maxPerWeek);
  const trades: E3TradeLedgerRow[] = [];

  for (const s of selected) {
    const slDist = Math.abs(s.entry - s.sl);
    const slPips = Math.round((slDist / pip) * 100) / 100;
    let filled = false;
    let fillTimeMs: number | null = null;
    let exitTimeMs: number | null = null;
    let outcome: E3TradeLedgerRow['outcome'] = 'UNFILLED';
    let rMultiple = 0;

    for (const b of postM15) {
      if (!filled) {
        if (b.low <= s.entry && b.high >= s.entry) {
          filled = true;
          fillTimeMs = b.time;
        } else {
          continue;
        }
      }
      const hitSl = s.direction === 'LONG' ? b.low <= s.sl : b.high >= s.sl;
      const hitTp = s.direction === 'LONG' ? b.high >= s.tp : b.low <= s.tp;
      // Conservative tie-break: SL checked STRICTLY BEFORE TP on the same bar
      if (hitSl) {
        outcome = 'SL';
        rMultiple = -1;
        exitTimeMs = b.time;
        break;
      }
      if (hitTp) {
        outcome = 'TP';
        rMultiple = s.primaryRrr;
        exitTimeMs = b.time;
        break;
      }
    }

    if (filled && outcome === 'UNFILLED' && postM15.length > 0) {
      const last = postM15[postM15.length - 1]!;
      const pnl = s.direction === 'LONG' ? last.close - s.entry : s.entry - last.close;
      rMultiple = slDist > 0 ? Math.round((pnl / slDist) * 100) / 100 : 0;
      outcome = 'OPEN';
      exitTimeMs = last.time;
    }

    trades.push({
      setupId: s.setupId,
      direction: s.direction,
      quality: s.quality,
      entry: s.entry,
      sl: s.sl,
      tp: s.tp,
      slPips,
      primaryRrr: s.primaryRrr,
      outcome,
      rMultiple: Math.round(rMultiple * 100) / 100,
      fillTimeMs,
      exitTimeMs,
    });
  }

  const filled = trades.filter(t => t.outcome !== 'UNFILLED');
  const tp = filled.filter(t => t.outcome === 'TP').length;
  const sl = filled.filter(t => t.outcome === 'SL').length;
  const open = filled.filter(t => t.outcome === 'OPEN').length;
  const totalR = Math.round(filled.reduce((s, t) => s + t.rMultiple, 0) * 100) / 100;
  const closed = tp + sl;

  return {
    totalSetups: trades.length,
    filled: filled.length,
    unfilled: trades.length - filled.length,
    tp,
    sl,
    open,
    fillRatePct: trades.length > 0 ? Math.round((100 * filled.length) / trades.length * 10) / 10 : 0,
    winRateClosedPct: closed > 0 ? Math.round((100 * tp) / closed * 10) / 10 : null,
    winRateFilledPct: filled.length > 0 ? Math.round((100 * tp) / filled.length * 10) / 10 : null,
    totalR,
    expectancyPerFilledR: filled.length > 0 ? Math.round((totalR / filled.length) * 100) / 100 : null,
    trades,
  };
}

/**
 * ST-05 Future-Leakage Kill-Test Wrapper:
 * Adds `+shockPips * pipFor(asset)` to OHLC of EVERY bar with `b.time >= shockFromMs`.
 * Any causal E1/E2/E3/compose pipeline MUST produce 0-byte identical SHA256s vs clean bars.
 */
export function createShockedBarSource(base: BarSource, shockFromMs: number, shockPips = 500): BarSource {
  return {
    months: (symbol, tf) => base.months(symbol, tf),
    month: async (symbol, tf, ym) => {
      const bars = await base.month(symbol, tf, ym);
      const asset = SYMBOL_TO_ASSET[symbol] ?? 'EURUSD';
      const delta = shockPips * pipFor(asset);
      return bars.map(b =>
        b.time >= shockFromMs
          ? {
              ...b,
              open: b.open + delta,
              high: b.high + delta,
              low: b.low + delta,
              close: b.close + delta,
            }
          : b,
      );
    },
  };
}
