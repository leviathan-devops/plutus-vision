// week.ts - one week's evidence for the spine: the contract between the evidence plane (the harvest) and the
// engine (run.ts). It is the port of e1-tool's mechanical data plane into the spine's own types: a Protocol A
// extraction (options.ts), analyst statements (sources/analyst.ts), an exchange arena input (p7exchange.ts)
// and the Fed H.10 release of record. One file per (asset, week): m1/evidence/weeks/<asset>/<monday>.json.
// A week without its file is a named absence: loadWeekEvidence returns null and run.ts keeps its refusal.
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { E1Refusal } from '../refusals';
import { isRecord } from '../guard';
import type { Extraction } from '../options';
import type { AnalystStatement } from '../sources/analyst';
import type { ArenaInput } from '../p7exchange';

export const EVIDENCE_SCHEMA = 'pv-e1-evidence/1';

/** One Protocol A page the reader kept: the post's identity and the hash of what was read. */
export interface EvidencePage {
  date: string;                 // the expiry day the board assigns (ISO)
  url: string;
  published: string;            // the instant the page states it was published (ISO)
  kind: 'image' | 'text';       // what was read: the embedded table image, or the page's text lines
  rows: number;
  content_sha256: string;       // sha256 of the bytes read (the image, or the page's evidence lines)
}
export interface ExcludedDay { date: string; published: string | null; reason: string }

/** The spine's Protocol A extraction for one week, with the pages it was merged from. */
export interface WeekExtraction extends Extraction {
  pages: EvidencePage[];
  excluded_days: ExcludedDay[];
  spots_basis: string;
  options_cutoff: string;       // the operator's rule: the boards that count were published by Friday 17:00 New York
}

export interface AnalystSource { id: string; tier: 1 | 2 | 3; published: string; author: string; url: string; quote: string; levels: number[] }

export interface H10OfRecord {
  release: string;              // YYYYMMDD
  url: string;
  column: string;               // the ISO date of the release's last column
  published_at: string;         // 16:15 New York on the release date
  rates: Record<string, number>;
}

export interface ExchangeAttempt { url: string; http: number | null; openInterestHits: number | null }
export interface ExchangeEvidence {
  arena: ArenaInput | null;
  missing: 'P7_EXCHANGE_SOURCE_MISSING' | 'P7_NO_TIER1_WALL' | null;
  attempts: ExchangeAttempt[];
  reason: string;
}

export interface WeekEvidence {
  schema: typeof EVIDENCE_SCHEMA;
  asset: string;
  week_monday: string;
  protocol_a: { extraction: WeekExtraction; sha256: string } | null;
  h10: H10OfRecord | null;
  analysts: { statements: AnalystStatement[]; sources: AnalystSource[]; capture_sha256: string } | null;
  exchange: ExchangeEvidence;
  provenance: { built_at: string; built_by: string; inputs: string[]; notes: string[] };
}

export function evidencePath(root: string, asset: string, monday: string): string {
  return `${root}m1/evidence/weeks/${asset}/${monday}.json`;
}
export function sha256Text(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
/** Read a week's evidence. Null when the file is absent (the caller refuses by name). The bytes are refused when
 *  the file is not this schema or not this (asset, week). */
/** The shape of a week's evidence file, checked field by field as far as this loader reads it; the engine's own
 *  modules then validate their part and refuse a bad record by name (options.ts, sources/protocolA.ts, p4.ts). */
export function isWeekEvidence(v: unknown): v is WeekEvidence {
  if (!isRecord(v) || v.schema !== EVIDENCE_SCHEMA || typeof v.asset !== 'string' || typeof v.week_monday !== 'string') return false;
  if (v.protocol_a !== null) {
    if (!isRecord(v.protocol_a) || !isRecord(v.protocol_a.extraction) || typeof v.protocol_a.sha256 !== 'string') return false;
    const x = v.protocol_a.extraction;
    if (typeof x.published_at !== 'string' || !isRecord(x.spot_at_publication) || !Array.isArray(x.expiries) || !isRecord(x.image)) return false;
  }
  if (v.h10 !== null && !isRecord(v.h10)) return false;
  if (v.analysts !== null && (!isRecord(v.analysts) || !Array.isArray(v.analysts.statements))) return false;
  if (!isRecord(v.exchange) || !Array.isArray(v.exchange.attempts) || !isRecord(v.provenance)) return false;
  return true;
}
/** Read a week's evidence. Null when the file is absent (the caller refuses by name). A file that is not this
 *  schema, not this (asset, week), or not the shape the engine reads is refused by name, never cast. */
export function loadWeekEvidence(root: string, asset: string, monday: string): { evidence: WeekEvidence; path: string; sha256: string } | null {
  const path = evidencePath(root, asset, monday);
  if (!existsSync(path)) return null;
  const text = readFileSync(path, 'utf8');
  const v: unknown = JSON.parse(text);
  if (!isRecord(v) || !('schema' in v) || v.schema !== EVIDENCE_SCHEMA)
    throw new E1Refusal('E1_EVIDENCE_HASH_MISMATCH', `WEEK_EVIDENCE_SCHEMA: ${path} is not ${EVIDENCE_SCHEMA} - rebuild it with bun m1/src/harvest.ts`);
  if (!isWeekEvidence(v))
    throw new E1Refusal('E1_EVIDENCE_HASH_MISMATCH', `WEEK_EVIDENCE_SHAPE: ${path} is not the shape the engine reads - rebuild it with bun m1/src/harvest.ts`);
  if (v.asset !== asset || v.week_monday !== monday)
    throw new E1Refusal('E1_IDENTITY_INVALID', `WEEK_EVIDENCE_IDENTITY: ${path} is (${v.asset}, ${v.week_monday}), asked for (${asset}, ${monday})`);
  return { evidence: v, path, sha256: sha256Text(text) };
}
/** The publication spots of every pair on the board, in the spine's pair spelling, from the H.10 release of
 *  record (the Fed's convention: dollars per euro, pound, Aussie and Kiwi; yen, francs, crowns, Canadian dollars
 *  per dollar). A pair the release does not quote is absent and options.ts refuses by name when a board row needs it. */
export function spotsFromH10(rates: Record<string, number>): { spots: Record<string, number>; derived: string[] } {
  const spots: Record<string, number> = {}; const derived: string[] = [];
  const put = (pair: string, v: number | undefined, basis: string) => { if (v !== undefined && Number.isFinite(v) && v > 0) { spots[pair] = v; if (basis) derived.push(`${pair}: ${basis}`); } };
  put('EURUSD', rates.EUR, ''); put('GBPUSD', rates.GBP, ''); put('AUDUSD', rates.AUD, ''); put('NZDUSD', rates.NZD, '');
  put('USDJPY', rates.JPY, ''); put('USDCHF', rates.CHF, ''); put('USDCAD', rates.CAD, ''); put('USDSEK', rates.SEK, '');
  if (rates.EUR && rates.GBP) put('EURGBP', rates.EUR / rates.GBP, `${rates.EUR} / ${rates.GBP} (H.10 EUR and GBP)`);
  return { spots, derived };
}
