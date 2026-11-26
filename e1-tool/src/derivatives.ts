/**
 * derivatives.ts - Pillar 7 (5.3.3 lines 768-769 and the bracket it carries): attempt the ICE and
 * CME pages for dollar-index open interest. What 5.3.3 states of Pillar 7 is the attempt and the
 * fallback to the 9-Pillar primary mapping; the arena definition it leaves to v4.5.2: a named token.
 * A blocked source is requested once and recorded as refused; it is never worked around.
 */
import { DERIVATIVES_URLS, TOKEN_ABSENT } from "./constants.ts";
import { PageExecutor } from "./browser.ts";
import { isRecord, numberField } from "./json.ts";
import { Refusal } from "./refusal.ts";

export interface DerivativesAttempt {
  readonly url: string;
  /** the HTTP status the page was served with; null when the page did not load */
  readonly http: number | null;
  /** mentions of "open interest" on the served page; null when nothing was served */
  readonly openInterestHits: number | null;
}

export interface Derivatives {
  readonly status: string;
  readonly attempts: readonly DerivativesAttempt[];
  readonly lines: readonly string[];
  readonly tokens: readonly string[];
}

const NO_DATA = "[NO DATA - derivatives arena unavailable; 9-Pillar primary mapping active]";

/** The HTTP status of the page and how often it mentions open interest. */
const PAGE_STATUS = String.raw`(() => {
  const entry = performance.getEntriesByType("navigation")[0];
  const status = entry === undefined || entry.responseStatus === undefined ? null : entry.responseStatus;
  const hits = status === 200 ? (document.body.innerText.match(/[Oo]pen [Ii]nterest/g) || []).length : null;
  return { status, hits };
})()`;

export async function derivativesArena(browser: PageExecutor): Promise<Derivatives> {
  const attempts: DerivativesAttempt[] = [];
  for (const url of DERIVATIVES_URLS) {
    try {
      await browser.navigate(url);
    } catch (e) {
      if (e instanceof Refusal) {
        attempts.push({ url, http: null, openInterestHits: null });
        continue;
      }
      throw e;
    }
    const raw: unknown = await browser.evalJs(PAGE_STATUS);
    attempts.push({ url, http: isRecord(raw) ? (numberField(raw, "status") ?? null) : null, openInterestHits: isRecord(raw) ? (numberField(raw, "hits") ?? null) : null });
  }
  const served = attempts.filter((a) => (a.openInterestHits ?? 0) > 0);
  const status = served.length > 0 ? `open interest served: ${served.map((a) => `${a.openInterestHits} mentions on ${a.url}`).join("; ")}` : NO_DATA;
  const lines = attempts.map((a) => `    ${a.url} -> ${a.http === null ? "not loaded" : `HTTP ${a.http}`}, open-interest hits ${a.openInterestHits === null ? "not served" : a.openInterestHits}`);
  return { status, attempts, lines: [`  ${status}`, ...lines], tokens: [`${TOKEN_ABSENT}: PILLAR_7_ARENA_DEFINITION`] };
}
