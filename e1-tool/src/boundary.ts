/**
 * boundary.ts - the temporal boundaries of a run (5.3.3 lines 1577 and 899-916, 10.4).
 */
import { AS_OF_HOUR_ET, DAY1_CUT_HOUR_ET, MONTHS, NY_ZONE } from "./constants.ts";
import { refuse } from "./refusal.ts";

export type OptionsMode = "FRIDAY_17_ET" | "DAY1_MORNING";

export interface Boundaries {
  readonly weekMonday: string;
  readonly weekFriday: string;
  /** Friday of the prior week, 17:00 New York: everything but the expiry boards is read as of this moment. */
  readonly reportAsOfMs: number;
  /** The moment an expiry board must have been published by to count. */
  readonly optionsCutoffMs: number;
  readonly optionsMode: OptionsMode;
  /** the trading days of the target week, newest last */
  readonly weekDays: readonly string[];
  readonly tsL: number;
  readonly tsR: number;
  readonly tsMid: number;
  /** "November 2026" of the boundary month, for the prompt's first search. */
  readonly monthYear: string;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** ms since epoch of midnight UTC on an ISO date. */
export function utcMs(isoDate: string, token: string, what: string): number {
  const m = ISO_DATE.exec(isoDate);
  if (m === null) refuse(token, `${what}: ${isoDate} is not an ISO date`, "dates are written YYYY-MM-DD");
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** The ISO date of a UTC instant (ms since epoch). */
export function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The ISO date `days` days after an ISO date. */
export function plusDays(iso: string, days: number): string {
  return isoDate(utcMs(iso, "DATE_UNREADABLE", "plusDays") + days * DAY_MS);
}

function nyClock(ms: number): { readonly y: number; readonly mo: number; readonly d: number; readonly h: number; readonly mi: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: NY_ZONE, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour") % 24, mi: get("minute") };
}

/** The instant at which the clock in New York reads `hour`:00 on an ISO date. */
export function nyHourMs(isoDate_: string, hour: number): number {
  const midnight = utcMs(isoDate_, "DATE_UNREADABLE", "nyHourMs");
  const parts = ISO_DATE.exec(isoDate_);
  if (parts === null) refuse("DATE_UNREADABLE", `${isoDate_} is not an ISO date`, "dates are written YYYY-MM-DD");
  for (const offsetHours of [5, 4]) {
    const candidate = midnight + (hour + offsetHours) * HOUR_MS;
    const clock = nyClock(candidate);
    if (clock.h === hour && clock.mi === 0 && clock.y === Number(parts[1]) && clock.mo === Number(parts[2]) && clock.d === Number(parts[3])) return candidate;
  }
  return refuse("BOUNDARY_CLOCK_UNREADABLE", `no instant reads ${hour}:00 in ${NY_ZONE} on ${isoDate_}`, "the timezone database did not resolve America/New_York");
}

export function boundaries(weekMonday: string, optionsMode: OptionsMode): Boundaries {
  if (new Date(utcMs(weekMonday, "DATE_UNREADABLE", "week Monday")).getUTCDay() !== 1) refuse("BOUNDARY_NOT_A_MONDAY", `${weekMonday} is not a Monday`, "the data week starts on a Monday");
  const weekFriday = plusDays(weekMonday, 4);
  const priorFriday = plusDays(weekMonday, -3);
  if (new Date(utcMs(priorFriday, "DATE_UNREADABLE", "prior Friday")).getUTCDay() !== 5) refuse("BOUNDARY_NOT_A_FRIDAY", `${priorFriday} is not a Friday`, "the report is dated the Friday before the data week");
  const reportAsOfMs = nyHourMs(priorFriday, AS_OF_HOUR_ET);
  const optionsCutoffMs = optionsMode === "FRIDAY_17_ET" ? reportAsOfMs : nyHourMs(weekMonday, DAY1_CUT_HOUR_ET);
  const weekDays = [0, 1, 2, 3, 4].map((d) => plusDays(weekMonday, d));
  const mondayMs = utcMs(weekMonday, "DATE_UNREADABLE", "tsL");
  const tsL = mondayMs - 14 * DAY_MS;
  const fridayMs = utcMs(weekFriday, "DATE_UNREADABLE", "tsR");
  const tsR = new Date(Date.UTC(new Date(fridayMs).getUTCFullYear(), new Date(fridayMs).getUTCMonth(), new Date(fridayMs).getUTCDate(), 23, 59, 59)).getTime() + 21 * DAY_MS;
  const boundary = new Date(reportAsOfMs);
  const monthYear = `${MONTHS[boundary.getUTCMonth()][0].toUpperCase()}${MONTHS[boundary.getUTCMonth()].slice(1)} ${boundary.getUTCFullYear()}`;
  return { weekMonday, weekFriday, reportAsOfMs, optionsCutoffMs, optionsMode, weekDays, tsL, tsR, tsMid: Math.floor((tsL + tsR) / 2), monthYear };
}

/** The day-page slug of an expiry board on a given ISO date: "fx-option-expiries-for-9-november-10am-new-york-cut". */
export function expirySlug(iso: string): string {
  const day = Number(iso.slice(8, 10));
  const month = MONTHS[Number(iso.slice(5, 7)) - 1];
  return `fx-option-expiries-for-${day}-${month}-10am-new-york-cut`;
}
