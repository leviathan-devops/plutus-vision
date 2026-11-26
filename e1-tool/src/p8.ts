/**
 * p8.ts - Pillar 8, the EUR/USD strike-to-DXY primary conversion (5.3.3 lines 1436-1452).
 * DXY = K x strike^(-0.576), with K from the Fed H.10 component rates. Three tiers by notional with
 * confidence bands of 0.07, 0.10 and 0.15. The K factor audit trail records every input and result.
 * The rest of Pillar 8's procedure the prompt leaves to v4.5.2: it is a named token, not code.
 */
import { CONVERT_FLOOR_USD, DXY_C0, DXY_WEIGHT, STRIKE_BAND, TIER1_USD, TIER2_USD, TOKEN_ABSENT } from "./constants.ts";
import type { Level, Strike } from "./types.ts";
import type { BoardRow } from "./reconcile.ts";
import { refuse } from "./refusal.ts";
import { usdOf } from "./p3.ts";

const USD_PER_BN = 1e9;

/** K = 50.14348112 x USDJPY^(0.136) x GBPUSD^(-0.119) x USDCAD^(0.091) x USDSEK^(0.042) x USDCHF^(0.036) on the H.10 rates. */
export function kFactor(rates: Readonly<Record<string, number>>, audit: string[]): number {
  let k = DXY_C0;
  audit.push(`  K = ${DXY_C0}`);
  for (const component of ["JPY", "GBP", "CAD", "SEK", "CHF"] as const) {
    const rate = rates[component];
    if (rate === undefined) refuse("H10_INCOMPLETE", `Fed H.10 has no ${component} rate`, "supply the H.10 release or a flagged supplementary rate");
    k *= rate ** DXY_WEIGHT[component];
    audit.push(`    x ${component} ${rate} ^ ${DXY_WEIGHT[component]}`);
  }
  audit.push(`  K = ${k.toFixed(6)}`);
  return k;
}

/** Every EUR/USD strike of at least $500M equivalent, converted with K. */
export function p8(rows: readonly BoardRow[], rates: Readonly<Record<string, number>>, nextId: () => number): { readonly levels: Level[]; readonly kFactorAudit: string[]; readonly tokens: string[] } {
  const kFactorAudit: string[] = [];
  const levels: Level[] = [];
  const k = kFactor(rates, kFactorAudit);
  for (const row of rows) {
    if (row.pair !== "EUR/USD") continue;
    const usd = usdOf(row, rates);
    if (usd < CONVERT_FLOOR_USD) {
      kFactorAudit.push(`  EUR/USD ${row.strike.toFixed(4)} (${row.currency}${row.notional}${row.unit}, =${(usd / USD_PER_BN).toFixed(3)}B): under the $500M equivalent - not converted`);
      continue;
    }
    const tier = usd >= TIER1_USD ? 1 : usd >= TIER2_USD ? 2 : 3;
    const price = k * row.strike ** DXY_WEIGHT.EUR;
    const strike: Strike = { pair: row.pair, price: row.strike, usd, tier, band: STRIKE_BAND[tier], dxy: price, via: "P8", date: row.date };
    levels.push({ id: nextId(), pillar: 8, price, kind: `EUR/USD ${row.strike.toFixed(4)} strike`, band: STRIKE_BAND[tier], strike });
    kFactorAudit.push(`  EUR/USD ${row.strike.toFixed(4)} x ${row.currency}${row.notional}${row.unit} (=${(usd / USD_PER_BN).toFixed(3)}B, Tier ${tier}) -> DXY ${price.toFixed(3)} +/-${STRIKE_BAND[tier].toFixed(2)} | K ${k.toFixed(6)}`);
  }
  return { levels, kFactorAudit, tokens: [`${TOKEN_ABSENT}: PILLAR_8_REMAINING_PROCEDURE`] };
}
