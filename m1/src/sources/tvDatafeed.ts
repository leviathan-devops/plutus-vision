// tvDatafeed.ts - $0 Free P10 Futures & P11 2Y Yield Differentials adapter via Python tvDatafeed (Wave W2 / ST-04).
// Live symbols: ICEUS:DX1!, CME:6E1!, CME:6B1!, TVC:US02Y, TVC:DE02Y, TVC:GB02Y, TVC:DXY.
// Zero paid API keys; returns typed UNVERIFIABLE if tvDatafeed or network is unavailable.
import { spawnSync } from 'node:child_process';
import type { Bar } from '../bars';
import { assertZeroCostEndpoint, isFinitePositive, makeLive, makeUnverifiable, type FeedOutcome } from './freeGuard';

export interface TvSymbolSpec {
  exchange: string;
  symbol: string;
  interval?: '15m' | '30m' | '1H' | '4H' | '1D';
  bars?: number;
}

export interface TvQuoteSnapshot {
  exchange: string;
  symbol: string;
  interval: string;
  bars: Bar[];
  lastClose: number;
  lastTimeMs: number;
}

export interface YieldDifferentialSnapshot {
  us02y: number;
  de02y: number;
  gb02y: number;
  usMinusDeBps: number;
  usMinusGbBps: number;
  asOfMs: number;
}

export const FREE_TV_SYMBOLS = {
  DXY_FUTURES: { exchange: 'ICEUS', symbol: 'DX1!' },
  EUR_FUTURES: { exchange: 'CME', symbol: '6E1!' },
  GBP_FUTURES: { exchange: 'CME', symbol: '6B1!' },
  US02Y: { exchange: 'TVC', symbol: 'US02Y' },
  DE02Y: { exchange: 'TVC', symbol: 'DE02Y' },
  GB02Y: { exchange: 'TVC', symbol: 'GB02Y' },
  DXY_SPOT: { exchange: 'TVC', symbol: 'DXY' },
} as const;

const INTERVAL_MAP: Record<NonNullable<TvSymbolSpec['interval']>, string> = {
  '15m': 'in_15_minute',
  '30m': 'in_30_minute',
  '1H': 'in_1_hour',
  '4H': 'in_4_hour',
  '1D': 'in_daily',
};

const PY_FETCH_SCRIPT = `
import json, sys, math
from tvDatafeed import TvDatafeed, Interval

specs = json.loads(sys.argv[1])
tv = TvDatafeed()
out = {}
for s in specs:
    key = f"{s['exchange']}:{s['symbol']}"
    try:
        iv = getattr(Interval, s['iv'])
        df = tv.get_hist(symbol=s['symbol'], exchange=s['exchange'], interval=iv, n_bars=int(s['bars']))
        if df is None or len(df) == 0:
            out[key] = {"error": "EMPTY_DATAFRAME"}
            continue
        rows = []
        for idx, r in df.iterrows():
            ts = int(idx.timestamp() * 1000)
            o, h, l, c = float(r['open']), float(r['high']), float(r['low']), float(r['close'])
            v = float(r['volume']) if 'volume' in r and not math.isnan(float(r['volume'])) else 0.0
            rows.append({"time": ts, "open": o, "high": h, "low": l, "close": c, "volume": v})
        out[key] = {"bars": rows}
    except Exception as e:
        out[key] = {"error": str(e)}
print(json.dumps(out))
`;

/** Validate D7 bar invariants on a raw tvDatafeed row list. */
export function validateTvBars(raw: unknown): Bar[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: Bar[] = [];
  let prev = -Infinity;
  for (const r of raw) {
    if (!r || typeof r !== 'object') return null;
    const rec = r as Record<string, unknown>;
    const time = rec.time;
    const open = rec.open;
    const high = rec.high;
    const low = rec.low;
    const close = rec.close;
    if (typeof time !== 'number' || !Number.isInteger(time) || time <= prev) return null;
    if (![open, high, low, close].every(v => typeof v === 'number' && Number.isFinite(v))) return null;
    const o = open as number, h = high as number, l = low as number, c = close as number;
    if (h < Math.max(o, c, l) || l > Math.min(o, c, h)) return null;
    prev = time;
    out.push({
      time,
      open: o,
      high: h,
      low: l,
      close: c,
      volume: typeof rec.volume === 'number' && Number.isFinite(rec.volume) ? rec.volume : 0,
    });
  }
  return out;
}

export function fetchTvDatafeedBatch(
  specs: readonly TvSymbolSpec[],
  opts: { timeoutMs?: number; pythonBin?: string; endpointCheck?: string } = {},
): FeedOutcome<Record<string, TvQuoteSnapshot>> {
  const source = 'tvDatafeed-python-free';
  if (opts.endpointCheck) {
    try {
      assertZeroCostEndpoint(opts.endpointCheck);
    } catch (e) {
      return makeUnverifiable(source, 'PAID_ENDPOINT_REFUSED', String((e as Error).message));
    }
  }
  const payload = specs.map(s => ({
    exchange: s.exchange,
    symbol: s.symbol,
    iv: INTERVAL_MAP[s.interval ?? '1H'],
    bars: Math.max(1, Math.min(500, s.bars ?? 10)),
  }));
  const proc = spawnSync(opts.pythonBin ?? 'python3', ['-c', PY_FETCH_SCRIPT, JSON.stringify(payload)], {
    encoding: 'utf8',
    timeout: opts.timeoutMs ?? 25_000,
  });
  if (proc.error) {
    const isTimeout = String(proc.error.message).includes('ETIMEDOUT');
    return makeUnverifiable(source, isTimeout ? 'FEED_TIMEOUT' : 'FEED_OFFLINE', `tvDatafeed spawn failed: ${proc.error.message}`);
  }
  if (proc.status !== 0) {
    return makeUnverifiable(source, 'FEED_OFFLINE', `tvDatafeed exited ${proc.status}: ${(proc.stderr || proc.stdout).trim().slice(0, 240)}`);
  }
  const lines = proc.stdout.trim().split('\n').filter(Boolean);
  const lastJson = lines[lines.length - 1] ?? '';
  let parsed: Record<string, { bars?: unknown; error?: string }>;
  try {
    parsed = JSON.parse(lastJson) as Record<string, { bars?: unknown; error?: string }>;
  } catch (e) {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', `failed parsing tvDatafeed JSON: ${(e as Error).message}`);
  }
  const out: Record<string, TvQuoteSnapshot> = {};
  const missing: string[] = [];
  for (const s of specs) {
    const key = `${s.exchange}:${s.symbol}`;
    const entry = parsed[key];
    if (!entry || entry.error || !entry.bars) {
      missing.push(`${key}(${entry?.error ?? 'ABSENT'})`);
      continue;
    }
    const bars = validateTvBars(entry.bars);
    if (!bars) {
      missing.push(`${key}(INVALID_OHLC)`);
      continue;
    }
    const last = bars[bars.length - 1]!;
    out[key] = {
      exchange: s.exchange,
      symbol: s.symbol,
      interval: s.interval ?? '1H',
      bars,
      lastClose: last.close,
      lastTimeMs: last.time,
    };
  }
  if (Object.keys(out).length === 0) {
    return makeUnverifiable(source, 'FEED_OFFLINE', `tvDatafeed returned 0 valid symbols: ${missing.join(', ')}`);
  }
  return makeLive(source, out);
}

/** Pure P11 2Y sovereign yield differential calculator (US02Y-DE02Y & US02Y-GB02Y in bps). */
export function computeYieldDifferentials(
  snapshots: Record<string, TvQuoteSnapshot>,
): FeedOutcome<YieldDifferentialSnapshot> {
  const source = 'tvDatafeed-P11-2Y-yields';
  const us = snapshots['TVC:US02Y'];
  const de = snapshots['TVC:DE02Y'];
  const gb = snapshots['TVC:GB02Y'];
  if (!us || !de || !gb) {
    const absent = [
      !us ? 'TVC:US02Y' : null,
      !de ? 'TVC:DE02Y' : null,
      !gb ? 'TVC:GB02Y' : null,
    ].filter(Boolean).join(', ');
    return makeUnverifiable(source, 'FEED_OFFLINE', `missing required 2Y yield feed(s): ${absent}`);
  }
  if (!isFinitePositive(us.lastClose) || !Number.isFinite(de.lastClose) || !isFinitePositive(gb.lastClose)) {
    return makeUnverifiable(source, 'FEED_INVALID_PAYLOAD', `non-finite yield values: US=${us.lastClose} DE=${de.lastClose} GB=${gb.lastClose}`);
  }
  return makeLive(source, {
    us02y: us.lastClose,
    de02y: de.lastClose,
    gb02y: gb.lastClose,
    usMinusDeBps: Math.round((us.lastClose - de.lastClose) * 100 * 10) / 10,
    usMinusGbBps: Math.round((us.lastClose - gb.lastClose) * 100 * 10) / 10,
    asOfMs: Math.min(us.lastTimeMs, de.lastTimeMs, gb.lastTimeMs),
  });
}
