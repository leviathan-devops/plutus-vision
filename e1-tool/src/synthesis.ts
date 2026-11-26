/**
 * synthesis.ts - the Synthesis Engine (5.3.3 lines 1461-1524): confluence scoring, the clustering
 * scan, zone assembly, naming, Step 9.5 (gap scan), Step 9.7 (4H overlay) and Step 9.8 (re-verification).
 * Step 9 item 9 (the consolidation modifier) names no test: it is an open row, recorded as a token.
 */
import { ANALYST_TOL, BONUS_CAP, CLUSTER_WIDTH, DEGREES, GAP_MIN, GAP_SIGNALS, LEGACY_BONUS, POI_CONFLUENT, POI_IP_ONLY, QUARTER_FIGURES, R1_PAIRS, RECAPTURE_BONUS, REVERIFICATION_MIN_USD, SCORE_CAP, STRUCTURAL_PROXIMITY_MIN, TIER_OVERRIDE_POINTS, TIGHT_WIDTH, TOL_EXACT, TOL_ZONE, ZONE_CAP, ZONE_NAMES, Z4_BOM_MAX_MITIGATION } from "./constants.ts";
import type { DailyBar } from "./bars.ts";
import type { Category, Degree, Dimension, Level, Lsz, ScoredLevel, Zone, Zone4H } from "./types.ts";
import { coreSpike, hiddenLiquidity, intraZone, keepRelevant4h, type Swing } from "./p5.ts";
import { zfpOf } from "./p9.ts";

const EPS = 1e-9;
/** C-17: a zone is a group where levels cluster; one level is no group. */
const MIN_BAND_LEVELS = 2;
const MILLIS_PER_SECOND = 1000;
const DECIMALS = 3;

export interface SynthesisInput {
  readonly levels: readonly Level[];
  readonly spot: number;
  readonly daily: readonly DailyBar[];
  readonly window: readonly DailyBar[];
  readonly zones4h: readonly Zone4H[];
  readonly swings4h: { readonly lows: readonly Swing[]; readonly highs: readonly Swing[] };
}

export interface Synthesis {
  readonly zones: readonly Zone[];
  readonly scored: readonly ScoredLevel[];
  readonly excluded: readonly { readonly level: Level; readonly why: string }[];
  readonly lszHidden: readonly Lsz[];
  readonly zones4hUsed: readonly Zone4H[];
  readonly gaps: readonly { readonly gap: number; readonly between: [number, number]; readonly infill: boolean; readonly signals: readonly string[] }[];
  readonly lines: readonly string[];
  readonly tokens: readonly string[];
}

interface Band extends Zone {
  readonly members: readonly ScoredLevel[];
}

const within = (a: number, b: number, tol: number): boolean => Math.abs(a - b) <= tol + EPS;
const isTechnical = (l: Level): boolean => (l.pillar === 1 && l.legacy !== true) || l.pillar === 2 || (l.pillar === 6 && l.kind.startsWith("Fib"));
const isStructural = (l: Level): boolean => l.pillar === 5;
const isStrike = (l: Level): boolean => l.pillar === 3 || l.pillar === 8;
const r3 = (x: number): number => Math.round((x + 1e-12) * MILLIS_PER_SECOND) / MILLIS_PER_SECOND;

/** Step 9.8: a strike that is under $850M or not from an R1-qualified pair (EU/GU/AU). */
const isUnverifiedDriver = (l: Level): boolean => isStrike(l) && l.strike !== undefined && (l.strike.usd < REVERIFICATION_MIN_USD || !R1_PAIRS.includes(l.strike.pair));

/** The Psychological row of the scoring table for one price. */
function psychological(price: number): number {
  const fraction = price - Math.floor(price);
  for (const [figure, points] of [[QUARTER_FIGURES[0], 2], [QUARTER_FIGURES[1], 2], [QUARTER_FIGURES[2], 1], [QUARTER_FIGURES[3], 1]] as const) {
    if (Math.min(Math.abs(fraction - figure), Math.abs(fraction - figure + 1), Math.abs(fraction - figure - 1)) <= TOL_EXACT) return points;
  }
  return 0;
}

/** The six dimensions of one level over every other level (the confluence scoring table, lines 1467-1486). */
export function scoreLevel(l: Level, all: readonly Level[], overridePoints: number | null): ScoredLevel {
  const others = all.filter((o) => o !== l);
  const technicalNear = others.filter((o) => isTechnical(o) && within(o.price, l.price, TOL_EXACT));
  const technical = technicalNear.length > 0 ? 2 : others.some((o) => isTechnical(o) && within(o.price, l.price, TOL_ZONE)) ? 1 : 0;
  const strikesNear = others.filter((o) => isStrike(o) && o.tier !== undefined && within(o.price, l.price, o.band ?? 0));
  const options = isStrike(l) ? (overridePoints ?? (l.tier === 1 ? 2 : l.tier === 2 ? 1 : 0)) : strikesNear.some((o) => o.tier === 1) ? 2 : strikesNear.length > 0 ? 1 : 0;
  const analystsNear = others.filter((o) => o.pillar === 4 && o.analyst !== undefined && within(o.price, l.price, ANALYST_TOL));
  const tier1 = new Set(analystsNear.filter((o) => o.analyst?.tier === 1).map((o) => o.analyst?.url)).size;
  const analyst = tier1 >= 2 ? 2 : analystsNear.length > 0 ? 1 : 0;
  const structuralExact = all.filter((o) => isStructural(o) && within(o.price, l.price, TOL_EXACT));
  const structural = structuralExact.length > 0 ? Math.min(2, Math.max(...structuralExact.map((o) => o.structuralPoints ?? 0))) : all.some((o) => isStructural(o) && within(o.price, l.price, TOL_ZONE) && (o.structuralPoints ?? 0) >= STRUCTURAL_PROXIMITY_MIN) ? STRUCTURAL_PROXIMITY_MIN : 0;
  const bonusSources = all.filter((o) => isStructural(o) && within(o.price, l.price, TOL_ZONE));
  const bonusTotal = bonusSources.length > 0 ? Math.min(BONUS_CAP, Math.max(...bonusSources.map((o) => o.bonus ?? 0))) : 0;
  const legacyBonus = l.legacy === true && others.some((o) => o.legacy !== true && within(o.price, l.price, TOL_EXACT)) ? LEGACY_BONUS : 0;
  const dims: Record<Dimension, number> = { technical, options, analyst, structural, psychological: psychological(l.price), regime: 0 };
  const recapture = l.recapture === true ? RECAPTURE_BONUS : 0;
  const score = Math.min(SCORE_CAP, technical + options + analyst + structural + dims.psychological + dims.regime + bonusTotal + legacyBonus + recapture);
  return { ...l, tier: l.tier ?? l.strike?.tier, dims, bonusTotal, legacyBonus, score, technical: isTechnical(l) };
}

/** Pillar 3 step 5, the structural override of a Tier 3 strike: 3+ pillar confluence and a Step 0 / 0.5 level within 0.10. */
function overrideOf(l: Level, all: readonly Level[]): string | null {
  const near = all.filter((o) => o !== l && !isStrike(o) && within(o.price, l.price, TOL_ZONE));
  const pillars = new Set(near.map((o) => o.pillar));
  const validation = near.find((o) => o.bonus !== undefined);
  return pillars.size >= 3 && validation !== undefined ? `${validation.kind} at ${r3(validation.price).toFixed(DECIMALS)} + ${pillars.size} pillar confluence` : null;
}

/** The Pressure Degree of a score (the degree table, lines 1487-1494, read as thresholds: a half point sits in the band it reaches). */
export function degreeOf(score: number): Degree {
  const row = DEGREES.find((d) => score >= d.min);
  if (row === undefined) throw new Error(`no Pressure Degree for a score of ${score}`);
  return row.name;
}

/** Zones: greedy bands of width at most 0.15 holding the most levels (ties: the higher best score); each level in one band. */
function bandZones(scored: readonly ScoredLevel[]): (readonly ScoredLevel[])[] {
  const left = scored.filter((l) => l.legacy !== true).sort((a, b) => a.price - b.price);
  const bands: (readonly ScoredLevel[])[] = [];
  while (left.length >= MIN_BAND_LEVELS) {
    let best: { start: number; end: number; top: number } | null = null;
    for (let start = 0; start < left.length; start += 1) {
      let end = start;
      while (end + 1 < left.length && left[end + 1].price - left[start].price <= CLUSTER_WIDTH + EPS) end += 1;
      const size = end - start + 1;
      if (size < MIN_BAND_LEVELS) continue;
      const top = Math.max(...left.slice(start, end + 1).map((l) => l.score));
      const bestSize = best === null ? 0 : best.end - best.start + 1;
      if (best === null || size > bestSize || (size === bestSize && top > best.top)) best = { start, end, top };
    }
    if (best === null) break;
    bands.push(left.splice(best.start, best.end - best.start + 1));
  }
  return bands;
}

export function synthesize(input: SynthesisInput): Synthesis {
  const lines: string[] = [];
  const tokens = ["REGIME_DIMENSION_UNDEFINED_IN_5_3_3", "CONSOLIDATION_MODIFIER_TEST_UNDEFINED"];
  // Tier 3 strikes: excluded unless the structural override admits them
  const excluded: { level: Level; why: string }[] = [];
  const admitted: Level[] = [];
  for (const l of input.levels) {
    if (!(isStrike(l) && l.strike?.tier === 3)) {
      admitted.push(l);
      continue;
    }
    const override = overrideOf(l, input.levels);
    if (override === null) {
      excluded.push({ level: l, why: "Tier 3: EXCLUDED (no 3+ pillar confluence with a Step 0/0.5 level)" });
      continue;
    }
    lines.push(`  ${l.strike.pair} ${l.strike.price} ${l.strike.usd >= 1e9 ? `${(l.strike.usd / 1e9).toFixed(2)}bn` : `${(l.strike.usd / 1e6).toFixed(0)}mn`} included via structural override: ${override}`);
    admitted.push(l);
  }
  const scored: ScoredLevel[] = admitted.map((l) => scoreLevel(l, admitted, isStrike(l) && l.strike?.tier === 3 ? TIER_OVERRIDE_POINTS : null));
  // Step 3 - the mandatory clustering scan
  const highDensity = scored.filter((c) => scored.filter((o) => o !== c && within(o.price, c.price, CLUSTER_WIDTH)).length >= 2).length;
  const tight = scored.reduce((n, c) => n + scored.filter((o) => o.price > c.price && within(o.price, c.price, TIGHT_WIDTH)).length, 0);
  lines.push(`  levels collected: ${input.levels.length} | scored: ${scored.length} | HIGH-DENSITY levels (2 others within 0.15): ${highDensity} | TIGHT CONFLUENCE pairs (within 0.10): ${tight}`);
  // Steps 4 to 6: bands, degree by the highest-scoring level, ZFP
  let zones: Band[] = bandZones(scored).map((members, i) => {
    const best = members.reduce((a, b) => (b.score > a.score ? b : a));
    return { id: i + 1, name: "", top: Math.max(...members.map((l) => l.price)), bottom: Math.min(...members.map((l) => l.price)), category: "SUP", degree: degreeOf(best.score), score: best.score, dims: { ...best.dims }, bonus: best.bonusTotal, zfpText: "", breakoutRisk: false, tier: 2, bomMom: "MoM", reactions: 0, status: "", sweep: "", intraLevels: [], levelIds: members.map((l) => l.id), rank: 0, rendered: false, members };
  });
  lines.push(`  bands formed: ${zones.length} (each holds the most levels inside a width of 0.15)`);
  // Step 9.8 - re-verification: a zone's pressure score comes from verified data only
  const effective = (m: ScoredLevel): number => (isUnverifiedDriver(m) ? m.score - m.dims.options : m.score);
  const corrected: string[] = [];
  for (const z of zones) {
    const top = Math.max(...z.members.map(effective));
    if (top < z.score) corrected.push(`${z.bottom.toFixed(DECIMALS)}-${z.top.toFixed(DECIMALS)}: options ${z.dims.options} -> 0 (primary driver unverified)`);
    const best = z.members.reduce((a, b) => (effective(b) > effective(a) ? b : a));
    z.score = top;
    z.dims = isUnverifiedDriver(best) ? { ...best.dims, options: 0 } : { ...best.dims };
  }
  lines.push(`  Zone Synthesis Re-verification: ${zones.length} zones verified | ${corrected.length} zones corrected | ${zones.length - corrected.length} zones unchanged${corrected.length > 0 ? ` | Corrections: ${corrected.join("; ")}` : ""}`);
  // Step 9.7 - 4H overlay: POI tier and its confluence
  for (const z of zones) {
    const overlap = input.zones4h.filter((k) => z.bottom - EPS <= k.top && k.bottom <= z.top + EPS);
    z.tier = overlap.some((k) => k.type === "BoM" && k.mitigation <= Z4_BOM_MAX_MITIGATION) ? 1 : 2;
    z.score += z.tier === 1 ? POI_CONFLUENT : POI_IP_ONLY;
    z.degree = degreeOf(z.score);
    const zfp = zfpOf(z.degree);
    z.zfpText = zfp.text;
    z.breakoutRisk = zfp.breakoutRisk;
  }
  // Step 7 - names by priority (U-13)
  const above = zones.filter((z) => z.bottom > input.spot).sort((a, b) => b.top - a.top);
  const below = zones.filter((z) => z.top < input.spot).sort((a, b) => b.top - a.top);
  for (const z of zones) {
    if (z.bottom <= input.spot && input.spot <= z.top) z.name = ZONE_NAMES.EQUILIBRIUM;
    else if (above.length > 0 && above[0] === z) z.name = ZONE_NAMES.CEILING;
    else if (z.bottom > input.spot) z.name = ZONE_NAMES.UPPER;
    else if (below.length > 0 && below[0] === z) z.name = ZONE_NAMES.MID;
    else z.name = ZONE_NAMES.KEY;
    z.category = (z.bottom <= input.spot && input.spot <= z.top ? "MID" : z.bottom > input.spot ? "RES" : "SUP") as Category;
  }
  // Step 0.6 and Step 5.5 on every zone
  for (const z of zones) {
    z.intraLevels = intraZone(z, input.daily);
    if (z.name === ZONE_NAMES.KEY) {
      const cs = coreSpike(z, input.window);
      if (cs !== null) {
        z.core = cs.core;
        z.spike = cs.spike;
      }
    }
  }
  // Step 9.5 - the gap scan between adjacent zones
  const sorted = [...zones].sort((a, b) => a.bottom - b.bottom);
  const gaps: Synthesis["gaps"][number][] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const lo = sorted[i].top;
    const hi = sorted[i + 1].bottom;
    const gap = r3(hi - lo);
    if (gap < GAP_MIN) continue;
    const signals = [
      ...(input.zones4h.some((k) => lo < k.top && k.bottom < hi) ? ["4H zone"] : []),
      ...(scored.some((l) => l.kind.startsWith("Round number") && lo < l.price && l.price < hi) ? ["round number"] : []),
      ...(scored.some((l) => isStrike(l) && lo < l.price && l.price < hi) ? ["option conversion"] : []),
      ...(scored.some((l) => l.pillar === 1 && l.kind.startsWith("pivot daily") && lo < l.price && l.price < hi) ? ["daily pivot"] : []),
    ];
    gaps.push({ gap, between: [lo, hi], infill: signals.length >= GAP_SIGNALS, signals });
    lines.push(`  Step 9.5 gap ${gap.toFixed(DECIMALS)} between [${lo.toFixed(DECIMALS)}, ${hi.toFixed(DECIMALS)}]: ${signals.length >= GAP_SIGNALS ? `GAP IN-FILL LEVEL (${signals.join(", ")})` : signals.join(", ") || "no gap-fill signal"}`);
  }
  // the rules of Step 0f and Step 0.45c that need the zones
  const zones4hUsed = keepRelevant4h(input.zones4h, zones);
  const lszHidden = hiddenLiquidity(zones, scored.filter((l) => isStructural(l)).map((l) => l.price), input.swings4h, zones4hUsed);
  for (const z of lszHidden) lines.push(`  Step 0.45c HIDDEN LIQUIDITY ZONE [${z.bottom.toFixed(DECIMALS)}-${z.top.toFixed(DECIMALS)}]: ${z.source}`);
  // rank: score, then pillars, then distance to spot; at most ZONE_CAP rendered (operator ruling)
  const pillarsOf = (z: Band): number => new Set(z.members.map((m) => m.pillar)).size;
  zones.sort((a, b) => b.score - a.score || pillarsOf(b) - pillarsOf(a) || Math.abs((a.top + a.bottom) / 2 - input.spot) - Math.abs((b.top + b.bottom) / 2 - input.spot));
  zones.forEach((z, i) => {
    z.rank = i + 1;
    z.rendered = i < ZONE_CAP;
  });
  const strip = ({ members: _members, ...z }: Band): Zone => z;
  return { zones: zones.map(strip), scored, excluded, lszHidden, zones4hUsed, gaps, lines, tokens };
}

