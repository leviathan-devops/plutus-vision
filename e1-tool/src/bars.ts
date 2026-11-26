/**
 * bars.ts - TradingView bars from the Pinebox store (R-23), and the D1 and W1 bars built from them (U-07).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isRecord, numberField } from "./json.ts";
import { refuse } from "./refusal.ts";
import { isoDate, plusDays } from "./boundary.ts";
import { HOUR_MS, HOURS_PER_DAY, MIN_BARS, NY_ZONE, ROLL_HOUR_NY, STORE_DIR } from "./constants.ts";

export interface Bar {
  readonly time: number;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

export interface DailyBar extends Bar {
  /** the trading date, ISO */
  readonly date: string;
}

export interface WeeklyBar extends Bar {
  /** the Monday of the trading week, ISO */
  readonly week: string;
  readonly days: number;
  /** the last trading date of the week, ISO */
  readonly end: string;
}


/** One timeframe directory of one symbol, every bar strictly before `beforeMs`. */
export function loadBars(symbol: string, tfMinutes: number, beforeMs: number, storeDir = STORE_DIR): Bar[] {
  const dir = join(storeDir, symbol, String(tfMinutes));
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  } catch (e) {
    return refuse("BAR_STORE_UNAVAILABLE", `${dir} cannot be read: ${e instanceof Error ? e.message : String(e)}`, "top up the Pinebox bar store for that symbol and timeframe, then re-run");
  }
  const bars: Bar[] = [];
  for (const file of files) {
    const parsed: unknown = JSON.parse(readFileSync(join(dir, file), "utf8"));
    if (!Array.isArray(parsed)) refuse("BAR_STORE_CORRUPT", `${join(dir, file)} is not an array`, "rebuild that monthly bar file");
    for (const b of parsed) {
      if (!isRecord(b)) refuse("BAR_STORE_CORRUPT", `${join(dir, file)} holds a bar that is not an object`, "rebuild that monthly bar file");
      const time = numberField(b, "time");
      const open = numberField(b, "open");
      const high = numberField(b, "high");
      const low = numberField(b, "low");
      const close = numberField(b, "close");
      if (time === undefined || open === undefined || high === undefined || low === undefined || close === undefined) {
        refuse("BAR_STORE_CORRUPT", `${join(dir, file)} bar ${JSON.stringify(b).slice(0, 120)} lacks a numeric field`, "rebuild that monthly bar file");
      }
      if (!(high >= Math.max(open, close) && low <= Math.min(open, close))) {
        refuse("BAR_STORE_CORRUPT", `${symbol} ${tfMinutes} bar ${new Date(time).toISOString()} O${open} H${high} L${low} C${close} is not a candle`, "inspect the store file for that bar; do not use it for pivots");
      }
      if (time < beforeMs) bars.push({ time, open, high, low, close });
    }
  }
  if (bars.length < MIN_BARS) refuse("BAR_STORE_UNAVAILABLE", `${symbol} ${tfMinutes}: only ${bars.length} bars before the boundary`, "top up the Pinebox bar store");
  bars.sort((a, b) => a.time - b.time);
  return bars;
}

/** U-07: the trading day rolls at 17:00 New York, so a bar belongs to the trading date that its New York clock time reaches after the roll hour. */
function nyOffsetMs(ms: number): number {
  const named = new Intl.DateTimeFormat("en-US", { timeZone: NY_ZONE, timeZoneName: "longOffset" }).formatToParts(new Date(ms)).find((p) => p.type === "timeZoneName")?.value ?? "";
  const m = /^GMT([+-])(\d{1,2}):(\d{2})$/.exec(named);
  if (m === null) return refuse("BAR_DAY_UNREADABLE", `the New York offset reads ${named} at ${new Date(ms).toISOString()}`, "the timezone database did not resolve America/New_York");
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 3_600_000 + Number(m[3]) * 60_000);
}

/** The trading date of a 1H bar: the New York calendar date of its time plus seven hours. */
export function tradingDate(timeMs: number): string {
  return isoDate(timeMs + nyOffsetMs(timeMs) + (HOURS_PER_DAY - ROLL_HOUR_NY) * HOUR_MS);
}

/** D1 bars from 1H bars (U-07): one bar per trading date, Monday to Friday. */
export function toDaily(bars: Bar[]): DailyBar[] {
  const byDate = new Map<string, DailyBar>();
  for (const b of bars) {
    const date = tradingDate(b.time);
    if (new Date(`${date}T00:00:00Z`).getUTCDay() === 0 || new Date(`${date}T00:00:00Z`).getUTCDay() === 6) continue;
    const cur = byDate.get(date);
    if (cur === undefined) {
      byDate.set(date, { ...b, date });
    } else {
      byDate.set(date, { time: cur.time, date, open: cur.open, high: Math.max(cur.high, b.high), low: Math.min(cur.low, b.low), close: b.close });
    }
  }
  return [...byDate.values()].sort((a, b) => a.time - b.time);
}

/** The Monday of the trading week an ISO date belongs to. */
export function weekOf(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return plusDays(iso, -((dow + 6) % 7));
}

/** W1 bars from D1 bars: one bar per ISO week. */
export function toWeekly(daily: DailyBar[]): WeeklyBar[] {
  const byWeek = new Map<string, WeeklyBar>();
  for (const d of daily) {
    const week = weekOf(d.date);
    const cur = byWeek.get(week);
    byWeek.set(week, cur === undefined ? { time: d.time, open: d.open, high: d.high, low: d.low, close: d.close, week, days: 1, end: d.date } : { time: cur.time, open: cur.open, high: Math.max(cur.high, d.high), low: Math.min(cur.low, d.low), close: d.close, week, days: cur.days + 1, end: d.date });
  }
  return [...byWeek.values()].sort((a, b) => a.time - b.time);
}

/** The last daily bar must be the complete Friday before the data week (the prompt's "prior week"). */
export function assertPriorWeekComplete(daily: readonly DailyBar[], hourly: readonly Bar[], weekMonday: string, minimumBars = 20): DailyBar {
  const expected = plusDays(weekMonday, -3);
  const last = daily[daily.length - 1];
  if (last === undefined || last.date !== expected) {
    refuse("BOUNDARY_BARS_MISSING", `the last daily bar is ${last?.date ?? "absent"}, expected the Friday ${expected} before the data week`, "top up the DXY store through the Friday before the data week, then re-run");
  }
  const barsThatDay = hourly.filter((b) => tradingDate(b.time) === expected).length;
  if (barsThatDay < minimumBars) refuse("BOUNDARY_BARS_MISSING", `the Friday ${expected} holds only ${barsThatDay} hourly bars`, "top up the DXY store so the prior Friday is complete");
  return last;
}

