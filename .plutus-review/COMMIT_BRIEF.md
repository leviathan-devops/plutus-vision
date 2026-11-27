# Commit Brief — Plutus Vision v5.4 Wave W1

## Milestone Token
`PlutusVision-v5.4-W1-RealZonePhysics`

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` (E1/E2 causal physics, DXY->[EURUSD||GBPUSD] fan-out, zero lookahead)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (§4 Coordinate-Free DXY Compass, §6 3-Week Rolling E2 Trajectory)
- `docs/specs/PLUTUS_VISION_v5.4_REAL_PREDICTION_MASTER_PROMPT.md` (Wave W1, §§4.1–4.2, §10–§11 Forbidden Shortcuts Blacklist, §14 Permanent Fable Oracles)

## What Was Accomplished
- **Deleted every synthetic E2 shortcut (§11 Blacklist = 0 matches across `m1/src/e2/*.ts`):** removed `ssTopWave`, `ssBotWave`, `rDipMod`, `rLegMod`, `wlSweepMod`, `wlSnapMod`, `±36p` `halfSpan` clamp, dummy `nextMarkovShape()`, and time-agnostic 120-hour grading scan.
- **Canonical DXY-Inverse Cascade (`m1/src/e2/compass.ts`, `m1/src/dxyCompass.ts`, `m1/src/e2/index.ts`, `m1/src/run.ts`):** `deriveCompassWeeklyBias()` computes DXY's true weekly direction from its projected E2 day map & chain; `cascadeDxyPlanToPair()` inverts DXY's shape sequence onto `EURUSD`/`GBPUSD` while binding strictly to each pair's own native E1 zones (zero cross-pair zone ID leakage in `plan.pairs`, zero arithmetic DXY price conversion). `runE1()` feeds full valid IP zones (`score >= 6 && hi > lo`) into `runE2()`.
- **Unclipped Zone-to-Zone Trajectory Router (`m1/src/e2/zoneRouter.ts`, `m1/src/e2/rollingWindow.ts`, `m1/src/e2/chain.ts`, `m1/src/e2/classify.ts`):** routes Mon->Fri vertices structurally onto real E1 zones scaled by 4-week median ATR (supporting full 50–200p moves), strictly validates numeric inputs against `NaN`, honors explicit `macroBiasDirection` (including `'range'`), attaches E1 `zoneId` only when a vertex snaps to that zone, prevents `W-1`/`W0` shapeBox overlap at `monMs`, derives `w1Dir` from `w1Bars`, and grades strictly within `±2h` with true net-close direction sign.
- **Staged permanent Fable visual split-test oracles & v5.4 specs:** `docs/oracles/fable_split_test/{fable_ref_DXY_2026-07-06.jpg,fable_ref_EURUSD_2026-04-20.jpg}`, `docs/specs/PLUTUS_VISION_v5.4_REAL_PREDICTION_{MASTER_PROMPT.md,LAUNCH_GOAL.txt}`.
- **Verification Executed on Disk:**
  - `bun test m1/scripts/tests/`: **30/30 PASS (0 fail, 1,434 expect calls)** including `ST-01` & `ST-02` (`st01_st02_v54_w1_physics.test.ts`) and `ST-05` (`st05_w3_e2_rolling_chain.test.ts`, renamed to `timeAlignedHitsWithin12p`).
  - Root `bunx tsc --noEmit`: 0 errors in modified W1 source files (`m1/src/e2/*`, `m1/src/dxyCompass.ts`, `m1/src/run.ts`, `m1/src/compose.ts`); pre-existing repo tsconfig emits ambient `bun:test` TS2307 on test files and pre-existing errors in untouched files.
  - `rg` §11 blacklist across `m1/src/e2/`: 0 matches; immutable SHA locks intact (`82da437a`, `431bef93`).
  - Full 36-asset-week walk-forward audit (`honestGrader.ts` / `walk_forward_audit.ts`) is scheduled in Wave W3.
