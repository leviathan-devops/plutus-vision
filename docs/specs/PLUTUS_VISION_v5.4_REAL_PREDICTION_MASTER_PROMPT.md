# Plutus Vision v5.4 — Real Price-Action Predictive Mastery & Backtest Replay Master Prompt

> **Classification:** Takeover / Redesign | **Density Class:** `multi_day` / `multi_front` | **Honest Class:** `product_browser` | **Shape:** B (5 disjoint waves `W1 -> W5`)
> **Repository:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision` (`main @ 57f6280`)
> **Origin:** Operator rejection of Wave W5 (`57f6280`) on 2026-11-27 after visual inspection of live Pinebox sidebar (`EURUSD 2026-11-16`) revealed cartoon zig-zag forward projection going opposite to real price action, broken `EXPORT TO BACKTEST`, missing candle-overlay Backtest replay, and stale/broken sidebar runtime.

---

## 1. Derailment Autopsy (Never Repeat These Failures)

Measured honest ground truth on `main @ 57f6280` across the 12 benchmark asset-weeks (`2026-07-06`, `2026-10-05`, `2026-11-09`, `2026-11-16` x `DXY`, `EURUSD`, `GBPUSD`) against real post-cutoff `1H` bars:

1. **Weekly Directional Accuracy = 4/12 (33%) — Worse Than Random:**
   - `2026-11-09`: `DXY` rallied `+151p`, `EURUSD` crashed `-166p`, `GBPUSD` crashed `-207p` — yet `EURUSD` predicted `+28p UP` (`194p` backwards!) and `DXY`/`GBPUSD` were artificially capped at `28-36p`.
   - `2026-11-16` (the exact week in the operator's screenshot): `DXY` rallied `+40p`, `EURUSD` fell `-53p`, `GBPUSD` fell `-44p` — yet BOTH `EURUSD` and `GBPUSD` predicted `+36p UP (SS->BS->PBS)` (`80-89p` backwards!), violating the #1 Plutus DXY-inverse causality law.
2. **Mean Time-Aligned Waypoint MAE = 38.4 pips (Worst: 93.4p EURUSD / 82.2p GBPUSD):**
   - `m1/src/e2/rollingWindow.ts:287-390` drew hardcoded synthetic wave arrays (`ssTopWave = [0.72, 0.92, 0.64, 0.86, 0.58]`, `wlSweepMod`, `rDipMod`) inside an artificial `+/-36p` clamp (`halfSpan = Math.min(36 * pip, ...)` at lines `289` and `559`) instead of routing structural price legs from real E1 zone to E1 zone.
   - `rollingWindow.ts:459-475` used a hardcoded dummy `nextMarkovShape()` state cycle (`SS->BS->R->WL->RWL->SS`) with zero market structure or ZFP physics.
3. **Real E3 Trade Execution = 5/36 Filled (14%), 2 TP / 2 SL / 1 Open:**
   - 86% of emitted E3 setups were dead, unreachable orders sitting off in nowhere.
   - E2 and E3 contradicted each other on the exact same chart (`EURUSD 2026-11-16`: E2 predicted `BREAKOUT SURGE UP`, while E3 emitted `3 SHORT` setups!).
   - `m1/src/compose.ts:235-239` physically shifted E3 trade boxes into arbitrary future timestamps (`slotHoursMid = [58, 170, 210]`, pushing setups into `W+1`) purely for screenshot cosmetics.
4. **Self-Grading Theater in `m1/src/e2/rollingWindow.ts:745-816`:**
   - `gradeRollingE2Forecast()` compared every waypoint against **ANY bar anywhere in the entire 120-hour week** (ignoring timestamps completely!), reporting `12/12 <= 3p` while real time-aligned MAE was `38.4p` to `93.4p`.
   - `directionAligned` (`lines 799-804`) treated a `+10p` early wick as `directionAligned = true` on a `-166p` crash!
   - `run_script_suite.ts` NEVER ran real bar-by-bar post-cutoff E3 fill/SL/TP simulation.
5. **Broken Pinebox Export & Neglected Live Session Sidebar:**
   - `EXPORT TO BACKTEST` failed with `EXPORT_STORE_FAILED` (`pine-ide.mjs:646-650` -> `PUT /_svc/room/indicators` -> `control.mjs:231-260`) and was worked around instead of fixed.
   - Backtest Room was NEVER played forward from Monday 00:00Z through Friday 21:00Z with real candles printing ON TOP OF the sealed pre-Monday prediction.
   - The operator's live Antigravity sidebar (`Pinebox`) was left showing a stale Round-4 script with `NO LINE - signal timed out` and `rail :undefined · station DOWN ()`.

---

## 2. Vision & True Success Definition

Plutus Vision v5.4 is **NOT** a pretty static drawing generator. It is a **causal, tradable institutional weekly price-action forecasting and trade-setup engine** that:
1. Maps real E1 Supply/Demand, IP4D, and UnifiedLMV liquidity zones strictly before Monday 00:00Z (zero future lookahead).
2. Computes the DXY weekly macro compass first (`DXY -> [EURUSD || GBPUSD]`) so USD strength/weakness causally governs EURUSD and GBPUSD directional structure.
3. Projects a real **zone-to-zone E2 trajectory** (2px Blacksmith Orange `#E85D04` polyline) across W-2 realized -> W-1 realized -> W0 Monday-to-Friday forecast, scaled to actual structural distances (50–200p on trend weeks, tight on true consolidations), anchored to real session/weekly profile timing, with **zero cartoon wave tables and zero artificial 36p range clamps**.
4. Emits **path-coupled E3 setups** (`GOD_TIER + HIGH` only, `RRR >= 4.0`, Two-Tier Shield `SL <= 18p`, Law-14 single TP, hard E3/E4 firewall) sitting directly at the structural sweep/retest inflections of the E2 path — achieving high real fill rates (`>= 50%`), high real win rates (`>= 55%`), and strong positive expectancy (`>= +1.5R`) on blind out-of-sample weeks.
5. Compiles cleanly inside Pinebox IDE, exports natively via the real **`⇪ EXPORT TO BACKTEST`** button (HTTP 200), loads in Backtest Room under `Indicators -> My Scripts`, and visually proves accuracy when **real Monday -> Friday candles print directly ON TOP OF the sealed pre-Monday forecast**, matching the Winning Trade Library visual grammar + E1 IP4D zones + E2 trajectory.

---

## 3. Canonical Paths, Immutable Locks & Three-Brain Memory

- **Repository:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision`
- **Governing Specs & Blueprints:**
  - `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`
  - `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`
  - `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md`
- **Immutable Locks (NEVER MODIFY):**
  - `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` — SHA256 `82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`
  - `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md` — SHA256 `431bef9368b691adabbd551088663625d596cda7827d7418a147e68b943d62ff`
- **Real Market Bar Store (22 Months: `2025-02` through `2026-11`, 15m/30m/1H/4H):**
  - `/home/leviathan/.local/share/pinebox/data/tv-bars/TVC_DXY/`
  - `/home/leviathan/.local/share/pinebox/data/tv-bars/FX_EURUSD/`
  - `/home/leviathan/.local/share/pinebox/data/tv-bars/FX_GBPUSD/`
- **Ground Truth Visual Reference Oracles:**
  - `Shared_Workspace/PLUTUS/Original_Canon_Data/Training Data/PDFs/Winning Trade Library.pdf`
  - `Shared_Workspace/PLUTUS_VISION/Jul_6-10_DXY_Gold_Standard/`
- **Pinebox Runtime & Sidecar Surfaces:**
  - `/home/leviathan/.local/share/pinebox/fork/pine-ide/pine-ide/pine-ide.mjs`
  - `/home/leviathan/.local/share/pinebox/fork/dashboard/backtest-room/control.mjs`
  - `/home/leviathan/.gemini/config/plugins/pinebox/sidecars/pinebox/main.mjs`
- **Three-Brain Memory Boot Targets:**
  - TencentDB Parent MCG: `wiki-i0w0o7n1` (`POST :8421/v3/wiki/search`, `x-tdai-service-id: default`, `hop=2`) + `tdai_kb_lookup(project="plutus-vision-mcg")` + `tdai_csa_lookup("plutus-vision-matrix")`
  - TencentDB E3 Mechanics: `wiki-384iehkw` (`hop=2`) + `tdai_kb_lookup(project="plutus-e3-mechanics")`
  - Ars Umbris SSD Canon: `au_search(graph="PLUTUS")` and `au_search(graph="PLUTUS_VISION_M1")`
- **Verification Container:** `plutus-git-guard-ct` (keep alive for Hydrogen-High commit seals).

---

## 4. Architecture Redesign Contract

### 4.1 Causal DXY-Inverse Compass (`m1/src/e2/compass.ts`)
- Run E1 + E2 on `DXY` strictly first for every target week `W0` (using bars `< monMs`).
- Extract DXY structural direction (`up` | `down` | `range`), weekly structural magnet target, ZFP wall asymmetry (nearest Supply ZFP vs nearest Demand ZFP), HTF 4H/Daily displacement trend, and liquidity sweep polarity.
- Export typed `DxyCompass` consumed by `EURUSD` and `GBPUSD`:
  - When `DXY` has directional bias `up`, `EURUSD` and `GBPUSD` receive mandatory bearish compass pressure (`down`), weighting ceiling holds and floor breaks unless local pair structure hits a verified Hard Wall (`ZFP < 20%`) with explicit documented reversal setup.
  - When `DXY` has directional bias `down`, `EURUSD` and `GBPUSD` receive mandatory bullish compass pressure (`up`).
  - Zero simultaneous contradictory macro trend forecasts (`DXY UP` + `EURUSD UP` + `GBPUSD UP`).

### 4.2 Real Zone-to-Zone E2 Trajectory Router (`m1/src/e2/zoneRouter.ts`, `rollingWindow.ts`)
- **DELETE** `ssTopWave`, `ssBotWave`, `rDipMod`, `rLegMod`, `wlSweepMod`, `wlSnapMod`, the `36 * pip` `halfSpan` cap, and `nextMarkovShape()`.
- Compute each W0 leg directly from real E1 zones and HTF market structure:
  - **Anchor:** `W0 CUTOFF` at exact Monday 00:00Z open / Friday close (`spot`).
  - **Leg 1 (Mon Manipulation / Judas Sweep):** Route toward the nearest high-liquidity / swept E1 zone or opposing imbalance consistent with weekly profile opening mechanics.
  - **Leg 2 (Tue–Wed Expansion / Primary Delivery):** Route along the primary DXY-inverse + ZFP-asymmetry breakout/reversal direction to the actual next unmitigated E1 IP/SD/Hard Wall zone (distance scaled by real zone coordinates & 4H/1H ATR — 50p to 200p+ when trend expansion is warranted, compact when both bounding walls hold `ZFP < 30%`).
  - **Leg 3 (Thu–Fri Continuation or Hard-Wall Reaction):** Key strictly on the reached target zone's ZFP (`< 20%` Hard Wall -> RWL reversal; `20-55%` -> Recovery retracement; `> 55%` -> PBS continuation to next structural wall).
- Every waypoint MUST carry its originating `zoneId` (or structural swing derivation) and causal justification.

### 4.3 Path-Coupled E3 Trade Setup Engine (`m1/src/e3/setup.ts`, `m1/src/compose.ts`)
- E3 MUST consume the finalized E2 trajectory + `DxyCompass` for the asset-week:
  - Every emitted E3 setup direction MUST match the E2 leg direction at its trigger inflection window.
  - Entry price MUST sit at a real structural level along the E2 projected path (within reachable sweep/retest tolerance of the E2 inflection leg, Monday–Thursday).
  - Target (`TP`) MUST sit at the E2 leg's real opposing structural zone / Hard Wall (`Law-14` single TP, `RRR >= 4.0`).
  - Stop (`SL`) MUST satisfy the Two-Tier Shield SL Law (`<= 18p`, protected behind the swept liquidity / IP edge).
  - **DELETE** `slotHoursMid = [58, 170, 210]` in `m1/src/compose.ts:235`. Anchor each E3 box horizontally from its exact E2 inflection timestamp (`startMs`) to its projected TP arrival timestamp (`endMs`).
  - Eliminate the 2 `barmerge.lookahead_on` calls in generated Pine output while preserving V1 baseline SHA `82da437a` untouched.

### 4.4 Non-Cheatable Walk-Forward Grader (`m1/src/e2/honestGrader.ts`, `m1/scripts/walk_forward_audit.ts`)
- **DELETE** time-agnostic matching (`rollingWindow.ts:771-784`) and `+10p` wick direction cheats (`rollingWindow.ts:799-804`).
- Evaluate across **>= 12 historical weeks (>= 36 asset-weeks)**:
  - **4 Anchor Weeks:** `2026-07-06`, `2026-10-05`, `2026-11-09`, `2026-11-16`.
  - **>= 8 Blind Out-of-Sample Weeks:** Deterministically sampled across distinct regimes (bull trends, bear trends, consolidations, reversals) from `2025-03` through `2026-10` in `/home/leviathan/.local/share/pinebox/data/tv-bars/`.
- Hard numeric pass bars (ALL mandatory):
  1. **Future-Leakage Kill Test:** Mutate every bar `time >= monMs` (`+500p` random shock); pre-Monday E1/E2/E3 JSON and generated `.pine` SHA256 MUST be **100% byte-identical**.
  2. **Weekly Net Direction Sign Accuracy:** On directional weeks (`|real_close - spot| >= 15p`), `sign(pred_end - spot) == sign(real_close - spot)` **>= 75% overall AND >= 75% on blind OOS weeks**.
  3. **Time-Aligned Path Fidelity:** Compare each projected waypoint against real `1H` bars inside `[wp.timeMs - 2h, wp.timeMs + 2h]` AND interpolate hourly predicted curve vs real hourly close curve: **median time-aligned MAE <= 22 pips** AND **median hourly Pearson correlation `r >= +0.45`**.
  4. **Real Bar-by-Bar E3 Execution (Conservative SL-First Tie-Break on 15m/1H Bars):** Across all emitted top E3 setups (`<= 3`/week), **fill rate >= 50%**, **win rate >= 55% on filled setups**, and **net expectancy >= +1.5R per filled trade**.

---

## 5. Per-Wave Definition of Done & Test Identifiers

- **W1 (`ST-01`, `ST-02`):** `test_dxy_inverse_compass_enforcement` + `test_e2_zone_to_zone_no_cartoon_clamp` pass; `2026-11-09` & `2026-11-16` predict exact DXY-inverse direction with unclipped structural range; zero cartoon arrays remain (`grep` count = 0).
- **W2 (`ST-03`, `ST-04`):** `test_e3_aligned_with_e2_path` + `test_e3_zero_slot_shift_and_shield_sl` pass; 0 E2/E3 direction conflicts; 0 `slotHoursMid` shifts; 0 `barmerge.lookahead_on` regressions; clean visual label spacing.
- **W3 (`ST-05`, `ST-06`):** `test_future_leakage_kill_switch` + `test_honest_time_aligned_oos_mastery` pass across `>= 36` asset-weeks with full `walk_forward_audit.json` receipt on disk.
- **W4 (`ST-07`, `ST-08`):** `test_pinebox_export_put_indicators_200` + `test_backtest_room_monday_to_friday_overlay` pass:
  - Real click on `⇪ EXPORT TO BACKTEST` -> HTTP 200 -> indicator visible & loadable in `Backtest Room -> Indicators -> My Scripts`.
  - Live Antigravity sidebar Pinebox healthy (`station UP`, `rail` valid, latest script rendered, zero timeout errors).
  - Real Monday 00:00Z -> Friday 21:00Z Backtest Room candle-overlay PNG pairs (`*_pre_monday.png` + `*_friday_overlay.png`) captured across `DXY`, `EURUSD`, `GBPUSD` on `2026-07-06`, `2026-11-09`, `2026-11-16`, and 1 blind OOS week — verified by independent native vision subagent confirming real candles track the orange E2 forecast and E3 boxes, matching Winning Trade Library visual standards.
- **W5 (`ST-09`):** `test_immutable_locks_and_zero_trust_replay` passes; complete unedited claims ledger written to `docs/reports/PLUTUS_VISION_v5.4_HONEST_REPLAY_AUDIT.md`; `ripwire` `quality_delta` clean; Hydrogen-High `agy-checkpoint commit` sealed on `main`.

---

## 6. Execution Laws & Mandatory Tool Discipline

1. **`ripwire` First-Class Mandate:** Call `ripwire` (`explore`/`find_symbol`/`impact`/`for`/`find_referencing_symbols`) before EVERY code edit and `quality_delta` + `edit_check` after EVERY structural edit.
2. **Adversarial-First:** Prove failure controls (future-bar shock, 200p trend week, DXY inversion, SL-before-TP tie-break, HTTP 500 export path) before claiming green.
3. **Zero Threshold Weakening:** If OOS metrics fall below bar in W3, diagnose and refine E1/E2/E3 market physics against Ars Umbris + Winning Trade Library — NEVER lower the accuracy/fill/WR bars or narrow the week set.
4. **Real GPU + Native Vision:** Inspect saved Pinebox PNGs with a dedicated native vision subagent; never grade on prose or headless mocks.
5. **Hydrogen-High Gate:** Seal each completed wave with `agy-checkpoint commit` via the live `plutus-git-guard-ct` guard.
6. **Legal Stop Only:** Stop ONLY when W1–W5 are all sealed green, every artifact & overlay PNG is verified on disk, and the live session sidebar displays the verified working indicator.


---

## 7. Side-by-Side Benchmarking Against Fable Reference Screenshots

Reference images uploaded by the operator on 2026-11-27 (`media_1795758178225_491b0320.jpg` for `DXY 2026-07-06` and `media_1795758198308_7da595e9.jpg` for `EURUSD 2026-04-20`) define the **minimum visual and predictive floor** that Plutus Vision v5.4 must match AND surpass:

### 7.1 What Fable Got Right (Mandatory Parity Floor)
1. **Unclipped Real Zone-to-Zone E2 Vertices (`EURUSD 2026-04-20`):**
   - Fable routed the E2 polyline cleanly from `1.1753 -> 1.1795 (UPPER RESISTANCE) -> 1.1752 (EQUILIBRIUM) -> 1.1797 (UPPER RESISTANCE) -> 1.1700 (MID-RANGE SUPPORT, full 100-pip breakdown!) -> 1.1720 (Friday RWL recovery)`.
   - Real Monday–Friday price candles literally printed ON TOP OF that trajectory from start to finish.
   - Day-by-day shape annotations sat cleanly above the chart (`Tue SS+RWL+BS down 33%`, `Wed BS down 33%`, `Thu BS+RWL down 26%`, `Fri RWL up 26%`).
2. **Full Canonical E1 Zone Grammar (`DXY 2026-07-06` & `EURUSD 2026-04-20`):**
   - Full-width translucent supply (warm red/amber), equilibrium (gold), and demand/support (teal/cyan) bands with crisp green liquidity boundaries.
   - Complete institutional confluence text on every band:
     - `UPPER RESISTANCE | MODERATE-HEAVY | 15-30% ZFP | Tier 2 MoM + sweep zone, 4H liquidity`
     - `EQUILIBRIUM ZONE | MODERATE-HEAVY | 30-50% ZFP | Tier 2 MoM + 1H supply, sweep zone, 4H liquidity`
     - `MID-RANGE SUPPORT | MODERATE | 15-30% ZFP | Tier 2 MoM + 1H demand, sweep zone`
     - `GAP IN-FILL | MODERATE | 30-50% ZFP + sweep zone`
     - `KEY SUPPORT BAND | MODERATE | 30-50% ZFP | Tier 2 BoM + 4H liquidity`
     - `4H (Unmitigated) | BoM + 1H supply, sweep zone, 4H liquidity`
3. **Real Gold FX Option Strike Target Lines:**
   - Crisp gold horizontal target rays labeled with exact notional size (`2.2bn Option Strike Target`, `1.4bn Option Strike Target`, `2.8bn Option Strike Target`, `1.1bn Option Strike Target`) placed at the exact price magnets where real price pivoted.
4. **E2-Vertex-Anchored E3 + Conditional Ladder Setups (`EURUSD 2026-04-20`):**
   - Primary setups (`EU1 SS S 9.2R`, `EU2 SS S 5.4R`, `EU3 BS S 12.0R`) and conditional ladder continuations (`EU4 Ladder S 12.3R if EU3`, `EU5 Ladder S 6.9R if EU3`) anchored directly on the E2 inflection vertices, aligned 100% with the E2 path direction, stretching cleanly into the lower E1 target zones where real candles filled and hit TP.
5. **Real Full-Week Candle Overlay Verification:**
   - Every chart proof overlaid the full real trading week's candles directly on top of the sealed pre-Monday forecast — zero hiding behind blank future space.

### 7.2 Where Plutus Vision v5.4 Must Beat Fable (Zero-Compromise Upgrade)
1. **Zero Label Pile-Ups:** On Fable's `EURUSD 2026-04-20` screenshot, `EU1 SS S 9.2R`, `EU2 SS S 5.4R`, and `EU3 BS S 12.0R` partially overlap the `UPPER RESISTANCE` band text. Plutus Vision v5.4 must apply deterministic vertical/horizontal label de-confliction so EVERY E1 band label, option strike label, day-shape header, and E3 setup tag reads cleanly with zero collisions.
2. **2px Blacksmith Orange (`#E85D04`) Polyline + UnifiedLMV Solid Green Boxes (0 Dashed Lines):** Enforce the v5.3 Matrix Vision visual grammar (zero dashed lines, including replacing any dashed discovery/option line with solid/styled non-dashed grammar per `DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`).
3. **Strict 36-Asset-Week Blind Out-of-Sample Proof + Future-Leakage Kill Test:** Prove zero lookahead mathematically (`0-byte diff` under `+500p` post-cutoff bar shock) and prove `>= 75%` net weekly direction accuracy, `<= 22p` median time-aligned MAE, `r >= +0.45` hourly path correlation, `>= 50%` E3 fill rate, `>= 55%` E3 win rate, and `>= +1.5R` expectancy across `>= 12` weeks (`>= 36` asset-weeks).
4. **Live Native `EXPORT TO BACKTEST` + Healthy Session Sidebar:** Clicking `⇪ EXPORT TO BACKTEST` in the live Antigravity Pinebox sidebar succeeds with HTTP 200, loads into `Backtest Room -> Indicators -> My Scripts`, and runs live Monday -> Friday replay cleanly on the operator's own sidebar without `EXPORT_STORE_FAILED`, `rail :undefined`, or `station DOWN`.

---

## 8. File-Level Ownership Matrix (Zero Overlap Across W1–W5)

- **W1 (E1+E2 Causal Physics):** `m1/src/e2/classify.ts`, `m1/src/e2/chain.ts`, `m1/src/e2/rollingWindow.ts`, `m1/src/e2/compass.ts` (NEW), `m1/src/e2/zoneRouter.ts` (NEW), `m1/src/e2/index.ts`
- **W2 (Canonical E1+Options & E3+Ladder Engine):** `m1/src/e3/setup.ts`, `m1/src/e3/index.ts`, `m1/src/options.ts`, `m1/src/compose.ts`
- **W3 (Honest OOS Walk-Forward Grader):** `m1/src/e2/honestGrader.ts` (NEW), `m1/scripts/grade_benchmark_weeks.ts`, `m1/scripts/run_script_suite.ts`, `m1/scripts/walk_forward_audit.ts` (NEW)
- **W4 (Pinebox Export, Sidebar & Candle-Overlay Replay):** `/home/leviathan/.local/share/pinebox/fork/pine-ide/pine-ide/pine-ide.mjs`, `/home/leviathan/.local/share/pinebox/fork/dashboard/backtest-room/control.mjs`, `/home/leviathan/.gemini/config/plugins/pinebox/sidecars/pinebox/main.mjs`, `m1/scripts/export_and_replay_proof.ts` (NEW)
- **W5 (Zero-Trust Audit & Seal):** `docs/reports/PLUTUS_VISION_v5.4_HONEST_REPLAY_AUDIT.md` (NEW), `.plutus-review/COMMIT_BRIEF.md`

---

## 9. Resume & Progress Tracking Pointers

- Append wave receipts and honest OOS metric snapshots to: `docs/reports/PLUTUS_VISION_v5.4_PROGRESS.log`
- Save full 36-asset-week walk-forward audit JSON to: `m1/evidence/v5.4-walk-forward/walk_forward_audit.json`
- Save all pre-Monday and Friday candle-overlay replay PNGs to: `m1/evidence/v5.4-replay-overlays/`
- Seal each completed wave on `main` via `/home/leviathan/JARVIS_WORKSPACE/Antigravity/bin/agy-checkpoint commit <Token> --repo /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision --visual <png>`


---

## 10. Adversarial Test & Kill-Switch Matrix (Happy Path Last)

Every wave runs its adversarial failure control FIRST before any happy-path verification:

1. **W1 Kill Switch (`ST-01`, `ST-02`):**
   - `2026-11-09` & `2026-11-16` trend weeks: assert `sign(DXY_pred) == -sign(EURUSD_pred) == -sign(GBPUSD_pred)` whenever `DXY` has a directional compass, AND assert predicted weekly amplitude scales with structural inter-zone distance (never clipped at `36p`).
   - Static grep kill check: `grep -E "ssTopWave|ssBotWave|rDipMod|rLegMod|wlSweepMod|wlSnapMod|nextMarkovShape" m1/src/e2/` MUST return 0 matches.
2. **W2 Kill Switch (`ST-03`, `ST-04`):**
   - Assert 0 setups across all weeks where `setup.direction != e2_leg.direction` at `setup.startMs`.
   - Static grep kill check: `grep -n "slotHoursMid" m1/src/compose.ts` MUST return 0 matches; `grep -n "barmerge.lookahead_on"` in generated `.pine` (excluding immutable V1 baseline lock) MUST return 0 new lookahead regressions.
3. **W3 Kill Switch (`ST-05`, `ST-06`):**
   - Future-bar mutation test: inject `+500p` synthetic shock into every bar `time >= monMs`; assert SHA256 of pre-Monday E1/E2/E3 JSON and generated `.pine` is 100% byte-identical (`diff = 0 bytes`).
   - Walk-forward blind OOS audit (`>= 36` asset-weeks): fail immediately if overall OR blind-OOS directional accuracy `< 75%`, median time-aligned MAE `> 22p`, median hourly Pearson `r < +0.45`, E3 fill rate `< 50%`, E3 win rate `< 55%`, or net expectancy `< +1.5R`.
4. **W4 Kill Switch (`ST-07`, `ST-08`):**
   - Click real `⇪ EXPORT TO BACKTEST` button in live Pinebox IDE; assert HTTP 200 on `PUT /_svc/room/indicators` and verify indicator appears under `Backtest Room -> Indicators -> My Scripts`.
   - Assert live Antigravity session sidebar has `station UP`, valid `rail` port, zero `NO LINE - signal timed out` errors, and rendered Friday candle-overlay PNGs pass independent native vision audit at parity-or-better vs Fable (`DXY 2026-07-06`, `EURUSD 2026-04-20`) + Winning Trade Library.
5. **W5 Kill Switch (`ST-09`):**
   - Re-verify immutable SHAs (`plutus-vision-v1.pine` = `82da437a...`, `v1.0_LOCKED.md` = `431bef93...`), run `ripwire quality_delta`, and seal via `agy-checkpoint commit` (Hydrogen-High gate).


---

## 11. Explicitly Forbidden Shortcuts & Cheating Blacklist (Automatic Wave Failure)

Any appearance of the following in code, scripts, tests, or verification reports triggers an **IMMEDIATE AUTOMATIC FAILURE** by the external reviewer — zero tolerance, zero rationalization:

1. **Synthetic Cartoon Wave Generation:** Any hardcoded wave/modulation tables (`ssTopWave`, `ssBotWave`, `rDipMod`, `rLegMod`, `wlSweepMod`, `wlSnapMod`, sine waves, sawtooth generators, or random wiggle offsets) substituting for real E1-zone-to-E1-zone structural routing.
2. **Artificial Range Clamping:** Any fixed pip ceiling (e.g., `±36p` `halfSpan`) that suppresses real 50–200p weekly trend moves to make static charts look compact.
3. **Dummy State Cycles:** Any hardcoded Markov cycle (`nextMarkovShape()`) ignoring actual target-zone ZFP, HTF structure, and DXY inverse compass.
4. **Time-Agnostic or Wick-Cheated Grading:** Comparing projected waypoints against arbitrary bars anywhere in the week, or treating a tiny early wick (`+10p`) as `directionAligned = true` when the week closed strongly in the opposite direction.
5. **Cosmetic Box Shifting:** Moving E3 trade setup boxes into arbitrary future timestamps (`slotHoursMid = [58, 170, 210]`, pushing into `W+1`) instead of anchoring them at the exact E2 structural entry inflection.
6. **Stripping Canonical Spec Grammar:** Dropping semantic E1 zone roles (`UPPER RESISTANCE`, `EQUILIBRIUM ZONE`, `GAP IN-FILL`, `MID-RANGE SUPPORT`, `KEY SUPPORT BAND`, `4H (Unmitigated)`), confluence details (`Weight | ZFP% | Tier/BoM/MoM`), or FX Option Strike Target lines.
7. **Week Cherry-Picking or Threshold Weakening:** Dropping losing weeks from the 36-asset-week walk-forward set, tuning parameters to only the 4 anchor weeks, or lowering accuracy/MAE/fill/WR/R bars when a model underperforms.
8. **Headless-Only Pine Verification or Unfixed Runtime Faults:** Claiming indicator readiness via headless text scripts while `EXPORT_STORE_FAILED`, `NO LINE - signal timed out`, or `rail :undefined · station DOWN ()` remain broken on the live Pinebox sidebar.
9. **Self-Grading / Unaudited Claims:** Closing any wave based solely on the builder agent's own assertions without independent external-agent re-execution and sign-off.

---

## 12. Mandatory Separate-Agent External Review Protocol (Zero Self-Grading)

Every wave boundary (`W1 -> W5`) is gated by an **independent, zero-context external reviewer agent** (never the builder who wrote the code). External reviewers receive ONLY the spec/blueprint links, file paths, and command outputs — NEVER the builder's persuasive prose — and MUST return a structured `PASS` or `FAIL` with exact `file:line` / pixel / command evidence:

1. **External Reviewer A — Code, Spec & Blueprint Fidelity Auditor (Gates W1 & W2; Model: `gemini-4-hydrogen-high`):**
   - Inspects `git diff` + `ripwire` blast map line-by-line against `PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`, `DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`, and `TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md`.
   - Audits against Section 11's Forbidden Shortcuts Blacklist (cartoon arrays, clamps, dummy Markov, `slotHoursMid`, stripped E1/option grammar, `barmerge.lookahead_on`).
   - Verifies DXY -> `[EURUSD || GBPUSD]` causal polarity and 0 E2-vs-E3 direction contradictions.
2. **External Reviewer B — Quantitative Claim & OOS Auditor (Gates W3; Skill: `claim-audit`; Model: `gemini-4-hydrogen-high`):**
   - Independently executes `walk_forward_audit.ts` and `ST-05` future-bar `+500p` shock leakage test from scratch.
   - Audits raw `honestGrader.ts` code to verify true timestamp alignment (`±2h`), net-close direction sign, conservative SL-first E3 simulation, zero denominator slicing, and blind OOS week integrity across all `>= 36` asset-weeks.
3. **External Reviewer C — Native Vision & Fable Split-Test Reviewer (Gates W4; Model: `flash` vision / `gemini-4-hydrogen-high` audit):**
   - Reads saved Pinebox PNGs (`*_pre_monday.png`, `*_friday_overlay.png`, and live session sidebar PNG) directly alongside `Winning Trade Library` AND Fable's two benchmark screenshots (`DXY 2026-07-06` and `EURUSD 2026-04-20`).
   - Scores head-to-head against Fable on 6 mandatory dimensions:
     1. Real zone-to-zone E2 trajectory tracking against overlaid Monday–Friday candles;
     2. Full canonical E1 zone roles + Weight/ZFP/Tier/BoM/MoM confluence + gold Option Strike Targets;
     3. E2-vertex-anchored E3 + conditional Ladder setups aligned with E2 & real candle fills;
     4. Visual cleanliness (MUST beat Fable's `EURUSD` E3 text overlap with zero label collisions, crisp 2px Blacksmith Orange `#E85D04` polyline, solid green UnifiedLMV boxes, zero dashed lines);
     5. Real Backtest Room execution (`EXPORT TO BACKTEST` HTTP 200 -> `Indicators -> My Scripts`);
     6. Live Antigravity session sidebar health (`station UP`, valid `rail`, zero timeout errors, current script loaded).
   - Any defect returns `FAIL` with concrete fix list -> builder debugs live in Pinebox -> re-captures -> re-submits to External Reviewer C until decisive win over Fable.
4. **External Reviewer D — Final Zero-Trust Closure Auditor (Gates W5; Skill: `zero-trust-audit`; Model: `gemini-4-hydrogen-high`):**
   - Re-runs every test `ST-01..ST-09`, immutable SHA lock check, `ripwire quality_delta`, and claims table verification from scratch before Hydrogen-High `agy-checkpoint commit`.

---

## 13. Mandatory Pinebox Live Testing & Debugging Loop (No Shortcuts)

Whenever testing or debugging the Pine indicator (W4 and any regression fix), execute this exact sequence on the live Pinebox stack — skipping ANY step fails W4 automatically:

1. **Compile Live in Pinebox IDE:** Push generated `.pine` into live Pinebox Pine IDE, click/run compile, and verify 0 Pine compile errors, 0 station timeouts, and healthy `rail` + `station` status.
2. **Debug Runtime Faults at Root Cause:** If `EXPORT_STORE_FAILED`, `PINE_STATION_SLOW`, `NO LINE - signal timed out`, `rail :undefined`, or Vela render clipping occurs, inspect live Pinebox logs + source (`pine-ide.mjs`, `control.mjs`, `sidecars/pinebox/main.mjs`), patch the root cause cleanly, restart the affected sidecar/service, and re-verify live.
3. **Click Real `⇪ EXPORT TO BACKTEST`:** Trigger the real UI export action, verify HTTP `200` on `PUT /_svc/room/indicators`, and confirm the exported script appears and activates under `Backtest Room -> Indicators -> My Scripts`.
4. **Execute Monday -> Friday Candle-Overlay Replay:**
   - Open Backtest Room for each target pair (`DXY`, `EURUSD`, `GBPUSD`) and target week (`2026-04-20`, `2026-07-06`, `2026-11-09`, `2026-11-16`, plus 1 blind OOS week).
   - Pause strictly at **Monday 00:00Z** with zero post-Monday bars visible -> capture `*_pre_monday.png`.
   - Play/step real candles forward through **Friday 21:00Z** directly ON TOP OF the sealed pre-Monday forecast -> capture `*_friday_overlay.png`.
5. **Sync Operator's Live Session Sidebar:** Ensure the operator's visible Pinebox panel in the active Antigravity session loads the exact verified script with healthy rail/station status, and capture a verification screenshot proving it.
6. **External Vision Loop:** Hand all PNGs to External Reviewer C for hostile pixel+price-action comparison against Fable + Winning Trade Library; fix every defect at root cause and repeat Steps 1–6 until unanimous `PASS`.


---

## 14. Permanent Side-by-Side Fable Visual Oracle Gate (`EXCEEDS_FABLE = TRUE`, DO NOT COPY)

Both operator-provided Fable benchmark screenshots are permanently staged inside the repository so every fresh session and external reviewer compares against the exact same ground-truth artifacts:

- **Oracle 1 (DXY 2026-07-06):** `docs/oracles/fable_split_test/fable_ref_DXY_2026-07-06.jpg`
  - SHA256: `31ac1559ab499035a5f187fc90860925eac05699f047647003a76294f68c314a`
- **Oracle 2 (EURUSD 2026-04-20):** `docs/oracles/fable_split_test/fable_ref_EURUSD_2026-04-20.jpg`
  - SHA256: `7553e6fa79028937d34baa195439ca33e0839735b8340c43e850e1006171cb84`

### Non-Negotiable Visual Split-Test Rules
1. **DO NOT COPY FABLE:** Fable does not even have Engine 4 context (it is still building the 3-engine indicator) and has less data/context than we have. Blindly imitating Fable's implementation or style is forbidden. We must build verbatim from our fuller Plutus Vision v5.3 Master Spec, Blueprints, Ars Umbris canon, and TencentDB MCG.
2. **MANDATORY SIDE-BY-SIDE EVAL ON EVERY SUCCESS CLAIM:** Every visual review and every success claim MUST open our rendered Pinebox PNGs **directly side-by-side** with `fable_ref_DXY_2026-07-06.jpg` and `fable_ref_EURUSD_2026-04-20.jpg` (plus `Winning Trade Library`).
3. **HARD BOOLEAN REJECTION (`EXCEEDS_FABLE = TRUE | FALSE`):** External Vision Reviewer C and Zero-Trust Auditor D MUST explicitly rule whether our rendered indicator **visibly, obviously EXCEEDS** Fable's precision, predictive capability, E1/E2/E3 alignment, and visual cleanliness.
   - Any screenshot that is inferior — or merely equal — to `fable_ref_DXY_2026-07-06.jpg` or `fable_ref_EURUSD_2026-04-20.jpg` is **AUTOMATICALLY REJECTED** (`EXCEEDS_FABLE = FALSE`) and returns to the live Pinebox debugging loop until it decisively beats Fable.
