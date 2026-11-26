/**
 * protocolA.ts - Pillar 3 data collection, the canon's Protocol A (5.3.3 lines 808-860).
 * One browser, one page at a time: the investinglive day page of each relevant day, read in the
 * page's own context. A day page is an image board (a figure image named FXO DDMMYY.jpg) or a text
 * board (pair lines and row lines). Temporal rule: a page counts only if it was published before
 * the cut-off. A page that cannot be read is a refusal, never a quiet exclusion.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PageExecutor } from "./browser.ts";
import { Judge } from "./judge.ts";
import { BASE_CURRENCY, PAIRS, readImageBoard, strikePlausible, type BoardRow, type Currency, type Thresholds, type UnclearRow } from "./reconcile.ts";
import { arrayField, isRecord, numberField, recordField, stringField } from "./json.ts";
import { expirySlug, plusDays, type Boundaries } from "./boundary.ts";
import { STRIKE_RANGE, TIER2_USD } from "./constants.ts";
import { refuse } from "./refusal.ts";

export interface DayPage {
  readonly date: string;
  /** the address that resolved; the canon's dated form when the plain one did not */
  readonly url: string;
  /** the instant the page states it was published, ISO */
  readonly published: string;
  readonly kind: "image" | "text";
  readonly rows: readonly BoardRow[];
  readonly unclear: readonly UnclearRow[];
}

export interface ExcludedDay {
  readonly date: string;
  readonly reason: string;
}

export interface ProtocolAResult {
  readonly pages: readonly DayPage[];
  readonly excluded: readonly ExcludedDay[];
  /** every row of every page that passed the temporal rule */
  readonly rows: readonly BoardRow[];
  readonly unclear: readonly UnclearRow[];
}

interface PageFields {
  readonly url: string;
  readonly title: string;
  /** null when the page states no publication time */
  readonly published: string | null;
  readonly boards: readonly { readonly alt: string; readonly src: string }[];
  readonly lines: readonly string[];
}

/** What one day page states about itself: its address, title, publication time (JSON-LD datePublished), board images and article lines. */
export const PAGE_FIELDS = String.raw`(async () => {
  const parsed = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? "").map((t) => { try { return JSON.parse(t); } catch (e) { return null; } }).filter((v) => v !== null);
  const nodes = parsed.flatMap((v) => Array.isArray(v) ? v : (v !== null && typeof v === "object" && Array.isArray(v["@graph"]) ? v["@graph"] : [v]));
  const articles = nodes.filter((v) => v !== null && typeof v === "object" && (v["@type"] === "NewsArticle" || v["@type"] === "Article"));
  const art = articles[0];
  const node = document.querySelector('article') ?? document.querySelector('main') ?? document.body;
  // THE BOARD IS THE POST'S OWN STRUCTURE (measured 2026-11-26 on three posts of three eras). Every board post runs
  // from the heading "A look at what is on the board for today" (a bullet in the summary) to the footer "For more
  // information on how to use this data". In between: the article's ILLUSTRATION (a plain picture in nested divs -
  // gold letters over a photo of a trader), the first sentence of commentary, and THE BOARD - the one picture the site
  // embeds in a <figure>. The picture's name changed with every era (FXO-ddmmyy.jpg, a date stamp, a hash); the figure
  // never did. A lazy picture reads 0x0 on a fresh navigation, so the figure's pictures are asked to load and waited
  // for (briefly) before their size is read; none of them means a text board.
  const norm = (t) => (t ?? "").replace(/\s+/g, " ").trim();
  const ownText = (el) => norm([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" "));
  const START = /^A look at what is on the board for today/i;
  const STOP = /^For more information on how to use this data/i;
  let inside = false, seen = 0;
  const pictures = [];
  for (const el of node.querySelectorAll("*")) {
    if (!inside) { if (START.test(ownText(el))) inside = true; continue; }
    if (STOP.test(ownText(el))) break;
    if (++seen > 1500) break;
    if (el.tagName === "FIGURE" && (el.parentElement?.closest("figure") ?? null) === null) for (const img of el.querySelectorAll("img")) pictures.push(img);
  }
  for (const img of pictures) { img.loading = "eager"; img.scrollIntoView(); }
  await Promise.all(pictures.map((img) => img.complete ? null : Promise.race([new Promise((done) => { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }), new Promise((done) => setTimeout(done, 8000))])));
  const sized = pictures.filter((img) => img.naturalWidth >= 600);
  // a picture that would not load in time is still the figure's picture: when it is the only one, it is the board, and
  // the reader's own minimum-bytes check guards the download
  const boards = (sized.length > 0 ? sized : pictures.length === 1 ? pictures : []).map((img) => ({ alt: img.getAttribute('alt') ?? "", src: (img.currentSrc || img.getAttribute('src') || "") }));
  return {
    url: location.href,
    title: document.title,
    published: art === undefined || art === null || typeof art.datePublished !== "string" ? null : art.datePublished,
    boards,
    lines: node.innerText.split("\n").map((t) => t.trim()).filter((t) => t.length > 0)
  };
})()`;

/** The page's own context downloads its board: the session and headers of the page that shows it. */
export const pageImage = (src: string): string => String.raw`(async () => {
  const r = await fetch(${JSON.stringify(src.split("?")[0])});
  const b = new Uint8Array(await r.arrayBuffer());
  let s = "";
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return { status: r.status, type: r.headers.get("content-type"), bytes: b.length, b64: btoa(s) };
})()`;

const ORDERS = "https://investinglive.com/orders/";
/** A pair line of a text board. */
const TEXT_PAIR = new RegExp(`^(?:${PAIRS.join("|")})$`);
/** A row line of a text board: "1.1250 (EUR 624.89 mn)", "159.00 (US$ 1.65 bn)". */
const TEXT_ROW = /^(\d{1,3}\.\d{2,5})\s*\((EUR|US\$|GBP|AUD|NZD)\s*([\d,]+(?:\.\d+)?)\s*(bn|mn)\)$/i;
const TEXT_CURRENCY: Readonly<Record<string, Currency>> = { EUR: "EUR", US$: "USD", GBP: "GBP", AUD: "AUD", NZD: "NZD" };
/** A JPEG of this board is at least this long; anything shorter is an error page, not a picture. */
const MIN_BOARD_BYTES = 10_000;

function parsePageFields(raw: unknown, date: string): PageFields {
  if (!isRecord(raw)) refuse("PAGE_FIELDS_UNREADABLE", `the ${date} day page returned no fields: ${JSON.stringify(raw).slice(0, 200)}`, "the page structure changed; re-measure PAGE_FIELDS");
  const url = stringField(raw, "url");
  const title = stringField(raw, "title");
  if (url === undefined || title === undefined) refuse("PAGE_FIELDS_UNREADABLE", `the ${date} day page returned no address or title: ${JSON.stringify(raw).slice(0, 200)}`, "the page structure changed; re-measure PAGE_FIELDS");
  const boards = (arrayField(raw, "boards") ?? []).flatMap((b) => {
    const alt = isRecord(b) ? stringField(b, "alt") : undefined;
    const src = isRecord(b) ? stringField(b, "src") : undefined;
    return alt === undefined || src === undefined ? [] : [{ alt, src }];
  });
  return { url, title, published: stringField(raw, "published") ?? null, boards, lines: (arrayField(raw, "lines") ?? []).filter((l): l is string => typeof l === "string") };
}

/** A text board: a pair line, then its row lines, until a line that is neither. Every line of the block must fit. */
function readTextBoard(lines: readonly string[], pageDate: string, url: string): { readonly rows: readonly BoardRow[]; readonly unclear: readonly UnclearRow[] } {
  const rows: BoardRow[] = [];
  const unclear: UnclearRow[] = [];
  let pair: string | null = null;
  let pairAt = -1;
  let rowsOfPair = 0;
  let end = lines.length;
  for (const [i, line] of lines.entries()) {
    if (TEXT_PAIR.test(line)) {
      if (pair !== null && rowsOfPair === 0) refuse("BOARD_TEXT_UNPARSEABLE", `${pageDate}: the pair ${pair} has no row in ${url}`, "the text board's grammar changed; re-measure it");
      pair = line;
      pairAt = i;
      rowsOfPair = 0;
      continue;
    }
    const m = TEXT_ROW.exec(line);
    if (m === null) {
      if (pair !== null) {
        end = i;
        break;
      }
      continue;
    }
    if (pair === null) refuse("BOARD_TEXT_UNPARSEABLE", `${pageDate}: the row "${line}" appears before any pair line in ${url}`, "the text board's grammar changed; re-measure it");
    const quoted = TEXT_CURRENCY[m[2]];
    const base = BASE_CURRENCY[pair];
    if (quoted !== base) {
      refuse("BOARD_CURRENCY_MISMATCH", `${pageDate}: ${pair} ${m[1]} quotes its notional in ${m[2]} but the pair's base currency is ${base} (line ${i}: "${line}")`, "the board's quoting convention changed; re-measure it before converting");
    }
    const strike = Number(m[1]);
    if (!strikePlausible(pair, strike)) {
      // M-24: a row outside its pair's range is not a strike - UNCLEAR, named, never a row
      unclear.push({ pair, date: pageDate, field: "strike", reason: `outside the pair's range ${STRIKE_RANGE[pair]?.join("..") ?? "(any)"}: ${m[1]} is not a ${pair} strike (M-24)`, evidence: `${url} line ${i} (pair line ${pairAt}): "${line}"` });
      rowsOfPair += 1;
      continue;
    }
    rows.push({ pair, strike, notional: Number(m[3].replace(/,/g, "")), unit: m[4].toLowerCase() === "bn" ? "bn" : "mn", currency: quoted, date: pageDate, evidence: `${url} line ${i} (pair line ${pairAt}): "${line}"` });
    rowsOfPair += 1;
  }
  if (rows.length + unclear.length === 0) refuse("BOARD_TEXT_UNPARSEABLE", `${pageDate}: no pair line and row line in ${url}`, "the page carries neither a board image nor a text board; re-measure it");
  const second = lines.slice(end + 1).findIndex((line) => TEXT_PAIR.test(line));
  if (second !== -1) refuse("BOARD_TEXT_UNPARSEABLE", `${pageDate}: a second pair block starts at line ${end + 1 + second} of ${url}`, "the page shows more than one board; re-measure it");
  return { rows, unclear };
}

/** The date a board picture's NAME carries, when it carries one - and the site uses TWO orders (measured 2026-11-26):
 *  its own pictures are DAY-MONTH-YEAR (the fixtures' FXO-021126.jpg is the board of 2 November 2026: "FXO 171025.jpg" names
 *  2025-10-17); its date-stamped pictures are MONTH-DAY-YEAR ("8-14-2026-2-18-17-pm.jpg" is the board of 14 August 2026:
 *  "10-17-2025-10-09-00-am.jpg" names 2025-10-17). Any other name carries none, and the page's own publication date
 *  vouches for the day. */
export function boardImageDate(alt: string): string | null {
  const fxo = /^FXO (\d{2})(\d{2})(\d{2})\.jpg$/.exec(alt);
  if (fxo) return `20${fxo[3]}-${fxo[2]}-${fxo[1]}`;
  const stamped = /^(\d{1,2})-(\d{1,2})-(\d{4})-\d{1,2}-\d{1,2}-\d{1,2}/.exec(alt);
  return stamped ? `${stamped[3]}-${stamped[1]!.padStart(2, "0")}-${stamped[2]!.padStart(2, "0")}` : null;
}

/** Download the board image through the page and read it in three passes. */
async function readImageDay(browser: PageExecutor, judge: Judge, fields: PageFields, board: { readonly alt: string; readonly src: string }, date: string, workDir: string, thresholds: Thresholds): Promise<DayPage> {
  const namedDate = boardImageDate(board.alt);
  // a name that carries a date must carry THIS day; a name that carries none is vouched for by the page's publication
  // date, which readDay has already verified against the date asked for
  if (namedDate !== null && namedDate !== date) refuse("BOARD_IMAGE_DATE_MISMATCH", `${date}: the board image of ${fields.url} is named ${board.alt}, which names ${namedDate}`, "the page shows a board of another day; re-measure the page");
  const download: unknown = await browser.evalJs(pageImage(board.src));
  const status = isRecord(download) ? numberField(download, "status") : undefined;
  const b64 = isRecord(download) ? stringField(download, "b64") : undefined;
  if (status !== 200 || b64 === undefined) refuse("BOARD_IMAGE_UNAVAILABLE", `${date}: the board image of ${fields.url} answered ${status ?? "nothing"}`, "the site must serve the image to the page's own session; re-run the stage");
  const bytes = Buffer.from(b64, "base64");
  if (bytes.length < MIN_BOARD_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) refuse("BOARD_IMAGE_UNAVAILABLE", `${date}: the board image of ${fields.url} is ${bytes.length} bytes and not a JPEG`, "the site served something other than the board; re-run the stage");
  mkdirSync(workDir, { recursive: true });
  const file = join(workDir, `FXO-${date.slice(8, 10)}${date.slice(5, 7)}${date.slice(2, 4)}.jpg`);
  writeFileSync(file, bytes);
  const read = await readImageBoard(judge, file, join(workDir, "cells"), date, thresholds);
  return { date, url: fields.url, published: fields.published ?? "", kind: "image", rows: read.rows, unclear: read.unclear };
}

const ORDERS_CANONICAL = "https://investinglive.com/Orders/";
const SITEMAPS = "https://investinglive.com/sitemaps/news/articles/";
const WEEK_MS = 7 * 24 * 3_600_000;

/** The Monday of the ISO week that holds `t` (UTC milliseconds). */
const mondayOf = (t: number): number => t - ((new Date(t).getUTCDay() + 6) % 7) * 24 * 3_600_000;

/** The ISO week of a date, as the site names its sitemaps: 2025-10-17 -> { 2025, 42 }. Week 1 holds the year's 4 January. */
export function isoWeek(date: string): { readonly year: number; readonly week: number } {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  // the round trip catches an impossible day of month: the date parser ROLLS 2026-02-30 over to 2 March (measured)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(midnight) || new Date(midnight).toISOString().slice(0, 10) !== date) refuse("WEEK_UNREADABLE", `isoWeek: "${date}" is not an ISO calendar date`, "give a real date as YYYY-MM-DD");
  const monday = mondayOf(midnight);
  const year = new Date(monday + 3 * 24 * 3_600_000).getUTCFullYear();
  return { year, week: 1 + Math.round((monday - mondayOf(Date.UTC(year, 0, 4))) / WEEK_MS) };
}

/** The sitemap that lists every article published in the week of `date` (measured 2026-11-26: 955 weekly files back to 2008). */
export function sitemapUrl(date: string): string {
  const w = isoWeek(date);
  return `${SITEMAPS}${w.year}-W${String(w.week).padStart(2, "0")}.xml`;
}

/** The addresses a day's board may live at, in the order they are tried. An ADDRESS IS NOT A DATE: the plain day-name
 *  slug belongs to whichever post is NEWEST under that name (for a past date, often another year's post); the older
 *  post is filed under the canonical dated spelling. `listed` is the address the site's own sitemap gives for the day. */
export function boardCandidates(date: string, listed: string | null): readonly string[] {
  const slug = expirySlug(date);
  const out = [`${ORDERS}${slug}/`];
  if (listed !== null && /^https?:\/\/investinglive\.com\//i.test(listed)) out.push(listed);
  out.push(`${ORDERS_CANONICAL}${slug}-${date.replace(/-/g, "")}/`);
  return [...new Set(out)];
}

/** Evaluated in a page on the site: the address the week's sitemap gives the day's board, or null. */
const listedBoard = (date: string): string => `fetch(${JSON.stringify(sitemapUrl(date))}).then((r) => (r.ok ? r.text() : "")).then((t) => ((t.match(/<loc>[^<]+<\\/loc>/g) || []).map((s) => s.slice(5, -6)).find((u) => u.toLowerCase().includes(${JSON.stringify(expirySlug(date))})) ?? null))`;

/** The page is the board of `date` when its own publication instant falls on that day: [date 00:00 UTC - 6h, date 24:00 UTC).
 *  READING: the boards are published the same morning (measured: 2026-11-06T07:51Z, 2026-10-02T05:43Z, 2025-10-17T06:09Z);
 *  six hours of tolerance covers an evening-before publication. */
function publishedFor(fields: PageFields, date: string): boolean {
  if (fields.published === null) return false;
  const ms = Date.parse(fields.published);
  const midnight = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(ms) && ms >= midnight - 6 * 3_600_000 && ms < midnight + 24 * 3_600_000;
}
const notFound = (fields: PageFields): boolean => /not found/i.test(fields.title);
const states = (fields: PageFields): string => `${fields.url} ${notFound(fields) ? "is not found" : fields.published === null ? "states no publication time" : `was published ${fields.published}`}`;

/** Fetch and read one day page, or name why the day carries no data. */
async function readDay(browser: PageExecutor, judge: Judge, date: string, workDir: string, thresholds: Thresholds, cutoffMs: number): Promise<DayPage | ExcludedDay> {
  // Measured 2026-11-26: the plain day-name address for 20 October answered with the post of 2026-10-20 to a run that
  // asked for 2025-10-20, and five weeks lost their Friday board to "excluded by the temporal rule"; the lower-case
  // dated spelling is a listing page, not the article. So the candidates are tried in order and the page's OWN
  // publication date - never the address - decides which one is the day's board.
  const tried: PageFields[] = [];
  await browser.navigate(boardCandidates(date, null)[0]!);
  const first = parsePageFields(await browser.evalJs(PAGE_FIELDS), date);
  tried.push(first);
  let fields: PageFields | null = publishedFor(first, date) ? first : null;
  let lookupFailure: string | null = null;
  if (fields === null) {
    let listed: string | null = null;
    try {
      const found: unknown = await browser.evalJs(listedBoard(date));
      listed = typeof found === "string" && found.length > 0 ? found : null;
    } catch (e) {
      lookupFailure = e instanceof Error ? e.message : String(e);
    }
    for (const url of boardCandidates(date, listed).slice(1)) {
      await browser.navigate(url);
      const candidate = parsePageFields(await browser.evalJs(PAGE_FIELDS), date);
      tried.push(candidate);
      if (publishedFor(candidate, date)) { fields = candidate; break; }
    }
  }
  if (fields === null) return { date, reason: `[NO DATA - no address carries the board of ${date}: ${tried.map(states).join("; ")}${lookupFailure === null ? "" : `; the sitemap lookup failed: ${lookupFailure.slice(0, 160)}`}]` };
  if (fields.published === null) return { date, reason: `[NO DATA - ${fields.url} states no publication time; the temporal rule cannot be applied]` };
  const publishedMs = Date.parse(fields.published);
  if (Number.isNaN(publishedMs)) refuse("PAGE_FIELDS_UNREADABLE", `${date}: ${fields.url} states the publication time "${fields.published}", which is not an instant`, "the page's date format changed; re-measure it");
  if (publishedMs > cutoffMs) return { date, reason: `excluded by the temporal rule: published ${fields.published}, after the cut-off ${new Date(cutoffMs).toISOString()}` };
  if (fields.boards.length === 0) return { date, url: fields.url, published: fields.published, kind: "text", ...readTextBoard(fields.lines, date, fields.url) };
  if (fields.boards.length > 1) refuse("BOARD_IMAGE_AMBIGUOUS", `${date}: ${fields.url} shows ${fields.boards.length} board images`, "the page layout changed; re-measure it");
  return readImageDay(browser, judge, fields, fields.boards[0], date, workDir, thresholds);
}

/** The Friday before the data week and its five days: every day page that can carry an expiry of the target week. */
export async function protocolA(browser: PageExecutor, judge: Judge, b: Boundaries, thresholds: Thresholds, workDir: string): Promise<ProtocolAResult> {
  const days = [plusDays(b.weekMonday, -3), ...b.weekDays];
  const pages: DayPage[] = [];
  const excluded: ExcludedDay[] = [];
  for (const date of days) {
    const out = await readDay(browser, judge, date, join(workDir, date), thresholds, b.optionsCutoffMs);
    if ("reason" in out) excluded.push(out);
    else pages.push(out);
  }
  const rows = pages.flatMap((p) => p.rows);
  const unclear = pages.flatMap((p) => p.unclear);
  return { pages, excluded, rows, unclear };
}

const R1_SUMMARY_PAIRS: readonly string[] = ["EUR/USD", "GBP/USD", "AUD/USD"]; // line 857, Step 6a
const USD_PER_BN = 1e9;
const NOTIONAL_DECIMALS = 3;

/** The notional of a row in dollars (one unit of its currency is its H.10 rate; a dollar notional is itself). */
export function rowUsd(row: BoardRow, rates: Readonly<Record<string, number>>): number {
  const perUnit = row.currency === "USD" ? 1 : rates[row.currency];
  if (perUnit === undefined) refuse("H10_INCOMPLETE", `Fed H.10 has no ${row.currency} rate`, "supply the H.10 release or a flagged supplementary rate");
  return row.notional * (row.unit === "mn" ? 1e-6 : 1) * perUnit * USD_PER_BN;
}

/** Step 6c and Step 7 of Protocol A (lines 858-887): the Filter Checkpoint block of one day and its audit line. */
export function filterCheckpoint(day: string, date: string, rows: readonly BoardRow[], unclear: number, rates: Readonly<Record<string, number>>, overrides: readonly { readonly row: BoardRow; readonly justification: string }[]): string[] {
  const usd = (r: BoardRow): number => rowUsd(r, rates) / USD_PER_BN;
  const r1 = rows.filter((r) => R1_SUMMARY_PAIRS.includes(r.pair));
  const big = r1.filter((r) => usd(r) >= TIER2_USD / USD_PER_BN);
  const below = r1.filter((r) => usd(r) < TIER2_USD / USD_PER_BN);
  const nonR1 = rows.filter((r) => !R1_SUMMARY_PAIRS.includes(r.pair));
  const final = big.length + overrides.length;
  const show = (r: BoardRow): string => `${r.pair} ${r.strike} ${r.currency}${r.notional}${r.unit}`;
  return [
    `Filter Checkpoint: ${day} ${date}`,
    `Raw strikes from VLM: ${rows.length} strikes across ${new Set(rows.map((r) => r.pair)).size} pairs${unclear > 0 ? ` (+ ${unclear} UNCLEAR - NEEDS MANUAL CONFIRM, not included)` : ""}`,
    `After Pair Filter (R1): ${r1.length} strikes (EU/GU/AU only)`,
    `After Notional Filter (R2): ${big.length} strikes (≥$850M only)`,
    `Excluded: ${below.length} strikes below $850M, ${nonR1.length} strikes from non-R1 pairs`,
    `Override inclusions: ${overrides.length} strikes${overrides.length > 0 ? ` (${overrides.map((o) => `${show(o.row)} - ${o.justification}`).join("; ")})` : ""}`,
    `Final included: ${final} strikes`,
    `─────────────────────────────────────────────────────────────────`,
    `FILTER AUDIT: ${rows.length} raw → ${r1.length} after pair filter (EU/GU/AU only) → ${big.length} after ≥$850M filter → ${final} final | Excluded: ${[...below.map((r) => `${show(r)} ($${usd(r).toFixed(NOTIONAL_DECIMALS)}B)`), ...nonR1.map((r) => `${show(r)} (non-R1 pair)`)].join(", ") || "none"}`,
    `─────────────────────────────────────────────────────────────────`,
  ];
}
