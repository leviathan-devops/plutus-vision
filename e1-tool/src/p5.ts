/**
 * p5.ts - Pillar 5, the structural extreme scan and liquidity engineering (5.3.3 lines 1205-1417).
 * Implemented as the prompt states them: Step 0 (0a-0e), Step 0.45 (a-e), Step 0.5 (a-d), Step 0f,
 * Step 0.6 and Step 5.5. Step 0g, Step 0h and Steps 1-5 the prompt marks `[unchanged from v4.5.2]`:
 * named tokens, not code. Every price is an exact, date-stamped bar of the store (anti-slop rule).
 */
import { BONUS_CAP, CLOSE_PCT, CONFLUENT_BONUS, GAP_MIN, INTRA_EDGE_PCT, INTRA_FIB, LEGACY_BONUS, LSZ_ACTIVE, LSZ_EXTENSION, MAGNET_BONUS_MANY, MAGNET_BONUS_PAIR, MAGNET_BONUS_REVERSAL, MAGNET_WITHIN, OB_BODY_PCT, OB_DAYS, OB_HIGH_DAYS, OB_HIGH_MOVE, OB_MAX_CANDLES, OB_MOVE, SCAN_DAYS, SCAN_EXTENSION_DAYS, SCAN_EXTENSION_WITHIN, STRUCT_POINTS, SWEEP_TARGET_BONUS, SWING_NEIGHBOUR_DAYS, TOKEN_ABSENT, WICK_MIN, Z4_BOM_MAX_MITIGATION, Z4_DAYS, Z4_HARD_MITIGATIONS, Z4_LOCAL_BARS, Z4_MAX_AGE_WEEKS, Z4_MAX_WIDTH, Z4_MOVE, Z4_MOVE_BARS, Z4_NEAR_IP } from "./constants.ts";
import type { Bar, DailyBar } from "./bars.ts";
import type { IntraLevel, Level, Lsz, OrderBlock, Zone4H } from "./types.ts";
import { emaSeries } from "./p2.ts";

const EPS = 1e-9;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const DAYS_PER_WEEK = 7;
const HOURS_PER_BAR_4H = 4;
const MAJOR_MA = 50; // U-20: the trend of the Step 0f noise rule is read against the D1 EMA50
const QUARTERS: readonly [number, string][] = [[0, ".00"], [0.5, ".50"], [0.25, ".25"], [0.75, ".75"]];
const HALF = 1 / 2;
const MID_LO = INTRA_EDGE_PCT;
const MID_HI = 1 - INTRA_EDGE_PCT;

export interface Swing {
  readonly price: number;
  readonly date: string;
  readonly wick: number;
  readonly legacy: boolean;
}

export interface P5 {
  readonly levels: Level[];
  readonly lines: string[];
  readonly tokens: string[];
  readonly window: readonly DailyBar[];
  readonly lows: readonly Swing[];
  readonly highs: readonly Swing[];
  readonly orderBlocks: readonly OrderBlock[];
  readonly magnets: readonly { readonly price: number; readonly kind: string; readonly dates: readonly string[] }[];
  readonly lsz: Lsz[];
  readonly zones4h: readonly Zone4H[];
  /** every 4H zone before the noise rejection, for the zone-dependent rule */
  readonly zones4hScanned: readonly Zone4H[];
  /** 4H swing extremes that did not meet the D1 criteria (Step 0.45c) */
  readonly swings4h: { readonly lows: readonly Swing[]; readonly highs: readonly Swing[] };
  readonly scanRange: { readonly low: number; readonly high: number };
}

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const isoInstant = (ms: number): string => `${new Date(ms).toISOString().slice(0, 19)}+00:00`;

/** Calendar days from an ISO date to an instant. */
const daysTo = (fromIso: string, toMs: number): number => Math.round((toMs - Date.parse(`${fromIso}T00:00:00Z`)) / DAY_MS);

/** The D1 trend the Step 0f noise rule reads against (U-20): a close under the D1 EMA50 is a down trend. */
export function trendOf(dailyCloses: readonly number[]): "up" | "down" {
  const ema = emaSeries(dailyCloses, MAJOR_MA);
  return dailyCloses.length === 0 || ema === null || dailyCloses[dailyCloses.length - 1] >= ema ? "up" : "down";
}

/** Step 0a: the last 90 days, extended to 180 when an extreme of days 90-180 lies within 1.0 of spot. */
export function scanWindow(daily: readonly DailyBar[], spot: number, boundaryDate: string): { readonly window: readonly DailyBar[]; readonly extended: boolean } {
  const boundaryMs = Date.parse(`${boundaryDate}T00:00:00Z`);
  const age = (d: DailyBar): number => daysTo(d.date, boundaryMs);
  const d90 = daily.filter((d) => age(d) >= 0 && age(d) <= SCAN_DAYS);
  const d180 = daily.filter((d) => age(d) > SCAN_DAYS && age(d) <= SCAN_EXTENSION_DAYS);
  const extended = d180.some((d) => Math.abs(spot - d.low) <= SCAN_EXTENSION_WITHIN || Math.abs(spot - d.high) <= SCAN_EXTENSION_WITHIN);
  return { window: [...d90, ...(extended ? d180 : [])], extended };
}

interface Ohlc {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
}

/** Step 0b: a swing low with a rejection wick - the wick at least 0.15 and the close in the upper half of the range. */
function swingLow(b: Ohlc, before: readonly Ohlc[], after: readonly Ohlc[]): number | null {
  const range = b.high - b.low;
  if (range <= 0 || !(b.low < Math.min(...before.map((x) => x.low)) && b.low < Math.min(...after.map((x) => x.low)))) return null;
  const wick = Math.min(b.open, b.close) - b.low;
  return wick >= WICK_MIN && (b.close - b.low) / range >= CLOSE_PCT ? wick : null;
}

/** Step 0c: a swing high with a rejection wick - the wick at least 0.15 and the close in the lower half of the range. */
function swingHigh(b: Ohlc, before: readonly Ohlc[], after: readonly Ohlc[]): number | null {
  const range = b.high - b.low;
  if (range <= 0 || !(b.high > Math.max(...before.map((x) => x.high)) && b.high > Math.max(...after.map((x) => x.high)))) return null;
  const wick = b.high - Math.max(b.open, b.close);
  return wick >= WICK_MIN && (b.close - b.low) / range <= HALF ? wick : null;
}

/** Swing lows and highs of a series under the Step 0b and 0c criteria, a window of `neighbours` bars on each side. */
function findSwings<T extends Ohlc>(bars: readonly T[], neighbours: number, legacyOf: (b: T) => boolean, dayOf: (b: T) => string): { lows: Swing[]; highs: Swing[] } {
  const lows: Swing[] = [];
  const highs: Swing[] = [];
  for (let i = neighbours; i < bars.length - neighbours; i += 1) {
    const b = bars[i];
    const before = bars.slice(i - neighbours, i);
    const after = bars.slice(i + 1, i + 1 + neighbours);
    const lowWick = swingLow(b, before, after);
    if (lowWick !== null) lows.push({ price: b.low, date: dayOf(b), wick: lowWick, legacy: legacyOf(b) });
    const highWick = swingHigh(b, before, after);
    if (highWick !== null) highs.push({ price: b.high, date: dayOf(b), wick: highWick, legacy: legacyOf(b) });
  }
  return { lows, highs };
}

/** Step 0d: the base of 1-3 consecutive large-bodied candles that preceded a sustained move (U-02, U-03). */
export function findOrderBlocks(window: readonly DailyBar[]): { readonly blocks: OrderBlock[]; readonly lines: string[] } {
  const blocks: OrderBlock[] = [];
  const lines: string[] = [];
  const moveAfter = (end: number, bull: boolean, edge: number, count: number): { readonly reached: number; readonly held: boolean } => {
    const days = window.slice(end + 1, end + 1 + count);
    if (days.length < count) return { reached: 0, held: false };
    const reached = bull ? Math.max(...days.map((d) => d.high)) - edge : edge - Math.min(...days.map((d) => d.low));
    const last = days[days.length - 1];
    return { reached, held: bull ? last.close > edge : last.close < edge };
  };
  for (let i = 0; i < window.length; i += 1) {
    let taken = 0;
    for (const size of [OB_MAX_CANDLES, OB_MAX_CANDLES - 1, 1]) {
      const base = window.slice(i, i + size);
      if (base.length < size) continue;
      const body = (d: DailyBar): number => (d.close - d.open) / (d.high - d.low);
      const bull = base.every((d) => d.close > d.open && body(d) >= OB_BODY_PCT);
      const bear = base.every((d) => d.close < d.open && -body(d) >= OB_BODY_PCT);
      if (!(bull || bear)) continue;
      const edge = bull ? Math.max(...base.map((d) => d.high)) : Math.min(...base.map((d) => d.low));
      const rally = moveAfter(i + size - 1, bull, edge, OB_DAYS);
      if (!rally.held || rally.reached < OB_MOVE) continue;
      const long = moveAfter(i + size - 1, bull, edge, OB_HIGH_DAYS);
      const conviction = long.held && long.reached >= OB_HIGH_MOVE ? "High-Conviction Order Block" : "Standard";
      blocks.push({ kind: bull ? "Demand" : "Supply", bottom: Math.min(...base.map((d) => d.low)), top: Math.max(...base.map((d) => d.high)), start: base[0].date, end: window[Math.min(i + size + OB_DAYS - 1, window.length - 1)].date, conviction });
      lines.push(`  Step 0d ${conviction === "Standard" ? "" : "High-Conviction "}${bull ? "Demand" : "Supply"} Zone [${Math.min(...base.map((d) => d.low)).toFixed(3)}-${Math.max(...base.map((d) => d.high)).toFixed(3)}] base of ${size} candle(s) from ${base[0].date}, move ${rally.reached.toFixed(3)} through ${window[Math.min(i + size + OB_DAYS - 1, window.length - 1)].date}`);
      taken = size;
      break;
    }
    i += Math.max(0, taken - 1);
  }
  return { blocks, lines };
}

/** Step 0f: 4H demand and supply zones built from the single origin candle of a strong move, with the verification protocol and the three bar-level noise rules. */
export function findZones4h(b4h: readonly Bar[], boundaryDate: string, trend: "up" | "down"): { readonly kept: readonly Zone4H[]; readonly scanned: readonly Zone4H[]; readonly lines: string[] } {
  const boundaryMs = Date.parse(`${boundaryDate}T00:00:00Z`);
  const b4 = b4h.filter((b) => b.time >= boundaryMs - Z4_DAYS * DAY_MS);
  const zones: (Zone4H & { readonly origin: number })[] = [];
  for (let i = Z4_LOCAL_BARS; i < b4.length - Z4_MOVE_BARS - Z4_LOCAL_BARS; i += 1) {
    const c = b4[i];
    if (c.high - c.low > Z4_MAX_WIDTH || c.high - c.low <= 0) continue;
    const ahead = b4.slice(i + 1, i + 1 + Z4_MOVE_BARS);
    const up = b4[i + 1].close > c.close && b4[i + Z4_MOVE_BARS].close - c.close >= Z4_MOVE && ahead.every((x) => x.low > c.low);
    const dn = b4[i + 1].close < c.close && b4[i + Z4_MOVE_BARS].close - c.close <= -Z4_MOVE && ahead.every((x) => x.high < c.high);
    if (!up && !dn) continue;
    const before = b4.slice(i - Z4_LOCAL_BARS, i);
    const after = b4.slice(i + 1, i + 1 + Z4_LOCAL_BARS);
    const atExtreme = up ? c.low < Math.min(...before.map((x) => x.low), ...after.map((x) => x.low)) : c.high > Math.max(...before.map((x) => x.high), ...after.map((x) => x.high));
    const type: "BoM" | "MoM" = atExtreme ? "BoM" : "MoM";
    const kind = up ? "Demand" : "Supply";
    // mitigation tracking: re-entries after the first departure, and closes through the near side
    let inside = false;
    let visits = 0;
    let hard = 0;
    let lastInteraction = c.time;
    for (const b of b4.slice(i + 1)) {
      const nowIn = b.low <= c.high + EPS && b.high >= c.low - EPS;
      if (nowIn) {
        if (!inside) visits += 1;
        inside = true;
        lastInteraction = b.time;
        if (kind === "Demand" ? b.close < c.low - EPS : b.close > c.high + EPS) hard += 1;
      } else inside = false;
    }
    const mitigation = Math.max(0, visits - 1);
    zones.push({ type, mitigation, hardMitigations: hard, kind, bottom: c.low, top: c.high, formed: isoInstant(c.time), formedTo: isoInstant(c.time + HOURS_PER_BAR_4H * HOUR_MS), lastInteraction: isoInstant(lastInteraction), label: `${type} ${mitigation}X mitigated 4H ${kind} Zone [${c.low.toFixed(3)}-${c.high.toFixed(3)}] formed ${isoDay(c.time)}`, origin: i });
  }
  const lines: string[] = [];
  const kept: (Zone4H & { readonly origin: number })[] = [];
  for (const z of zones) {
    const reject = (why: string): void => { lines.push(`  Step 0f rejected ${z.label}: ${why}`); };
    if (kept.some((k) => k.kind !== z.kind && k.bottom <= z.top && z.bottom <= k.top)) {
      reject("overlaps a zone of the opposite type at the same timeframe");
      continue;
    }
    const opposing = (z.kind === "Demand" && trend === "down") || (z.kind === "Supply" && trend === "up");
    const stale = daysTo(z.lastInteraction.slice(0, 10), boundaryMs) > Z4_MAX_AGE_WEEKS * DAYS_PER_WEEK;
    if (z.type === "MoM" && z.hardMitigations >= Z4_HARD_MITIGATIONS && opposing) reject(`MoM with ${Z4_HARD_MITIGATIONS}X+ hard mitigations in an opposing trend`);
    else if (stale) reject(`older than ${Z4_MAX_AGE_WEEKS} weeks with no recent price interaction (last touch ${z.lastInteraction.slice(0, 10)})`);
    else kept.push(z);
  }
  const withoutOrigin = ({ origin: _origin, ...z }: Zone4H & { readonly origin: number }): Zone4H => z;
  return { kept: kept.map(withoutOrigin), scanned: zones.map(withoutOrigin), lines };
}

/** Step 0.45a-e: liquidity sweep zones of every Step 0 swing, extended beyond the extreme, active near spot. */
export function findLsz(lows: readonly Swing[], highs: readonly Swing[], spot: number): Lsz[] {
  const demand: Lsz[] = lows.map((x) => ({ top: x.price + LSZ_EXTENSION, bottom: x.price, side: "Demand-side", source: `D1 swing low ${x.date}`, priority: "STANDARD", confluentWith: null, function: "SL for longs" }));
  const supply: Lsz[] = highs.map((x) => ({ top: x.price, bottom: x.price - LSZ_EXTENSION, side: "Supply-side", source: `D1 swing high ${x.date}`, priority: "STANDARD", confluentWith: null, function: "SL for shorts" }));
  for (const z of [...demand, ...supply]) {
    const distance = z.bottom <= spot && spot <= z.top ? 0 : Math.min(Math.abs(z.bottom - spot), Math.abs(z.top - spot));
    z.priority = distance <= LSZ_ACTIVE ? "ACTIVE SL TRIGGER" : "STANDARD";
  }
  return [...demand, ...supply];
}

/** Step 0.45d: a liquidity sweep zone that overlaps a 4H BoM zone is the highest-priority zone for trade construction. */
export function flagConfluentLsz(lsz: readonly Lsz[], zones4h: readonly Zone4H[]): void {
  for (const z of lsz) {
    const hit = zones4h.find((k) => k.type === "BoM" && (k.kind === "Demand") === (z.side === "Demand-side") && k.bottom <= z.top + EPS && z.bottom <= k.top + EPS);
    if (hit !== undefined) z.confluentWith = hit.label;
  }
}

/** Step 0.5: repeated extreme magnets, their bonuses, and the order blocks that make them institutional. */
export function findMagnets(lows: readonly Swing[], highs: readonly Swing[], blocks: readonly OrderBlock[]): { readonly price: number; readonly kind: string; readonly dates: readonly string[]; readonly bonus: number; readonly institutional: boolean }[] {
  const magnets: { price: number; kind: string; dates: string[]; bonus: number; institutional: boolean }[] = [];
  const repeated = (arr: readonly Swing[], name: string): void => {
    const used = new Set<number>();
    for (let a = 0; a < arr.length; a += 1) {
      if (used.has(a)) continue;
      const group = arr.map((_, b) => b).filter((b) => b >= a && !used.has(b) && Math.abs(arr[b].price - arr[a].price) <= MAGNET_WITHIN);
      if (group.length < 2) continue;
      group.forEach((b) => used.add(b));
      const wsum = group.reduce((s, b) => s + arr[b].wick, 0);
      if (wsum <= 0) throw new Error(`the repeated extreme near ${arr[a].price.toFixed(3)} has no positive wick`);
      magnets.push({ price: (group.reduce((s, b) => s + arr[b].price * arr[b].wick, 0) / wsum), kind: `Repeated ${name} Magnet`, dates: group.map((b) => arr[b].date), bonus: group.length >= 3 ? MAGNET_BONUS_MANY : MAGNET_BONUS_PAIR, institutional: false });
    }
  };
  repeated(lows, "Low");
  repeated(highs, "High");
  for (const lo of lows) for (const hi of highs) if (Math.abs(lo.price - hi.price) <= MAGNET_WITHIN) magnets.push({ price: lo.price, kind: "Role Reversal Magnet", dates: [lo.date, hi.date], bonus: MAGNET_BONUS_REVERSAL, institutional: false });
  for (const m of magnets) m.institutional = blocks.some((o) => o.bottom - EPS <= m.price && m.price <= o.top + EPS);
  return magnets;
}

/** Pillar 5 as far as it runs before the zones exist. */
export function p5(input: { readonly daily: readonly DailyBar[]; readonly b4h: readonly Bar[]; readonly spot: number; readonly boundaryDate: string }, nextId: () => number): P5 {
  const lines: string[] = [];
  const levels: Level[] = [];
  const boundaryMs = Date.parse(`${input.boundaryDate}T00:00:00Z`);
  const { window, extended } = scanWindow(input.daily, input.spot, input.boundaryDate);
  const extendedBars = window.filter((d) => daysTo(d.date, boundaryMs) > SCAN_DAYS).length;
  lines.push(`  Step 0a: ${window.length - extendedBars} daily bars of the last ${SCAN_DAYS} days; 180-day extension ${extended ? `ACTIVE (+${extendedBars} bars, LEGACY BONUS +${LEGACY_BONUS})` : "not triggered"}`);
  const { lows, highs } = findSwings(window, SWING_NEIGHBOUR_DAYS, (d) => daysTo(d.date, boundaryMs) > SCAN_DAYS, (d) => d.date);
  lines.push(`  Step 0b Liquidity Sweep Targets: ${lows.map((x) => `${x.price.toFixed(3)}[${x.date}] wick ${x.wick.toFixed(3)}${x.legacy ? " L" : ""}`).join(", ")}`);
  lines.push(`  Step 0c Supply Ceiling Targets: ${highs.map((x) => `${x.price.toFixed(3)}[${x.date}] wick ${x.wick.toFixed(3)}${x.legacy ? " L" : ""}`).join(", ")}`);
  const { blocks, lines: obLines } = findOrderBlocks(window);
  lines.push(...obLines);
  const inside = (price: number, kind: "Demand" | "Supply"): boolean => blocks.some((o) => o.kind === kind && o.bottom - EPS <= price && price <= o.top + EPS);
  for (const x of lows) {
    const confluent = inside(x.price, "Demand");
    levels.push({ id: nextId(), pillar: 5, price: x.price, kind: `Liquidity Sweep Target (D1 swing low ${x.date}, wick ${x.wick.toFixed(3)})${confluent ? " -> CONFLUENT FLOOR" : ""}`, structuralPoints: STRUCT_POINTS.swing, bonus: Math.min(BONUS_CAP, SWEEP_TARGET_BONUS + (x.legacy ? LEGACY_BONUS : 0) + (confluent ? CONFLUENT_BONUS : 0)), legacy: x.legacy });
  }
  for (const x of highs) {
    const confluent = inside(x.price, "Supply");
    levels.push({ id: nextId(), pillar: 5, price: x.price, kind: `Supply Ceiling Target (D1 swing high ${x.date}, wick ${x.wick.toFixed(3)})${confluent ? " -> CONFLUENT CEILING" : ""}`, structuralPoints: STRUCT_POINTS.swing, bonus: Math.min(BONUS_CAP, SWEEP_TARGET_BONUS + (x.legacy ? LEGACY_BONUS : 0) + (confluent ? CONFLUENT_BONUS : 0)), legacy: x.legacy });
  }
  const trend = trendOf(input.daily.map((d) => d.close));
  const z4 = findZones4h(input.b4h, input.boundaryDate, trend);
  lines.push(...z4.lines);
  for (const z of z4.kept) {
    lines.push(`  Step 0f ${z.label}`);
    levels.push({ id: nextId(), pillar: 5, price: z.top, kind: `${z.label} (top edge)`, structuralPoints: STRUCT_POINTS.zone4hEdge });
    levels.push({ id: nextId(), pillar: 5, price: z.bottom, kind: `${z.label} (bottom edge)`, structuralPoints: STRUCT_POINTS.zone4hEdge });
  }
  const lsz = findLsz(lows, highs, input.spot);
  flagConfluentLsz(lsz, z4.kept);
  for (const z of lsz) if (z.confluentWith !== null) lines.push(`  Step 0.45d ${z.side} [${z.bottom.toFixed(3)}-${z.top.toFixed(3)}]: CONFLUENT LIQUIDITY SWEEP + BoM ZONE (${z.confluentWith})`);
  const magnets = findMagnets(lows, highs, blocks);
  for (const m of magnets) {
    const bonus = m.institutional ? MAGNET_BONUS_MANY : m.bonus;
    levels.push({ id: nextId(), pillar: 5, price: m.price, kind: `${m.kind} (${m.dates.join(", ")})${m.institutional ? " -> INSTITUTIONAL MAGNET (inside an order block)" : ""}`, structuralPoints: STRUCT_POINTS.magnet, bonus });
    lines.push(`  Step 0.5 ${m.price.toFixed(3)} ${m.kind} (${m.dates.join(", ")}) bonus +${bonus}${m.institutional ? " INSTITUTIONAL MAGNET" : ""}`);
  }
  const b4 = input.b4h.filter((b) => b.time >= boundaryMs - Z4_DAYS * DAY_MS);
  const s4 = findSwings(b4, Z4_LOCAL_BARS, () => false, (b) => isoDay(b.time));
  const d1Prices = new Set([...lows, ...highs].map((x) => x.price.toFixed(4)));
  const swings4h = { lows: s4.lows.filter((x) => !d1Prices.has(x.price.toFixed(4))), highs: s4.highs.filter((x) => !d1Prices.has(x.price.toFixed(4))) };
  return {
    levels,
    lines,
    tokens: [`${TOKEN_ABSENT}: PILLAR_5_STEP_0G`, `${TOKEN_ABSENT}: PILLAR_5_STEP_0H`, `${TOKEN_ABSENT}: PILLAR_5_STEPS_1_5`, "U-20_OPEN: the trend of the Step 0f noise rule is read against the D1 EMA50"],
    window,
    lows,
    highs,
    orderBlocks: blocks,
    magnets,
    lsz,
    zones4h: z4.kept,
    zones4hScanned: z4.scanned,
    swings4h,
    scanRange: { low: Math.min(...window.map((d) => d.low)), high: Math.max(...window.map((d) => d.high)) },
  };
}

/** The fourth noise rule of Step 0f, once the IP zones exist: a zone must overlap an IP zone within 0.50 or be a BoM zone with 0X-1X. */
export function keepRelevant4h(zones4h: readonly Zone4H[], zones: readonly { readonly bottom: number; readonly top: number }[]): readonly Zone4H[] {
  return zones4h.filter((z) => (z.type === "BoM" && z.mitigation <= Z4_BOM_MAX_MITIGATION) || zones.some((q) => q.bottom - Z4_NEAR_IP <= z.top && z.bottom <= q.top + Z4_NEAR_IP));
}

/** Step 0.45c: a gap of at least 0.15 between adjacent zones with no structural level that holds a 4H swing extreme or a 4H BoM zone is a Hidden Liquidity Zone. */
export function hiddenLiquidity(zones: readonly { readonly bottom: number; readonly top: number }[], structural: readonly number[], swings4h: { readonly lows: readonly Swing[]; readonly highs: readonly Swing[] }, zones4h: readonly Zone4H[]): Lsz[] {
  const sorted = [...zones].sort((a, b) => a.bottom - b.bottom);
  const out: Lsz[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const lo = sorted[i].top;
    const hi = sorted[i + 1].bottom;
    if (hi - lo < GAP_MIN) continue;
    if (structural.some((p) => lo < p && p < hi)) continue;
    const extreme = [...swings4h.lows, ...swings4h.highs].find((x) => lo <= x.price && x.price <= hi);
    const bom = zones4h.find((z) => z.type === "BoM" && lo <= z.top && z.bottom <= hi);
    if (extreme === undefined && bom === undefined) continue;
    out.push({ top: hi, bottom: lo, side: "Hidden", source: extreme !== undefined ? `Hidden gap: 4H swing ${extreme.date}` : `Hidden gap: ${bom?.label ?? ""}`, priority: "HIDDEN", confluentWith: bom?.label ?? null, function: "Hidden gap between adjacent zones" });
  }
  return out;
}

/** Step 0.6: the intra-zone key levels of one zone of MODERATE degree or above. */
export function intraZone(zone: { readonly bottom: number; readonly top: number }, daily: readonly DailyBar[]): IntraLevel[] {
  const span = zone.top - zone.bottom;
  const candidates: { price: number; source: string }[] = [];
  for (const ratio of INTRA_FIB) candidates.push({ price: zone.top - ratio * span, source: `Fib ${ratio}` });
  for (const d of daily) if (zone.bottom - EPS <= d.close && d.close <= zone.top + EPS) candidates.push({ price: d.close, source: `Prior close ${d.date}` });
  for (let whole = Math.ceil(zone.bottom); whole <= Math.floor(zone.top); whole += 1) for (const [fraction, text] of QUARTERS) if (zone.bottom - EPS <= whole + fraction && whole + fraction <= zone.top + EPS) candidates.push({ price: whole + fraction, source: `Round number ${text}` });
  const out: IntraLevel[] = [];
  for (const c of candidates) {
    const position = (c.price - zone.bottom) / span;
    const tag = position <= MID_LO ? "Precision Floor" : position >= MID_HI ? "Precision Ceiling" : "Mid-Anchor";
    if (!out.some((x) => Math.abs(x.price - c.price) < EPS)) out.push({ price: c.price, tag, source: c.source });
  }
  return out;
}

/** Step 5.5: the KEY SUPPORT BAND's core (the range of the D1 bodies inside it) and spike (the wicks beyond). */
export function coreSpike(zone: { readonly bottom: number; readonly top: number }, window: readonly DailyBar[]): { readonly core: [number, number]; readonly spike: [number, number] } | null {
  const bodies = window.filter((d) => zone.bottom - EPS <= Math.min(d.open, d.close) && Math.max(d.open, d.close) <= zone.top + EPS);
  const touching = window.filter((d) => d.low <= zone.top + EPS && d.high >= zone.bottom - EPS);
  if (bodies.length === 0 || touching.length === 0) return null;
  return { core: [Math.min(...bodies.map((d) => Math.min(d.open, d.close))), Math.max(...bodies.map((d) => Math.max(d.open, d.close)))], spike: [Math.min(...touching.map((d) => d.low)), Math.max(...touching.map((d) => d.high))] };
}
