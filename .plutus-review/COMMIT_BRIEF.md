# Commit Review Brief — Wave W1 (Plutus Vision v5.3 Matrix Vision)

## Milestone Token
`PlutusVision-W1-UnifiedLMV-And-LineGrammar`

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`: §2 Wave W1, §4 MPSE Dialect-P Seam 1 (`UnifiedLMVEngine` 1H->30m->15m + 3 canon shapes + row-complete 8-column totality), §5 Visual Line Grammar (`0` `line.style_dashed`, `0` `line.style_dotted`, `0` `e1ShowLsz`, `0` yellow polyline), `ST-02`, `ST-07`.
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`: §4 Unified LMV Matrix (solid green rectangles only, zero dashed lines, V1 `f_lqzRender` suppressed when sealed UnifiedLMV draws).

## What Was Accomplished
Resolved all 5 Blocking defects and Warning #1 from prior review (`conv=a1129dc4`):
1. **End-to-end Unified LMV Pipeline Wiring (`card.ts`, `run.ts`, `e3/zones.ts`, `compose.ts`):**
   - Added `unified_lmv?: UnifiedLmvRow[]` to `Card` (`m1/src/card.ts`).
   - Wired `buildUnifiedLmvMatrix` on pre-cutoff `1H/30m/15m` bars into `m1/src/run.ts` and persisted `unified_lmv` onto generated cards.
   - Wired `card.unified_lmv` (with live `buildUnifiedLmvMatrix` fallback) into `m1/src/e3/zones.ts` `buildZoneMap` as structural `LQZ` entries + `liquidity` array.
   - Updated `m1/src/compose.ts` to populate `Ls`/`e1l*` directly from `card.unified_lmv` (zero dependency on legacy `card.pillars.P5.lsz`), rendering solid green rectangles (`color.rgb(46, 204, 113)`, `line.style_solid`).
2. **Z0 Data-Backed Reaction Levels & `checkPresentation.ts:12` Compliance (`compose.ts`):**
   - Restored `e1ShowIntra = input.bool(false, "E1 data-backed reaction levels (solid white)", group = "E1 - Matrix Vision v5.3")`.
   - Filtered `I` strictly to genuine data-backed reaction levels (excluding synthetic `'zone fib'` and `'round number'`), rendered solid WHITE (`color.new(color.white, 15)`, `line.style_solid`).
3. **SHORT_WICK_CONSOL First-Retest Bar `i+2` Accounting (`organs/unifiedLmv.ts`):**
   - Passed `startsInBand = false` to `countForwardTouches` for `SHORT_WICK_CONSOL` (since departure bar `i+1` is already outside `[lo, hi]`) so an immediate retest on bar `i+2` counts as `touches >= 1`.
4. **Balanced Per-Side Cap (`organs/unifiedLmv.ts`):**
   - Applied `perSideCap = Math.max(1, Math.ceil(maxRows / 2))` independently to `BUY_SIDE` and `SELL_SIDE` in `detectLaneRows` so neither side can starve the other.
5. **V1 `f_lqzRender()` Suppression Guard (`compose.ts`):**
   - Deferred V1's trailing `if barstate.islast\n    f_lqzRender()` via `COMPOSE_V1_LQZ_DEFER_ABSENT` and gated it with `if not e1CardHasULmv` so V1's 60 legacy boxes never stack atop Matrix Vision `UnifiedLMV` boxes (while standalone V1 fallback still renders solid green boxes with zero dashed lines).
6. **End-to-End `compose()` Testing (`compose.ts`, `st02_st07_w1_unified_lmv.test.ts`):**
   - Added `opts.cardDir` and returned `text: outText` + `ulmv: Ls.length` from `compose()`.
   - Added unit tests proving `SHORT_WICK_CONSOL` `i+2` retest, balanced per-side cap (20 BUY vs 4 SELL), and end-to-end `compose({ write: false, cardDir })` linting & wiring.

## Verification Evidence
- `bun test m1/scripts/tests/`: **13 pass, 0 fail, 476 expect() calls** (`st01_st03_w0_phase0.test.ts` + `st02_st07_w1_unified_lmv.test.ts`).
- Organ checks: `checkAssembly.ts`, `checkObcv.ts`, `checkLmv.ts`, `checkPressure.ts`, `checkCandlePressure.ts` ALL exited 0.
- `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` untouched (`sha256 = 82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`).
