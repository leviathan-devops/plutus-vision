# PLUTUS VISION V4 OVERHAUL — NEXT-STEPS BLUEPRINT v1.1 (UNIFIED MULTI-AUDIT EDITION)

> **Class:** `LIVE TRADING ENGINE OVERHAUL & RUNTIME PIPELINE` (CLI `python3 src/plutus_v4/plutus.py` + Pine Station `:9741` + Live Pinebox `:10725` + Live Plutus Dashboard `:9450`)
> **Skill Applied:** `next-steps-blueprint` (`/home/leviathan/.gemini/config/skills/next-steps-blueprint/SKILL.md`)
> **Date:** `2026-11-29 03:58 UTC+4` | **Session:** `f602c583-b090-4af4-826b-89b229f83d83`
> **Supersedes (Frozen Immutable Reference):** [PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.md](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/reports/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.md) (`chmod a-w` locked pre-GLM-audit baseline)
> **Target Repository:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/`
> **Immutable Fable Reference:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/fable-v3-immutable/` (`efc66e93`, `chmod -R a-w`)
> **Authoritative Parent Context (FRESH Nov 26–29 ONLY):**
> - Threads: `antigravity/plutus#micro/master-context-graph` (`25,412` chars) + `micro/fable-handover-debug-log` + `micro/derailment-postmortem-2026-11-27`
> - TencentDB (all 4 live with Louvain communities & verified dark-mode Sigma graphs): `PLUTUS_MASTER_CONTEXT_GRAPH` (`wiki-i0w0o7n1`, `29`n/`125`e), `PLUTUS_ENGINE_3_MECHANICS_GRAPH` (`wiki-384iehkw`, `24`n/`83`e), `PLUTUS_FABLE_V3_GRAPH_VS_MASTER_AUDIT` (`wiki-j4eeglp4`, `34`n/`167`e), `PLUTUS_FABLE_V3_HANDOVER_CODEGRAPH` (`cg-o2vu2r0g`, `459` files/`7,481`n/`18,746`e)
> - Governing Repo Specs: `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`, `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`, `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md`, sealed V1 baseline `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (`82da437a`)
> - External Audits Synthesized Into v1.1: GLM-5.4 `01_PERSONAL_AUDIT_FULL_REPORT.md` (`495`L), `02_GRAPH_VS_GRAPH_FABLE_vs_MASTER_CONTEXT.md` (`2,718`L), `03_GRAPH_VS_GRAPH_FABLE_vs_OMNIGRAPH.md` (`1,079`L) + `RECHECK-10`/`RECHECK-3`/`USE-run-recipe`, verified line-by-line against `src/plutus_v4/` by 5 Hydrogen subagents (`9ffc2851`, `eabfd712`, `38f19ad9`, `00125b07`, `2c8f367d`).
> **Quarantined Stale Archives (EXCLUDED):** Ars Umbris `PLUTUS` (`2026-09-29`) & `PLUTUS_VISION_M1` (`2026-11-08`); `tools/research/superseded/*`; post-anchor locators `tools/research/{legs,score,score2,qual,sanity,nearmiss,stopscen}.py`; banned `tplist.py`.
> **Live Operational Target:** Drive `scripts/plutus-v4-firewall.sh` from **`21` active violations (`EXIT_CODE=1`) to `0` (`EXIT_CODE=0`)**, prove positive outside-week E3 & E4 expectancy + live Pinebox `Export to Backtest` (`R-50`), and run Plutus Vision V4 live on **Tuesday market price action** tracked directly in **Plutus Dashboard (`:9450`)**.

---

## §0 THE VERDICT (v1 -> v1.1 UPGRADE SUMMARY)

```
+--------------------------------------------------------------------------+
| STATE  : Causal bar core (75/75 shock PASS) + clean E3/E4 split fork     |
|          crippled by 21 mechanically-gated defects across 5 subsystems:  |
|          31 outside wks E3 Primary 17.2% (-4.5R), E4 Rockets 12.5%       |
|          (-6.3R), E2 Dir 46.9% (sub-coin-flip), 0/296 Hard Walls on DXY. |
| CAUSE  : (1) Intentional E2<->E3 split-brain (REANCHOR=False /           |
|          REANCHOR_DRAW=True) + FLOW27 dropping resting orders off a      |
|          decoupled polyline; (2) E1 Hard Wall starved by obs==[] (40/40  |
|          DXY wks), wrong USD vs EUR wall tiers, 5/8 missing P9 mods,     |
|          stale post-filter reverify(), broken mechanics() & sd.valid();  |
|          (3) E2 ignores ZFP (72.2% unchanged, 0/18 bias flips) + 1.5x/3x |
|          pressure deadbands + clock-template vertices (6/24 in bars);    |
|          (4) E3 dead Law-14 (holds=lambda z:True), nested-ip bypass at   |
|          score>=7 & ZONE_DEPLETED, fail-open reach_ok(), STANDARD leak / |
|          0 GOD_TIER, GW stop/Fib overfits; (5) W0 live blockers: missing |
|          sealed V1 Pine path, read-only src/sidecar symlink, hardcoded   |
|          EDT sessions (-1h off right now in EST winter), E4 default-ON.  |
| FIX    : 7 edge-organized waves (W0->W5) + 21-gate runnable firewall     |
|          (scripts/plutus-v4-firewall.sh -> EXIT_CODE=0) + live Pinebox   |
|          Export-to-Backtest (R-50) + live Tuesday Plutus Dashboard:9450. |
+--------------------------------------------------------------------------+
```

### What Changed From `v1` (Locked Immutable) to `v1.1`
- **Mechanical Firewall Expanded:** `9` gates (`v1`) → **`21` live failing gates (`v1.1`)** catching every P0/P1 defect verified across our audit + GLM-5.4 `01`/`02`/`03` + 5 Hydrogen verification passes.
- **4 New W0 Live-Launch Blockers Promoted to P0:**
  1. `e1_v1.py:11-12` (`V1_SEALED_FILE_EXISTS`): points to nonexistent `../indicator/plutus-vision-v1.sealed.pine` (`FileNotFoundError` on any uncached ASOF harvest!) + hardcoded `:9741` without env override.
  2. `src/sidecar -> fable-v3-immutable/sidecar/` (`SIDECAR_READONLY_SYMLINK`): symlinked read-only, blocking live Tuesday sidecar writes & Protocol F handling.
  3. `plutus.py:563` (`PLUTUS_HARDCODED_EDT_SESSIONS`) + `e1_pine.py:135`: hardcodes EDT `'London Open': '06:00-09:00'` (**off by `-1h` right now in November EST winter!**) + DST-drifting `wk0 - 7*86400000`.
  4. `e1_pine.py:165` + `e3_trades.py:23` (`E4_DEFAULT_LOCKED`): E4 Rockets left default-ON (`show_e4=true`, `include_e4=True`), violating `D4` (`E4_LOCKED_PENDING_E3_MASTERY`).
- **16 Net-New Verified Code Bugs Integrated Into W1–W5:** E1 `obs==[]` Hard-Wall starvation, USD vs EUR option wall mismatch (`1.0/0.5/0.85` vs `1500M/850M`), `5/8` missing P9 modifiers, stale `reverify()`, broken `mechanics()` & `e1_sd.valid()`, partial 9h `forming()` D1 bar promotion; E2 `pressure_bias` deadbands, NY Cut Cage no-op ZFP lift, clock-template vertices (`6/24` in bars), `REACH_MM=False`, EURUSD Fri `16:00` truncation, `FLOW27` decoupled order-dropping; E3 nested-`ip` `score>=7` & `ZONE_DEPLETED` bypass (`e3_setups.py:530,533`), fail-open `reach_ok()`, dead `is False:` guard, `0` `GOD_TIER` definitions, `STANDARD` emission, `22` vs `22.5` midpoint conflict, orphaned failed-chain E4 Rockets, `sl_zones` comment-only dead output; E4 `(30,20,20)` vs canon `(50,30,20)`; Pine `line.style_dotted` across all 3 emitters + missing `placed[]` E1/LSZ label collision + clipped Info Table (`[:5]` zones / 1S+1L).
- **2 Critical Corrections Preventing Wasted Work / Regressions:**
  1. **Disproved `02` `M17`:** `e1_ip.py:78` DOES read live Fed H.10 rates (`side['h10']['rates']`) via `P.k_factor(...)` — keep & validate, do NOT rebuild from scratch.
  2. **W4A `D-143` Guardrail:** Do NOT blindly flip `SL_CLEAR_LQZ=True` (naive V1-rung mover lost Golden EURUSD `#6/#7/#8`) — replace `_stop()` with canon Two-Tier Shield SL (`shieldBleedRisk <= 1` Tier 1 / `>= 2` Tier 2, `<= 18p`) + wire E1 `sl_zones`.
  3. **Sealed V1 Hash Proven Equivalent (`D11`):** Our `baseline/.../plutus-vision-v1.pine` (`82da437a`) and Fable's `plutus-vision-v1.sealed.pine` (`0d20e831`) share **the exact same `723` code lines** (all `179` diffs are comments). Pin `e1_v1.py` cleanly to `82da437a`.
- **What To KEEP From Fable (Proven Strengths from `02 §9`):** Causal bar cut (`75/75` shock PASS), byte-identical cut-bar `leak_check` design (extend to V1 cache + sidecar + `--run` across all 3 pairs), daily-anchoring causal scaffold (`D-131`–`D-138`), `L-50` stop structure + Law-7 buffers (`10` sites), E3 entry/geometry core (`_entries`, Law-27 chains), Phase 10 cascade plumbing, `40` weeks of as-of sidecar inputs.

---

## §1 THE MEASURED START STATE (UNIFIED ACROSS ALL AUDITS)

Every row below is verified directly in `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/` (clean fork of `fable-v3-immutable/` `efc66e93`).

| Component | Source Anchors (`src/plutus_v4/`) | Status | Verified Ground Truth (Primary + GLM `01`/`02`/`03` + 5 Hydrogen Audits) |
|---|---|---|---|
| **Bar Core & Time** | `e1_data.py:13-117`, `plutus.py:563`, `e1_pine.py:135` | **AMBER (P0 DST)** | `75/75` `+500p` shock PASS, **but** `plutus.py:563` hardcodes EDT (`-1h` off in EST winter!), `e1_data.py:17-19` unsorted/undeduped bar concat, `e1_pine.py:135` DST-drifting `wk0 - 7d`. |
| **V1 Bridge & Sidecar** | `e1_v1.py:11-60`, `src/sidecar`, `e1_pillars.py` | **RED (2 P0s)** | `e1_v1.py:11` points to missing `../indicator/plutus-vision-v1.sealed.pine` (`FileNotFoundError`), `:12` hardcoded `:9741`, `:34-36` no bar-SHA cache validation; `src/sidecar` symlinked read-only into `fable-v3-immutable/` (Protocol F hardcoded `NO DATA`); `e1_pillars.py` has 2 live (`pivots`, `k_factor`) + 10 dead helpers. |
| **E1 9L6D ZFP & S/D** | `e1_ip.py:78-656`, `e1_sd.py:26-162` | **RED (P0)** | `62.9%` Soft Wall (`60/140` pinned at `30`), `1.4%` Hard Wall (`0/296` DXY zones because `obs==[]` on `40/40` DXY wks); USD `1.0/0.5/0.85` vs EUR `1500M/850M` wall tiers; `5/8` P9 mods missing; `:579` prints static `ZFP_RANGE[ztype]`; `reverify()` stale post-filter; `mechanics()` overwrites BoM, counts post-broken bounces, omits `4+ FORTRESS`; `forming()` 9h bar promoted to D1 swings; `e1_sd.valid()` drops active zones containing spot; `sl_zones` emitted as Pine comments only. |
| **E2 Macro Chain** | `e2_chain.py:19-998`, `plutus.py:74-95, 544-559` | **RED (P0)** | ZFP flip leaves `13/18` (`72.2%`) unchanged, **`0/18` bias flips**; 40-wk dir acc **`46.9%`**; `branch()` ignores ZFP `0..45` & `score>=8`; `pressure_bias()` hard `1.5x/3x` deadbands; NY Cut Cage comment claims `+20-30%` ZFP lift but never mutates `zfp`; clock-template vertices hit `6/24` GW / `5/22` Sep-14 inside 1H bars; `REACH_MM=False`; `PRWL`/`RS` never emitted; EURUSD Fri cuts off `16:00 UTC`; blind DXY overwrite discards EU/GU own chains; no 3-wk `W-2,W-1->W0` window; no GU `+0.75p` Front Shield. |
| **Layer-2 Daily Loop** | `plutus.py:127-131, 220-478` | **RED (P0)** | `REANCHOR=False` kills `:416-446`; `REANCHOR_DRAW=True` calls `_engines_at()` and **discards `R_i['setups']`**; `FLOW27=True` drops resting Monday orders off decoupled polyline; `:361,389` fails to cancel invalidated-chain E4 Rockets; `valid_to` drift (`:373`). |
| **E3 Initial Setups** | `e3_setups.py:9-947`, `e3_trades.py:23` | **RED (P0)** | 31 outside wks **`17.2%` WR (`-4.5R`)**; `:170 holds=lambda z:True` kills Law-14; `:530,533,382` fail to unwrap nested `a['ip']` (bypassing `score>=7` & `ZONE_DEPLETED`); `:836-837` `reach_ok()` fails OPEN; `:540-541` dead `is False:` guard; `:708` emits `STANDARD` with `0` `GOD_TIER`; `22` vs `22.5` Standard Wall conflict; invented 20-term `_confidence()`; `EU_INSIDE=False`/`SL_CLEAR_LQZ=False` (`50%` near-miss stop-outs); `MAX_SETUPS=11` evicts conf-95 trades; raw `build_setups()` emits banned `.Tue` clones. |
| **E4 Rockets** | `e4_rockets.py:1-69`, `e1_pine.py:165` | **RED (P0)** | Cleanly separated into `e4_rockets.py`, **but** left default-ON (`show_e4=true`, `include_e4=True`); GW `0.786-1.0/0.618` Fib hack (`12.5%` WR, `-6.3R`); hardcodes `(30,20,20)` instead of canon `(50,30,20)` and omits parent-BE cascade. |
| **Pine v6 & Visuals** | `e1_pine.py:18-320`, `e2_chain.py:973`, `e3_setups.py:895`, `plutus.py:666` | **AMBER (P1)** | Zero `#E85D04` Blacksmith Orange (draws yellow); `15` dashed/dotted emitter sites (`48` dotted lines + `52` dotted/dashed borders on GW); lazy `e1_pine <-> e2_chain` cycle + engines drawing; `163` GW objects with no Z0–Z5 pixel budget; missing `placed[]` label collision solver on E1/LSZ/Options; Info Table clips to `[:5]` zones & 1S+1L; execution layers (`show_ltf/ob/far/v1s`) default-OFF. |
| **Evaluation & Hooks** | `scripts/plutus-v4-firewall.sh`, `.githooks/` | **PARTIAL** | `tplist.py` quarantined (banned `+21.02pp` post-expiry launderer); 21-gate firewall live (`EXIT_CODE=1`); `.githooks/review_commit_hydrogen_high.py` does not yet execute `plutus-v4-firewall.sh` or `+500p` shock tests. |

---

## §2 ★ THE TARGET V4 ARCHITECTURE & CAUSAL TOPOLOGY

```
+--------------------------------------------------------------------------+
|                    PLUTUS VISION V4 — CLEAN DAG PIPELINE                 |
+--------------------------------------------------------------------------+
|  [DATA & TIME PLANE — W0]                                                |
|  TV Bar Store (sorted/deduped, TZ=America/New_York DST-aware)            |
|  + Writable src/sidecar/ (Protocols A/D/E/G + H.10 + F bridge)           |
|  + Sealed V1 Pine (baseline 82da437a, bar-SHA cached, PLUTUS_PINE_STATION|
|          |                                                               |
|          v  strict causal cut: bar.close_ms <= anchor_ms (75/75 shock 0B)|
|  [ENGINE 1 — INSTITUTIONAL PRESSURE & S/D MATRIX — W1]                   |
|  e1_v1 (V1 LQZ/OB) + e1_sd (active-spot valid, nested TF refine)         |
|  + e1_ip (EUR 1500M/850M walls, all 8 P9 mods, real obs/confluent,       |
|           pre-filter reverify, fixed mechanics+4+ FORTRESS, dynamic      |
|           zfp_num + battle depletion, structured sl_zones output)        |
|          |                                                               |
|          v  ZoneMatrix (continuous zfp_num + dynamic band + sl_zones)    |
|  [ENGINE 2 — MACRO SHAPE CHAIN & PARALLEL COMPASS — W2]                  |
|  e2_chain (ZFP-causal branch/bias, deadband-free pressure, NY Cut ZFP    |
|            lift, bar-anchored vertices >=90% in 1H bars, 3-wk rolling    |
|            W-2/W-1->W0, full Fri close, no Pine emission inside engine)  |
|  --> Parallel Fan-Out: DXY Compass -> [EURUSD || GBPUSD (+0.75p shield)] |
|          |                                                               |
|          v  Unified Chain State (shared by visual line AND orders)       |
|  [LAYER-2 DAILY LONDON-OPEN UNIFIED RECOMPUTE — W3]                      |
|  plutus.py (REANCHOR=True unified; NO REANCHOR_DRAW split-brain;         |
|             keep FILLED live trades, cancel invalidated PENDING + E4     |
|             rockets; bar-verified FLOW27; strict valid_to windows)       |
|          |                                                               |
|          +----------------------------+                                  |
|          v (ALWAYS FIRST — W4A)       v (LOCKED OFF UNTIL W4A PASS — W4B)|
|  [ENGINE 3 — INITIAL SETUPS]    [ENGINE 4 — ROCKETS (e4_rockets.py)]     |
|  e3_setups.py (0 E4 imports,    show_e4=false default; canon 1.382-1.786 |
|   real Law-14 virgin piercing,  displacement trip-wires, 50/30/20 size,  |
|   unwrapped nested a['ip'],     parent-BE cascade on R1 trigger)         |
|   fail-closed reach_ok,                                                  |
|   Two-Tier Shield SL + sl_zones,                                         |
|   GOD_TIER + HIGH ONLY, 0 STD)                                           |
|          |                            |                                  |
|          +-------------+--------------+                                  |
|                        v                                                 |
|  [PURE COMPOSITION LAYER — W5]                                           |
|  e1_pine.py (0 cycles; #E85D04 2px E2 polyline; 0 dashed/dotted lines;   |
|              Z0-Z5 lanes + placed[] label solver; full 6-zone/N-trade    |
|              Info Table) -> Live Pinebox (target="session") Export to    |
|              Backtest (R-50) -> Plutus Dashboard (:9450) Tuesday Live    |
+--------------------------------------------------------------------------+
```

---

## §3 THE THREE INDEPENDENT MECHANICAL PROOFS (VERIFIED `2026-11-29 03:55`)

1. **Proof 1 — Live 21-Violation Mechanical Firewall Run:**
   `bash /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/scripts/plutus-v4-firewall.sh` -> **`EXIT_CODE=1`** catching all **`21` active violations**:
   `DAILY_REANCHOR_SPLIT_BRAIN`, `LAW14_VIRGIN_TRUNCATION_ACTIVE`, `ZFP_HARDCODED_RANGE_LIE`, `E3_GOLDEN_WEEK_STOP_OVERFIT`, `E4_GOLDEN_WEEK_FIB_OVERFIT`, `PINE_MISSING_BLACKSMITH_ORANGE`, `PINE_DASHED_OR_DOTTED_VIOLATION`, `E1_WALL_CURRENCY_MISMATCH`, `E3_REACH_OK_FAIL_OPEN`, `E3_R07_STANDARD_LEAK`, `E3_DEAD_CHAINED_GUARD`, `PLUTUS_HARDCODED_EDT_SESSIONS`, `E4_SIZE_CANON_MISMATCH`, `V1_SEALED_FILE_EXISTS`, `E4_DEFAULT_LOCKED`, `E1_ZFP_MIDPOINT_PARITY`, `E3_NESTED_IP_UNWRAP_BYPASS`, `SIDECAR_READONLY_SYMLINK`, `E3_GOD_TIER_MISSING`, `ZFP_BUCKET_COLLAPSED` (`62.9%` Soft / `1.4%` Hard / `60/140` pinned at `30`), `E2_ZFP_UNCONSUMED` (`13/18 = 72.2%` unchanged, `0/18` bias flips).
2. **Proof 2 — Direct Source Verification of All Net-New GLM `01`/`02`/`03` Defects:**
   5 Hydrogen subagents verified every claimed `file:line` directly in `src/plutus_v4/` and discarded stale/false claims (`tools/git-hooks/pre-commit` absent, `PWL` IS emitted at `e2_chain.py:430`, `BS_SESSIONS=3` uses upper bound, `M17` H.10 `k_factor` IS live at `e1_ip.py:78`, `e3_setups.py:895` does NOT import `e1_pine`).
3. **Proof 3 — Independent Outside-Week Backtest Decomposition (`31` Outside Weeks + `40`-Week E2):**
   - E3 Primary (31 outside wks): **`17.2%` WR (`-4.5R`)**; E4 Rockets: **`12.5%` WR (`-6.3R`)**; near-miss stop-outs: **`50%` (`9/18`)**; E2 40-wk direction accuracy: **`46.9%` (`134/286`)**; `tplist.py` post-expiry inflation: **`+21.02 pp`** (`50.91% -> 71.93%`).

---

## §4 ★ THE MECHANICAL PREDICATES (21+ FAIL-LOUD GATES, ZERO PROSE FIXES)

Every wave clears a concrete slice of `scripts/plutus-v4-firewall.sh` plus strict runtime/causality assertions:

- **P0-W0 (`V1_SEALED_FILE_EXISTS` · `SIDECAR_READONLY_SYMLINK` · `PLUTUS_HARDCODED_EDT_SESSIONS` · `E4_DEFAULT_LOCKED` · `IMMUTABLE_FABLE_LOCK` · `BACKTEST_NO_TPLIST` · `E3_E4_MODULE_FIREWALL`):**
  Valid iff `e1_v1.py` resolves `baseline/.../plutus-vision-v1.pine` (`82da437a`) + `PLUTUS_PINE_STATION` env + bar-SHA cache validation; `src/sidecar/` is an independent writable fork; `plutus.py` computes UTC session windows dynamically via `ZoneInfo("America/New_York")`; `show_e4=false` & `include_e4=False` default; strict window-bounded E3-vs-E4 evaluator replaces `tplist.py`; `.githooks/` invokes `scripts/plutus-v4-firewall.sh` without `| tail` exit masking.
- **P1-W1 (`ZFP_HARDCODED_RANGE_LIE` · `ZFP_BUCKET_COLLAPSED` · `E1_WALL_CURRENCY_MISMATCH` · `E1_ZFP_MIDPOINT_PARITY`):**
  Valid iff `Hard Wall >= 5%`, `Soft Wall <= 50%`, `obs` & `confluent` populate cleanly across DXY/EU/GU (`>0` Hard Walls on DXY), EUR `1500M`/`850M` option tiers, all `8/8` P9 modifiers active, `reverify()` executes before `final` score filtering & recomputes `degree`/`zfp`, `mechanics()` preserves `BoM`, stops counting post-broken bounces, and emits `4+ FORTRESS`, `forming()` 9h partial D1 bar is excluded from D1 swings/LSZs, `e1_sd.valid()` preserves active zones containing spot + nested TF refinement, `sl_zones` returned structurally, and ZFP displays real dynamic `zfp_num` (+ derived band per `L-35`, never static `ZFP_RANGE[ztype]`).
- **P2-W2 (`E2_ZFP_UNCONSUMED` · `NO_LAZY_PINE_CYCLE`):**
  Valid iff ZFP flip (`100 - zfp`) alters `>= 65%` of charts and flips `>= 1` macro bias; `branch()` uses ZFP `0..45` + `score >= 8` on Hard Walls; `pressure_bias()` removes `1.5x`/`3x` deadbands; NY Cut Cage applies real `+20-30%` ZFP lift; `measured_move()` removes `0.25*U` round-snap & enables `REACH_MM`; vertices anchor to real bar structure (`>= 90%` inside 1H bars vs `6/24` clock slots); `cphase` tracks real ZFP delta; EURUSD Friday extends to `17:00 NY`; 3-wk `W-2,W-1->W0` rolling context active; parallel `DXY -> [EU || GU (+0.75p Front Shield)]` preserves pair divergence; 40-wk outside E2 dir acc `>= 65%`; zero Pine emission inside `e2_chain.py`.
- **P3-W3 (`DAILY_REANCHOR_SPLIT_BRAIN`):**
  Valid iff `REANCHOR=True` unified (zero `REANCHOR=False`, zero `REANCHOR_DRAW=True`); Tue–Fri London open rebuilds E1+E2+E3 synchronously; already-FILLED live trades are never cancelled; invalidated PENDING orders **and** invalidated-chain E4 Rockets (`plutus.py:361,389`) are cleanly cancelled; `FLOW27` uses bar-verified opposite fills instead of decoupled polyline interpolation; `valid_to` windows never drift; outside-week Daily Net R strictly beats Weekly Net R (`2026-04-20` recovers above `-0.2R`).
- **P4-W4A (`LAW14_VIRGIN_TRUNCATION_ACTIVE` · `E3_GOLDEN_WEEK_STOP_OVERFIT` · `E3_REACH_OK_FAIL_OPEN` · `E3_R07_STANDARD_LEAK` · `E3_DEAD_CHAINED_GUARD` · `E3_NESTED_IP_UNWRAP_BYPASS` · `E3_GOD_TIER_MISSING`):**
  Valid iff real Law-14 pierces standalone virgin MoMs; nested `a['ip']` unwrapped uniformly at `:382`, `:524-536`, and `:688`; `reach_ok()` fails CLOSED (`False` on `<2` path); dead `is False:` guard fixed; canon 7-term `_confidence()` + `GOD_TIER` & `HIGH` ONLY (`0` `STANDARD`); Two-Tier Shield SL (`shieldBleedRisk <= 1` Tier 1 / `>= 2` Tier 2, `<= 18p`) + E1 `sl_zones` wired into `_stop()` (NOT naive `D-143` `SL_CLEAR_LQZ=True`!); zero `.Tue` raw clones; near-miss stop-outs `< 25%`; **31-wk outside E3 Primary Net R > 0 (`WR >= 45%`, avg R `>= 3.5R`)**.
- **P5-W4B (`E4_GOLDEN_WEEK_FIB_OVERFIT` · `E4_SIZE_CANON_MISMATCH` · `E4_DEFAULT_LOCKED`):**
  Unlocked ONLY after W4A green. Valid iff `0.786-1.0/0.618` GW hack replaced by canon `1.382-1.786` displacement trip-wires + `(50, 30, 20)` sizing + parent-BE cascade on R1 trigger; 31-wk outside E4 Rockets Net R > 0; `include_e4=False` leaves E3 byte-identical.
- **P6-W5 (`PINE_MISSING_BLACKSMITH_ORANGE` · `PINE_DASHED_OR_DOTTED_VIOLATION` + Live Visual Pixels Gate):**
  Valid iff `bash scripts/plutus-v4-firewall.sh` exits **`0`** (`0/21` violations); pure `e1_pine.py` emits `#E85D04` 2px polyline, `0` dashed/dotted lines across all emitters, Z0–Z5 lanes + `placed[]` label collision on E1/LSZ/Options, full 6-zone/N-trade Info Table; **live `pinebox_plugin(target="session")`** compiles, renders, exports via `Export to Backtest`, replays visibly on BACKTEST with PNG pixel verification (`GEMINI.md` Visual-Pixels-Before-Claims Law), and streams cleanly into **Plutus Dashboard (`:9450`)** for Tuesday live market testing.

---

## §5 THE WAVE PLAN (7 EDGE-ORGANIZED WAVES — ZERO FILE-ONLY WAVES)

| Wave | Wired Causal EDGE Delivered | Firewall Gates Cleared (`21 -> 0`) | Target Window |
|---|---|---|---|
| **W0 · Quarantine, Live Plumbing & Honest Bench** | Fix `e1_v1.py` (`82da437a` + env + bar-SHA), fork writable `src/sidecar/`, fix EST/DST sessions (`plutus.py:563`, `e1_pine.py:135`), sort/dedup bar loader, lock E4 default-OFF, replace `tplist.py` with strict bounded E3-vs-E4 evaluator, wire `.githooks/` firewall, commit clean W0 baseline. | `V1_SEALED_FILE_EXISTS`, `SIDECAR_READONLY_SYMLINK`, `PLUTUS_HARDCODED_EDT_SESSIONS`, `E4_DEFAULT_LOCKED` (`21 -> 17`) | Day 1 AM (2h) |
| **W1 · E1 Institutional Pressure & S/D Physics** | Fix DXY `obs`/Hard Wall starvation, EUR `1500M/850M` tiers, all `8/8` P9 modifiers, dynamic `zfp_num` + battle depletion (`SWEEP != BROKEN`, `4+ FORTRESS`), pre-filter `reverify()`, `mechanics()` BoM preservation, exclude 9h `forming()` D1 bar, `e1_sd.valid()` active-spot & nested TF refinement, structured `sl_zones`, remove 10 dead `e1_pillars.py` helpers. | `ZFP_HARDCODED_RANGE_LIE`, `ZFP_BUCKET_COLLAPSED`, `E1_WALL_CURRENCY_MISMATCH`, `E1_ZFP_MIDPOINT_PARITY` (`17 -> 13`) | Day 1 Mid (3h) |
| **W2 · E2 Causal Chain, Bar Anchoring & Parallel Compass** | Wire E1 ZFP + NY Cut Cage `+20-30%` lift + deadband-free `pressure_bias` + `score>=8` Hard Walls into `e2_chain.build()`; replace clock-template vertices with real bar-anchored swings (`>=90%` inside 1H bars) + full Fri close + `REACH_MM`; add 3-wk `W-2,W-1->W0` context; replace blind DXY overwrite with parallel `DXY -> [EU || GU (+0.75p shield)]`; strip Pine emission from `e2_chain.py`. | `E2_ZFP_UNCONSUMED` (`13 -> 12`) + 40-wk E2 Dir `>= 65%` | Day 1 PM (4h) |
| **W3 · Unified Layer-2 Daily London-Open Recompute** | Delete `REANCHOR=False` / `REANCHOR_DRAW=True` split-brain; unify Tue–Fri London-open `_engines_at()` across E1+E2+E3+E4; preserve FILLED live trades while cancelling invalidated PENDING orders AND invalidated-chain E4 Rockets; tie `FLOW27` to bar-verified fills; fix `valid_to` drift; harvest missing per-day ASOF caches via `:9741`. | `DAILY_REANCHOR_SPLIT_BRAIN` (`12 -> 11`) + Outside Daily Net R > Weekly Net R | Day 2 AM (3h) |
| **W4A · E3 Mastery Edge (E4 Locked)** | Delete `holds=lambda z:True` -> real Law-14 virgin MoM piercing; unwrap nested `a['ip']` at `:382,:524-536,:688`; fail-closed `reach_ok()`; fix dead `is False:` guard; canon 7-term `_confidence()` + `GOD_TIER`/`HIGH` ONLY (`0` `STANDARD`); Two-Tier Shield SL (`shieldBleedRisk <=18p`) + wire E1 `sl_zones` (never naive `D-143`); kill raw `.Tue` clones; strip Pine emission from `e3_setups.py`. | `LAW14_VIRGIN_TRUNCATION_ACTIVE`, `E3_GOLDEN_WEEK_STOP_OVERFIT`, `E3_REACH_OK_FAIL_OPEN`, `E3_R07_STANDARD_LEAK`, `E3_DEAD_CHAINED_GUARD`, `E3_NESTED_IP_UNWRAP_BYPASS`, `E3_GOD_TIER_MISSING` (`11 -> 4`) + 31-wk E3 Primary Net R > 0 | Day 2 Mid (4h) |
| **W4B · E4 Rockets Unlock Edge** | Unlocked ONLY after W4A green: replace `0.786-1.0/0.618` GW Fib hack with canon `1.382-1.786` displacement trip-wires, canon `(50, 30, 20)` sizing, and parent-BE cascade on R1 trigger. | `E4_GOLDEN_WEEK_FIB_OVERFIT`, `E4_SIZE_CANON_MISMATCH` (`4 -> 2`) + 31-wk E4 Net R > 0 | Day 2 PM (2h) |
| **W5 · Pure Pine Composition, Live Pinebox & Tuesday Dashboard** | Consolidate all Pine drawing into `e1_pine.py`: `#E85D04` 2px E2 polyline, `0` dashed/dotted lines across all emitters, Z0–Z5 lanes + `placed[]` label collision on E1/LSZ/Options, full 6-zone/N-trade Info Table, live `show_e3`/`show_e4`; verify `firewall == 0` -> live `pinebox_plugin(target="session")` `Export to Backtest` + visually inspected PNGs -> Tuesday live Plutus Dashboard (`:9450`) tracking. | `PINE_MISSING_BLACKSMITH_ORANGE`, `PINE_DASHED_OR_DOTTED_VIOLATION` (**`2 -> 0`, `EXIT_CODE=0`**) + Live Visual Pixel Sign-Off | Day 2 Eve -> Tue Live |

---

## §6 THE 21-GATE MECHANICAL FIREWALL (LIVE ON DISK)

Command: `bash /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/scripts/plutus-v4-firewall.sh`
- **Current Verified Baseline (`2026-11-29 03:55`):** `EXIT_CODE=1` — **`21` FAIL / `5` PASS** (`IMMUTABLE_FABLE_LOCK`, `BACKTEST_NO_TPLIST`, `E3_E4_MODULE_FIREWALL`, `NO_PINE_CYCLE`, `E1_REVERIFY_SYNCED` — tighten `E1_REVERIFY_SYNCED` pattern in W1 to match exact `reverify(` call order).
- **W0 Upgrade:** Wire `scripts/plutus-v4-firewall.sh` + multi-pair `+500p` shock test directly into `.githooks/review_commit_hydrogen_high.py` (never piping through `| tail`).

---

## §7 EXECUTION CONTRACT & VISUAL VERIFICATION LAW

1. **One Wave Edge Per Dispatch:** Primary or Hydrogen (`flash`) worker owns one causal edge; subagent returns never close a wave until the primary runs the firewall, shock test, 32-wk separated E3/E4 scorecard, and live GUI verification.
2. **Hard Visual-Pixels-Before-Claims Law (`~/.gemini/config/GEMINI.md`):** Zero claims from HTTP `200`, API JSON, or `bodyLen` alone. For Pinebox (`W5`), exclusively use `pinebox_plugin(target="session")` (never headless shadow viewports), click `Export to Backtest`, replay live on the BACKTEST tab, inspect actual rendered PNG pixels with `read_file`, and fix every visible defect before completion.
3. **3-Strike Escalation:** Strike 1 -> exact failing token + `file:line`; Strike 2 -> fresh worker + tighter unit test; Strike 3 -> primary engineer takes over directly.
4. **Commit Discipline:** Every wave seals through `.githooks/review_commit_hydrogen_high.py` + `COMMIT_BRIEF.md` (never `--no-verify`).

---

## §8 POSITIVE + NEGATIVE VERIFICATION MATRIX

- **W0:** Positive: uncached ASOF week harvests via `82da437a` without `FileNotFoundError`; EST Nov-2026 London Open = `07:00 UTC` (not `06:00`); writable `src/sidecar/` writes test output. Negative: `+500p` future-bar shock -> `0`-byte diff across all 3 pairs; post-expiry TP at `valid_to + 15m` -> scored `EXPIRED`, never `TP`.
- **W1:** Positive: `Hard Wall >= 5%`, `Soft Wall <= 50%`, DXY `Hard Walls > 0`, 2 battle touches monotonically raise ZFP, `4+` touches -> `FORTRESS`, `sl_zones` populated. Negative: reclaiming `SWEEP` wick does NOT mark `BROKEN`; 9h `forming()` D1 bar produces `0` D1 swings; spot inside active S/D zone does NOT drop zone.
- **W2:** Positive: ZFP inversion (`100-zfp`) shifts `>= 65%` charts & `>= 1` bias; `>= 90%` vertices inside 1H bars; 40-wk E2 Dir `>= 65%`. Negative: inverting DXY with bullish EU structure intact does NOT blindly overwrite EU; balanced candles do NOT return `None` from `1.5x`/`3x` deadbands.
- **W3:** Positive: Tue–Fri London open updates E2 polyline AND E3 orders synchronously; outside Daily Net R > Weekly Net R. Negative: live FILLED Monday trade is NEVER cancelled; invalidated-chain E4 Rockets ARE cancelled; `FLOW27` never drops orders on an unfilled synthetic polyline hit.
- **W4A:** Positive: standalone virgin 1H MoM pierced by Law-14; nested `a['ip']` with `score=5` or `reactions=3` rejected; `GOD_TIER` + `HIGH` emitted; 31-wk outside E3 Primary Net R > 0 (`WR >= 45%`, near-miss `< 25%`). Negative: strong BoM / `<30%` IP wall caps TP; `reach_ok()` with `<2` path returns `False`; `0` `STANDARD` setups; `0` `.Tue` raw clones.
- **W4B:** Positive: canon `1.382-1.786` displacement rockets with `(50,30,20)` sizing + parent-BE cascade -> 31-wk outside Net R > 0. Negative: `include_e4=False` produces byte-identical E3 output; non-displacement chop emits `0` rockets.
- **W5:** Positive: `firewall == 0` (`EXIT_CODE=0`); live Pinebox `Export to Backtest` replays visibly with `#E85D04` polyline, `0` dashed/dotted lines, non-colliding labels, full Info Table -> live Plutus Dashboard (`:9450`) telemetry Tuesday. Negative: shadow viewport / HTTP-200-only claim -> HARD REJECT.

---

## §9 THE SCOPE (VERBATIM — NO SHRINK)

Same binding operator mandate as locked `v1 §9` (`transcript_full.jsonl` steps `5570`, `5624`): deliver **Plutus Vision V4** inside `src/plutus_v4/` (keeping `fable-v3-immutable/` read-only), fixing **Engine 1** (`ZFP` + `obs` + EUR walls + `reverify` + `mechanics`), **Engine 2** (ZFP-causal macro chain + bar-anchored vertices + parallel `DXY -> [EU || GU]` compass), **Daily Recompute** (unified Layer-2 Tue–Fri London open), **Engine 3** (`Law-14` virgin MoM piercing + Two-Tier Shield SL + `GOD_TIER`/`HIGH` only, zero `STANDARD`), and **Engine 4** (locked default-OFF until Engine 3 mastery, then canon `1.382-1.786` rockets), policed by the 21-gate **Firewall** (`scripts/plutus-v4-firewall.sh`), verified live on **Pinebox** (`Export to Backtest`), and streaming live Tuesday into **Plutus Dashboard** (`:9450`) toward end-of-week cash-flow production. Zero scope shrink.

## Success Criteria

Every criterion below binds directly to an executable runtime process, HTTP daemon, CLI exit code, or live GUI surface (zero library-only pass claims):

- **SC-01 (Firewall CLI Process Gate):** Executing `bash /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/scripts/plutus-v4-firewall.sh` against **Plutus Vision V4** (`src/plutus_v4/`) exits **`0`** (`0/21` violations) with `IMMUTABLE_FABLE_LOCK`, `BACKTEST_NO_TPLIST`, `E3_E4_MODULE_FIREWALL`, `V1_SEALED_FILE_FOUND`, `SIDECAR_WRITABLE_FORK`, `PLUTUS_DST_AWARE_SESSIONS`, `E4_DEFAULT_OFF`, and `.githooks/review_commit_hydrogen_high.py` executing the **Firewall** cleanly on commit.
- **SC-02 (Engine 1 ZFP & Sidecar Live CLI + Pine Station `:9741`):** Running `python3 src/plutus_v4/plutus.py <monday> <pair>` against the live `http://127.0.0.1:9741/model` Pine Station daemon (`82da437a` V1 baseline) produces **Engine 1** `ZoneMatrix` output across the 18-chart corpus with `Hard Wall >= 5.0%`, `Soft Wall <= 50.0%`, DXY `Hard Walls > 0`, EUR `1500M/850M` tiers, `8/8` Pillar-9 modifiers, `reverify()` synced pre-filter, `4+ FORTRESS` in `mechanics()`, active-spot `e1_sd.valid()`, and honest dynamic **ZFP** (`zfp_num` + derived band, zero static `ZFP_RANGE[ztype]`).
- **SC-03 (Engine 2 Causality & Parallel Compass Live CLI):** Running `e2_chain.build()` + `plutus.py` across the 18-chart ZFP-flip ablation shifts `>= 65%` of charts with `>= 1` macro bias flip, anchors `>= 90%` of path vertices inside 1H bars, raises 40-week outside **Engine 2** direction accuracy from `46.9%` to `>= 65.0%`, preserves parallel `DXY -> [EURUSD || GBPUSD (+0.75p shield)]` divergence, and passes `+500p` future-bar shock tests with `0`-byte output diff across all 3 pairs.
- **SC-04 (Daily Recompute Unified CLI Process):** Running `python3 src/plutus_v4/plutus.py --daily` executes unified Tue–Fri London-open **Daily Recompute** across **Engine 1**, **Engine 2**, **Engine 3**, and **Engine 4** (zero `REANCHOR=False` / `REANCHOR_DRAW=True` split-brain), never cancels already-FILLED live orders, cancels invalidated PENDING orders and invalidated-chain **Engine 4** rockets, uses bar-verified `FLOW27`, and strictly beats `--weekly` Net R across outside weeks (`2026-04-20` improves above `-0.2R`).
- **SC-05 (Engine 3 Law-14 Mastery via Strict Bounded Evaluator):** Running the strict window-bounded evaluator (zero `tplist.py` post-expiry fills) on **Engine 3** alone (`include_e4=False`) proves **Law-14** pierces standalone virgin MoMs, unwraps nested `a['ip']` at `:382/:524-536/:688`, fails closed on `reach_ok()`, emits `GOD_TIER` + `HIGH` ONLY (`0` `STANDARD`), applies Two-Tier Shield SL + E1 `sl_zones` (`< 25%` near-miss stop-outs), and achieves positive 31-outside-week Net R (`> 0.0R`, `WR >= 45%`, avg R `>= 3.5R`).
- **SC-06 (Engine 4 Rockets Unlocked Post-E3 Mastery):** Only after SC-05 passes, enabling **Engine 4** (`e4_rockets.py`, canon `1.382-1.786` displacement trip-wires + `(50, 30, 20)` sizing + parent-BE cascade) achieves positive 31-outside-week Rocket Net R (`> 0.0R`), while `show_e4=false` leaves **Engine 3** byte-identical.
- **SC-07 (Live Pinebox `Export to Backtest` + Live Plutus Dashboard `:9450` Visual Proof):** Loading the generated **Plutus Vision V4** Pine v6 script (`#E85D04` 2px polyline, `0` dashed/dotted lines, Z0–Z5 non-colliding labels, full 6-zone/N-trade Info Table) directly inside the live **Pinebox** sidebar (`pinebox_plugin(target="session")`), clicking `Export to Backtest`, replaying visibly on BACKTEST with PNG pixel verification (`read_file` per `GEMINI.md`), and confirming live Tuesday market telemetry flows into the running **Plutus Dashboard** (`http://127.0.0.1:9450` / sidecar `:15979`) with zero console errors or blank charts.

---

## §10 OPEN DECISIONS & RULING DEFAULTS (ZERO STALLS)

| # | Decision / Conflict (`02` / `03` / `v1`) | Adopted Default Unless Operator Overrides | Wave |
|---|---|---|---|
| **R1 (D1)** | Liquidity engine: Sealed V1 (`82da437a`) + Python E1 (`R-61`/`L-01`) vs greenfield `unifiedLmv.ts` (`M01`) | **Keep Sealed V1 (`82da437a`) + Python E1 IP/S&D/Sweeps on top** (fastest Tuesday live ship; identical `723` code lines to Fable's `0d20e831`). | W0/W1 |
| **R2 (D9)** | Pre-Week anchor clock: Monday `02:00 NY` (`07:00 London`, `L-05`) vs Monday `09:00 London` (`A4`) | **Monday `02:00 NY` (`L-05`, dynamically TZ-converted for EST/EDT)** — exact London Open. | W0/W3 |
| **R3 (D10)** | Zone cap: `MAX_DRAWN = 6` (`e1_ip.py:12`) vs `g.length >= 3` + 1 winning zone per rung (`M37`) | **`MAX_DRAWN = 6`** (operator's explicit `L-15`/`e1_ip.py:12` anti-clutter limit), with `gap_scan()` respecting it instead of bypassing via `rank=99`. | W1 |
| **R4 (M03)** | Line grammar: Zero dashed/dotted lines everywhere (Matrix Vision Nov 26) vs `L-39` dotted B-levels | **Strictly zero dashed/dotted lines** (solid thin lines with transparency differentiating joined B-levels & conditional paths). | W5 |
| **R5 (M42)** | Weekly setup cap: `NO CAPS` (`E3C:1011`) vs `MAX_SETUPS=11` (`L-04`) vs `6–10` (`R-07`) | **`NO CAPS` on `GOD_TIER` + `HIGH` quality-filtered setups** (never evict a conf-95 setup; R-07 quality filter naturally bounds volume). | W4A |
| **R6 (L-35)** | ZFP display: Numeric `zfp_num` (Blueprint Gate 6) vs range (`L-35`) | **Compute continuous `zfp_num` internally for E2/E3 causality, display `zfp_num` + dynamically derived band** (e.g. `23% [15-30%]`, NEVER static `ZFP_RANGE[ztype]`). | W1 |
| **R7 (D2/D4)** | Daily order preservation & E4 Tuesday lock | **Never cancel already-FILLED live trades** on Tue–Fri re-anchor; cancel invalidated PENDING + invalidated E4 Rockets; keep `show_e4` **default OFF** until W4A proves E3 mastery + W4B proves E4 `Net R > 0`. | W3/W4B |
| **R8 (D1/F)** | Missing historical sidecar weeks (`52/92`) + Protocol F Cloudflare block | Historical missing weeks run **Active-Pillar Normalized Mode** with explicit `ARCHIVE_ABSENT` badge; live Tuesday `src/sidecar/` bridges Protocol F cleanly or tags honest `NO DATA` without crashing. | W0/W1 |

---

## §11 PINNED STARTING PACKAGE ON DISK (`2026-11-29 03:58`)

1. **Locked Immutable Blueprint v1 (`chmod a-w`):** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/reports/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.md`
2. **Active Blueprint v1.1 (This Document):** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/reports/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md`
3. **Immutable Fable V3 Reference (`chmod -R a-w`):** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/fable-v3-immutable/` (`efc66e93`)
4. **Working Fork (`src/plutus_v4/`):** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/`
5. **21-Gate Mechanical Firewall:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/scripts/plutus-v4-firewall.sh` (`EXIT_CODE=1`, `21` active gates)
6. **Multi-Audit Source Corpus:**
   - Primary + Hydrogen Audit: `/home/leviathan/JARVIS_WORKSPACE/Antigravity/reports/FABLE_V3_GRAPH_VS_MASTER_CONTEXT_AUDIT.md`
   - GLM-5.4 Full 3-Report Corpus: `/home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/PLUTUS_TAKEOVER/audit/{01_PERSONAL_AUDIT_FULL_REPORT.md,02_GRAPH_VS_GRAPH_FABLE_vs_MASTER_CONTEXT.md,03_GRAPH_VS_GRAPH_FABLE_vs_OMNIGRAPH.md}`
   - Live TencentDB Knowledge Graphs (all 4 visually verified with Louvain communities): `PLUTUS_MASTER_CONTEXT_GRAPH` (`wiki-i0w0o7n1`), `PLUTUS_ENGINE_3_MECHANICS_GRAPH` (`wiki-384iehkw`), `PLUTUS_FABLE_V3_GRAPH_VS_MASTER_AUDIT` (`wiki-j4eeglp4`), `PLUTUS_FABLE_V3_HANDOVER_CODEGRAPH` (`cg-o2vu2r0g`)

---

## §12 SELF-CHECK & HONEST RESIDUAL

- `[x]` `v1` restored to pre-GLM-audit state (`§0–§12`) and locked read-only (`chmod a-w`).
- `[x]` All `3,797` lines of GLM-5.4 `02` + `03` plus `01` (`495`L) cross-examined and verified line-by-line against `src/plutus_v4/`; stale/false claims explicitly discarded.
- `[x]` All `21` live firewall gates executed and verified failing (`EXIT_CODE=1`) against current `src/plutus_v4/`.
- **Residual (Still In-Flight):**
  1. **Kimi K3.1 Pro Secondary Audit** (`term_0bfae1df-3eea-4d83-86fb-4bf1267d6b1b`, `kimi-coding/k3.1-pro`): confirmed paused live at `03:58 AM` on `HTTP 429 5-hour usage limit` (`63.0%/1M` context, TODO Phase II `0/2` Forensic Audit, no output file written yet; timer `task-5822` set for `~06:54 AM` past the `~06:15 AM` reset to send `"continue"`). Do NOT block W0–W5 on Kimi; any net-new verified `file:line` findings from `KIMI_K31_PRO_FABLE_V3_FORENSIC_AUDIT.md` will be added directly as extra firewall gates.
  2. **Per-Day ASOF V1 Caches (`27` of `32` weeks):** W0/W3 will harvest missing per-day ASOF V1 caches via `:9741` once `e1_v1.py:11` is repointed to `82da437a`.
  3. **Uncommitted W0 Working Tree:** Ready to commit cleanly as the first action of Wave W0 after operator sign-off on `v1.1` & `R1–R8`.
