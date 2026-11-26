// unifiedLmv.ts — Wave W1 Single Unified Liquidity Engine (Matrix Vision v5.3).
// Collapses all six legacy liquidity systems (LSZ, V1 _cf<=2 dashed midlines, demand-only stub)
// into ONE 1H -> 30m -> 15m linear-algebra OHLC matrix encoding all 3 canon candle shapes:
//   [1] LIQUIDITY_SWEEP    — wick pierces prior swing extreme >= 1.5p, body reclaims inside
//   [2] LONG_WICK          — asymmetric institutional rejection tail >= 2.0x body & >= 55% range
//   [3] SHORT_WICK_CONSOL  — tight institutional absorption cluster followed by impulse departure
//
// MPSE Dialect-P Totality:
//   - Closed 8-column row-complete schema (UnifiedLmvRow: id, tf, side, shape, frontEdge,
//     backEdge, reactionExtreme, defendedEdge)
//   - Zero unhandled exceptions: every failure returns typed EvalErr<UnifiedLmvErrorCode>
//   - Strictly separates outer wick reactionExtreme from structural defendedEdge
//   - Renders strictly as SOLID GREEN RECTANGLES (zero dashed/dotted lines anywhere)
import type { Bar } from '../bars';

export type UnifiedLmvTf = '1H' | '30m' | '15m';
export type UnifiedLmvSide = 'BUY_SIDE' | 'SELL_SIDE';
export type UnifiedLmvShape = 'LIQUIDITY_SWEEP' | 'LONG_WICK' | 'SHORT_WICK_CONSOL';

export type UnifiedLmvErrorCode =
  | 'UNBOUND_SYMBOL'
  | 'TYPE_MISMATCH'
  | 'DIV_BY_ZERO'
  | 'DOMAIN_UNBOUNDED'
  | 'POST_CUTOFF'
  | 'DEPTH_EXCEEDED';

export type Checked<T, E extends string = UnifiedLmvErrorCode> =
  | { ok: true; value: T }
  | { ok: false; code: E; detail: string };

/** Closed 8-column core schema (MPSE #9 row-complete) + audit/render metadata. */
export interface UnifiedLmvRow {
  // Core 8 matrix columns (all mandatory & finite)
  id: string;
  tf: UnifiedLmvTf;
  side: UnifiedLmvSide;
  shape: UnifiedLmvShape;
  frontEdge: number;        // side-facing structural entry edge (hi for BUY_SIDE, lo for SELL_SIDE)
  backEdge: number;         // far structural edge (lo for BUY_SIDE, hi for SELL_SIDE)
  reactionExtreme: number;  // outer wick tip (min low for BUY_SIDE, max high for SELL_SIDE)
  defendedEdge: number;     // structural body defense edge strictly bounded inside [lo, hi]
  // Auxiliary geometry & render contract
  lo: number;
  hi: number;
  originTime: number;
  pipWidth: number;
  touches: number;
  mitigated: boolean;
  renderStyle: 'SOLID_GREEN_RECTANGLE';
}

export interface UnifiedLmvMatrix {
  asset: string;
  pip: number;
  cutoff: number;
  rows: UnifiedLmvRow[];
  countsByTf: Record<UnifiedLmvTf, number>;
  countsByShape: Record<UnifiedLmvShape, number>;
  audit: string[];
}

export interface UnifiedLmvInput {
  asset: string;
  pip: number;
  cutoff: number;
  lanes: Partial<Record<UnifiedLmvTf, readonly Bar[]>>;
  maxRowsPerTf?: number;
}

const TF_ORDER: readonly UnifiedLmvTf[] = ['1H', '30m', '15m'];
const ALLOWED_ASSETS = new Set(['DXY', 'EURUSD', 'GBPUSD']);
const MAX_BARS_PER_LANE = 10_000;
const EPS = 1e-9;

function round6(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

function validateLane(tf: UnifiedLmvTf, bars: readonly Bar[], cutoff: number): Checked<readonly Bar[]> {
  if (bars.length > MAX_BARS_PER_LANE) {
    return { ok: false, code: 'DOMAIN_UNBOUNDED', detail: `${tf} lane has ${bars.length} bars (cap ${MAX_BARS_PER_LANE})` };
  }
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (!b || !Number.isFinite(b.time) || !Number.isFinite(b.open) || !Number.isFinite(b.high) || !Number.isFinite(b.low) || !Number.isFinite(b.close)) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `${tf}[${i}] contains non-finite OHLC/time` };
    }
    if (b.high < Math.max(b.open, b.close, b.low) - EPS || b.low > Math.min(b.open, b.close, b.high) + EPS) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `${tf}[${i}] OHLC invariant violated (H=${b.high}, L=${b.low})` };
    }
    if (b.time >= cutoff) {
      return { ok: false, code: 'POST_CUTOFF', detail: `${tf}[${i}] time=${b.time} >= cutoff=${cutoff}` };
    }
  }
  return { ok: true, value: bars };
}

function countForwardTouches(
  bars: readonly Bar[],
  fromIdx: number,
  lo: number,
  hi: number,
  side: UnifiedLmvSide,
  startsInBand = true,
): { touches: number; broken: boolean } {
  let touches = 0;
  let inBand = startsInBand;
  for (let j = fromIdx + 1; j < bars.length; j++) {
    const b = bars[j]!;
    const hit = b.low <= hi && b.high >= lo;
    if (hit && !inBand) touches++;
    inBand = hit;
    if (side === 'BUY_SIDE' ? b.close < lo - EPS : b.close > hi + EPS) {
      return { touches, broken: true };
    }
  }
  return { touches, broken: false };
}

function detectLaneRows(tf: UnifiedLmvTf, bars: readonly Bar[], pip: number, maxRows: number): UnifiedLmvRow[] {
  if (bars.length < 6) return [];
  const raw: UnifiedLmvRow[] = [];
  const minWick = (tf === '1H' ? 4 : tf === '30m' ? 3 : 2) * pip;
  const minSweep = (tf === '1H' ? 2 : 1.5) * pip;
  const maxConsolSpan = (tf === '1H' ? 16 : tf === '30m' ? 12 : 9) * pip;
  const minBand = Math.max(pip, 1.5 * pip);

  for (let i = 3; i < bars.length - 1; i++) {
    const b = bars[i]!;
    const rng = b.high - b.low;
    if (rng <= EPS) continue;
    const bodyTop = Math.max(b.open, b.close);
    const bodyBot = Math.min(b.open, b.close);
    const body = bodyTop - bodyBot;
    const lowerWick = bodyBot - b.low;
    const upperWick = b.high - bodyTop;

    // Prior 8-bar structural extreme for LIQUIDITY_SWEEP detection
    const lookStart = Math.max(0, i - 8);
    let priorLow = Infinity;
    let priorHigh = -Infinity;
    for (let k = lookStart; k < i; k++) {
      if (bars[k]!.low < priorLow) priorLow = bars[k]!.low;
      if (bars[k]!.high > priorHigh) priorHigh = bars[k]!.high;
    }

    // Shape [1] LIQUIDITY_SWEEP — wick pierces prior extreme >= minSweep and body closes back inside
    if (b.low <= priorLow - minSweep && b.close >= priorLow && bodyBot >= priorLow - 0.5 * pip) {
      const lo = round6(b.low);
      const hi = round6(Math.max(bodyBot, lo + minBand));
      const fwd = countForwardTouches(bars, i, lo, hi, 'BUY_SIDE');
      if (!fwd.broken) {
        raw.push({
          id: `ULMV|${tf}|BUY_SIDE|LIQUIDITY_SWEEP|${b.time}|${lo.toFixed(5)}`,
          tf, side: 'BUY_SIDE', shape: 'LIQUIDITY_SWEEP',
          frontEdge: hi, backEdge: lo, reactionExtreme: lo, defendedEdge: round6(Math.min(hi, Math.max(lo, bodyBot))),
          lo, hi, originTime: b.time, pipWidth: Math.round(((hi - lo) / pip) * 10) / 10,
          touches: fwd.touches, mitigated: fwd.touches > 0, renderStyle: 'SOLID_GREEN_RECTANGLE',
        });
        continue;
      }
    }
    if (b.high >= priorHigh + minSweep && b.close <= priorHigh && bodyTop <= priorHigh + 0.5 * pip) {
      const hi = round6(b.high);
      const lo = round6(Math.min(bodyTop, hi - minBand));
      const fwd = countForwardTouches(bars, i, lo, hi, 'SELL_SIDE');
      if (!fwd.broken) {
        raw.push({
          id: `ULMV|${tf}|SELL_SIDE|LIQUIDITY_SWEEP|${b.time}|${lo.toFixed(5)}`,
          tf, side: 'SELL_SIDE', shape: 'LIQUIDITY_SWEEP',
          frontEdge: lo, backEdge: hi, reactionExtreme: hi, defendedEdge: round6(Math.max(lo, Math.min(hi, bodyTop))),
          lo, hi, originTime: b.time, pipWidth: Math.round(((hi - lo) / pip) * 10) / 10,
          touches: fwd.touches, mitigated: fwd.touches > 0, renderStyle: 'SOLID_GREEN_RECTANGLE',
        });
        continue;
      }
    }

    // Shape [2] LONG_WICK — asymmetric rejection tail >= 2x body, >= 55% range, >= minWick
    if (lowerWick >= minWick && lowerWick >= 2.0 * Math.max(body, 0.25 * pip) && lowerWick / rng >= 0.55) {
      const lo = round6(b.low);
      const hi = round6(Math.max(bodyBot, lo + minBand));
      const fwd = countForwardTouches(bars, i, lo, hi, 'BUY_SIDE');
      if (!fwd.broken) {
        raw.push({
          id: `ULMV|${tf}|BUY_SIDE|LONG_WICK|${b.time}|${lo.toFixed(5)}`,
          tf, side: 'BUY_SIDE', shape: 'LONG_WICK',
          frontEdge: hi, backEdge: lo, reactionExtreme: lo, defendedEdge: round6(Math.min(hi, Math.max(lo, bodyBot))),
          lo, hi, originTime: b.time, pipWidth: Math.round(((hi - lo) / pip) * 10) / 10,
          touches: fwd.touches, mitigated: fwd.touches > 0, renderStyle: 'SOLID_GREEN_RECTANGLE',
        });
        continue;
      }
    }
    if (upperWick >= minWick && upperWick >= 2.0 * Math.max(body, 0.25 * pip) && upperWick / rng >= 0.55) {
      const hi = round6(b.high);
      const lo = round6(Math.min(bodyTop, hi - minBand));
      const fwd = countForwardTouches(bars, i, lo, hi, 'SELL_SIDE');
      if (!fwd.broken) {
        raw.push({
          id: `ULMV|${tf}|SELL_SIDE|LONG_WICK|${b.time}|${lo.toFixed(5)}`,
          tf, side: 'SELL_SIDE', shape: 'LONG_WICK',
          frontEdge: lo, backEdge: hi, reactionExtreme: hi, defendedEdge: round6(Math.max(lo, Math.min(hi, bodyTop))),
          lo, hi, originTime: b.time, pipWidth: Math.round(((hi - lo) / pip) * 10) / 10,
          touches: fwd.touches, mitigated: fwd.touches > 0, renderStyle: 'SOLID_GREEN_RECTANGLE',
        });
        continue;
      }
    }

    // Shape [3] SHORT_WICK_CONSOL — 3-bar tight low-wick absorption cluster followed by directional departure
    if (i >= 3) {
      const cluster = [bars[i - 2]!, bars[i - 1]!, b];
      const cLo = Math.min(...cluster.map(x => x.low));
      const cHi = Math.max(...cluster.map(x => x.high));
      const cSpan = cHi - cLo;
      const shortWicks = cluster.every(x => {
        const r = x.high - x.low;
        if (r <= EPS) return true;
        const bt = Math.max(x.open, x.close);
        const bb = Math.min(x.open, x.close);
        return (x.high - bt) <= 0.45 * r && (bb - x.low) <= 0.45 * r;
      });
      const next = bars[i + 1]!;
      const depUp = next.close > cHi + Math.max(pip, 0.8 * cSpan);
      const depDown = next.close < cLo - Math.max(pip, 0.8 * cSpan);
      if (cSpan >= minBand && cSpan <= maxConsolSpan && shortWicks && (depUp || depDown)) {
        const side: UnifiedLmvSide = depUp ? 'BUY_SIDE' : 'SELL_SIDE';
        const lo = round6(cLo);
        const hi = round6(cHi);
        // Bar i+1 has already departed outside [lo, hi], so startsInBand MUST be false
        // to ensure a first retest on bar i+2 is counted as touch #1.
        const fwd = countForwardTouches(bars, i + 1, lo, hi, side, false);
        if (!fwd.broken) {
          const defended = side === 'BUY_SIDE'
            ? round6(Math.min(hi, Math.max(lo, Math.min(...cluster.map(x => Math.min(x.open, x.close))))))
            : round6(Math.max(lo, Math.min(hi, Math.max(...cluster.map(x => Math.max(x.open, x.close))))));
          raw.push({
            id: `ULMV|${tf}|${side}|SHORT_WICK_CONSOL|${b.time}|${lo.toFixed(5)}`,
            tf, side, shape: 'SHORT_WICK_CONSOL',
            frontEdge: side === 'BUY_SIDE' ? hi : lo,
            backEdge: side === 'BUY_SIDE' ? lo : hi,
            reactionExtreme: side === 'BUY_SIDE' ? lo : hi,
            defendedEdge: defended,
            lo, hi, originTime: b.time, pipWidth: Math.round(((hi - lo) / pip) * 10) / 10,
            touches: fwd.touches, mitigated: fwd.touches > 0, renderStyle: 'SOLID_GREEN_RECTANGLE',
          });
        }
      }
    }
  }

  // Deduplicate overlapping same-side same-TF bands with BALANCED per-side cap so one side
  // can never starve or evict all rows on the opposite side.
  const perSideCap = Math.max(1, Math.ceil(maxRows / 2));
  const keepSide = (targetSide: UnifiedLmvSide): UnifiedLmvRow[] => {
    const sorted = raw.filter(r => r.side === targetSide).sort((a, b) => b.originTime - a.originTime);
    const out: UnifiedLmvRow[] = [];
    for (const r of sorted) {
      const dup = out.some(k => Math.min(k.hi, r.hi) - Math.max(k.lo, r.lo) > 0);
      if (!dup) out.push(r);
      if (out.length >= perSideCap) break;
    }
    return out;
  };
  const kept = [...keepSide('BUY_SIDE'), ...keepSide('SELL_SIDE')];
  return kept.sort((a, b) => a.lo - b.lo || a.originTime - b.originTime);
}

/**
 * Total Dialect-P entrypoint for the Single Unified LMV Engine (1H -> 30m -> 15m).
 * Never throws; returns Checked<UnifiedLmvMatrix>.
 */
export function buildUnifiedLmvMatrix(inp: UnifiedLmvInput): Checked<UnifiedLmvMatrix> {
  if (!ALLOWED_ASSETS.has(inp.asset)) {
    return { ok: false, code: 'UNBOUND_SYMBOL', detail: `unsupported asset '${inp.asset}' (allowed: DXY, EURUSD, GBPUSD)` };
  }
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) {
    return { ok: false, code: 'DIV_BY_ZERO', detail: `pip must be positive finite (got ${inp.pip})` };
  }
  if (!Number.isFinite(inp.cutoff) || inp.cutoff <= 0) {
    return { ok: false, code: 'TYPE_MISMATCH', detail: `cutoff must be positive finite ms (got ${inp.cutoff})` };
  }
  const maxRowsPerTf = inp.maxRowsPerTf ?? 16;
  if (!Number.isInteger(maxRowsPerTf) || maxRowsPerTf < 1 || maxRowsPerTf > 200) {
    return { ok: false, code: 'DOMAIN_UNBOUNDED', detail: `maxRowsPerTf out of bounds [1..200] (got ${maxRowsPerTf})` };
  }

  const rows: UnifiedLmvRow[] = [];
  const audit: string[] = [];
  const countsByTf: Record<UnifiedLmvTf, number> = { '1H': 0, '30m': 0, '15m': 0 };
  const countsByShape: Record<UnifiedLmvShape, number> = {
    LIQUIDITY_SWEEP: 0,
    LONG_WICK: 0,
    SHORT_WICK_CONSOL: 0,
  };

  for (const tf of TF_ORDER) {
    const lane = inp.lanes[tf];
    if (!lane || lane.length === 0) {
      audit.push(`ULMV_LANE_ABSENT:${tf}`);
      continue;
    }
    const v = validateLane(tf, lane, inp.cutoff);
    if (!v.ok) return v;
    const detected = detectLaneRows(tf, v.value, inp.pip, maxRowsPerTf);
    countsByTf[tf] = detected.length;
    for (const r of detected) {
      countsByShape[r.shape] += 1;
      rows.push(r);
    }
  }

  // Row-complete 8-column self-check (MPSE #9 / D2-D4)
  for (const r of rows) {
    const valid = Boolean(r.id && r.tf && r.side && r.shape)
      && Number.isFinite(r.frontEdge) && Number.isFinite(r.backEdge)
      && Number.isFinite(r.reactionExtreme) && Number.isFinite(r.defendedEdge)
      && r.frontEdge !== r.backEdge
      && r.renderStyle === 'SOLID_GREEN_RECTANGLE';
    if (!valid) {
      return { ok: false, code: 'TYPE_MISMATCH', detail: `row-complete invariant failed on ${r.id}` };
    }
  }

  audit.push(`ULMV_MATRIX_OK total=${rows.length} 1H=${countsByTf['1H']} 30m=${countsByTf['30m']} 15m=${countsByTf['15m']}`);
  return {
    ok: true,
    value: {
      asset: inp.asset,
      pip: inp.pip,
      cutoff: inp.cutoff,
      rows,
      countsByTf,
      countsByShape,
      audit,
    },
  };
}
