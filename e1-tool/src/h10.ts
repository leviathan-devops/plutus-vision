/**
 * h10.ts - the Fed H.10 release of record for a run.
 * H.10 is published on Mondays and holds the previous week's daily noon buying rates (the Fed's own
 * About page). The release of record is the latest one published before the cut-off: a release dated
 * D is public at 16:15 New York on D. Its last column is the freshest dollar rate of each currency
 * the report may use.
 */
import { PageExecutor } from "./browser.ts";
import { H10_INDEX_URL, H10_ROWS, NY_ZONE } from "./constants.ts";
import { isRecord, stringField } from "./json.ts";
import { refuse } from "./refusal.ts";

const INDEX_LINKS = String.raw`(() => [...document.querySelectorAll('a[href*="/releases/h10/"]')].map((a) => ({ href: a.getAttribute('href') ?? "", date: (/h10\/(\d{8})/.exec(a.getAttribute('href') ?? "") ?? [null, null])[1] })).filter((l) => l.date !== null).map((l) => ({ href: l.href, date: l.date })))()`;

const RELEASE_TABLE = String.raw`(() => {
  const tables = [...document.querySelectorAll('table')];
  const t = tables.find((x) => /EMU/.test(x.innerText) && /JAPAN/.test(x.innerText));
  if (t === undefined) return null;
  return [...t.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th,td')].map((c) => c.innerText.trim().replace(/\s+/g, ' ')));
})()`;

const MONTHS: Readonly<Record<string, number>> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const HOUR_MS = 3_600_000;

/** The instant a release dated D (YYYYMMDD) became public: 16:15 New York that day. */
function releaseInstant(release: string): number {
  const y = Number(release.slice(0, 4));
  const m = Number(release.slice(4, 6)) - 1;
  const d = Number(release.slice(6, 8));
  const midnight = Date.UTC(y, m, d);
  for (const offsetHours of [5, 4]) {
    const candidate = midnight + (16 + offsetHours) * HOUR_MS + 15 * 60_000;
    const clock = new Intl.DateTimeFormat("en-US", { timeZone: NY_ZONE, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(candidate));
    const get = (type: string): number => Number(clock.find((p) => p.type === type)?.value);
    if (get("year") === y && get("month") === m + 1 && get("day") === d && get("hour") % 24 === 16 && get("minute") === 15) return candidate;
  }
  return refuse("H10_CLOCK_UNREADABLE", `no instant reads 16:15 in ${NY_ZONE} on ${release}`, "the timezone database did not resolve America/New_York");
}

function links(raw: unknown): readonly { readonly href: string; readonly date: string }[] {
  return (Array.isArray(raw) ? raw : []).flatMap((l) => {
    const href = isRecord(l) ? stringField(l, "href") : undefined;
    const date = isRecord(l) ? stringField(l, "date") : undefined;
    return href === undefined || date === undefined ? [] : [{ href, date }];
  });
}

export interface H10Release {
  /** YYYYMMDD */
  readonly release: string;
  readonly url: string;
  /** the ISO date of the last column: the freshest rates of the release */
  readonly column: string;
  readonly rates: Readonly<Record<string, number>>;
}

/** The H.10 release of record and the dollar rate of every currency the tool converts with. */
export async function h10Release(browser: PageExecutor, cutoffMs: number): Promise<H10Release> {
  await browser.navigate(H10_INDEX_URL);
  const all = links(await browser.evalJs(INDEX_LINKS)).filter((l) => releaseInstant(l.date) <= cutoffMs).sort((a, b) => a.date.localeCompare(b.date));
  const latest = all[all.length - 1];
  if (latest === undefined) refuse("H10_RELEASE_NOT_FOUND", `no H.10 release was published before ${new Date(cutoffMs).toISOString()}`, "the Fed's release list changed; re-measure it");
  const url = new URL(latest.href, H10_INDEX_URL).href;
  await browser.navigate(url);
  const table: unknown = await browser.evalJs(RELEASE_TABLE);
  if (!Array.isArray(table)) refuse("H10_TABLE_UNREADABLE", `${url} shows no exchange-rate table`, "the Fed's release page changed; re-measure it");
  const head: string[] = (Array.isArray(table[0]) ? table[0] : []).filter((c): c is string => typeof c === "string");
  const column = head[head.length - 1];
  if (column === undefined) refuse("H10_TABLE_UNREADABLE", `${url} has no dated rate column`, "the Fed's release page changed; re-measure it");
  const m = /^([A-Za-z]{3})\.?\s+(\d{1,2})$/.exec(column);
  if (m === null || MONTHS[m[1].toLowerCase()] === undefined) refuse("H10_TABLE_UNREADABLE", `${url} heads its last rate column "${column}", which is not a date`, "the Fed's release page changed; re-measure it");
  const year = Number(latest.date.slice(0, 4));
  const rates: Record<string, number> = {};
  for (const [code, label] of Object.entries(H10_ROWS)) {
    const row = table.find((r) => Array.isArray(r) && r[0] === label);
    const value = Array.isArray(row) ? Number(String(row[row.length - 1]).replace(/,/g, "")) : Number.NaN;
    if (row === undefined || !Number.isFinite(value) || value <= 0) {
      refuse("H10_RATE_MISSING", `the H.10 release of ${latest.date} has no ${code} rate for ${column} (${url})`, "supply a supplementary rate for that currency with its source; the canon widens the confidence band for each supplementary pair and never fabricates a rate");
    }
    rates[code] = value;
  }
  return { release: latest.date, url, column: `${year}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`, rates };
}
