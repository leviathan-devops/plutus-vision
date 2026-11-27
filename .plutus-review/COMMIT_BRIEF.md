## Milestone Token
PlutusVision-v5.4-W2-CanonicalE1AndPathCoupledE3

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.4_REAL_PREDICTION_MASTER_PROMPT.md` (§§5 W2, 7, 8, 10.2, 11, 12.1)
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` (E1 Canonical Grammar, E3 Two-Tier Shield SL, R-07 Filter, E3->E4 Firewall)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (Zero Dashed Lines, Blacksmith Orange `#E85D04`, UnifiedLMV Solid Green)

## What Was Accomplished
- Enforced strict 3-layer `w0Direction` alignment across `m1/src/e3/index.ts`, `m1/src/e3/setup.ts`, and `m1/src/compose.ts` so E3 setups never contradict a directional W0 E2 trajectory (`0` E2-vs-E3 conflicts).
- Anchored every surviving E3 setup (`entryWindowMs`, `targetWindowMs`) strictly to real W0 E2 inflection/target waypoints inside Mon–Fri (zero `W+1` shifting), added conditional `ladderOf` tagging, cross-day 6-pip entry deduplication, institutional sweep-corridor & weekly-ATR reachability gates (`14..50p` sweep corridor, `SL >= 10.0p`, `TP <= 85p`), and institutional noise-shield SL widening (`SL_NOISE_FLOOR_PIPS = 10.5p` -> up to `11.5p` while strictly preserving `SL <= 18.0p` and `RRR >= 4.0`).
- Removed `slotHoursMid`, `e2MidWeek`, and `e2StartCut` mid-week forecast erasure from `m1/src/compose.ts` so the full pre-Monday E2 trajectory and Mon–Fri E3 boxes persist intact during Backtest Room replay.
- Neutralized both V1 `barmerge.lookahead_on` calls in memory inside `applyV1BaselineTransforms()` without touching immutable `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (SHA256 `82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`), and added `lookaheadOnCount` enforcement to `lintPineLineGrammar()`.
- Restored full canonical E1 institutional zone labels (`NAME | DEGREE | ZFP% | Tier/BoM/MoM + confluence`) in the disjoint left corridor (`e1IpLblX`), both `P8` and `P3` gold Option Strike Targets in the right lane (`e1OptLblX`), and per-day E2 shape headers (`e2dTxt`) in a dedicated top rail.
- Added `m1/scripts/tests/st03_st04_v54_w2_e3_and_compose.test.ts` verifying `ST-03` and `ST-04`.
- Independent External Code & Spec Auditor (`4a12efba-d531-4a92-873d-ddd818b92d7e`) audited the diff and tests (`bun test m1/scripts/tests/`, 32/32 pass, 1760 assertions) and signed `VERDICT: PASS`; all 3 non-blocking polish items (`SL_NOISE_FLOOR_PIPS`, `E2ROWS` fallback `'""'`, real `P8`/`P3` `e1oTxt` assertion) were applied and verified.

## Verification
- `bun test m1/scripts/tests/`: 32 pass, 0 fail, 1760 expect() calls across all 7 test files (including `m1/scripts/tests/st03_st04_v54_w2_e3_and_compose.test.ts`).
- `bun test m1/scripts/tests/st03_st04_v54_w2_e3_and_compose.test.ts m1/scripts/tests/st01_st03_w0_phase0.test.ts m1/scripts/tests/st06_st07_w4_e3_shield_sl.test.ts`: 16 pass, 0 fail, 688 expect() calls after applying External Reviewer A polish items.
- Static kill-switches verified: 0 matches for `slotHoursMid`, `e2MidWeek`, `e2StartCut` in `m1/src/compose.ts`; 0 `barmerge.lookahead_on`, 0 `line.style_dashed`, 0 `line.style_dotted` in composed Pine output; immutable V1 SHA256 `82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43` and locked blueprint SHA256 `431bef9368b691adabbd551088663625d596cda7827d7418a147e68b943d62ff` intact.
- External Code & Spec Auditor A (`4a12efba-d531-4a92-873d-ddd818b92d7e`): `VERDICT: PASS`.
