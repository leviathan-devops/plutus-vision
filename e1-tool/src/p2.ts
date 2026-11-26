/**
 * p2.ts - Pillar 2, the moving average confluence grid (5.3.3 lines 1065-1088).
 * EMA and SMA of 9, 10, 20, 50, 100 and 200 on every stored timeframe and on D1 and W1, each at the
 * boundary. A cluster is the width-0.15 window that holds the most MAs; it is removed and the scan
 * repeats. A major D1 MA that price crossed within three sessions is a RECAPTURE ZONE.
 */
import { MA_CLUSTER_WIDTH, MA_LENGTHS, MA_POINTS, MA_WEIGHT, RECAPTURE_LENGTHS, RECAPTURE_SESSIONS } from "./constants.ts";
import type { Level } from "./types.ts";

export type MaKind = "EMA" | "SMA";

export interface Ma {
  readonly price: number;
  readonly length: number;
  readonly kind: MaKind;
  readonly timeframe: string;
}

export function emaSeries(vals: readonly number[], n: number): number | null {
  if (vals.length < n) return null;
  const k = 2 / (n + 1);
  let e = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
  for (const v of vals.slice(n)) e = v * k + e * (1 - k);
  return e;
}

function smaSeries(vals: readonly number[], n: number): number | null {
  if (vals.length < n) return null;
  return vals.slice(-n).reduce((a, b) => a + b, 0) / n;
}

/** Every MA of one series; a series too short for a length records nothing for it. */
export function movingAverages(timeframe: string, closes: readonly number[]): Ma[] {
  const out: Ma[] = [];
  for (const length of MA_LENGTHS) {
    const e = emaSeries(closes, length);
    const s = smaSeries(closes, length);
    if (e !== null) out.push({ price: e, length, kind: "EMA", timeframe });
    if (s !== null) out.push({ price: s, length, kind: "SMA", timeframe });
  }
  return out.sort((a, b) => a.price - b.price || a.length - b.length || (a.kind < b.kind ? -1 : 1));
}

export interface MaCluster {
  readonly price: number;
  readonly points: number;
  readonly size: number;
  readonly members: readonly Ma[];
  readonly label: string;
}

/** Greedy clusters: the widest allowed window holding the most MAs, removed, until none has two or more. */
export function cluster(mas: readonly Ma[]): MaCluster[] {
  const left = [...mas];
  const clusters: MaCluster[] = [];
  while (left.length >= 2) {
    let best: { start: number; end: number } | null = null;
    for (let start = 0; start < left.length; start += 1) {
      let end = start;
      while (end + 1 < left.length && left[end + 1].price - left[start].price <= MA_CLUSTER_WIDTH + 1e-9) end += 1;
      const size = end - start + 1;
      if (size >= 2 && (best === null || size > best.end - best.start + 1)) best = { start, end };
    }
    if (best === null) break;
    const members = left.slice(best.start, best.end + 1);
    left.splice(best.start, members.length);
    const wsum = members.reduce((a, m) => a + MA_WEIGHT[m.length], 0);
    const price = members.reduce((a, m) => a + m.price * MA_WEIGHT[m.length], 0) / wsum;
    const points = members.length >= 3 ? MA_POINTS.triplePlus : MA_POINTS.double;
    clusters.push({ price, points, size: members.length, members, label: members.map((m) => `${m.kind} ${m.length} ${m.timeframe}`).join(", ") });
  }
  return clusters;
}

function maAt(kind: MaKind, closes: readonly number[], length: number, upto: number): number | null {
  const upTo = closes.slice(0, upto + 1);
  return kind === "EMA" ? emaSeries(upTo, length) : smaSeries(upTo, length);
}

/** Recapture (step 4): a daily close crossed ABOVE this major D1 MA within the last three sessions. */
export function recaptured(ma: Ma, dailyCloses: readonly number[]): boolean {
  if (ma.timeframe !== "D1" || !(RECAPTURE_LENGTHS as readonly number[]).includes(ma.length)) return false;
  for (let i = dailyCloses.length - RECAPTURE_SESSIONS; i < dailyCloses.length; i += 1) {
    const before = maAt(ma.kind, dailyCloses, ma.length, i - 1);
    const now = maAt(ma.kind, dailyCloses, ma.length, i);
    if (before === null || now === null) continue;
    if (dailyCloses[i - 1] <= before && dailyCloses[i] > now) return true;
  }
  return false;
}

/** Pillar 2: one level per cluster on every timeframe, flagged RECAPTURE ZONE where step 4 says so. */
export function p2(series: readonly (readonly [string, readonly number[]])[], nextId: () => number): { readonly levels: Level[]; readonly lines: string[] } {
  const levels: Level[] = [];
  const lines: string[] = [];
  const dailyCloses = series.find(([tf]) => tf === "D1")?.[1] ?? [];
  for (const [timeframe, closes] of series) {
    const all = movingAverages(timeframe, closes);
    const clusters = cluster(all);
    for (const c of clusters) {
      const recapture = c.members.some((m) => recaptured(m, dailyCloses));
      levels.push({ id: nextId(), pillar: 2, price: c.price, kind: `MA ${c.size >= 3 ? "TRIPLE+" : "DOUBLE"} CLUSTER [${c.label}]`, recapture });
      lines.push(`  ${timeframe}: MA ${c.size >= 3 ? "TRIPLE+" : "DOUBLE"} CLUSTER ${c.price.toFixed(3)} (span ${(c.members[c.members.length - 1].price - c.members[0].price).toFixed(3)}) <- ${c.label}${recapture ? " RECAPTURE ZONE" : ""}`);
    }
    // a single MA is its own level at 0.5 points (step 5)
    const clustered = new Set(clusters.flatMap((c) => c.members));
    for (const m of all) {
      if (clustered.has(m)) continue;
      const recapture = recaptured(m, dailyCloses);
      levels.push({ id: nextId(), pillar: 2, price: m.price, kind: `MA SINGLE MA [${m.kind} ${m.length} ${m.timeframe}]`, recapture });
    }
  }
  return { levels, lines };
}
