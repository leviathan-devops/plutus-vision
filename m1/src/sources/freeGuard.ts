// freeGuard.ts - $0 Free Data Stack enforcement & typed FeedOutcome contracts (Wave W2 / ST-04 / AP-B5).
// Mechanically refuses any paid market-data vendor URL or paid API-key query/header parameter.
// Offline/timeout/403 feeds ALWAYS return typed UNVERIFIABLE - never fabricated quotes or placeholders.

export type FeedErrorCode =
  | 'PAID_ENDPOINT_REFUSED'
  | 'FEED_OFFLINE'
  | 'FEED_TIMEOUT'
  | 'FEED_PARSE_ERROR'
  | 'FEED_INVALID_PAYLOAD';

export type FeedOutcome<T> =
  | { status: 'LIVE'; source: string; fetchedAtMs: number; costUsd: 0; data: T }
  | { status: 'UNVERIFIABLE'; source: string; fetchedAtMs: number; costUsd: 0; code: FeedErrorCode; detail: string };

const PAID_VENDOR_HOSTS = [
  'api.polygon.io',
  'polygon.io',
  'api.twelvedata.com',
  'twelvedata.com',
  'bloomberg.com',
  'refinitiv.com',
  'ondemand.websol.barchart.com',
  'barchart.com/ondemand',
  'api.benzinga.com',
  'finnhub.io',
  'marketdata.app',
];

const PAID_KEY_PATTERN = /(?:[?&](?:api_?key|apikey|token|subscription_key|x-api-key)=)/i;

/**
 * Pure $0 endpoint policy gate. Returns null if the endpoint is compliant,
 * or a typed refusal detail string if a paid vendor or paid API key parameter is detected.
 */
export function checkZeroCostEndpoint(urlOrTarget: string): string | null {
  const lower = urlOrTarget.trim().toLowerCase();
  if (!lower) return 'PAID_ENDPOINT_REFUSED: empty endpoint target';
  for (const host of PAID_VENDOR_HOSTS) {
    if (lower.includes(host)) {
      return `PAID_ENDPOINT_REFUSED: endpoint "${urlOrTarget}" matches banned paid vendor "${host}" (Blueprint §5.3 / AP-B5 enforces $0 stack)`;
    }
  }
  if (PAID_KEY_PATTERN.test(urlOrTarget)) {
    return `PAID_ENDPOINT_REFUSED: endpoint "${urlOrTarget}" embeds a paid API key/token query parameter ($0 stack forbids paid keys)`;
  }
  return null;
}

export function assertZeroCostEndpoint(urlOrTarget: string): void {
  const err = checkZeroCostEndpoint(urlOrTarget);
  if (err !== null) throw new Error(err);
}

export function makeUnverifiable<T>(source: string, code: FeedErrorCode, detail: string): FeedOutcome<T> {
  return { status: 'UNVERIFIABLE', source, fetchedAtMs: Date.now(), costUsd: 0, code, detail };
}

export function makeLive<T>(source: string, data: T): FeedOutcome<T> {
  return { status: 'LIVE', source, fetchedAtMs: Date.now(), costUsd: 0, data };
}

export function isFinitePositive(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}
