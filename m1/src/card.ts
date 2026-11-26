// card.ts - the sealed E1 card shape as written by run.ts and consumed by compose.ts / evaluate.ts.
import type { Zone, Regime } from './assemble';
import type { SdZone, Lsz, OrderBlock, Magnet } from './p5';
import type { Synthesis } from './synthesis';
import type { UnifiedLmvRow } from './organs/unifiedLmv';

/** M1's card (the golden week): every MODERATE+ zone in band is its view. */
export const SCHEMA_M1 = 'pv-e1-card/1';
/** The card with the synthesis view (D-16): what the chart draws first, and the candidates behind the inspect toggle. */
export const SCHEMA_SYNTHESIS = 'pv-e1-card/2';
export interface CardMember {
  id: string; pillar: string; kind: string; price: number; label: string; total: number; why: string[];
  /** the option tier (1 critical, 2 significant) of an option level, from the level's own meta; absent on every other member and on M1's cards */
  optionTier?: number;
}
export type CardZone = Omit<Zone, 'members'> & { members: CardMember[] };
export interface Card {
  schema_version: string; asset: string; week_monday: string;
  window: { open: string; cutoff: string; end: string; render_from: string; render_to: string };
  spot_at_cutoff: number; regime: Regime; unit: number; pip: number;
  source_manifest: { prior_week: { key: string; high: number; low: number; close: number } };
  /** every field here is one run.ts writes on every card, M1's included (measured: P5's keys are the same six on the frozen schema-1 cards and on schema 2) */
  pillars: { P3P8: { K: number; audit: string[] }; P5: { sd: SdZone[]; lsz: Lsz[]; orderBlocks: OrderBlock[]; magnets: Magnet[]; scanDays: number; audit: string[] } };
  zones: CardZone[]; synthesis?: Synthesis;
  /** Wave W1 Single Unified LMV 1H->30m->15m rows (solid green rectangles). */
  unified_lmv?: UnifiedLmvRow[];
  /** the sha256 of the Engine 2 and Engine 3 cards written beside this card by the same run */
  e2_sha256?: string; e3_sha256?: string;
  missing_data: { protocol: string; reason: string; impact: string }[];
  render_policy: { synthesis: string; band: { lo: number; hi: number }; basis: string };
}
export interface SealedCard { sha256: string; card: Card }
export function readCard(text: string): SealedCard {
  const v: unknown = JSON.parse(text);
  if (!v || typeof v !== 'object' || !('sha256' in v) || !('card' in v)) throw new Error('CARD_SHAPE_INVALID: missing sha256/card');
  const c = (v as { card: unknown }).card;
  if (!c || typeof c !== 'object' || !('zones' in c) || !('render_policy' in c) || !('window' in c)) throw new Error('CARD_SHAPE_INVALID: missing zones/render_policy/window');
  return v as SealedCard;     // fields checked above; the card is this repo's own generated artifact
}
