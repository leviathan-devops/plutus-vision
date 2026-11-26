# Commit Review Brief — PlutusVision-W0-Phase0-NineBugsFixed

## Milestone Token
`PlutusVision-W0-Phase0-NineBugsFixed`

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` (§3 Exact Phase 0 Bug Surgery Ledger, §5.1 Wave W0, §11 `ST-01` & `ST-03`)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (§12 Phase 0 Live Bug Surgery)
- `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md` (Organ totality & baseline SHA lock)

## What Was Accomplished
Fixed all 9 pre-existing Wave W0 defects across `m1/src/` and `m1/cloud/`, plus resolved all 3 blocking defects and all 3 warnings from Hydrogen-High Run #1 (`conv=182004e1`):
1. `m1/src/organs/obcv.ts:77` — Fixed inverted Order Block polarity (`side` follows impulse direction `dir`, not opposing origin candle `dirO`).
2. `m1/src/organs/lmv.ts:61-118` — Evaluated both `'demand'` and `'supply'` polarities via `scanPolarity()` so `classifyTouch()` ALWAYS runs under the exact chosen `BUY_SIDE`/`SELL_SIDE` polarity (zero mismatch). Strictly separated outer wick `reactionExtreme` (`minLow`/`maxHigh`) from band-bounded structural `defendedEdge` (clamped strictly inside `[bottom, top]`).
3. `m1/src/organs/candlePressure.ts:42,75,77` & `m1/src/organs/pressure.ts:24` — Fixed `SWEEP -> BROKEN` inversion (`SWEEP` emits `pierce: false`; `buildPressure` sets `BROKEN` only on non-gap `PASS_THROUGH` pierces; NaN OHLC throws `CANDLE_PRESSURE_OHLC_INVALID`). Updated `m1/scripts/checkPressure.ts`.
4. `m1/src/assemble.ts:23,115,131,170,244` — Preserved all standalone groups in `out.zones` (zero data loss; `checkAssembly.ts` `CLUSTER_15_PIP_OK` passes) while adding `clusterQualified` (`g.length >= 3 || structural anchor`) to gate IP/POI eligibility, smoothed width-independent `zfpBase`, and scaled round-number step by `0.25 * inp.unit`.
5. `m1/src/e2/classify.ts` — Closed ZFP-midpoint deadbands (`>= 45`, `<= 25`/`<= 35`, `[15, 45]`, `<= 40`), aligned Rules 1–3 evidence strings, and updated Rule 7 (`lastActive`) to scan past trailing non-piercing `PASS_THROUGH` bars.
6. `m1/src/e3/setup.ts:23,132,244` & `m1/src/e3/index.ts:102` — Restored 4H OB/LMV exemption from `VIRGIN_MOM_DEATH_ZONE`, restored mechanical `GOD_TIER` classification, and updated the stale `GOD_TIER is unreachable` gap message (R-07 suppression of STANDARD/CONDITIONAL executes in Wave W4).
7. `m1/src/e3/index.ts:50-90` — Replaced hardcoded `0.01` pip scaling with `card.pip` in `resolveConflicts`, `resolveDuplicates`, and `buildChains`.
8. `m1/cloud/worker.ts:139-175` — Replaced global `'e1'` DO key with deterministic composite `deriveDoKey(asset, monday, engine)` via `resolveRequestDoKey`.
9. `m1/src/compose.ts:20` — Updated `BASELINE` to `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` with SHA-256 lock (`82da437af969...`).
10. Added fully typed adversarial suite `m1/scripts/tests/st01_st03_w0_phase0.test.ts` (complete `WorkingDay` contract).

## Verification
- `bun test m1/scripts/tests/st01_st03_w0_phase0.test.ts`: **7 pass, 0 fail (39 expect calls, exit 0)**.
- `bun m1/scripts/checkAssembly.ts`: **exit 0** (`SCORE_BOUNDS_OK`, `DEGREE_MAP_OK`, `CLUSTER_15_PIP_OK`, `REACTION_STATE_OK`, `ZFP_NO_WIDTH_OK`).
- `bun m1/scripts/checkObcv.ts`, `checkLmv.ts`, `checkCandlePressure.ts`, `checkPressure.ts`, `checkFreshness.ts`: **5/5 exit 0**.
- `ripwire edit_check` on `buildLmvRungs` & `buildPressure`: `status=unchanged, incompatible=0`.
- Sealed V1 Pine (`82da437a`) and locked v1.0 (`431bef93`) untouched.

## Known Limits / Next Milestone
- Wave W1 (`PlutusVision-W1-UnifiedLMV-And-LineGrammar`) next: build single `m1/src/organs/unifiedLmv.ts` (`1H->30m->15m`, 3 canon shapes, `X x 8` matrix), delete `e1ShowLsz`, patch V1 dashed/dotted lines in `compose.ts`, and enforce zero dashed/dotted lines.
