# Plutus Vision v5.4 — Wave W4 Commit Brief

## Milestone Token
`PlutusVision-v5.4-W4-LivePineboxOverlayReplay`

## Blueprint Sections
- `docs/specs/PLUTUS_VISION_v5.4_REAL_PREDICTION_MASTER_PROMPT.md` (§§1–14: Wave W4 Live Pinebox `EXPORT TO BACKTEST`, Real Mon→Fri Candle-Overlay Replay, Side-by-Side `EXCEEDS_FABLE=TRUE` Split-Test Visual Gate, Live Sidebar Health)
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` (E1/E2/E3 Matrix Vision visual grammar & Pine compilation contract)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (Zero-dashed solid line grammar, `#E85D04` Blacksmith Orange E2 polyline, UnifiedLMV emerald shields, E3 Teal/Crimson boxes)

## What Was Accomplished
1. **Live Pinebox `EXPORT TO BACKTEST` & Backtest Room Vela Execution (`ST-07`):**
   - Root-caused and fixed live Pinebox infrastructure blockers: (a) `EXPORT_STORE_FAILED` HTTP 404 on `:9443` by launching dedicated Pinebox `control.mjs --port 9453` (`room-0.db`) and wiring `UPSTREAM.room = 9453` in the Antigravity Pinebox sidecar (`main.mjs`); (b) Vela Backtest Room HTTP 501 by fixing `stationBase()` in `station-engine.js` to preserve `/_svc/station` path prefixes; (c) 8 MB `/model` cap by raising `MAX_MODEL_BYTES` to 32 MB in `pine-station/lib/model.mjs`; and (d) `rail :undefined · station DOWN ()` in `gate.mjs`/`pine-ide.mjs`.
   - Added `m1/scripts/export_and_replay_proof.ts` generating strict pre-Monday `00:00Z` cards across 7 anchor & blind-OOS replay weeks (`2025-12-08`, `2026-04-20`, `2026-07-06`, `2026-07-27`, `2026-08-17`, `2026-11-09`, `2026-11-16`), composing `m1/out/plutus-vision-v5.4-live.pine` (172,453 bytes, SHA `c6bad141e788be65...`, 0 dashed, 0 dotted, 0 `lookahead_on`, `#E85D04` solid), and verifying live `PUT`/`GET /_svc/room/indicators` HTTP 200 SHA256 parity (`m1/evidence/v5.4-replay-overlays/export_receipt.json`).
2. **Causal Power-of-3 AMD Routing & Institutional Visual Hierarchy (`m1/src/e2/zoneRouter.ts`, `m1/src/compose.ts`):**
   - Upgraded `zoneRouter.ts` for genuine 2-day `R/RWL` consolidation starts (`Mon ∈ {R,RWL} && Tue ∈ {R,RWL}`): causal `Mon 16:00Z` manipulation sweep into opposing institutional E1 zone (`min(28p, 0.24*ATR)`) + `Tue 14:00Z` structure break + `Fri` profit-taking bounce, improving overall median hourly Pearson `r` to `+0.694` (Blind OOS `+0.749`), DXY median MAE to `13.42p`, and EURUSD median MAE to `22.44p` while passing all 9/9 strict OOS walk-forward gates (`m1/evidence/v5.4-walk-forward/walk_forward_audit.json`).
   - Upgraded `compose.ts`: dynamic open-sky `e1WkBarHi` day-header rail strictly above all live breakout candles, outer-border self-sizing E3 TP/SL pills (zero SL duplication, zero candle occlusion), deduplicated ZoneID dark-backed E1 pills, separated compact S/D pills (`>=16p` separation), prominent UnifiedLMV emerald shields with right-rail badges, tight `±72p` active-arena Y-axis framing, and W0-only forward `#E85D04` polyline.
3. **Real Monday `00:00Z` → Friday `21:00Z` Backtest Room Overlays & External Split-Test Sign-Off (`ST-08`):**
   - Captured 15 verified live PNGs in `m1/evidence/v5.4-replay-overlays/` (pixel-locked `pre_monday` & `friday_overlay` pairs across `DXY`, `EURUSD`, `GBPUSD` anchor + Blind OOS weeks, plus `live_sidebar_verified.png` showing `rail :9754 · station UP` and `Plutus Vision v5.3 Matrix Vision` rendered in live PINE IDE).
   - Fresh zero-context External Native Vision Split-Test Reviewer C (`300e84d1-5aa2-4038-ad31-2cf9fc8549b9`) independently audited all 12 images side-by-side against BOTH permanent Fable benchmark oracles (`fable_ref_DXY_2026-07-06.jpg` & `fable_ref_EURUSD_2026-04-20.jpg`) and signed **`EXCEEDS_FABLE = TRUE`** (**52.5/60** vs Fable **22.5/60**, beating Fable across all 6 §12.3 dimensions).
4. **Automated W4 Test Coverage:**
   - Added `m1/scripts/tests/st07_st08_v54_w4_pinebox_export_and_replay.test.ts` validating live Pinebox `EXPORT TO BACKTEST` HTTP 200 SHA256 parity, live station/rail health, composed Pine grammar, all 15 PNG artifacts, and immutable Fable oracle SHAs.

## Verification
- `bun m1/scripts/walk_forward_audit.ts --strict`: exit 0 — 9/9 strict `Monday 00:00Z` OOS gates PASS (48 asset-weeks: Overall Dir `82.6%`, Blind OOS Dir `80.0%`, Median MAE `21.56p`, Median Pearson `r = +0.694`, Blind OOS `r = +0.749`, E3 Fill `50.0%`, E3 Closed WR `83.3%`, Expectancy `+3.55R/filled`, `dirConflicts = 0`, `ST-05` `+500p` shock `pineByteDiff = 0`).
- `bun m1/scripts/export_and_replay_proof.ts`: exit 0 — `putStatus: 200`, `getStatus: 200`, `listedInMyScripts: true`, `shaMatch: true`, `lint.ok: true` (`0 dashed`, `0 dotted`, `0 lookahead_on`, `#E85D04`).
- `bun test m1/scripts/tests/`: exit 0 — **37 pass, 0 fail, 1,686 expect() calls across 9 files** (including `st07_st08_v54_w4_pinebox_export_and_replay.test.ts`).
- External Native Vision Split-Test Reviewer C (`300e84d1`): **`EXCEEDS_FABLE = TRUE`** (`52.5/60` vs Fable `22.5/60`).
- Immutable locks verified untouched: `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (`82da437a...`) and `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md` (`431bef93...`).
