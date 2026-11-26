// mt5Ticks.ts - $0 Free local MT5 tick/quote bridge via mt5linux on 127.0.0.1:2222 (Wave W2 / ST-04).
// Reads real live broker bid/ask spreads for EURUSD and GBPUSD; returns typed UNVERIFIABLE when MT5 is offline
// or when ANY requested symbol fails/is missing (never silently skips errored symbols).
import { spawnSync } from 'node:child_process';
import { pipFor } from '../units';
import { isFinitePositive, makeLive, makeUnverifiable, type FeedOutcome } from './freeGuard';

export interface Mt5TickQuote {
  symbol: 'EURUSD' | 'GBPUSD';
  bid: number;
  ask: number;
  spreadPips: number;
  timeMs: number;
}

const PY_MT5_SCRIPT = `
import json, sys
from mt5linux import MetaTrader5

host = sys.argv[1]
port = int(sys.argv[2])
symbols = json.loads(sys.argv[3])
mt5 = MetaTrader5(host=host, port=port)
if not mt5.initialize():
    print(json.dumps({"error": "MT5_INIT_FAILED"}))
    sys.exit(0)
out = {}
for sym in symbols:
    t = mt5.symbol_info_tick(sym)
    if t is None:
        out[sym] = {"error": "SYMBOL_TICK_NONE"}
    else:
        out[sym] = {
            "bid": float(t.bid),
            "ask": float(t.ask),
            "time_msc": int(getattr(t, "time_msc", int(t.time) * 1000)),
        }
mt5.shutdown()
print(json.dumps({"ok": True, "ticks": out}))
`;

/** Parse and validate raw MT5 tick payload. Refuses UNVERIFIABLE if ANY requested symbol is absent or errored. */
export function parseMt5TicksPayload(
  raw: unknown,
  symbols: readonly ('EURUSD' | 'GBPUSD')[],
): FeedOutcome<Record<string, Mt5TickQuote>> {
  const source = 'mt5linux-local-2222';
  if (!raw || typeof raw !== 'object') {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', 'MT5 payload is not an object');
  }
  const rec = raw as { ok?: boolean; error?: string; ticks?: Record<string, { bid?: number; ask?: number; time_msc?: number; error?: string }> };
  if (rec.error || !rec.ok || !rec.ticks) {
    return makeUnverifiable(source, 'FEED_OFFLINE', `MT5 bridge error: ${rec.error ?? 'NO_TICKS'}`);
  }
  const out: Record<string, Mt5TickQuote> = {};
  const missing: string[] = [];
  for (const sym of symbols) {
    const t = rec.ticks[sym];
    if (!t || t.error) {
      missing.push(`${sym}(${t?.error ?? 'ABSENT'})`);
      continue;
    }
    if (!isFinitePositive(t.bid) || !isFinitePositive(t.ask) || t.ask < t.bid) {
      return makeUnverifiable(source, 'FEED_INVALID_PAYLOAD', `invalid MT5 quote for ${sym}: bid=${t.bid} ask=${t.ask}`);
    }
    const pip = pipFor(sym);
    out[sym] = {
      symbol: sym,
      bid: t.bid,
      ask: t.ask,
      spreadPips: Math.round(((t.ask - t.bid) / pip) * 100) / 100,
      timeMs: typeof t.time_msc === 'number' && Number.isFinite(t.time_msc) ? t.time_msc : Date.now(),
    };
  }
  if (missing.length > 0) {
    return makeUnverifiable(source, 'FEED_OFFLINE', `MT5 missing/errored requested symbol(s): ${missing.join(', ')}`);
  }
  return makeLive(source, out);
}

export function fetchMt5Ticks(
  symbols: readonly ('EURUSD' | 'GBPUSD')[] = ['EURUSD', 'GBPUSD'],
  opts: { host?: string; port?: number; timeoutMs?: number; pythonBin?: string } = {},
): FeedOutcome<Record<string, Mt5TickQuote>> {
  const source = 'mt5linux-local-2222';
  const host = opts.host ?? '127.0.0.1';
  const port = opts.port ?? 2222;
  const proc = spawnSync(opts.pythonBin ?? 'python3', ['-c', PY_MT5_SCRIPT, host, String(port), JSON.stringify(symbols)], {
    encoding: 'utf8',
    timeout: opts.timeoutMs ?? 8_000,
  });
  if (proc.error) {
    const isTimeout = String(proc.error.message).includes('ETIMEDOUT');
    return makeUnverifiable(source, isTimeout ? 'FEED_TIMEOUT' : 'FEED_OFFLINE', `MT5 spawn failed: ${proc.error.message}`);
  }
  if (proc.status !== 0) {
    return makeUnverifiable(source, 'FEED_OFFLINE', `MT5 bridge exited ${proc.status}: ${(proc.stderr || proc.stdout).trim().slice(0, 200)}`);
  }
  const lines = proc.stdout.trim().split('\n').filter(Boolean);
  const lastJson = lines[lines.length - 1] ?? '';
  try {
    return parseMt5TicksPayload(JSON.parse(lastJson), symbols);
  } catch (e) {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', `failed parsing MT5 JSON: ${(e as Error).message}`);
  }
}
