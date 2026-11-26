/**
 * analyst.ts - Pillar 4, institutional commentary harvesting (5.3.3 lines 1169-1201).
 * Step 1 as the prompt states it: three web searches, read through the one page executor. Only a
 * result on a tier host is a candidate. A candidate counts only if the page states it was published
 * inside the window that ends at the boundary; the publication time is read from one place, JSON-LD
 * datePublished. A number is a level only when the judge confirms that its sentence states it as a
 * DXY level (J3), above a threshold derived from the labelled sentences of this run.
 *
 * Measured 2026-11-24: a listing or a search surfaces what is current. For a boundary in the past
 * neither reaches the commentary of that week, so a past week is harvested only from recorded
 * evidence (recordedAnalystLevels); the tool never presents a current page as a past one.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TOOL_ROOT, ANALYST_LISTING_PAGES, ANALYST_TOL, ANALYST_WINDOW_DAYS, DAY_MS, JUDGE_SEPARATION, MONTHS, PRICE_HIGH, PRICE_LOW } from "./constants.ts";
import { arrayField, booleanField, isRecord, numberField, stringField } from "./json.ts";
import { PageExecutor } from "./browser.ts";
import { Judge, type NoulCriteria } from "./judge.ts";
import { mapLimit } from "./concurrency.ts";
import type { Level } from "./types.ts";
import type { Boundaries } from "./boundary.ts";
import { refuse } from "./refusal.ts";

/** The tier table of step 4 (Q-09: any forex.com author is Tier 1). */
export const TIER_HOSTS: Readonly<Record<string, { readonly tier: 1 | 2 | 3; readonly label: string }>> = {
  "think.ing.com": { tier: 1, label: "ING Economics" },
  "www.forex.com": { tier: 1, label: "forex.com" },
  "www.fxstreet.com": { tier: 2, label: "FXStreet" },
  "www.tradingview.com": { tier: 2, label: "TradingView Community" },
  "www.vtmarkets.com": { tier: 2, label: "VT Markets" },
  "continuumeconomics.com": { tier: 3, label: "Continuum Economics" },
  "oneuptrader.com": { tier: 3, label: "OneUpTrader" },
};

const SEARCH_URL = "https://html.duckduckgo.com/html/?q=";
const QUERY_1 = "DXY dollar index outlook ";
const QUERY_2 = "US dollar index forecast support resistance";
const QUERY_3 = "DXY technical analysis weekly";
const SENTENCE_MIN_CHARS = 20; // M-17: a sentence shorter than this carries no claim
const SENTENCE_MAX_CHARS = 500; // M-17
const ARTICLE_MIN_LINES = 3; // M-18: an article element with fewer text lines is an image piece; the main element is read instead
const STATED_LEVEL: NoulCriteria = { true: "the text states that number as a support or resistance level of the US dollar index (DXY)", false: "the text does not state that number as a support or resistance level of the US dollar index" };

export interface AnalystSource {
  readonly host: string;
  readonly tier: 1 | 2 | 3;
  readonly url: string;
  readonly published: string;
  readonly levels: readonly number[];
}

export interface AnalystHarvest {
  readonly levels: readonly Level[];
  /** each source with the NUMBER of levels it stated (not the levels: those are in `levels` above) */
  readonly sources: readonly (Omit<AnalystSource, "levels"> & { readonly levels: number })[];
  readonly noCoverage: readonly string[];
  readonly lines: readonly string[];
  /** live: the three searches; recorded: an evidence file captured at report time */
  readonly mode: "live" | "recorded";
}

interface Candidate {
  readonly url: string;
  readonly host: string;
  readonly tier: 1 | 2 | 3;
}

/** Every link of a search result page, decoded. */
const RESULT_LINKS = String.raw`(() => {
  const out = [];
  for (const a of document.querySelectorAll("a[href*='uddg=']")) {
    try { const u = decodeURIComponent(a.href.split("uddg=")[1].split("&")[0]); if (!out.includes(u)) out.push(u); } catch (e) {}
  }
  return out;
})()`;

/** What one article states: its publication time (JSON-LD datePublished) and its text. */
const articleFields = (): string => String.raw`(async () => {
  const parsed = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent || "").map((t) => { try { return JSON.parse(t); } catch (e) { return null; } }).filter((v) => v !== null);
  const nodes = parsed.flatMap((v) => Array.isArray(v) ? v : (v !== null && typeof v === "object" && Array.isArray(v["@graph"]) ? v["@graph"] : [v]));
  const art = nodes.find((v) => v !== null && typeof v === "object" && (v["@type"] === "NewsArticle" || v["@type"] === "Article" || v["@type"] === "ReportageNewsArticle" || v["@type"] === "WebArticle"));
  const article = document.querySelector("article");
  const node = article !== null && article.innerText.split("\n").filter((t) => t.trim().length >= ${SENTENCE_MIN_CHARS}).length >= ${ARTICLE_MIN_LINES} ? article : (document.querySelector("main") || document.body);
  return { url: location.href, title: document.title, published: art === undefined || art === null || typeof art.datePublished !== "string" ? null : art.datePublished, text: node.innerText };
})()`;

/** A result is an article candidate when its host is a tier host and its path is more than a section index. */
function candidates(urls: readonly string[]): Candidate[] {
  const out: Candidate[] = [];
  for (const url of urls) {
    let host: string;
    let segments: number;
    try {
      const u = new URL(url);
      host = u.host;
      segments = u.pathname.split("/").filter((s) => s.length > 0).length;
    } catch (e) {
      continue;
    }
    const tier = TIER_HOSTS[host];
    if (tier === undefined || segments < 2 || out.some((c) => c.url === url)) continue;
    out.push({ url, host, tier: tier.tier });
  }
  return out;
}

/**
 * The state a stated-level question reads: the smallest clause of the sentence that holds the token, every
 * other number masked, with the article's title for subject. Measured 2026-11-24: a sentence that
 * states one level scores 0.91-0.93; a sentence with several numbers splits the answer to 0.37-0.52.
 */
export function statesFor(title: string, sentence: string): { readonly n: number; readonly state: string }[] {
  // a comma inside a thousands separator ($4,169) is not a clause boundary
  const clauses = sentence.split(/[,;:](?!\d)|\b(?:and|followed by|with|while|ahead of|after)\b/i).map((c) => c.trim().replace(/\s+/g, " ")).filter((c) => c.length >= SENTENCE_MIN_CHARS);
  const titleMasked = title.replace(/\d+(?:[.,]\d+)*/g, "...");
  const out: { n: number; state: string }[] = [];
  for (const clause of clauses) {
    for (const n of priceTokens(clause)) {
      const masked = clause.replace(/\d+(?:[.,]\d+)*/g, (whole) => (Number(whole.replace(/,/g, "")) === n ? whole : "..."));
      out.push({ n, state: `${titleMasked}: ${masked}` });
    }
  }
  return out;
}

/** Price tokens of a sentence inside the band (U-12): two or three digits with an optional decimal; not a year, not a percentage. */
function priceTokens(sentence: string): number[] {
  const out: number[] = [];
  for (const m of sentence.matchAll(/(?<![\d.,:])(\d{2,3}(?:\.\d{1,2})?)(?!\d|\.\d+%|%|\.\d{2,}\d)/g)) {
    const n = Number(m[1]);
    if (n >= PRICE_LOW && n <= PRICE_HIGH && !out.includes(n)) out.push(n);
  }
  return out;
}

/** The acceptance threshold of the stated-level question, from the labelled sentences (C-21: half of max false + min true). */
export async function calibrateStatedLevel(judge: Judge): Promise<number> {
  const rows = readFileSync(join(TOOL_ROOT, "fixtures", "sentences.jsonl"), "utf8").split("\n").filter((l) => l.trim().length > 0).map((l) => {
    const r: unknown = JSON.parse(l);
    const sentence = stringField(isRecord(r) ? r : {}, "sentence");
    const token = numberField(isRecord(r) ? r : {}, "token");
    const label = booleanField(isRecord(r) ? r : {}, "label");
    if (sentence === undefined || token === undefined || label === undefined) refuse("JUDGE_FIXTURE_MISSING", "fixtures/sentences.jsonl holds a row without sentence, token or label", "correct the fixture");
    return { sentence, token, label };
  });
  const claim = (n: number): string => `The sentence states ${n} as a support or resistance price level for the US dollar index (DXY)`;
  const asked = await mapLimit(rows, 1, async (r) => ({ label: r.label, p: await judge.noul(r.sentence, claim(r.token), STATED_LEVEL) }));
  const falseMax = Math.max(...asked.filter((r) => !r.label).map((r) => r.p));
  const trueMin = Math.min(...asked.filter((r) => r.label).map((r) => r.p));
  if (!Number.isFinite(falseMax) || !Number.isFinite(trueMin) || trueMin - falseMax < JUDGE_SEPARATION) {
    refuse("JUDGE_CALIBRATION_FAILED", `the stated-level control pair did not separate: lowest true ${trueMin.toFixed(3)}, highest false ${falseMax.toFixed(3)}`, "the judge is blind on this question today; do not run Pillar 4 until the pair separates");
  }
  return (falseMax + trueMin) / 2;
}

/** Steps 1 to 6: the three searches, the tier hosts, the window, the sentences, the judge. */
export async function harvestAnalystLevels(browser: PageExecutor, judge: Judge, b: Boundaries, nextId: () => number): Promise<AnalystHarvest> {
  const lines: string[] = [];
  const boundary = new Date(b.reportAsOfMs);
  const monthYear = `${MONTHS[boundary.getUTCMonth()][0].toUpperCase()}${MONTHS[boundary.getUTCMonth()].slice(1)} ${boundary.getUTCFullYear()}`;
  const found: Candidate[] = [];
  for (const q of [QUERY_1 + monthYear, QUERY_2, QUERY_3]) {
    await browser.navigate(`${SEARCH_URL}${q.split(" ").join("+")}`);
    const urls = await browser.evalJs(RESULT_LINKS);
    const hits = candidates(Array.isArray(urls) ? urls.filter((u): u is string => typeof u === "string") : []);
    lines.push(`  search "${q}": ${hits.length} results on tier hosts (${hits.map((c) => c.host).join(", ") || "none"})`);
    for (const c of hits.slice(0, ANALYST_LISTING_PAGES)) if (!found.some((f) => f.url === c.url)) found.push(c);
  }
  const windowStart = b.reportAsOfMs - ANALYST_WINDOW_DAYS * DAY_MS;
  const threshold = await calibrateStatedLevel(judge);
  lines.push(`  stated-level threshold ${threshold.toFixed(3)} (half of max false + min true, from the labelled sentences)`);
  const pages: (Candidate & { readonly published: string | null; readonly text: string; readonly title: string })[] = [];
  for (const c of found) {
    await browser.navigate(c.url);
    const raw = await browser.evalJs(articleFields());
    pages.push({ ...c, published: isRecord(raw) ? (stringField(raw, "published") ?? null) : null, text: isRecord(raw) ? (stringField(raw, "text") ?? "") : "", title: (isRecord(raw) ? (stringField(raw, "title") ?? "") : "").split(":")[0] ?? "" });
  }
  const claim = (n: number): string => `The sentence states ${n} as a support or resistance price level for the US dollar index (DXY)`;
  const levels: Level[] = [];
  const sources: AnalystHarvest["sources"][number][] = [];
  const noCoverage: string[] = [];
  for (const p of pages) {
    const publishedMs = p.published === null ? Number.NaN : Date.parse(p.published);
    if (!Number.isFinite(publishedMs)) {
      noCoverage.push(`${p.host} ${p.url}: the page states no publication time`);
      continue;
    }
    if (publishedMs > b.reportAsOfMs || publishedMs < windowStart) {
      noCoverage.push(`${p.host} ${p.url}: published ${p.published}, outside the window ${new Date(windowStart).toISOString()} to ${new Date(b.reportAsOfMs).toISOString()}`);
      continue;
    }
    const sentences = p.text.split(/\n+|(?<=[.!?])\s+/).map((s) => s.trim().replace(/\s+/g, " ")).filter((s) => s.length >= SENTENCE_MIN_CHARS && s.length <= SENTENCE_MAX_CHARS);
    const asked = await mapLimit(sentences.flatMap((s) => statesFor(p.title, s)), 4, async (x) => ({ n: x.n, p: await judge.noul(x.state, claim(x.n), STATED_LEVEL) }));
    const prices = [...new Set(asked.filter((x) => x.p >= threshold).map((x) => x.n))];
    sources.push({ host: p.host, tier: p.tier, url: p.url, published: p.published ?? "", levels: prices.length });
    for (const price of prices) levels.push({ id: nextId(), pillar: 4, price, kind: `${TIER_HOSTS[p.host]?.label ?? p.host} (Tier ${p.tier})`, analyst: { url: p.url, tier: p.tier } });
    lines.push(`  ${p.host} ${p.url} (${p.published}): ${prices.length} stated levels${prices.length > 0 ? ` -> ${prices.join(", ")}` : ""}`);
  }
  for (const [host, t] of Object.entries(TIER_HOSTS)) if (!pages.some((p) => p.host === host && Number.isFinite(Date.parse(p.published ?? "")))) noCoverage.push(`${t.label} (${host}): no article of the window on the three searches`);
  const consensus = levels.filter((l) => new Set(levels.filter((o) => Math.abs(o.price - l.price) <= ANALYST_TOL).map((o) => o.analyst?.url)).size >= 2).length;
  lines.push(`  ANALYST CONSENSUS levels (2+ independent sources within ${ANALYST_TOL}): ${consensus}`);
  return { levels, sources, noCoverage, lines, mode: "live" };
}

/** Recorded evidence: levels captured at report time, each source with its url, host, tier and publication time. */
export function recordedAnalystLevels(file: string, b: Boundaries, nextId: () => number): AnalystHarvest {
  const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
  const windowStart = b.reportAsOfMs - ANALYST_WINDOW_DAYS * DAY_MS;
  const levels: Level[] = [];
  const lines: string[] = [`  recorded evidence ${file}`];
  const sources: AnalystHarvest["sources"][number][] = [];
  const noCoverage: string[] = [];
  for (const s of arrayField(isRecord(raw) ? raw : {}, "sources") ?? []) {
    const r = isRecord(s) ? s : {};
    const url = stringField(r, "url");
    const published = stringField(r, "published");
    const host = stringField(r, "host");
    const tier = numberField(r, "tier");
    const prices = arrayField(r, "levels")?.filter((x): x is number => typeof x === "number") ?? [];
    if (url === undefined || published === undefined || host === undefined || tier === undefined || (tier !== 1 && tier !== 2 && tier !== 3)) refuse("ANALYST_EVIDENCE_UNREADABLE", `${file} holds a source without url, published, host, tier (1, 2 or 3)`, "record each source with its url, publication time, host and tier");
    const ms = Date.parse(published);
    if (!Number.isFinite(ms)) refuse("ANALYST_EVIDENCE_UNREADABLE", `${url}: the publication time "${published}" is not an instant`, "record the time exactly as the page stated it");
    if (ms > b.reportAsOfMs || ms < windowStart) {
      lines.push(`  EXCLUDED (published outside the window): ${host} ${url} ${published}`);
      continue;
    }
    const typedTier: 1 | 2 | 3 = tier === 1 ? 1 : tier === 2 ? 2 : 3;
    sources.push({ host, tier: typedTier, url, published, levels: prices.length });
    for (const price of prices) levels.push({ id: nextId(), pillar: 4, price, kind: `${TIER_HOSTS[host]?.label ?? host} (Tier ${typedTier})`, analyst: { url, tier: typedTier } });
    lines.push(`  ${host} ${url} (${published}): ${prices.length} stated levels`);
  }
  return { levels, sources, noCoverage, lines, mode: "recorded" };
}
