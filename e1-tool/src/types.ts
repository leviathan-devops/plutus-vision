/**
 * types.ts - the typed evidence of L0 and the E1Card of L1 (blueprint section 4).
 */
import type { Bar, DailyBar } from "./bars.ts";
import type { BoardRow, UnclearRow } from "./reconcile.ts";

export type Degree = "EXTREME" | "HEAVY" | "MODERATE-HEAVY" | "MODERATE" | "LIGHT" | "MINIMAL";
export type Dimension = "technical" | "options" | "analyst" | "structural" | "psychological" | "regime";
export type Category = "RES" | "MID" | "SUP";

/** A level any pillar produced, before scoring. */
export interface Level {
  readonly id: number;
  readonly pillar: 1 | 2 | 3 | 4 | 5 | 6 | 8;
  readonly price: number;
  readonly kind: string;
  /** Pillar 4: the source's tier */
  readonly tier?: 1 | 2 | 3;
  /** Pillars 3 and 8: the confidence band of the converted strike */
  readonly band?: number;
  /** Pillar 5: structural points by level type (U-10) */
  readonly structuralPoints?: number;
  /** Pillar 5: the Structural Extreme Bonus this level carries */
  readonly bonus?: number;
  /** Pillar 1: a level of a historical week */
  readonly legacy?: boolean;
  /** Pillar 2: price crossed this MA within the recapture window */
  readonly recapture?: boolean;
  /** Pillars 3 and 8: the row behind the converted strike */
  readonly strike?: Strike;
  /** Pillar 4: url and tier behind an analyst level */
  readonly analyst?: { readonly url: string; readonly tier: 1 | 2 | 3 };
}

export interface Strike {
  readonly pair: string;
  readonly price: number;
  readonly usd: number;
  readonly tier: 1 | 2 | 3;
  readonly band: number;
  /** the DXY level the strike converts to: what the Pine draws */
  readonly dxy: number;
  /** Pillar 3 (component pair) or Pillar 8 (EUR/USD) */
  readonly via: "P3" | "P8";
  /** the expiry day, ISO */
  readonly date: string;
}

export interface ScoredLevel extends Level {
  readonly dims: Record<Dimension, number>;
  readonly bonusTotal: number;
  readonly legacyBonus: number;
  readonly score: number;
  /** Pillar 3: a Tier 3 strike admitted by the structural override, with its validation */
  readonly override?: string;
  /** true when this level is a current technical level that can confirm another level (U-09) */
  readonly technical: boolean;
}

export interface IntraLevel {
  readonly price: number;
  readonly tag: "Precision Floor" | "Precision Ceiling" | "Mid-Anchor";
  readonly source: string;
}

export interface Zone {
  readonly id: number;
  name: string;
  top: number;
  bottom: number;
  category: Category;
  degree: Degree;
  /** the highest member score plus the Step 9.7 confluence */
  score: number;
  /** dimensions of the highest-scoring member */
  dims: Record<Dimension, number>;
  bonus: number;
  zfpText: string;
  breakoutRisk: boolean;
  tier: 1 | 2;
  bomMom: "BoM" | "MoM";
  reactions: number;
  status: string;
  sweep: string;
  intraLevels: IntraLevel[];
  core?: [number, number];
  spike?: [number, number];
  levelIds: number[];
  rank: number;
  rendered: boolean;
}

export interface Lsz {
  readonly top: number;
  readonly bottom: number;
  readonly side: "Demand-side" | "Supply-side" | "Hidden";
  readonly source: string;
  /** set by Step 0.45c and 0.45e */
  priority: "ACTIVE SL TRIGGER" | "STANDARD" | "HIDDEN";
  /** the 4H BoM zone it overlaps, when it does (Step 0.45d) */
  confluentWith: string | null;
  readonly function: string;
}

export interface Zone4H {
  readonly type: "BoM" | "MoM";
  /** mitigations: re-entries after the first departure */
  readonly mitigation: number;
  /** 4H closes through the zone's near side */
  readonly hardMitigations: number;
  readonly kind: "Demand" | "Supply";
  readonly bottom: number;
  readonly top: number;
  /** ISO instants of the origin candle's open and close */
  readonly formed: string;
  readonly formedTo: string;
  /** ISO instant of the last 4H bar that touched the zone */
  readonly lastInteraction: string;
  readonly label: string;
}

export interface OrderBlock {
  readonly kind: "Demand" | "Supply";
  readonly bottom: number;
  readonly top: number;
  readonly start: string;
  readonly end: string;
  readonly conviction: "Standard" | "High-Conviction Order Block";
}

export interface E1Card {
  asset: "DXY";
  week: string;
  reportAsOf: string;
  optionsCutoff: string;
  spot: number;
  zones: Zone[];
  lsz: Lsz[];
  fourHourZones: readonly Zone4H[];
  optionStrikes: Strike[];
  /** every scored level, the map's rows */
  levels: ScoredLevel[];
  orderBlocks: readonly OrderBlock[];
  gaps: readonly { readonly gap: number; readonly between: [number, number]; readonly infill: boolean }[];
  pivotAudit: string[];
  kFactorAudit: string[];
  filterCheckpoint: string[];
  missingData: string[];
  tokens: string[];
  /** the audit trail, one line per step */
  audit: string[];
}

/** Evidence gathered in L0. */
export interface Evidence {
  readonly bars: { readonly b1h: readonly Bar[]; readonly b4h: readonly Bar[]; readonly b15: readonly Bar[]; readonly b30: readonly Bar[]; readonly eur: readonly Bar[]; readonly gbp: readonly Bar[]; readonly daily: readonly DailyBar[]; readonly weekly: readonly WeeklyBarInfo[] };
  readonly board: { readonly rows: readonly BoardRow[]; readonly unclear: readonly UnclearRow[]; readonly pages: readonly { readonly date: string; readonly kind: "image" | "text"; readonly url: string; readonly published: string; readonly rows: number }[]; readonly excluded: readonly { readonly date: string; readonly reason: string }[] };
  readonly h10: { readonly release: string; readonly column: string; readonly rates: Readonly<Record<string, number>> };
  readonly analyst: { readonly levels: readonly Level[]; readonly sources: readonly { readonly host: string; readonly tier: 1 | 2 | 3; readonly url: string; readonly published: string; readonly levels: number }[]; readonly noCoverage: string[] };
  readonly derivatives: { readonly status: string; readonly attempts: readonly { readonly url: string; readonly http: number; readonly openInterestHits: number | null }[] };
}

export interface WeeklyBarInfo {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly t0: number;
  readonly days: number;
  /** the last trading date of the week, ISO */
  readonly end: string;
}
