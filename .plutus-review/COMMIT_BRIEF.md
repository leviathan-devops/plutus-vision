# Commit Brief

## Milestone Token
`PlutusVision-v4-W1W5-EnginesAndPineboxVerified`

## Blueprint Sections
- **Primary Governing Overhaul Blueprint (committed in `f4ef3cd`):**
  - `docs/blueprints/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md` (Waves W1–W5, Ruling Defaults R1–R8, 21-gate firewall)
  - `docs/specs/PLUTUS_VISION_V4_OVERHAUL_GOAL_PROMPT_v1.md` (SC-01..SC-07 & Live Pinebox VIL Contract)
- **Foundational Upstream Specifications (intact in index):**
  - `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`, `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`, `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md`

## Scope Note (Commit 2 of 2 — Operator-Approved Ruling Defaults R1–R8)
This is Commit 2 of 2 completing the Plutus Vision V4 Python Overhaul (`src/plutus_v4/`, Waves W1–W5) immediately atop Commit 1 (`f4ef3cd`, which landed the V4 Blueprint v1.1, Goal Prompt v1, 21-gate firewall, strict bounded evaluator, `+500p` shock harness, and writable `src/sidecar/`). Per operator-approved **Ruling Defaults R1 & R8** in `docs/blueprints/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md`, V4 intentionally preserves untouched Sealed V1 (`baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine`, SHA `82da437a`) as the Pine Station liquidity/OB provider with Python E1 IP/S&D/Sweeps composed on top in `e1_pine.py`, and uses `src/sidecar/` Active-Pillar Normalized Mode (a separate greenfield `UnifiedLMVEngine` / P10–P12 rewrite is explicitly out of scope for V4 Overhaul Waves W0–W5). Prior `m1/`/`e1-tool/` TypeScript code remains preserved on branch `pre-nuclear-reset-v54-archive` (`c1181b2`).

## What Was Accomplished
- **Data & V1 Bridge (`e1_data.py`, `e1_v1.py`):** Sorted/deduped bar loader (`PLUTUS_BARS_DIR` env override), DST-safe `ZoneInfo("America/New_York")` week/day boundaries, `e1_v1.SEALED` pinned to `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (`82da437a`) with `PLUTUS_PINE_STATION` env override and bar-SHA cache validation.
- **W1 Engine 1 (`e1_ip.py`, `e1_sd.py`, `e1_pillars.py`):** Fixed DXY Hard-Wall starvation (`14/41` DXY Hard Walls vs `0/296`), canon EUR `1500M/850M` option tiers (preserving live Fed H.10 `k_factor`), all `8/8` P9 modifiers + continuous `zfp_num` + battle depletion + dynamic ZFP display (no static `ZFP_RANGE`), pre-filter `reverify()`, `MAX_DRAWN=6` including `gap_scan()`, preserved `BoM` + `4+ FORTRESS` in `mechanics()`, excluded partial 9h D1 bar, preserved spot-containing active zones in `e1_sd.valid()`, and structured `X['sl_zones']` (`strike`, `sl_above`, `sl_below`, `p`, `lo`, `hi`, `side`, `notional_m`) wired directly into `e3_setups._stop()`.
- **W2 Engine 2 (`e2_chain.py`, `plutus.py`):** Continuous E1 ZFP + `score>=8` Hard-Wall + NY Cut Cage ZFP lift wired into `branch()`/`build()`, deadband-free `pressure_bias()`, causal `W-2, W-1 -> W0` 3-week context (`chain['context_3wk']`), `30m` (`1,800,000 ms`) vertex snapping, parallel `DXY -> [EU || GU (+0.75p Front Shield)]`, zero `e1_pine` imports in `e2_chain.py`. 40-week E2 directional accuracy: **`75.3%` (`70/93`)**; ZFP perturbation `unch=4/18 (22.2%)`, `bias_flips=5/18`.
- **W3 Unified Daily Layer-2 (`plutus.py`):** Deleted `REANCHOR=False` / `REANCHOR_DRAW=True` split-brain (`REANCHOR=True` unified), bar-verified `_flow27`, never cancels already-FILLED live trades while cancelling invalidated PENDING orders + invalidated-chain E4 rockets, fixed `valid_to` drift & `_day_line` sawtooth spikes, DST-aware `ZoneInfo("America/New_York")` sessions.
- **W4A Engine 3 (`e3_setups.py`, `e3_trades.py`):** Real Law-14 (pierces standalone virgin MoMs, caps TP only at BoM or `<30%` IP wall `-1.75p`), uniform nested `a['ip']` unwrap, fail-closed `reach_ok()`, removed dead `is False:` guard & raw `.Tue` clones, Two-Tier Shield SL (`<=12p` T1 / `<=18p` T2) wired to live `X['sl_zones']` (without widening tighter Tier-1 structural shields), canon 7-term `_confidence()` emitting `GOD_TIER` (`>=90`) & `HIGH` (`>=80`) ONLY (`0 STANDARD`, R5 no cap), 50%-midpoint mitigation on wide `4H BoM` (`>=8p`), zero Pine emission in `e3_setups.py`.
- **W4B Engine 4 (`e4_rockets.py`, `e3_trades.py`):** Canon `1.382`/`1.786` displacement trip-wires + `(50, 30, 20)` sizing + `parent_be_on_r1=True` + `1.0x`-risk impulse stops; default-OFF (`show_e4=false`, `include_e4=False`).
- **W5 Pure Pine v6 Composition (`e1_pine.py`, `plutus.py`):** Consolidated all Pine drawing in `e1_pine.py` (`#E85D04` Blacksmith Orange 2px polyline, `0` dashed/dotted lines anywhere, PineTS `v0.10.0`-safe label styles, strict per-side vertical-lane collision solver, compact `PLUTUS VISION V4` Info Table).

## Verification
- **SC-01:** `bash scripts/plutus-v4-firewall.sh` -> **`EXIT=0` (`0/21` violations; `Hard=26.2%`, `Soft=30.3%`, `pinned30=3`, `unch=4/18=22.2%`, `bias_flips=5/18`)**; `python3 scripts/shock_check_v4.py` -> **`9/9 PASS (0-byte diff)`**.
- **Wiring Proofs:** Live `X['sl_zones']` -> `E3._stop()` on `EURUSD 2026-04-20` (`entry=1.1604 up`) returns `1.1595 (s) E1 option-shield sl_zone (1900M @ 1.16) [Two-Tier Shield T1, bleed=0]`; `context_3wk` returns causal `W-2` & `W-1`; `grep e1_pine src/plutus_v4/e2_chain.py` returns 0 matches.
- **SC-05 (`evaluate_v4_bounded.py --weekly`, `include_e4=False`, 40 wks):** `e3_outside: orders=21, filled=7, WR=57.1% (4/7), NetR=+11.50R, AvgWin=3.62R, NearMiss=0/3 (0.0%), Q={'GOD_TIER': 21}` (`0 STANDARD`); `e3_golden_week: WR=100.0%, NetR=+5.17R`.
- **SC-06 (`evaluate_v4_bounded.py --weekly --include-e4`, 40 wks):** E3 byte-identical (`+11.50R` / `+5.17R`); `e4_outside: WR=33.3% (2/6), NetR=+0.78R`; `e4_golden_week: WR=100.0%, NetR=+3.90R`.
- **SC-04 (`evaluate_v4_bounded.py --weeks ...`, 6 wks DAILY):** `e3_outside: WR=100.0%, NetR=+3.67R`; `e3_golden_week: WR=100.0%, NetR=+5.17R`.
- **SC-07 (Live Headed Pinebox VIL + Plutus Dashboard `:9450`):**
  - Pine IDE `EURUSD 2026-04-20` (`f14b7828`): **5/5 PASS**; `DXY 2026-07-06` (`10908562`) & `GBPUSD 2026-06-08` (`58db389b`): **Pine PASS**.
  - Backtest Room Replay `EURUSD 2026-04-20` (`w5-final-eurusd-2026-04-20-backtest.png`, `1893×1130`, `307,877 B`, `65` boxes / `49` lines / `25` labels / `1` Info Table, session `bt-mx156tzd-jkbipo` `+$11.30`): **6/6 PASS — ZERO VISUAL DELTAS** (`b3bc4c09`).
  - Plutus Dashboard (`:9450` / sidecar `:15979`): `API: Online`, SQLite WAL `integrity: ok`, `MT5 (local): CONNECTED` (`account_id: 5059438996`).
