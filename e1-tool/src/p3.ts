/**
 * p3.ts - Pillar 3, the component conversion (5.3.3 lines 1092-1143).
 * A LARGE expiry (at least $500M equivalent) of a component pair (USD/JPY, GBP/USD, USD/CAD,
 * USD/CHF, USD/SEK) becomes a DXY level: all other pairs at the Fed H.10 spot, only that pair at
 * its strike. EUR/USD strikes go to Pillar 8 (step 6). Tier 3 strikes are excluded from zone maps
 * unless the structural override admits them (3+ pillar confluence and a Step 0 / 0.5 level within 0.10).
 */
import { COMPONENT_PAIRS, CONVERT_FLOOR_USD, DXY_C0, DXY_WEIGHT, STRIKE_BAND, TIER1_USD, TIER2_USD } from "./constants.ts";
import type { Level, Strike } from "./types.ts";
import type { BoardRow } from "./reconcile.ts";
import { refuse } from "./refusal.ts";

export type Rates = Readonly<Record<string, number>>;
type Component = keyof typeof DXY_WEIGHT;

/** C-07: notionals are printed in millions or billions; a dollar figure is the unit times these. */
const USD_PER_BN = 1e9;
const USD_PER_MN = 1e6;

/** A notional in dollars: one unit of its currency is that many dollars (the H.10 row for it). */
export function usdOf(row: BoardRow, rates: Rates): number {
  const notional = row.notional * (row.unit === "mn" ? USD_PER_MN : USD_PER_BN);
  if (row.currency === "USD") return notional;
  const perUnit = rates[row.currency];
  if (perUnit === undefined) refuse("H10_INCOMPLETE", `Fed H.10 has no ${row.currency} rate`, "supply the H.10 release or a flagged supplementary rate");
  return notional * perUnit;
}

/** The three-tier system (lines 1131-1137): at least $1.5B, at least $850M, else excluded. */
export function tierOf(usd: number): 1 | 2 | 3 {
  return usd >= TIER1_USD ? 1 : usd >= TIER2_USD ? 2 : 3;
}

/** DXY with every component at the H.10 rate except `varied`, which sits at `strike` (lines 1126-1128). */
export function dxyOf(rates: Rates, varied: Component, strike: number): number {
  let dxy = DXY_C0;
  for (const component of Object.keys(DXY_WEIGHT) as Component[]) {
    const rate = component === varied ? strike : rates[component];
    if (rate === undefined) refuse("H10_INCOMPLETE", `Fed H.10 has no ${component} rate`, "supply the H.10 release or a flagged supplementary rate");
    dxy *= rate ** DXY_WEIGHT[component];
  }
  return dxy;
}

/** Every component-pair strike of at least $500M equivalent, converted. */
export function p3(rows: readonly BoardRow[], rates: Rates, nextId: () => number): { readonly levels: Level[]; readonly lines: string[] } {
  const lines: string[] = [];
  const levels: Level[] = [];
  for (const row of rows) {
    const varied = COMPONENT_PAIRS[row.pair];
    if (varied === undefined) continue;
    const usd = usdOf(row, rates);
    if (usd < CONVERT_FLOOR_USD) {
      lines.push(`  ${row.date} ${row.pair} ${row.strike} (=${(usd / USD_PER_BN).toFixed(3)}B): under the $500M equivalent - not converted`);
      continue;
    }
    const tier = tierOf(usd);
    const price = dxyOf(rates, varied, row.strike);
    const strike: Strike = { pair: row.pair, price: row.strike, usd, tier, band: STRIKE_BAND[tier], dxy: price, via: "P3", date: row.date };
    levels.push({ id: nextId(), pillar: 3, price, kind: `${row.pair} ${row.strike} strike`, band: STRIKE_BAND[tier], strike });
    lines.push(`  ${row.date} ${row.pair} ${row.strike} (=${(usd / USD_PER_BN).toFixed(3)}B, Tier ${tier}${tier === 3 ? ", excluded unless overridden" : ""}) -> DXY ${price.toFixed(3)} +/-${STRIKE_BAND[tier].toFixed(2)} (only ${varied} varied)`);
  }
  return { levels, lines };
}
