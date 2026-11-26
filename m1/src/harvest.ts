// harvest.ts - build one week's evidence for the spine from e1-tool's mechanical acquisition.
// Usage: bun m1/src/harvest.ts --asset DXY --week 2026-11-09 --tool-run e1-tool/out/DXY-2026-11-09 \
//          --analysts e1/runs/2026-11-09-DXY/inputs/analysts.json
// Writes m1/evidence/weeks/<asset>/<monday>.json (the contract of m1/src/evidence/week.ts).
//
// What it does, and the rule each step follows:
//  - Protocol A: the pages e1-tool kept (its durable run), re-asserted against the operator's options rule
//    (a board counts only if it was published by Friday 17:00 New York before the week); a page published later is
//    moved to excluded_days with the reason. The merged extraction carries the LATEST kept publication time, so the
//    spine's own cutoff check (Monday 09:00 London) sees the worst case.
//  - Publication spots: the Fed H.10 release of record (e1-tool's h10 stage), the Fed's convention.
//  - Analysts: the capture's quotes become AnalystStatements. The tier is by INSTITUTION by the canon's table
//    (Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md:1190-1195: ING Economics and forex.com are Tier 1; FXStreet,
//    TradingView Community and VT Markets Tier 2; Continuum Economics and OneUpTrader Tier 3); independence is
//    counted by desk, so two notes of one desk are one source. The side is read ONLY from the quote's own words
//    in the clause the level sits in (the text since the last "|"): "resistan", "R<n>" or "high" -> resistance;
//    "support", "S<n>" or "low" -> support; otherwise "range". A level written in shorthand (102.95/99) takes the
//    side of the nearest level the quote spells out.
//  - Exchange: e1-tool's ICE/CME attempt; no data -> P7_EXCHANGE_SOURCE_MISSING with the reason (the spine then
//    applies its named option-wall fallback; it never invents an arena).
// Every value that crosses a boundary into this file (the tool's stored results, the analyst capture) is NARROWED
// by a validator below; a shape this harvester does not know refuses with HARVEST_SHAPE_INVALID, never a cast.
import { Database } from 'bun:sqlite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { wallClockToUtc, runWindow } from './window';
import { EVIDENCE_SCHEMA, evidencePath, sha256Text, spotsFromH10, type AnalystSource, type EvidencePage, type ExcludedDay, type ExchangeAttempt, type H10OfRecord, type WeekEvidence, type WeekExtraction } from './evidence/week';
import type { AnalystStatement } from './sources/analyst';
import { isRecord } from './guard';

const ROOT = new URL('../../', import.meta.url).pathname;
const NY = 'America/New_York';
const HOUR_MS = 3_600_000;

interface ToolRow { pair: string; strike: number; notional: number; unit: 'bn' | 'mn'; currency: string; date: string; evidence: string }
interface ToolPage { date: string; url: string; published: string; kind: 'image' | 'text'; rows: ToolRow[] }
interface ToolProtocolA { pages: ToolPage[]; excluded: ExcludedDay[] }
interface ToolDerivatives { status: string; attempts: ExchangeAttempt[] }
interface AnalystSourceCapture { id: string; tier: 1 | 2 | 3; published_utc: string; author: string; url: string; quote: string; levels: number[] }
interface AnalystCapture { sources: AnalystSourceCapture[]; no_coverage?: string[]; unclassified_not_scored?: string[] }

// ---- the boundary validators: narrow, never cast ----
function shape(what: string): never {
  throw new Error(`HARVEST_SHAPE_INVALID: ${what} - a stored result does not have the shape this harvester reads; re-measure the acquisition before harvesting`);
}
function str(v: unknown, what: string): string { if (typeof v !== 'string') shape(`${what} is not a string (${JSON.stringify(v)})`); return v; }
function num(v: unknown, what: string): number { if (typeof v !== 'number' || !Number.isFinite(v)) shape(`${what} is not a finite number (${JSON.stringify(v)})`); return v; }
function arr(v: unknown, what: string): unknown[] { if (!Array.isArray(v)) shape(`${what} is not an array (${JSON.stringify(v)})`); return v; }

function toolProtocolA(v: unknown): ToolProtocolA {
  if (!isRecord(v)) shape('the protocol-a result is not an object');
  const pages = arr(v.pages, 'protocol-a pages').map((p, i): ToolPage => {
    if (!isRecord(p)) shape(`page ${i} is not an object`);
    const kind = str(p.kind, `page ${i} kind`);
    if (kind !== 'image' && kind !== 'text') shape(`page ${i} kind "${kind}" is neither image nor text`);
    const rows = arr(p.rows, `page ${i} rows`).map((r, j): ToolRow => {
      if (!isRecord(r)) shape(`page ${i} row ${j} is not an object`);
      const unit = str(r.unit, `page ${i} row ${j} unit`);
      if (unit !== 'bn' && unit !== 'mn') shape(`page ${i} row ${j} unit "${unit}" is neither bn nor mn`);
      return { pair: str(r.pair, `page ${i} row ${j} pair`), strike: num(r.strike, `page ${i} row ${j} strike`), notional: num(r.notional, `page ${i} row ${j} notional`), unit,
        currency: str(r.currency, `page ${i} row ${j} currency`), date: str(r.date, `page ${i} row ${j} date`), evidence: str(r.evidence, `page ${i} row ${j} evidence`) };
    });
    return { date: str(p.date, `page ${i} date`), url: str(p.url, `page ${i} url`), published: str(p.published, `page ${i} published`), kind, rows };
  });
  const excluded = arr(v.excluded, 'protocol-a excluded').map((e, i): ExcludedDay => {
    if (!isRecord(e)) shape(`excluded day ${i} is not an object`);
    return { date: str(e.date, `excluded day ${i} date`), published: null, reason: str(e.reason, `excluded day ${i} reason`) };
  });
  return { pages, excluded };
}
function toolH10(v: unknown): { release: string; url: string; column: string; rates: Record<string, number> } {
  if (!isRecord(v)) shape('the h10 result is not an object');
  if (!isRecord(v.rates)) shape('the h10 rates are not an object');
  const rates: Record<string, number> = {};
  for (const [k, x] of Object.entries(v.rates)) rates[k] = num(x, `h10 rate ${k}`);
  return { release: str(v.release, 'h10 release'), url: str(v.url, 'h10 url'), column: str(v.column, 'h10 column'), rates };
}
function toolDerivatives(v: unknown): ToolDerivatives {
  if (!isRecord(v)) shape('the derivatives result is not an object');
  const attempts = arr(v.attempts, 'derivatives attempts').map((a, i): ExchangeAttempt => {
    if (!isRecord(a)) shape(`derivatives attempt ${i} is not an object`);
    const http = a.http === null ? null : num(a.http, `derivatives attempt ${i} http`);
    const hits = a.openInterestHits === null ? null : num(a.openInterestHits, `derivatives attempt ${i} openInterestHits`);
    return { url: str(a.url, `derivatives attempt ${i} url`), http, openInterestHits: hits };
  });
  return { status: str(v.status, 'derivatives status'), attempts };
}
function analystCapture(v: unknown): AnalystCapture {
  if (!isRecord(v)) shape('the analyst capture is not an object');
  const sources = arr(v.sources, 'analyst sources').map((s, i): AnalystSourceCapture => {
    if (!isRecord(s)) shape(`analyst source ${i} is not an object`);
    const tier = num(s.tier, `analyst source ${i} tier`);
    if (tier !== 1 && tier !== 2 && tier !== 3) shape(`analyst source ${i} tier ${tier} is not 1, 2 or 3 (the canon's table)`);
    return { id: str(s.id, `analyst source ${i} id`), tier, published_utc: str(s.published_utc, `analyst source ${i} published_utc`), author: str(s.author, `analyst source ${i} author`),
      url: str(s.url, `analyst source ${i} url`), quote: str(s.quote, `analyst source ${i} quote`), levels: arr(s.levels, `analyst source ${i} levels`).map((l, j) => num(l, `analyst source ${i} level ${j}`)) };
  });
  const noCoverage = v.no_coverage === undefined ? [] : arr(v.no_coverage, 'analyst no_coverage').map(x => str(x, 'analyst no_coverage entry'));
  const unclassified = v.unclassified_not_scored === undefined ? [] : arr(v.unclassified_not_scored, 'analyst unclassified_not_scored').map(x => str(x, 'analyst unclassified entry'));
  return { sources, no_coverage: noCoverage, unclassified_not_scored: unclassified };
}

/** One settled result of the tool's durable run. The store keeps task kinds as quoted identifiers ("e1-h10").
 *  A run that was refused and resumed leaves its earlier attempts' rows in the same store (measured 2026-11-26:
 *  32 rows for 14 stages after three refused attempts); the LATEST row of the kind that settled with a result is the
 *  run's result - never an earlier attempt's refusal. */
function toolResult(db: Database, kind: string): unknown {
  const rows: unknown[] = db.query('select rowid as n, json_extract(record, \'$.state.outcome.result\') as r from tasks where kind = ? order by rowid desc').all(`"${kind}"`);
  if (rows.length === 0) shape(`the store's task row for "${kind}"`);
  for (const row of rows) {
    if (typeof row === 'object' && row !== null && 'r' in row && typeof row.r === 'string') return JSON.parse(row.r);
  }
  throw new Error(`HARVEST_STAGE_ABSENT: the tool run holds no settled result for its "${kind}" stage - run the tool for that week first`);
}
function arg(name: string): string {
  const argv = process.argv.slice(2); const i = argv.indexOf(name);
  const v = i === -1 ? undefined : argv[i + 1];
  if (v === undefined) { console.error(`usage: bun m1/src/harvest.ts --asset <DXY|EURUSD|GBPUSD> --week <monday> --tool-run <e1-tool run dir> [--analysts <capture.json>]\n  ${name} is required`); process.exit(2); }
  return v;
}
const iso = (ms: number): string => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');   // ISO to the second: the spine's evidence timestamps carry no milliseconds

/** The operator's options rule: the last instant a board may carry and still count - Friday 17:00 New York. */
function optionsCutoff(monday: string): number {
  const [y, m, d] = monday.split('-').map(Number) as [number, number, number];
  return wallClockToUtc(y, m, d, 17, 0, NY) - 3 * 24 * HOUR_MS;      // the Friday three days before the Monday
}

type Side = AnalystStatement['interpretation'];
/** The side the quote itself gives a level it spells out: the nearest side word of the clause the level sits in; "range" when none. */
function sideOfLiteral(quote: string, at: number): Side {
  const clause = quote.slice(quote.lastIndexOf('|', at) + 1, at).toLowerCase();
  const last = (re: RegExp): number => { const m = [...clause.matchAll(new RegExp(re.source, 'g'))]; return m.length ? m[m.length - 1]!.index! : -1; };
  let res = Math.max(last(/resistan/), last(/\bhighs?\b/)); let sup = Math.max(last(/support/), last(/\blows?\b/));
  if (/^r\d*\b/.test(clause.trim())) res = Math.max(res, 0);          // an R, R1, R2 label at the head of the clause
  if (/^s\d*\b/.test(clause.trim())) sup = Math.max(sup, 0);          // an S, S1, S2 label
  if (res < 0 && sup < 0) return 'range';
  if (res === sup) return 'range';
  return res > sup ? 'resistance' : 'support';
}
/** The statements of one captured source: every level with its quote, its desk, the canon's tier. */
export function statementsOf(source: AnalystSourceCapture, asset: AnalystStatement['asset'], notes: string[]): AnalystStatement[] {
  const published = /^\d{4}-\d{2}-\d{2}$/.test(source.published_utc) ? Date.parse(`${source.published_utc}T23:59:59Z`) : Date.parse(source.published_utc);
  const literal = new Map<number, Side>();
  for (const level of source.levels) { const at = source.quote.indexOf(String(level)); if (at >= 0) literal.set(level, sideOfLiteral(source.quote, at)); }
  const shorthand = source.levels.filter(l => !literal.has(l));
  if (shorthand.length) notes.push(`analyst ${source.id}: level(s) ${shorthand.join(', ')} are written in shorthand in the quote and take the side of the nearest level the quote spells out`);
  return source.levels.map(level => {
    let interpretation = literal.get(level);
    if (interpretation === undefined) {                     // shorthand: the side of the nearest level the quote spells out
      let best: { d: number; s: Side } | null = null;
      for (const [l, s] of literal) { const d = Math.abs(l - level); if (!best || d < best.d) best = { d, s }; }
      interpretation = best ? best.s : 'range';
    }
    return { source_id: source.id, source_tier: source.tier, published_at: published, asset, level, interpretation, quoted_span: `${source.quote} - ${source.url}` };
  });
}

export function harvest(asset: string, monday: string, toolRun: string, analystsCapture: string | null, root = ROOT): { path: string; sha256: string; evidence: WeekEvidence } {
  const notes: string[] = [];
  const w = runWindow(asset, monday);
  const assetId = asset as AnalystStatement['asset'];   // runWindow has just refused every asset outside DXY, EURUSD and GBPUSD
  const optCutoff = optionsCutoff(monday);
  const storePath = `${toolRun}/e1-run.durable.sqlite`;
  if (!existsSync(storePath)) throw new Error(`HARVEST_RUN_ABSENT: ${storePath} - the tool has no run for (${asset}, ${monday}) there; run e1-tool for that week first`);
  const db = new Database(storePath, { readonly: true });
  const pa = toolProtocolA(toolResult(db, 'e1-protocol-a'));
  const h10raw = toolH10(toolResult(db, 'e1-h10'));
  const dv = toolDerivatives(toolResult(db, 'e1-derivatives'));
  db.close();

  // Protocol A, the operator's rule re-asserted on every page
  const kept: ToolPage[] = []; const excluded: ExcludedDay[] = pa.excluded;
  for (const p of pa.pages) {
    const pub = Date.parse(p.published);
    if (!(pub <= optCutoff)) { excluded.push({ date: p.date, published: iso(pub), reason: `published ${p.published}, after the operator's options cutoff ${iso(optCutoff)} (Friday 17:00 New York)` }); continue; }
    kept.push(p);
  }
  if (!kept.length) throw new Error(`HARVEST_NO_BOARD: no Protocol A board of the tool run was published by ${iso(optCutoff)}`);
  kept.sort((a, b) => Date.parse(a.published) - Date.parse(b.published));
  const latest = kept[kept.length - 1]!;
  const pages: EvidencePage[] = kept.map(p => ({ date: p.date, url: p.url, published: iso(Date.parse(p.published)), kind: p.kind, rows: p.rows.length,
    content_sha256: sha256Text(JSON.stringify(p.rows.map(r => [r.pair, r.strike, r.notional, r.unit, r.currency, r.date, r.evidence]))) }));
  // expiries: one entry per (board date, pair, currency); a strike stated twice on the page sums its notionals
  const byKey = new Map<string, { date: string; cut: string; pair: string; notional_ccy: string; strikes: Map<number, number> }>();
  for (const p of kept) for (const r of p.rows) {
    const pair = r.pair.replace('/', '');
    // the cut is read from the board's own title; a board that does not name it is not a Protocol A board
    if (!/10am-new-york-cut/.test(p.url)) shape(`the board ${p.url} does not name its cut in the page title (every Protocol A board is a 10am New York cut post) - read the page and record the cut, or exclude the board`);
    const cut = '10am NY';
    const k = `${r.date}|${pair}|${r.currency}|${cut}`;
    const e = byKey.get(k) ?? byKey.set(k, { date: r.date, cut, pair, notional_ccy: r.currency, strikes: new Map() }).get(k)!;
    e.strikes.set(r.strike, (e.strikes.get(r.strike) ?? 0) + r.notional * (r.unit === 'bn' ? 1e9 : 1e6));
  }
  const expiries = [...byKey.values()].map(e => ({ date: e.date, cut: e.cut, pair: e.pair, notional_ccy: e.notional_ccy, strikes: [...e.strikes.entries()].sort((a, b) => a[0] - b[0]) as [number, number][] }));
  const h10: H10OfRecord = { release: h10raw.release, url: h10raw.url, column: h10raw.column, rates: h10raw.rates,
    published_at: iso(wallClockToUtc(+h10raw.release.slice(0, 4), +h10raw.release.slice(4, 6), +h10raw.release.slice(6, 8), 16, 15, NY)) };
  const { spots, derived } = spotsFromH10(h10raw.rates);
  for (const d of derived) notes.push(`publication spot ${d}`);
  notes.push(`publication spots are the Fed H.10 release of record ${h10.release} (column ${h10.column}), not the board's own spot line`);
  const extraction: WeekExtraction = { published_at: iso(Date.parse(latest.published)), cutoff_status: Date.parse(latest.published) <= w.cutoffUtc ? 'BEFORE_CUTOFF' : 'AFTER_CUTOFF',
    spot_at_publication: spots, expiries, image: { sha256: sha256Text(JSON.stringify(pages)) }, source_url: latest.url, pages, excluded_days: excluded, spots_basis: `Fed H.10 ${h10.release} column ${h10.column}`, options_cutoff: iso(optCutoff) };
  notes.push(`the image hash is the hash of what the reader kept for each page (its rows with their evidence lines), not of an image file`);
  notes.push(`cutoff_status is judged by the latest kept publication ${extraction.published_at} against the spine's Monday 09:00 London cutoff`);

  // Analysts: the capture's quotes
  let analysts: WeekEvidence['analysts'] = null;
  if (analystsCapture) {
    const text = readFileSync(analystsCapture, 'utf8'); const cap = analystCapture(JSON.parse(text));
    const sources: AnalystSource[] = cap.sources.map(s => ({ id: s.id, tier: s.tier, published: s.published_utc, author: s.author, url: s.url, quote: s.quote, levels: s.levels }));
    const statements = cap.sources.flatMap(s => statementsOf(s, assetId, notes));
    analysts = { statements, sources, capture_sha256: sha256Text(text) };
    notes.push(`analyst tiers are by institution by the canon's table (ING Economics and forex.com Tier 1; FXStreet, TradingView Community, VT Markets Tier 2; Continuum Economics, OneUpTrader Tier 3); a desk's notes are one independent source`);
    notes.push(`an analyst side is read only from the quote's own words; a quote that names none gives "range"`);
    for (const n of cap.no_coverage) notes.push(`no coverage: ${n}`);
    for (const n of cap.unclassified_not_scored) notes.push(`not scored: ${n}`);
  } else notes.push('analysts: no capture given; the P4 dimension stays 0 for this week');

  // Exchange: the attempt, with its named fallback
  const exchange: WeekEvidence['exchange'] = { arena: null, missing: dv.status.startsWith('[NO DATA') ? 'P7_EXCHANGE_SOURCE_MISSING' : null, attempts: dv.attempts,
    reason: `${dv.status} ${dv.attempts.map(a => `${a.url} -> HTTP ${a.http}, open-interest hits ${a.openInterestHits}`).join('; ')}` };

  const evidence: WeekEvidence = { schema: EVIDENCE_SCHEMA, asset, week_monday: monday, protocol_a: { extraction, sha256: sha256Text(JSON.stringify(extraction)) }, h10, analysts, exchange,
    provenance: { built_at: new Date().toISOString(), built_by: 'm1/src/harvest.ts', inputs: [`${toolRun}/e1-run.durable.sqlite`, ...(analystsCapture ? [analystsCapture] : [])], notes } };
  const path = evidencePath(root, asset, monday);
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  const body = JSON.stringify(evidence, null, 1) + '\n';
  writeFileSync(path, body);
  return { path, sha256: sha256Text(body), evidence };
}

/** A week's evidence from M1's static Protocol A fixture, for a week M1 measured before the harvest existed. The
 *  fixture's bytes are carried as they are; nothing is added and nothing is guessed: no H.10 release, no analyst
 *  capture and no exchange attempt are each a named null here and a named missing_data row in the card. */
export function fromFixture(asset: string, monday: string, fixturePath: string, root = ROOT): { path: string; sha256: string; evidence: WeekEvidence } {
  const w = runWindow(asset, monday);
  const text = readFileSync(fixturePath, 'utf8'); const raw: unknown = JSON.parse(text);
  if (!isRecord(raw)) shape('the Protocol A fixture is not an object');
  const publishedAt = str(raw.published_at, 'fixture published_at'); const pubMs = Date.parse(publishedAt);
  if (!Number.isFinite(pubMs) || pubMs > w.cutoffUtc)
    throw new Error(`P3_EVIDENCE_AFTER_CUTOFF: the fixture ${fixturePath} was published "${publishedAt}", not before the cutoff of (${asset}, ${monday}) - it is not that week's evidence; harvest the week: bun m1/src/harvest.ts --asset ${asset} --week ${monday} --tool-run <e1-tool run dir>`);
  const sourceUrl = str(raw.source_url, 'fixture source_url');
  if (!sourceUrl.startsWith('https://')) shape('fixture source_url is not https');
  const imageSha: unknown = isRecord(raw.image) ? raw.image.sha256 : undefined;
  if (typeof imageSha !== 'string' || !/^[0-9a-f]{64}$/.test(imageSha)) shape('fixture image.sha256 is not 64 hex');
  if (!isRecord(raw.spot_at_publication)) shape('fixture spot_at_publication is not an object');
  const spots: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw.spot_at_publication)) spots[k] = num(v, `fixture spot ${k}`);
  if (!Array.isArray(raw.expiries)) shape('fixture expiries is not an array');
  const expiries: WeekExtraction['expiries'] = raw.expiries.map((e, i) => {
    if (!isRecord(e) || !Array.isArray(e.strikes)) shape(`fixture expiries[${i}]`);
    return { date: str(e.date, `fixture expiries[${i}].date`), cut: str(e.cut, `fixture expiries[${i}].cut`), pair: str(e.pair, `fixture expiries[${i}].pair`), notional_ccy: str(e.notional_ccy, `fixture expiries[${i}].notional_ccy`),
      strikes: e.strikes.map((s, j): [number, number] => { if (!Array.isArray(s) || s.length !== 2) shape(`fixture expiries[${i}].strikes[${j}] is not a [strike, notional] pair`); return [num(s[0], `fixture expiries[${i}].strikes[${j}] strike`), num(s[1], `fixture expiries[${i}].strikes[${j}] notional`)]; }) };
  });
  const pages: EvidencePage[] = [{ date: iso(pubMs).slice(0, 10), url: sourceUrl, published: iso(pubMs), kind: 'image', rows: expiries.reduce((n, e) => n + e.strikes.length, 0), content_sha256: imageSha }];
  const extraction: WeekExtraction = { published_at: iso(pubMs), cutoff_status: 'BEFORE_CUTOFF', spot_at_publication: spots, expiries, image: { sha256: imageSha }, source_url: sourceUrl, pages, excluded_days: [],
    spots_basis: `Protocol A table spot at publication ${iso(pubMs)} (the M1 fixture)`, options_cutoff: iso(optionsCutoff(monday)) };
  const evidence: WeekEvidence = { schema: EVIDENCE_SCHEMA, asset, week_monday: monday, protocol_a: { extraction, sha256: sha256Text(JSON.stringify(extraction)) }, h10: null, analysts: null,
    exchange: { arena: null, missing: 'P7_EXCHANGE_SOURCE_MISSING', attempts: [], reason: 'not attempted: M1 measured this week before the harvest existed' },
    provenance: { built_at: new Date().toISOString(), built_by: 'm1/src/harvest.ts --fixture', inputs: [fixturePath], notes: [
      'built from the M1 static Protocol A fixture; its bytes are carried as they are',
      'no Fed H.10 release of record: the fixture publication spots are used as they are',
      'no analyst capture: the Analyst Consensus dimension is 0 for this week (named in the card)',
      'no exchange attempt: P7_EXCHANGE_SOURCE_MISSING'] } };
  const path = evidencePath(root, asset, monday);
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  const body = JSON.stringify(evidence, null, 1) + '\n';
  writeFileSync(path, body);
  return { path, sha256: sha256Text(body), evidence };
}

if (import.meta.main) {
  const asset = arg('--asset'); const monday = arg('--week');
  const fi = process.argv.indexOf('--fixture'); const ti = process.argv.indexOf('--tool-run'); const ai = process.argv.indexOf('--analysts');
  // EXACTLY ONE SOURCE: the tool's acquisition for the week, or M1's fixture for a week M1 measured. Never both, never neither.
  if ((fi === -1) === (ti === -1) || (fi !== -1 && ai !== -1)) {
    console.error('usage: bun m1/src/harvest.ts --asset <DXY|EURUSD|GBPUSD> --week <monday> (--tool-run <e1-tool run dir> [--analysts <capture.json>] | --fixture <M1 extraction.json>)\n  exactly one source: --tool-run, or --fixture (which takes no --analysts)');
    process.exit(2);
  }
  const { path, sha256, evidence } = fi !== -1 ? fromFixture(asset, monday, process.argv[fi + 1]!) : harvest(asset, monday, process.argv[ti + 1]!, ai === -1 ? null : process.argv[ai + 1]!);
  const x = evidence.protocol_a!.extraction; const st = evidence.analysts?.statements ?? [];
  const tiers = { 1: 0, 2: 0, 3: 0 }; for (const s of st) tiers[s.source_tier]++;
  const sides = { support: 0, resistance: 0, range: 0 }; for (const s of st) sides[s.interpretation]++;
  console.log(`evidence ${path} sha256 ${sha256}`);
  console.log(`protocol A: ${x.pages.length} board(s) kept (${x.pages.map(p => `${p.date} ${p.kind} ${p.rows} rows`).join('; ')}), ${x.excluded_days.length} excluded; latest publication ${x.published_at} -> ${x.cutoff_status}; ${x.expiries.length} expiry rows, ${x.expiries.reduce((n, e) => n + e.strikes.length, 0)} strikes`);
  const h = evidence.h10;
  console.log(h ? `spots: the H.10 release of record ${h.release}, column ${h.column}: ${Object.keys(x.spot_at_publication).length} pairs` : `spots: NO H.10 release of record - ${x.spots_basis} (${Object.keys(x.spot_at_publication).length} pairs)`);
  console.log(evidence.analysts ? `analysts: ${st.length} statements from ${evidence.analysts.sources.length} sources; by tier 1/2/3: ${tiers[1]}/${tiers[2]}/${tiers[3]}; by side: support ${sides.support}, resistance ${sides.resistance}, range ${sides.range}` : 'analysts: NO capture - the Analyst Consensus dimension is 0 for this week');
  console.log(`exchange: ${evidence.exchange.missing ?? 'arena acquired'} - ${evidence.exchange.reason}`);
  for (const n of evidence.provenance.notes) console.log(`  note: ${n}`);
}
