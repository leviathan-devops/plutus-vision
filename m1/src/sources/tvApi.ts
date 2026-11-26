// tvApi.ts - $0 Free TradingView bar adapter (local Pinebox TV bar store + free tvDatafeed live WS fallback) (Wave W2 / ST-04).
// Never touches paid APIs; validates every bar via D7 OHLC invariants and enforces strict pre-cutoff discipline.
import { loadBars, validateBars, type Asset, type Bar } from '../bars';
import { fsSource } from '../fs-source';
import { checkZeroCostEndpoint, makeLive, makeUnverifiable, type FeedOutcome } from './freeGuard';
import { fetchTvDatafeedBatch } from './tvDatafeed';

export const TV_API_FREE_WS_ENDPOINT = 'wss://data.tradingview.com/socket.io/websocket';

export interface TvApiBarRequest {
  asset: Asset;
  tf: '15m' | '30m' | '1H' | '4H';
  fromMs: number;
  toMs: number;
  endpointUrl?: string;
  allowLiveFallback?: boolean;
}

export interface TvApiBarResult {
  asset: Asset;
  tf: '15m' | '30m' | '1H' | '4H';
  transport: 'pinebox-tv-store' | 'tvDatafeed-free-ws';
  bars: Bar[];
}

const ASSET_TO_TV_SYMBOL: Record<Asset, { exchange: string; symbol: string }> = {
  DXY: { exchange: 'TVC', symbol: 'DXY' },
  EURUSD: { exchange: 'FX', symbol: 'EURUSD' },
  GBPUSD: { exchange: 'FX', symbol: 'GBPUSD' },
};

/**
 * Fetch real TradingView OHLC bars on the $0 free stack.
 * Refuses any paid vendor endpoint URL immediately before touching disk or network.
 * Reads the local Pinebox TradingView bar store first; when allowLiveFallback=true and local
 * bars are absent, falls back to the free tvDatafeed TradingView WebSocket client ($0).
 */
export async function fetchFreeTvBars(req: TvApiBarRequest): Promise<FeedOutcome<TvApiBarResult>> {
  const source = 'tradingview-free-bars';
  const targetEndpoint = req.endpointUrl ?? TV_API_FREE_WS_ENDPOINT;
  const paidErr = checkZeroCostEndpoint(targetEndpoint);
  if (paidErr !== null) {
    return makeUnverifiable(source, 'PAID_ENDPOINT_REFUSED', paidErr);
  }
  if (!Number.isFinite(req.fromMs) || !Number.isFinite(req.toMs) || req.toMs <= req.fromMs) {
    return makeUnverifiable(source, 'FEED_INVALID_PAYLOAD', `invalid bar range [${req.fromMs}, ${req.toMs})`);
  }
  try {
    const src = fsSource();
    const bars = validateBars(await loadBars(src, req.asset, req.tf, req.fromMs, req.toMs), `${req.asset}/${req.tf}`);
    return makeLive(source, {
      asset: req.asset,
      tf: req.tf,
      transport: 'pinebox-tv-store',
      bars,
    });
  } catch (localErr) {
    if (req.allowLiveFallback) {
      const sym = ASSET_TO_TV_SYMBOL[req.asset];
      const live = fetchTvDatafeedBatch([{ ...sym, interval: req.tf, bars: 200 }]);
      const key = `${sym.exchange}:${sym.symbol}`;
      if (live.status === 'LIVE' && live.data[key]) {
        const ranged = live.data[key]!.bars.filter(b => b.time >= req.fromMs && b.time < req.toMs);
        if (ranged.length > 0) {
          return makeLive(source, {
            asset: req.asset,
            tf: req.tf,
            transport: 'tvDatafeed-free-ws',
            bars: validateBars(ranged, `${req.asset}/${req.tf}`),
          });
        }
      }
    }
    return makeUnverifiable(
      source,
      'FEED_OFFLINE',
      `TradingView bar store unavailable for ${req.asset}/${req.tf}: ${(localErr as Error).message}`,
    );
  }
}
