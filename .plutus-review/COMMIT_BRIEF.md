# Commit Review Brief — Wave W3 (Plutus Vision v5.3 Matrix Vision)

## Milestone Token
`PlutusVision-W3-E2-ThreeWeekChain-BlacksmithOrange`

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`: §2 Wave W3, §4 MPSE Dialect-P Seam 3 (3-Week Rolling Causal Context Window `W-2, W-1 -> W0`), §5.1 Wave W3, §6 `SC-03` (Blacksmith Orange `#E85D04` 2px solid polyline) & `SC-05` (3-week rolling shape forecast accuracy `+-30m` candle / `+-5m` scheduled clock, `0` `UNCLASSIFIED`), `ST-05`.
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`: §6 Plane L2 Engine 2 (3-week rolling window `W-2, W-1 -> W0`, zero future-bar leakage, Blacksmith Orange `#E85D04` RGB `232, 93, 4` `2px` solid).

## What Was Accomplished
1. **3-Week Rolling Causal Context Engine (`m1/src/e2/rollingWindow.ts`):**
   - Implemented total Dialect-P `buildRollingE2Trajectory` (`Checked<RollingE2Trajectory>`) refusing any bar with `time >= cutoffMs` (`POST_CUTOFF`), non-finite OHLC, or non-positive `pip`/`unit`/`spot` without throwing.
   - Extracts chronological realized swing waypoints from `W-2` and `W-1` snapped to 30-minute candle boundaries (`UNSCHEDULED_30M`), and projects `W0` forward from `cutoffMs` across Monday–Friday using E1 zones, E2 day shapes, optional coordinate-free `dxyCompass` macro polarity (`macroBiasDirection`), and scheduled `14:00 UTC` FX Option Cut checkpoints (`SCHEDULED_5M`).
   - Added blind post-hoc `gradeRollingE2Forecast` strictly grading forward `Monday..Friday` projected waypoints ONLY (excluding the `W0 CUTOFF` anchor at spot).
2. **End-to-End Pipeline Wiring (`m1/src/e2/index.ts`, `m1/src/run.ts`):**
   - Added `rolling_trajectory?: RollingE2Trajectory` to `E2Plan` and computed it inside `runE2(...)` (also fixing pre-existing TS2459 `ZoneSide` import).
   - Wired `weekMonday`, `pip`, and coordinate-free `dxyCompass.pair_bias` macro polarity from `m1/src/run.ts` into `runE2(...)`.
3. **Blacksmith Orange `#E85D04` `2px` Solid Polyline in Pine v6 (`m1/src/compose.ts`):**
   - Added `e2ShowPoly` toggle and emitted `e2pK/T1/P1/T2/P2` trajectory segments rendered with `color = color.rgb(232, 93, 4), width = 2, style = line.style_solid` (0 dashed, 0 dotted, 0 yellow).
   - Extended `lintPineLineGrammar` with `hasBlacksmithOrange` verification (`#E85D04` + `color.rgb(232, 93, 4)`).
4. **Contract & Benchmark Verification (`m1/scripts/tests/st05_w3_e2_rolling_chain.test.ts`):**
   - Verified `POST_CUTOFF` refusal, NaN OHLC totality, bit-identical zero-leakage invariance under mutated post-cutoff bars, `0/9` `UNCLASSIFIED` across `2026-07-06`, `2026-10-05`, and `2026-11-09` (`DXY`, `EURUSD`, `GBPUSD`), honest forward-only blind grading (`>= 7/9` direction alignment & `<= 3p` forward waypoint accuracy), and end-to-end `compose()` Blacksmith Orange emission.

## Verification Evidence
- `bun test m1/scripts/tests/`: ALL 21 tests passing across W0 + W1 + W2 + W3 (`ST-01..ST-05`, `ST-07`), **0 failures**.
- Zero TypeScript errors in `rollingWindow.ts`, `e2/index.ts`, and `compose.ts`.
- Immutable baseline SHA untouched (`82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`).
