/**
 * p9.ts - Pillar 9, zone failure prediction (5.3.3 lines 1457-1494).
 * What 5.3.3 states in full: the Failure Probability printed beside each Pressure Degree, and
 * (Step 8 of the synthesis) that a zone with ZFP above 50 percent is BREAKOUT RISK. The procedure
 * that classifies a zone by structural strength is `[unchanged from v4.5.2]`: a named token, not code.
 */
import { BREAKOUT_RISK_PCT, DEGREES, TOKEN_ABSENT } from "./constants.ts";
import type { Degree } from "./types.ts";

export interface Zfp {
  readonly text: string;
  readonly breakoutRisk: boolean;
}

/** The Failure Probability of a degree (lines 1487-1494), and whether it is BREAKOUT RISK. */
export function zfpOf(degree: Degree): Zfp {
  const row = DEGREES.find((d) => d.name === degree);
  if (row === undefined) throw new Error(`no degree row for ${degree}`);
  return { text: row.zfp, breakoutRisk: row.failLow > BREAKOUT_RISK_PCT };
}

export function p9(): { readonly tokens: string[] } {
  return { tokens: [`${TOKEN_ABSENT}: PILLAR_9_PROCEDURE`] };
}
