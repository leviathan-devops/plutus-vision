# Commit Brief

## Milestone Token
`PlutusVision-v4-W6W9-MicroTransitionAndMultiSetupEngine`

## Blueprint Sections
- `docs/blueprints/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md` (Waves W6–W9 engine, timing, multi-setup unchoke, and firewall v2 gates)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (`9L6D+` `$0` P10–P12 feeds, 3-week rolling `W-2, W-1 -> W0`, coordinate-free parallel `DXY -> [EURUSD || GBPUSD (+0.75p shield)]`, `#E85D04` 2px solid trajectory, Two-Tier Shield SL, E4 default-OFF firewall)
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` (Strict causal cutoff `bar['time'] + TFMS <= cutoff_ms` and zero-lookahead shock invariants)

## What Was Accomplished
Completed the Waves W6–W9 engine, microstructure, timing, multi-setup unchoke, Pine composer, and firewall overhaul on top of `working-baseline-post-handover` (`9436dcf`), closing `EN-010`, `EN-011`, `EN-012`, and `V-03..V-06` (live Pinebox PNG/manifest evidence follows in the paired `VC-3` evidence commit):

- **Wave W6 — `$0` Microstructure Pillars (`P10–P12`) & Causal `W-2/W-1 -> W0` Terminal State (`src/sidecar/p10_p12_harvest.py`, `src/plutus_v4/e1_pillars.py`, `src/plutus_v4/e1_data.py`, `src/plutus_v4/e1_ip.py`, `src/plutus_v4/e1_v1.py`, `.gitignore`):**
  - Added `src/sidecar/p10_p12_harvest.py` and implemented `p10_volume_profile_cvd` (`6E`/`6B`/`DX` basis-adjusted `VPOC`, `HVN`, `LVN`, `CVD`), `p11_institutional_clocks`, `p12_yields_and_cot` (calendar-date-aligned 5-day spread deltas across US/DE/GB bond series + US-holiday-aware CFTC release timestamps), and `w1_friday_terminal_state` (`touch_exhaustion`, `energyRecoveryLock`, unmitigated freshness ledger) in `e1_pillars.py` with full input-content signatures on `_SNAP_CACHE`.
  - Added DST-aware `CLOCK_SPECS` / `institutional_clocks_ms` / `rolling_3wk_bars` in `e1_data.py`, HTTP 4xx fast-fail + transient retry in `e1_v1.py`, and consistent `_zfp_band` label formatting in `e1_ip.py`.
- **Wave W7 — 7-Pillar Engine 2 5-State Micro-Transition FSM, Dual Timing & Parallel Compass (`src/plutus_v4/e2_chain.py`, `src/plutus_v4/plutus.py`):**
  - Ported Pillar A deadband-free hybrid macro classifier, Pillar B 5-state exhaustive `classify_micro_transition` FSM (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`, `CLEAN_BREAK_PBS`; `0` unclassified), Pillar E Dual Timing (`CLOCK_ANCHORED +-5m`, `UNSCHEDULED +-30m`, `PRICE_TRIGGERED_LIVE_5M_LOCK` preserving `(t_anchor, spot)` at index `0`), and coordinate-free `build_dxy_compass()` in `e2_chain.py`.
  - Upgraded `plutus.py` with Stage-A DXY -> Stage-B `EURUSD || GBPUSD (+0.75p Front Liquidity Shield)` fan-out, Thu `06:00 UTC` Decision-Zone breakdown recovery (`EURUSD 2026-04-20` `Thu BS down`), and causal London-Open `cont_path` synchronization (`_sync_london_live_path`, `_apply_gu_front_shield`, `_clamp_wide_mon_ss`).
- **Wave W8 — Engine 3 Micro-Transition Coupling & Multi-Setup Unchoke (`src/plutus_v4/e3_setups.py`, `scripts/evaluate_v4_bounded.py`):**
  - Coupled E3 entry/SL/gating physics to `transition_type` (`_micro_entry_adjust`, `_micro_bleed_adjust`, `_check_micro_and_e2_gate`), lifting active benchmark setup density from `0.18/wk` to `3.50/wk` (`GOD_TIER`/`HIGH` only, `0 STANDARD`, `0` E2 leg conflicts).
  - Added `_invalid_bar0_open` Bar-0 past-TP guard and explicit `t_eow` clamping in `scripts/evaluate_v4_bounded.py`.
- **Wave W9 — EN-012 Cleanup, R8 Fallback & Firewall v2 (`src/plutus_v4/e1_pine.py`, `scripts/plutus-v4-firewall.sh`, `tests/test_w6_w9_overhaul.py`):**
  - Added `_load_sidecar_r8` causal H.10 fallback, `0.34` `W-1` label centering, `tsR + 7h` right-margin option-strike de-overlap, and Pine v6 causal `vis_hi_150 = ta.highest(high, 150)` dynamic sky-lane wick clearance in `e1_pine.py`.
  - Expanded `scripts/plutus-v4-firewall.sh` with 6 hard W9 micro-transition/timing/density/leg-conflict gates and added `tests/test_w6_w9_overhaul.py`.

## Verification
- `bash scripts/plutus-v4-firewall.sh` -> `EXIT=0` (`0` violations across all original + W9 gates: `fsm_states=5 unclassified=0 compass_leaks=0 med_lag_h=1.00 avg_density=3.50 active_counts=[3, 2, 5, 4] leg_conflicts=0 std_leaks=0`).
- `python3 scripts/shock_check_v4.py` -> `SHOCK_SUMMARY passed=9/9 failures=0` (`0-byte diff` under `+500p` future spot-bar shock); `python3 tests/test_w6_w9_overhaul.py -v` -> `Ran 8 tests ... OK` (`EXIT=0`, including `+500p` shock across spot, futures, yields, and COT).
- `python3 scripts/evaluate_v4_bounded.py` (`40` weeks: `39` OOS + Golden Week, `0` post-expiry fills):
  - `--self-test`: `[SELF-TEST PASS]` (`EXIT=0`).
  - Default `--daily` (`include_e4=False`): `e3_outside WR=47.1% (8/17), NetR=+22.51R, AvgWin=3.94R, NearMiss=1/9 (11.1%), 43 GOD_TIER + 1 HIGH (0 STANDARD)` (beating `--weekly` `+14.31R`).
  - `--include-e4`: `e3_outside` byte-identical (`+22.51R`), `e4_outside NetR=+1.90R`, `e4_golden_week +3.90R`.
