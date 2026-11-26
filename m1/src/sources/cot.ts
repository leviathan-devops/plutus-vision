// cot.ts - $0 Free P12 CFTC Traders in Financial Futures (TFF) COT adapter (Wave W2 / ST-04).
// Uses public CFTC Socrata JSON endpoint ($0, no API key). When CFTC is offline/403/timed out,
// returns typed UNVERIFIABLE - NEVER fabricates positioning rows.
import { checkZeroCostEndpoint, makeLive, makeUnverifiable, type FeedOutcome } from './freeGuard';

export const CFTC_TFF_FREE_URL =
  "https://publicreporting.cftc.gov/resource/gpe5-46if.json?$order=report_date_as_yyyy_mm_dd%20DESC&$limit=30&$where=cftc_contract_market_code%20in('099741','096742','098662')";

export interface CotPositionRow {
  asset: 'EURUSD' | 'GBPUSD' | 'DXY';
  contractCode: '099741' | '096742' | '098662';
  reportDate: string;
  levMoneyLong: number;
  levMoneyShort: number;
  levMoneyNet: number;
  assetMgrLong: number;
  assetMgrShort: number;
  assetMgrNet: number;
  netBias: 'NET_LONG' | 'NET_SHORT' | 'FLAT';
}

const CODE_TO_ASSET: Record<string, 'EURUSD' | 'GBPUSD' | 'DXY'> = {
  '099741': 'EURUSD', // CME EURO FX
  '096742': 'GBPUSD', // CME BRITISH POUND
  '098662': 'DXY',    // ICE U.S. DOLLAR INDEX
};

/** Pure parser for CFTC TFF JSON records. */
export function parseCftcCotRows(raw: unknown): FeedOutcome<CotPositionRow[]> {
  const source = 'cftc-tff-public-json';
  if (!Array.isArray(raw)) {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', 'CFTC COT payload is not a JSON array');
  }
  const latestByAsset = new Map<string, CotPositionRow>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const code = String(r.cftc_contract_market_code ?? '').trim();
    const asset = CODE_TO_ASSET[code];
    if (!asset || latestByAsset.has(asset)) continue;
    const reportDate = String(r.report_date_as_yyyy_mm_dd ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) continue;
    const levLong = Number(r.lev_money_positions_long);
    const levShort = Number(r.lev_money_positions_short);
    const amLong = Number(r.asset_mgr_positions_long);
    const amShort = Number(r.asset_mgr_positions_short);
    if (![levLong, levShort, amLong, amShort].every(Number.isFinite)) continue;
    const levMoneyNet = levLong - levShort;
    const assetMgrNet = amLong - amShort;
    latestByAsset.set(asset, {
      asset,
      contractCode: code as CotPositionRow['contractCode'],
      reportDate,
      levMoneyLong: levLong,
      levMoneyShort: levShort,
      levMoneyNet,
      assetMgrLong: amLong,
      assetMgrShort: amShort,
      assetMgrNet,
      netBias: levMoneyNet > 0 ? 'NET_LONG' : levMoneyNet < 0 ? 'NET_SHORT' : 'FLAT',
    });
  }
  const rows = [...latestByAsset.values()];
  if (rows.length === 0) {
    return makeUnverifiable(source, 'FEED_INVALID_PAYLOAD', 'CFTC COT response contained 0 valid FX/DXY positioning rows');
  }
  return makeLive(source, rows);
}

export async function fetchCftcCot(opts: { url?: string; timeoutMs?: number; fetcher?: typeof fetch } = {}): Promise<FeedOutcome<CotPositionRow[]>> {
  const source = 'cftc-tff-public-json';
  const url = opts.url ?? CFTC_TFF_FREE_URL;
  const paidErr = checkZeroCostEndpoint(url);
  if (paidErr !== null) return makeUnverifiable(source, 'PAID_ENDPOINT_REFUSED', paidErr);
  const fetcher = opts.fetcher ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 6_000);
  try {
    const res = await fetcher(url, { signal: ctrl.signal });
    if (!res.ok) {
      return makeUnverifiable(source, 'FEED_OFFLINE', `CFTC public reporting HTTP ${res.status}`);
    }
    const json: unknown = await res.json();
    return parseCftcCotRows(json);
  } catch (e) {
    const msg = String((e as Error).message || e);
    const isTimeout = msg.toLowerCase().includes('abort') || msg.toLowerCase().includes('timeout');
    return makeUnverifiable(source, isTimeout ? 'FEED_TIMEOUT' : 'FEED_OFFLINE', `CFTC fetch unavailable: ${msg}`);
  } finally {
    clearTimeout(timer);
  }
}
