// h10.ts - $0 Free Federal Reserve H.10 Noon Buying Rates CSV adapter & ICE DXY basket synthesizer (Wave W2 / ST-04).
// Source: https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10 (free public US Federal Reserve release).
import { checkZeroCostEndpoint, isFinitePositive, makeLive, makeUnverifiable, type FeedOutcome } from './freeGuard';

export const FED_H10_FREE_CSV_URL =
  'https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10&series=60f32914ab61dfab590e0e470153e3ae&lastobs=5&from=&to=&filetype=csv&label=include&layout=seriescolumn';

export interface H10Observation {
  date: string;
  EUR: number; // USD per 1 EUR (RXI$US_N.B.EU)
  GBP: number; // USD per 1 GBP (RXI$US_N.B.UK)
  JPY: number; // JPY per 1 USD (RXI_N.B.JA)
  CAD: number; // CAD per 1 USD (RXI_N.B.CA)
  SEK: number; // SEK per 1 USD (RXI_N.B.SD)
  CHF: number; // CHF per 1 USD (RXI_N.B.SZ)
  dxyBasketSpot: number;
}

export interface H10FeedResult {
  releaseUrl: string;
  latest: H10Observation;
  observations: H10Observation[];
}

/** Official ICE US Dollar Index geometric weighted formula from the 6 H.10 basket currencies. */
export function computeIceDxySpot(r: Pick<H10Observation, 'EUR' | 'JPY' | 'GBP' | 'CAD' | 'SEK' | 'CHF'>): number {
  const raw =
    50.14348112 *
    Math.pow(r.EUR, -0.576) *
    Math.pow(r.JPY, 0.136) *
    Math.pow(r.GBP, -0.119) *
    Math.pow(r.CAD, 0.091) *
    Math.pow(r.SEK, 0.042) *
    Math.pow(r.CHF, 0.036);
  return Math.round(raw * 10000) / 10000;
}

function splitCsvRow(line: string): string[] {
  return line.trim().split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
}

/** Pure Federal Reserve H.10 CSV parser. Never fabricates missing rows or ND holiday entries. */
export function parseFedH10Csv(csvText: string, releaseUrl = FED_H10_FREE_CSV_URL): FeedOutcome<H10FeedResult> {
  const source = 'federalreserve-h10-csv';
  const lines = csvText.replace(/\r\n/g, '\n').split('\n').filter(l => l.trim().length > 0);
  const currencyRow = lines.find(l => l.startsWith('"Currency:"') || l.startsWith('Currency:'));
  const timeHeaderIdx = lines.findIndex(l => l.startsWith('"Time Period"') || l.startsWith('Time Period'));
  if (!currencyRow || timeHeaderIdx < 0) {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', 'Fed H.10 CSV missing Currency: or Time Period header');
  }
  const currencies = splitCsvRow(currencyRow);
  const colOf = (ccy: string) => currencies.indexOf(ccy);
  const idx = {
    EUR: colOf('EUR'),
    GBP: colOf('GBP'),
    JPY: colOf('JPY'),
    CAD: colOf('CAD'),
    SEK: colOf('SEK'),
    CHF: colOf('CHF'),
  };
  if (Object.values(idx).some(i => i < 1)) {
    return makeUnverifiable(source, 'FEED_PARSE_ERROR', `Fed H.10 CSV missing one or more DXY basket columns: ${JSON.stringify(idx)}`);
  }
  const observations: H10Observation[] = [];
  for (let i = timeHeaderIdx + 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i]!);
    const date = cols[0] ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const EUR = Number(cols[idx.EUR]);
    const GBP = Number(cols[idx.GBP]);
    const JPY = Number(cols[idx.JPY]);
    const CAD = Number(cols[idx.CAD]);
    const SEK = Number(cols[idx.SEK]);
    const CHF = Number(cols[idx.CHF]);
    if (![EUR, GBP, JPY, CAD, SEK, CHF].every(isFinitePositive)) continue; // skips 'ND' bank-holiday rows honestly
    observations.push({
      date,
      EUR,
      GBP,
      JPY,
      CAD,
      SEK,
      CHF,
      dxyBasketSpot: computeIceDxySpot({ EUR, GBP, JPY, CAD, SEK, CHF }),
    });
  }
  if (observations.length === 0) {
    return makeUnverifiable(source, 'FEED_INVALID_PAYLOAD', 'Fed H.10 CSV contained 0 complete numeric DXY basket observations');
  }
  observations.sort((a, b) => a.date.localeCompare(b.date));
  return makeLive(source, {
    releaseUrl,
    latest: observations[observations.length - 1]!,
    observations,
  });
}

export async function fetchFedH10(opts: { url?: string; timeoutMs?: number; fetcher?: typeof fetch } = {}): Promise<FeedOutcome<H10FeedResult>> {
  const source = 'federalreserve-h10-csv';
  const url = opts.url ?? FED_H10_FREE_CSV_URL;
  const paidErr = checkZeroCostEndpoint(url);
  if (paidErr !== null) return makeUnverifiable(source, 'PAID_ENDPOINT_REFUSED', paidErr);
  const fetcher = opts.fetcher ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8_000);
  try {
    const res = await fetcher(url, { signal: ctrl.signal });
    if (!res.ok) {
      return makeUnverifiable(source, 'FEED_OFFLINE', `Fed H.10 HTTP ${res.status}`);
    }
    const text = await res.text();
    return parseFedH10Csv(text, url);
  } catch (e) {
    const msg = String((e as Error).message || e);
    const isTimeout = msg.toLowerCase().includes('abort') || msg.toLowerCase().includes('timeout');
    return makeUnverifiable(source, isTimeout ? 'FEED_TIMEOUT' : 'FEED_OFFLINE', `Fed H.10 fetch failed: ${msg}`);
  } finally {
    clearTimeout(timer);
  }
}
