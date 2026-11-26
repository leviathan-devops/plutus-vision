# PLUTUS VISION v5.3 (MATRIX VISION) — MASTER BUILD SPECIFICATION (DPL1)

> **Class:** `product_browser` (live TradingView/Pinebox visual indicator + multi-week replay & backtest runtime)
> **PREFLIGHT VERIFIED:** Disk baseline measured live on `2026-11-26` against standalone repo `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision` (`HEAD = 2a21a9fb854f`, `147` tracked files, `core.hooksPath = .githooks`).
> **Governing Blueprints:**
> - `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (`450`L, `BLUEPRINT PASS` + `spec_audit 8/8 APPROVED`)
> - `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md` (`508`L, `BLUEPRINT PASS` + `spec_audit 8/8 APPROVED`)
> - `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md` (`465`L, `chmod 444`, SHA `431bef9368b9...` — immutable historical reference)
> **Immutable Pine Floor:** `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (`1,179`L, `chmod 444`, SHA `82da437af969...`)
> **TencentDB Context Graphs (Opt-In Working Memory):**
> - Parent Master Context Graph: `wiki-i0w0o7n1` (`29` nodes, `122+` edges, `status = ready`) + `project = "plutus-vision-mcg"` (`13` FTS5 KB cards) + CSA `plutus-vision-matrix`
> - Dedicated Engine 3 Mechanics Graph: `wiki-384iehkw` (`24` nodes, `83` edges, `status = ready`) + `project = "plutus-e3-mechanics"` (`8` FTS5 KB cards)
> **Authoritative Canon Sources:** Ars Umbris `MPSE` (`145` nodes, `266` edges, `0` diagnostics — read-only), `antigravity/plutus#micro/master-context-graph`
> **Tier:** North Star DPL1 Macro Build Spec (architecture, contracts, mathematical invariants, verification gates — NOT turn-by-turn tool scripts).

---

## §A. Context & Non-Negotiable Ground Truth

Plutus Vision v5.3 ("Matrix Vision") is a deterministic multi-engine TradingView Pine Script v6 indicator and off-chart synthesis pipeline (`m1/src/` + `e1-tool/src/` + `m1/cloud/`) that maps institutional liquidity, predicts a full trading week's price-action storyline before Monday London open across `DXY -> [EURUSD || GBPUSD]`, and emits high-probability, high-RRR (`>= 4.0`) initial trade setups rendered on TradingView / Pinebox charts.

Six months of prior iterations accumulated fragmented liquidity detectors, silent sign/unit bugs, conflated Engine 3 / Engine 4 responsibilities, and yellow/dashed visual clutter. Matrix Vision v5.3 locks nine non-negotiable operator rulings into an enforceable engineering contract:

1. **Blacksmith Orange Trajectory Polyline (`#E85D04`):** Engine 2 predicted price-action trajectories render as a `2px` solid Blacksmith Orange (`#E85D04`, RGB `232, 93, 4`) polyline across both historical realized weeks and the forward week. Zero yellow hex codes or dashed trajectories exist anywhere in the emitted Pine indicator.
2. **3-Week Rolling Structural Context Window (`W-2, W-1 -> W0`) & `+-30m` Candle Accuracy:** Before Monday London open, Engine 1 + Engine 2 map realized `W-2` and `W-1` zones and shape chains directly onto historical candles (~60% of forward context), then project `W0` with `+-1-3p` price accuracy, `+-30m` candle-bucket accuracy (`10:00 / 10:30 / 11:00` UTC), and `+-5m` precision on scheduled macro/option clocks and live 5m reaction locks.
3. **Single Unified Liquidity Engine (`m1/src/organs/unifiedLmv.ts`):** Collapses all six legacy liquidity engines (including deleting `e1ShowLsz` and eliminating the V1 `plutus-vision-v1.pine:1173` `_cf <= 2` dashed-midline bug) into ONE `1H -> 30m -> 15m` linear-algebra OHLC matrix encoding all three canon liquidity candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) rendered strictly as solid green rectangles.
4. **Strict Visual Line Grammar:** Zero dashed or dotted lines anywhere in the indicator. Solid rectangles for Unified LMV (green), Supply/Demand (teal/crimson), and institutional levels; solid **AMBER** horizontal lines exclusively for FX Option Strikes (`>= $850M`); solid **WHITE** horizontal lines exclusively for genuine data-backed reaction levels (~80-85% inside zones, ~15-20% labeled near S/D + LMV overlap, never floating randomly).
5. **Strictly `$0` Free Data Stack (`P10-P12`):** Zero paid market-data APIs. All futures, yield spreads, option/COT, and tick data come strictly from free sources: `@mathieuc/tradingview` (`Mathieu2301/TradingView-API`), `tvDatafeed` (`CME:6E1!`, `CME:6B1!`, `ICEUS:DX1!`, `TVC:US02Y`, `TVC:DE02Y`, `TVC:GB02Y`), free local MT5 `copy_ticks_range`, CFTC COT reports, and Federal Reserve H.10 XML.
6. **Parallel Fan-Out `DXY -> [EURUSD || GBPUSD]`:** `DXY` executes first to emit a coordinate-free `dxy-compass.json` (macro bias, active E2 chain, DXY Hard Walls, sweep clocks), which then fans out in parallel to two isolated major-pair workers: `EURUSD` (`S/D intersect LMV` overlap, `2p` Law-7 tolerance) and `GBPUSD` (67-80% Front Liquidity Shield front-run `+0.75p`, `3p` Law-7 tolerance, ~50% higher RRR).
7. **Two-Tier Shield Stop-Loss Law (`RRR >= 4.0`, 5-Factor `shieldBleedRisk`):**
   - **Tier 1 (Default Tight SL, `shieldBleedRisk <= 1`):** `3p` beyond the back edge of Entry Liquidity Zone #1 (`LQZ #1`).
   - **Tier 2 (Risk-Averse SL, `shieldBleedRisk >= 2`):** `1-2p` *inside* the front edge of the next deeper Liquidity Zone #2 (`LQZ #2`) nested inside the parent Supply/Demand zone — never behind `LQZ #2`'s back edge (which inflates SL to `20-30p` and destroys `RRR >= 4.0`).
   - Hard cap: `totalSL <= 18p` AND `RRR >= 4.0` across both tiers; if Tier 2 violates `RRR >= 4.0`, monotonically refine entry deeper or emit typed `RejectReason` (`RRR_BELOW_4`).
8. **Hard Engine 3 vs Engine 4 Firewall:** Engine 3 (`m1/src/e3/`) emits ONLY clean initial `BoM -> EoM` trade setups (`GOD_TIER` + `HIGH`, Fable boxes: teal TP `#089981 @ 22%`, crimson SL `#F23645 @ 22%`). Engine 4 (`m1/src/e4/`, Spiderwebs & Rockets) is hard-locked behind `E4_LOCKED_PENDING_E3_MASTERY` until both `R-46` and `R-50` pass mechanically.
9. **Immutable Preservation Boundaries:** Never modify `v1.0_LOCKED.md`, sealed `plutus-vision-v1.pine` (`82da437a`), historical `Shared_Workspace/{PLUTUS,PLUTUS_VISION}`, `SHIP_PACKAGES/`, `plutus-browser/` (`R-39`), or read-only Ars Umbris graphs.

---

## §1. Problem Statement & System Mission

### 1.1 Concrete Failures in the Starting Codebase Seed
The clean seed imported into `plutus-vision` (`2a21a9fb854f`) compiles structurally but fails as a live trading indicator because of eight confirmed runtime defects plus one baseline path mismatch:
- Inverted order-block polarity (`obcv.ts:77`) flips supply and demand direction.
- Hardcoded `'demand'` side and conflation of `reactionExtreme` vs `defendedEdge` (`lmv.ts:65,80,93`) corrupt liquidity geometry and trigger premature wick stop-outs.
- `SWEEP` classified as `BROKEN` (`candlePressure.ts:75`, `pressure.ts:24`) destroys valid reversal zones immediately before entry.
- Cluster gate, continuation ZFP, and `0.25 * unit` truncation bugs (`assemble.ts:116,165,237`) suppress valid zone ladders.
- ZFP-midpoint deadbands (`e2/classify.ts`) emit `UNCLASSIFIED` on valid benchmark weeks (e.g., `2026-11-09`).
- Missing 4H OB/LMV exemption and deleted `GOD_TIER` classification (`e3/setup.ts:132,242`) kill highest-expectancy setups.
- Hardcoded `0.01` JPY pip scale instead of `card.pip` (`0.0001` on EURUSD/GBPUSD) in `e3/index.ts:54,66,82` produces 100x wrong SL/TP distances.
- Global `'e1'` Durable Object key (`m1/cloud/worker.ts:141`) causes cross-pair/cross-week state collisions across `DXY`, `EURUSD`, and `GBPUSD`.
- Stale V1 baseline path in `compose.ts:20` must point to `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (SHA-verified at load time).

### 1.2 Mission Statement
Deliver a single, mechanically verified Plutus Vision v5.3 pipeline that ingests `$0` market data, builds a unified E1 zone + liquidity matrix over a 3-week rolling window (`W-2, W-1 -> W0`), classifies and projects the E2 Blacksmith Orange (`#E85D04`) trajectory polyline via `DXY -> [EURUSD || GBPUSD]` parallel fan-out, synthesizes E3 initial `BoM -> EoM` Fable setups obeying the Two-Tier Shield SL Law (`RRR >= 4.0`), composes a zero-dashed-line TradingView Pine Script v6 indicator grafted cleanly atop the immutable V1 LuxAlgo floor, and proves visual + backtest mastery inside Pinebox before unlocking Cloudflare 24/7 deployment (Phase 2).

---

## §2. End-to-End Architecture

### 2.1 Six-Stage Deterministic Pipeline
Every weekly run (and live 5m intraday refresh) executes six strictly typed, unidirectional stages with zero backward imports:

| Stage | Module Ownership | Input Contract | Output Artifact | Hard Invariant |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 0: `$0` Data Ingest** | `m1/src/sources/*`, `m1/src/p1..p7*`, `m1/src/p10..p12*` | Free TV API (`6E1!/6B1!/DX1!`, `US02Y/DE02Y/GB02Y`), MT5 ticks, CFTC COT, Fed H.10 | `BarsWindow` (`W-2, W-1, W0` across `1D/4H/1H/30m/15m/5m`) + `MacroLedger` | `$0` paid APIs; explicit `UNVERIFIABLE` gap markers on missing feeds (never fabricates bars) |
| **Stage 1: DXY Compass** | `m1/src/run.ts` (compass pass), `m1/src/organs/*`, `m1/src/e2/*` | `DXY` 3-week OHLC + macro calendar | `dxy-compass.json` (coordinate-free bias, E2 chain, Hard Walls, sweep clocks) | Executes strictly BEFORE `EURUSD` and `GBPUSD` (`D9` DAG order) |
| **Stage 2: E1 Dual-Side Zone Matrix** | `m1/src/organs/{obcv,unifiedLmv,freshness,candlePressure,pressure,reconcile}.ts`, `m1/src/assemble.ts` | Pair OHLC + `dxy-compass.json` | `ZoneMatrix` (`S/D` + `UnifiedLMV` `X x 8` matrix + Option Strikes + White Reaction Levels) | `UnifiedLMV` covers all 3 shapes across `1H->30m->15m`; `SWEEP != BROKEN`; `reactionExtreme != defendedEdge` |
| **Stage 3: E2 Shape Chain & Trajectory** | `m1/src/e2/{events,classify,chain,index}.ts` | `ZoneMatrix` + `W-2, W-1` realized candles + `dxy-compass.json` | `E2TrajectoryCard` (`W-2, W-1` realized + `W0` predicted polyline waypoints) | Every waypoint anchored to verified E1 zones; `+-30m` candle / `+-5m` scheduled clock precision |
| **Stage 4: E3 Initial Setup Synthesis** | `m1/src/e3/{zones,setup,bridge,index}.ts` | `ZoneMatrix` + `E2TrajectoryCard` + `dxy-compass.json` | `E3SetupSet` (`GOD_TIER` + `HIGH` Fable boxes; typed `RejectReason` ledger) | Entry strictly OB or UnifiedLMV (`+0.75p`); Two-Tier Shield SL (`<=18p`); Law-14 single TP (`-1.75p`, `<=+2` TF); `RRR >= 4.0`; zero E4 imports |
| **Stage 5: Pine v6 Composition & Render** | `m1/src/compose.ts`, `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` | Immutable V1 Pine floor + `ZoneMatrix` + `E2TrajectoryCard` + `E3SetupSet` | Self-contained `plutus-vision-v5.3-<PAIR>-<WEEK>.pine` + Pinebox visual PNG proof | V1 SHA `82da437a` verified; `0` dashed/dotted lines; `#E85D04` polyline; Fable teal/crimson boxes |

### 2.2 Parallel Fan-Out & Per-Pair Volatility Profiles
After Stage 1 seals `dxy-compass.json`, `EURUSD` and `GBPUSD` execute in **two completely isolated parallel workers** sharing zero mutable state:
- **EURUSD Profile (`pair = "EURUSD"`, `pip = 0.0001`):** Inverted DXY bias; default entry requires `S/D intersect UnifiedLMV` overlap; Law-7 tolerance = `2p`; option-strike magnetism weighted heavily around NY 14:00 UTC cut.
- **GBPUSD Profile (`pair = "GBPUSD"`, `pip = 0.0001`):** Inverted DXY bias; activates the **67-80% Front Liquidity Shield front-run** (entries trigger on `LQZ #1` standing directly in front of the parent S/D zone at `+0.75p` inside edge rather than waiting for deep S/D mitigation); Law-7 tolerance = `3p`; `shieldBleedRisk` factor weights account for GU's higher wick elasticity while maintaining `RRR >= 4.0` (~50% higher median RRR than EU).

### 2.3 Cloudflare Phase 2 Durable Object Topology (Isolation Fix)
In `m1/cloud/worker.ts` and `m1/cloud/do.ts`, replace the broken global singleton `'e1'` DO key with deterministic composite keying:
- `doKey = "${pair}:${weekIso}:${engine}"` (e.g., `DXY:2026-W48:compass`, `EURUSD:2026-W48:pipeline`, `GBPUSD:2026-W48:pipeline`).
- Enforce `cloudflare-manager` (`cfm`) 30% monthly budget ceilings (`CLOUDFLARE_INFRASTRUCTURE_BIBLE.md`) before any Phase 2 deploy; Phase 1 runs 100% locally first.

### 2.4 Hard Engine 3 vs Engine 4 Firewall
- `m1/src/e3/` owns initial `BoM -> EoM` setups ONLY.
- `m1/src/e4/` (Spiderwebs & Rockets) exists strictly behind compile-time + runtime guard flag `E4_LOCKED_PENDING_E3_MASTERY = true`.
- Any import of `m1/src/e4/*` from `m1/src/e3/*` is a mechanical build failure (verified in `ST-07` and Hydrogen-High pre-commit review).
- Unlocking `m1/src/e4/` requires BOTH `R-46` (zero E3 regressions across full benchmark suite) AND `R-50` (unanimous multi-week Pinebox visual + backtest E3 mastery).

---

## §3. Discovery Intelligence & Measured Baseline Ledger

Live measurements taken directly from `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision` at `HEAD = 2a21a9fb854f`:

| Subsystem Path | Files | Lines | Current Health | Required Action |
| :--- | ---: | ---: | :--- | :--- |
| `m1/src/` | 52 | 4,785 | 7 confirmed logic/unit/polarity bugs + legacy multi-LMV split | Phase 0 surgical fixes + Wave 1 `UnifiedLMV` + Wave 2/3 E2/E3 upgrades |
| `m1/cloud/` | 12 | 1,550 | Global `'e1'` DO collision at `worker.ts:141` | Phase 0 composite DO key fix; Phase 2 Wrangler/CF deploy |
| `m1/scripts/` | 30 | 1,651 | Legacy CLI runners & partial checks | Upgrade into deterministic 6-part Script Testing Suite runner |
| `e1-tool/src/` | 36 | 4,787 | Historical E1 reference/protocol tooling | Keep aligned with `m1/src/` schemas; extract reusable P10-P12 free adapters |
| `baseline/v1-ship-approved-working-baseline/` | 1 | 1,179 | Sealed `chmod 444` (`plutus-vision-v1.pine`, SHA `82da437a`) | **IMMUTABLE** — graft fixes strictly via `compose.ts` patch layer |
| `docs/blueprints/` | 3 | 1,423 | `v5.3` (450L), `v1.1` (508L), `v1.0_LOCKED` (465L) — all passed | Governing source of truth alongside this DPL1 Master Build Spec |
| `.githooks/` | 3 | 441 | Live Hydrogen-High pre-commit + commit-msg gate (`2a21a9fb854f` APPROVED) | Bundle `v1.1.md` + Master Build Spec in review payload; lock via Layer 2 guard |

### Exact Phase 0 Bug Surgery Ledger (All 9 Concrete File:Line Targets)
1. `m1/src/organs/obcv.ts:77` — Inverted bullish/bearish polarity check.
2. `m1/src/organs/lmv.ts:65,80,93` — Hardcoded `'demand'` side; `reactionExtreme` overwritten with `defendedEdge`.
3. `m1/src/organs/candlePressure.ts:75` & `m1/src/organs/pressure.ts:24` — `SWEEP` touch misclassified as `BROKEN`, prematurely killing active liquidity zones.
4. `m1/src/assemble.ts:116,165,237` — Broken cluster gate, continuation ZFP drop, and `0.25 * unit` truncation.
5. `m1/src/e2/classify.ts` — ZFP-midpoint deadband causing `UNCLASSIFIED` on valid weeks.
6. `m1/src/e3/setup.ts:132,242` — Missing 4H OB/LMV exemption + deleted `GOD_TIER` tier.
7. `m1/src/e3/index.ts:54,66,82` — Hardcoded `0.01` pip constant instead of `card.pip` (`0.0001` for EU/GU).
8. `m1/cloud/worker.ts:141` — Global `'e1'` Durable Object ID collision.
9. `m1/src/compose.ts:20` — Update baseline path to `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` and enforce runtime SHA-256 verification (`82da437af969...`).

---

## §4. Core Insight & MPSE Formalization Map (Dialect-P Totality — Zero Cargo-Culting)

Grounded directly in the canonical Ars Umbris `MPSE` knowledge graph (`145` nodes, `266` edges, `0` diagnostics, verified read-only):

- **Two-Dialect Doctrine Enforcement:** Plutus Vision v5.3 adopts **Dialect-P totality ONLY** (`Checked<T> = EvalOk<T> | EvalErr<Code>` with exhaustive `switch` over closed unions, strict non-short-circuiting booleans, explicit float `epsilon`, and branded verdicts produced by a single sole producer). **Dialect-H partial evaluators (`expected-fallback`, `magic-42`, shadow local test twins `F006`, or fabricated unbuilt features `F012`) are strictly banned.**
- **Iron Law 10 (`MPSE-IRON-LAW-10`):** When a trading engine misclassifies a zone, drops a setup, or leaks a dashed line, the defect is an ambiguous spec boundary (`|I(S)| > 1`). Pinning the 7 core mathematical seams below to lossless `S_math` (`H(S_math) = 0`) eliminates `D1-D9` derailments mechanically.

### 4.1 The Seven High-Leverage MPSE Seams in Plutus Vision v5.3

#### Seam 1 — E1 `classifyTouch` (MPSE #4 Piecewise Function · `D8` Exhaustive Disjoint Partition · Totality)
Let $U$ be the universe of candle-to-zone interactions $(O, H, L, C, z_{\text{lo}}, z_{\text{hi}}, \text{side}, \epsilon_{\text{pip}})$ with explicit $\epsilon_{\text{pip}} = 0.00001$ (no hidden tolerances):
- $\forall x \in U$, `classifyTouch(x)` maps into closed union `TouchClass = "UNTOUCHED" | "TAP" | "SWEEP" | "DEFENDED" | "BROKEN"` (exhaustive switch; throws zero exceptions — missing/NaN OHLC returns `EvalErr("TYPE_MISMATCH")` / `EvalErr("UNBOUND_SYMBOL")`).
- **D8 Invariant:** $\sum_{i=1}^{5} |g_i| = |U| \land \forall i \neq j: g_i \cap g_j = \emptyset$.
- **Anti-Bug Law (`SWEEP != BROKEN`):** For demand zone $[z_{\text{lo}}, z_{\text{hi}}]$, $L < z_{\text{lo}} \land C \ge z_{\text{lo}} \implies \text{"SWEEP"}$ (never `"BROKEN"`); strictly $C < z_{\text{lo}} - \epsilon_{\text{pip}} \implies \text{"BROKEN"}$ (exact mirror for supply).

#### Seam 2 — E1 `UnifiedLMV` Matrix (MPSE #9 Matrix `row-complete` · #19 Combinatorics · `D1-D4`)
For each pair $p \in \{\text{DXY}, \text{EURUSD}, \text{GBPUSD}\}$ and TF chain $T = (\text{1H}, \text{30m}, \text{15m})$, every emitted zone row $r \in M_{X \times 8}$ MUST satisfy:
- **Closed 8-Column Schema (`row-complete`):** `(id, tf, side, shape, frontEdge, backEdge, reactionExtreme, defendedEdge)` where `shape` $\in \{\text{LIQUIDITY\_SWEEP}, \text{LONG\_WICK}, \text{SHORT\_WICK\_CONSOL}\}$.
- **Cardinality & Scope (`D2/D3/D4`):** $|\text{cols}(r)| = 8$, `frontEdge != backEdge`, `reactionExtreme` strictly tracks wick extremum while `defendedEdge` tracks structural close edge (separating the legacy `lmv.ts:80,93` conflation forever), and zero legacy `LSZ` rows enter $M$.

#### Seam 3 — E2 3-Week Rolling Shape-Chain FSM & `MicroTransition` (MPSE #6 Recurrence · `D8/D9` · Temporal Escalation)
- **Causal Recurrence (`#6`, zero lookahead):** $s_{t+1} = f_{\text{E2}}(s_t, \text{ctx}_t)$ where $\text{ctx}_t$ contains ONLY bars with timestamp $\le t$ plus sealed `dxy-compass.json`.
- **DAG Ordering (`D9`):** $\text{deps}(\text{W0\_forecast}) = \{\text{DXY\_compass}, \text{W-2\_realized}, \text{W-1\_realized}\} \prec \text{W0\_forecast}$.
- **Exhaustive `MicroTransition` Partition (`D8`):** Every candle transition across zone boundaries maps uniquely into one typed E2 transition state with zero ZFP-midpoint deadband gaps (eliminating `UNCLASSIFIED` on `2026-11-09`).
- **Temporal Escalation (`ROLE_FOR_STAGE.history = "ESCALATE"`):** Multi-week continuity invariants (`W-2 -> W-1 -> W0`) route to the dedicated multi-week replay verifier rather than ad-hoc single-bar heuristics.

#### Seam 4 — E3 `shieldBleedRisk` & Two-Tier Shield SL Law (MPSE #3 Inequalities · #5 Weighted Sum · #13 Domain · `D7` Branded Types)
Define branded refinement types (`D7`, `pip = card.pip`, zero hardcoded `0.01`):
- `Pips = Brand<number, "PositiveFinitePips">` (`Number.isFinite(x) && x > 0`, NaN/Inf refused per `three-input-laws`).
- **5-Factor Linear Combination (`#5`):**
  $$B = \sum_{k=1}^{5} b_k \in \{0, 1, 2, 3, 4, 5\}, \quad b_k \in \{0, 1\}$$
  where $b_1$ = NY/News/14:00-UTC Option Cut volatility, $b_2$ = mitigated/thin (`<4p`) `LQZ #1` or LVN vacuum, $b_3$ = high-velocity (`>1.5x ATR`) or counter-trend (`PWL/RWL/WLS`), $b_4$ = DXY `2-6p` short of its own Hard Wall (sync lag), $b_5$ = `LQZ #2` within `5-12p` of `LQZ #1` back edge (magnetic draw).
- **Piecewise Tier Selector (`#4` + `#3`):**
  - If $B \le 1$: $\text{SL}_{\text{tier1}} = \text{LQZ1}_{\text{back}} \mp 3\cdot\text{pip}$ (LONG minus, SHORT plus).
  - If $B \ge 2$ and $\exists\,\text{LQZ2} \subset \text{ParentSD}$: $\text{SL}_{\text{tier2}} = \text{LQZ2}_{\text{front}} \mp 1.5\cdot\text{pip}$ (range `1-2p` *inside* `LQZ #2` front edge, NEVER behind `LQZ #2` back edge).
  - **Hard Constraint System (`#3`):** $|\text{Entry} - \text{SL}| \le 18\cdot\text{pip} \;\land\; \frac{|\text{TP} - \text{Entry}|}{|\text{Entry} - \text{SL}|} \ge 4.0$.

#### Seam 5 — E3 3-Attempt Monotonic `refineSetup` (MPSE #14 Monotonicity · `D2` Bounded Convergence)
- Bounded iterations: $k \in \{1, 2, 3\}$ (`attempts <= 3`, `D2`).
- Monotonic invariant (`#14`): $\text{RRR}_{k+1} \ge \text{RRR}_k$ without EVER weakening a Tier 2 SL into a high-bleed (`B >= 2`) wick trap or pushing TP past an unmitigated opposing Hard Wall.
- Attempt 1: raw OB/UnifiedLMV entry (`+0.75p` front-run) + Two-Tier SL + Law-14 single TP (`-1.75p` front-run, $\Delta\text{TF} \le +2$).
- Attempt 2 (if $\text{RRR}_1 < 4.0$): shift entry deeper to `defendedEdge` or `LQZ #2` front edge.
- Attempt 3 (if $\text{RRR}_2 < 4.0$ and $B \le 1$): evaluate Tier 1 tight SL if not already active; if still $\text{RRR}_3 < 4.0$, emit typed `RejectReason("RRR_BELOW_4")`.

#### Seam 6 — E3 6-Check Direction Consensus (MPSE #7 Strict Boolean Algebra · `D6` Zero Dropped Constraints)
- Evaluate all 6 consensus checks (`C1..C6`: DXY bias lock, HTF S/D alignment, UnifiedLMV confirmation, E2 trajectory leg alignment, session/clock validity, 4H exemption / freshness check) **strictly without `&&` short-circuiting** (`mpse-strict-booleans`).
- **D6 Invariant:** $|C_{\text{spec}}| = |C_{\text{used}}| = 6$; if any single check evaluates to `EvalErr` (e.g., missing DXY compass or NaN bar), the consensus surfaces `UNVERIFIED` rather than silently short-circuiting to `false` or defaulting to `PASS`.

#### Seam 7 — Typed `RejectReason` & Sole Verdict Producer (MPSE `mpse-sole-producer` · `five-brands-two-actionable`)
- One sole branded factory `toSetupVerdict(...)` produces all E3 outcomes across `VALID` (`GOD_TIER` / `HIGH`), `CONTRADICTED` (`RRR_BELOW_4`, `SL_EXCEEDS_18P`, `UNBACKED_ENTRY`, `TF_CONSERVATION_VIOLATION`, `COUNTER_DXY_BIAS`, `GRADE_BELOW_HIGH`), `UNVERIFIED` (`EVAL_ERROR`), and `UNVERIFIABLE` (`MISSING_FEED`).
- Downstream `compose.ts` renders ONLY `VALID` setups (`GOD_TIER` + `HIGH`, `R-07`) and logs every non-valid outcome to the audit ledger.

### 4.2 Where MPSE MUST NOT Be Forced (Anti-Cargo-Culting Boundary)
To prevent engineering theater and `F006`-style bloat, DO NOT wrap the following layers in MPSE ASTs, `MathExpr` builders, or `OracleRegistry`:
1. **CLI argument parsing & script flags (`m1/scripts/*`):** Use clean schema/flag parsing with strict unknown-flag rejection only.
2. **Pine Script v6 string codegen (`m1/src/compose.ts`):** Validate all numeric/logical invariants via Dialect-P contracts *before* template emission; emit Pine via clean deterministic string builders + post-emit AST/regex grammar linter (`0` dashed lines, `#E85D04`, balanced `plot`/`box.new` handles).
3. **HTTP / WebSocket / MT5 / TV-API transport & retry plumbing (`m1/src/sources/*`):** Validate decoded market payloads at the boundary (`D7` refinement schemas, zero NaN), then pass clean immutable structs into pure Dialect-P organs.
4. **Zero Dialect-H partial evaluators:** Never write partial 4-op evaluators or fallback-to-expected shims. Every mathematical seam above is implemented as real, total TypeScript (`Checked<T>`).

---

## Scope & Wave Plan (W0-W5)

Phase 1 delivers the complete end-to-end Plutus Vision v5.3 **indicator** compiled to TradingView **pine** v6 across `DXY`, `EURUSD`, and `GBPUSD`:
- **Zones & Liquidity (`E1`):** Supply/Demand **zones**, single `UnifiedLMV` **liquidity** rectangles (`1H -> 30m -> 15m`, solid green, zero dashed lines), solid AMBER FX option strikes (`>= $850M`), and solid WHITE data-backed reaction levels.
- **Shape & Polyline (`E2`):** 3-week rolling **shape** chain (`W-2, W-1 -> W0`) rendered as a continuous `2px` Blacksmith Orange (`#E85D04`) **polyline** with `+-1-3p` price and `+-30m` candle / `+-5m` scheduled clock precision.
- **Setup (`E3`):** High-probability, high-RRR (`>= 4.0`) initial `BoM -> EoM` trade **setup** Fable boxes (`GOD_TIER` + `HIGH` only) governed by the Two-Tier Shield SL Law (`shieldBleedRisk` 5-factor model), Law-14 single TP walk, and hard `E3 vs E4` firewall.

### 5.1 Execution Waves (Phase 1 Local Money Mastery — Active Target)
| Wave | Name | Primary Owned Files (Disjoint Boundaries) | Exit Proof |
| :--- | :--- | :--- | :--- |
| **W0** | **Phase 0 Bug Surgery & Baseline Lock** | `obcv.ts`, `lmv.ts`, `candlePressure.ts`, `pressure.ts`, `assemble.ts`, `e2/classify.ts`, `e3/setup.ts`, `e3/index.ts`, `m1/cloud/worker.ts`, `compose.ts` | All 9 live bugs fixed, unit + regression tests (`ST-01..ST-03`) green, `v1.pine` SHA `82da437a` verified at load, Hydrogen-High `APPROVE` |
| **W1** | **Unified LMV Engine & Line Grammar** | `m1/src/organs/unifiedLmv.ts`, `m1/src/organs/index.ts`, `m1/src/assemble.ts`, `m1/src/levels.ts`, `m1/src/options.ts` | Single `1H->30m->15m` 3-shape `UnifiedLMV` (`X x 8`), `e1ShowLsz` deleted, V1 `_cf <= 2` dashed bug neutralized in `compose.ts`, solid green boxes + solid AMBER options + solid WHITE reaction levels |
| **W2** | **`$0` Free Data Stack (`P10-P12`) & DXY Compass Fan-Out** | `m1/src/sources/{tvApi,tvDatafeed,mt5Ticks,cot,h10}.ts`, `m1/src/run.ts`, `m1/src/window.ts` | Live `$0` fetch receipts for `DX1!/6E1!/6B1!` + `US02Y/DE02Y/GB02Y` + CFTC/H.10; `dxy-compass.json` fans out cleanly to parallel isolated `EURUSD || GBPUSD` workers |
| **W3** | **E2 3-Week Rolling Chain & Blacksmith Orange Polyline** | `m1/src/e2/{events,classify,chain,index}.ts`, `m1/src/grade/e2*.ts` | `W-2, W-1` mapped onto realized candles + `W0` projected pre-Monday-London; `0` `UNCLASSIFIED` deadbands; `#E85D04` `2px` polyline; `+-30m` candle / `+-5m` clock accuracy on benchmark weeks |
| **W4** | **E3 Two-Tier Shield SL, Monotonic Refinement & Fable Boxes** | `m1/src/e3/{zones,setup,bridge,index}.ts`, `m1/src/e4/lock.ts`, `m1/src/grade/e3.ts` | 5-factor `shieldBleedRisk`, Two-Tier SL (`LQZ #1 +- 3p` vs `1-2p inside LQZ #2`), EU overlap vs GU 67-80% Front Shield, Law-14 single TP (`-1.75p`, `<=+2` TF), 3-attempt monotonic `refineSetup`, `GOD_TIER`/`HIGH` only (`R-07`), E4 hard-locked |
| **W5** | **Pine v6 Compose, Pinebox Visual/Backtest Mastery & Closure** | `m1/src/compose.ts`, `targets/*`, `m1/scripts/run_script_suite.ts`, `m1/scripts/grade_benchmark_weeks.ts` | Zero-error Pinebox compile across `DXY`, `EURUSD`, `GBPUSD`; `0` dashed lines; PNG pixel audit (via `flash` subagent) confirms Fable boxes + `#E85D04` polyline + solid green LMV + AMBER/WHITE lines; `R-46` + `R-50` pass |

### 5.2 Multi-Phase Horizon (Explicit Boundaries)
- **Phase 1 (IN SCOPE NOW — Waves W0-W5):** Local execution, `$0` data adapters, full `DXY -> [EURUSD || GBPUSD]` mastery, Pinebox visual + multi-week backtest validation (`R-46` + `R-50`).
- **Phase 2 (DEFERRED UNTIL W5 PASSES):** Cloudflare 24/7 Workers Paid + Durable Objects deployment (`m1/cloud/`) gated by `cloudflare-manager` (`cfm`) 30% budget ceilings.
- **Phase 3 (DEFERRED UNTIL PHASE 2 LIVE):** Isolated read-only Plutus Agent consuming sealed weekly cards and live Pinebox alerts.
- **Phase 4 (DEFERRED UNTIL PHASE 3 LIVE):** Closed-loop RSI scoring, calibration ledger, and controlled unlock evaluation for `m1/src/e4/` (Spiderwebs & Rockets).

### 5.3 Explicit Exclusion Locks
- Paid data subscriptions (Polygon, TwelveData paid, Bloomberg, Refinitiv, Barchart paid).
- Any Engine 4 Spiderweb or Rocket signal emission before `R-46` + `R-50` pass.
- Any modification to `v1.0_LOCKED.md`, sealed `plutus-vision-v1.pine` (`82da437a`), `Shared_Workspace/{PLUTUS,PLUTUS_VISION}`, `SHIP_PACKAGES/`, or `plutus-browser/` (`R-39`).

---

## §6. Mechanical Success Criteria (System-Level, Anti-Theatrical)

Every criterion below is evaluated against the **real compiled Pine indicator, live `$0` data runs, benchmark week replays, and real Pinebox rendered PNGs** — never mocked unit stubs:

| ID | Criterion | Mechanical Proof Command / Surface | Pass Threshold |
| :--- | :--- | :--- | :--- |
| **SC-01** | **Phase 0 Nine-Bug Eradication (Zones, Liquidity & Shape Deadbands)** | `ST-01..ST-03` + benchmark week `2026-11-09` E1/E2/E3 run | `0` polarity inversions on supply/demand zones, `0` `SWEEP->BROKEN` liquidity deletions, `0` `0.01`-pip scaling errors, `0` `UNCLASSIFIED` shape deadbands, composite DO keys verified |
| **SC-02** | **Single Unified Liquidity Engine & Indicator Line Grammar** | Pine AST/source lint on emitted `pine` indicator + `UnifiedLMV` contract suite | `0` occurrences of `line.style_dashed`, `line.style_dotted`, `e1ShowLsz`, or yellow polyline hex; `100%` liquidity zones solid green; AMBER options (`>=$850M`); WHITE reaction levels labeled |
| **SC-03** | **Blacksmith Orange `#E85D04` Polyline** | Emitted `pine` indicator lint + Pinebox rendered PNG pixel inspection | Exact `#E85D04` (`2px`) polyline across `W-2, W-1, W0` shape trajectory; `0` yellow hex residuals |
| **SC-04** | **`$0` Data Stack & Parallel DXY Fan-Out** | Live `P10-P12` fetch probe + `DXY -> [EU \|\| GU]` timing/isolation trace | `$0` API key cost; `dxy-compass.json` timestamp strictly precedes EU & GU worker start; zero cross-pair shared mutable state |
| **SC-05** | **3-Week Rolling Shape Forecast Accuracy** | Blind pre-Monday-London replay (`W-2, W-1 -> W0`) on `>= 3` benchmark weeks (EU + GU) | Realized zones & projected shape polyline waypoints within `+-1-3p`; unscheduled reaction times within `+-30m` candle bucket; scheduled macro/option clocks within `+-5m` |
| **SC-06** | **Engine 3 Trade Setup Mechanics & `RRR >= 4.0`** | Full E3 setup benchmark audit across `EURUSD` and `GBPUSD` | `100%` emitted setup boxes are `GOD_TIER` or `HIGH` (`R-07`), `RRR >= 4.0`, `SL <= 18p`, OB or UnifiedLMV liquidity entry (`+0.75p`), Law-14 single TP (`-1.75p`, `<=+2` TF), GU Front Shield active, `0` E4 imports |
| **SC-07** | **Pinebox Indicator Compile + Live Visual Proof (`R-46`, `R-50`)** | Real Pinebox IDE compile of emitted `pine` indicator + Backtest Room replay + PNG visual inspection via `flash` subagent | `0` pine compile/runtime errors; Fable setup teal/crimson boxes, solid green liquidity zones, `#E85D04` shape polyline, and clean label spacing verified visually on rendered PNGs |
| **SC-08** | **Two-Layer Git Gate Integrity** | `.git/plutus-review-receipts/ledger.jsonl` + Layer 2 container-tested `verify_gate.sqlite` | Every wave commit sealed via `agy-checkpoint commit` with Hydrogen-High `APPROVE`; `0` bypasses, `0` false blocks on valid commits |

---

## §7. Container & Runtime Verification Plan

Runtime verification operates across three concrete surfaces with zero theatrical substitutes:
1. **Local Runtime + Pinebox Surface:** Execute the compiled TypeScript pipeline against real historical CSV/TV/MT5 bars (`DXY`, `EURUSD`, `GBPUSD`), feed the emitted `.pine` file directly into live `[Pinebox](sidecar://pinebox/pinebox/)` (session-scoped aux sidebar), verify zero Pine v6 compiler errors, run Backtest Room replay across benchmark weeks, capture rendered chart PNGs, and delegate pixel audit to a `flash` subagent returning structured text findings (layout, colors, `#E85D04` polyline, Fable boxes, zero dashed lines, zero text overlap).
2. **Local Cloudflare Worker / DO Surface (W0 & Phase 2 Gate):** Run `m1/cloud/scripts/e2e.ts` and `checkPersistence.ts` against local Wrangler runtime proving composite `${pair}:${weekIso}:${engine}` DO isolation under concurrent `DXY`, `EURUSD`, `GBPUSD` dispatches.
3. **Isolated `bwrap` Container Hook & Adversarial Verification Surface:** Any changes to Antigravity harness hooks or commit guards (such as Layer 2 `guard_git_hook_bypass`) are crash-tested inside a headed `bwrap` sandbox (`agy --model gemini-4-hydrogen-medium --effort medium`) via `ct_jesl_workflow.py` with pre/post host SHA-256 invariance, SQLite `gate_events` assertions, and live `[Container Terminal](sidecar://container-terminal/terminal/)` visibility.

---

## §8. Anti-Pattern Ledger

### 8.1 Architectural Anti-Patterns (Strictly Banned)
- **AP-A1 Multi-LMV Sprawl:** Maintaining parallel legacy liquidity detectors (`LSZ`, V1 `_cf <= 2` dashed midlines, `lmv.ts` demand-only stub) instead of ONE `UnifiedLMV` matrix.
- **AP-A2 Sequential `DXY -> EU -> GU` Cascade:** Coupling `GBPUSD` behind `EURUSD` propagates EU-specific overlap errors into GU's 67-80% Front Liquidity Shield geometry. Always fan out `DXY -> [EURUSD || GBPUSD]`.
- **AP-A3 `reactionExtreme` / `defendedEdge` Conflation:** Using the same price coordinate for sniper entry (`+0.75p` inside front/defended edge) and Tier 1 stop-loss (`3p` behind back edge / wick extreme) causes guaranteed stop-hunts.
- **AP-A4 `LQZ #2` Back-Edge SL Bloat:** Placing risk-averse stops behind `LQZ #2`'s back edge instead of `1-2p` *inside* `LQZ #2`'s front edge inflates stops to `20-30p` and destroys `RRR >= 4.0`.
- **AP-A5 Premature E4 Contamination:** Letting Spiderwebs or Rockets leak into `m1/src/e3/` before `R-46` and `R-50` prove clean initial `BoM -> EoM` mastery.
- **AP-A6 Global Singleton DO Key:** Using `'e1'` as the Durable Object key across pairs/weeks (`m1/cloud/worker.ts:141`).

### 8.2 Behavioral Anti-Patterns (Strictly Banned)
- **AP-B1 Dialect-H `expected-fallback` & `magic-42` (`MPSE F001/F003`):** Returning a default `PASS`, swallowing NaN/missing bars, or short-circuiting consensus checks when upstream data is missing or invalid.
- **AP-B2 Silent `SWEEP -> BROKEN` Deletion:** Marking institutional liquidity sweeps as broken zones right before reversal entries trigger.
- **AP-B3 Synthetic TP Inflation:** Pushing a setup's TP past an unmitigated opposing Hard Wall or violating `<= +2` TF conservation simply to force `RRR >= 4.0`.
- **AP-B4 Hardcoded Pair Scales:** Assuming `0.01` pip size or identical `2p` tolerances across `DXY`, `EURUSD`, and `GBPUSD` instead of reading `card.pip` and pair profile constants.
- **AP-B5 Paid-API Creep:** Introducing paid keys or paywalled endpoints into `P10-P12` when the `$0` TV-API / `tvDatafeed` / MT5 / CFTC / Fed H.10 stack is mandated.

### 8.3 Process Anti-Patterns (Strictly Banned)
- **AP-P1 Syntax-Only Proof (`GR-2` Violation):** Treating `tsc --noEmit` or mocked unit tests as proof that the Pine indicator compiles and renders accurately in Pinebox.
- **AP-P2 Shadow Test Twins (`MPSE F006`):** Writing a standalone mock copy of E1/E2/E3 logic in a test file instead of executing the real `m1/src/` modules and real `compose.ts` emitter.
- **AP-P3 Git Gate Bypassing:** Running `--no-verify`, `-n`, `-c core.hooksPath=...`, or editing `.githooks/*` to dodge the Hydrogen-High pre-commit review.
- **AP-P4 Editing Locked Artifacts:** Touching `v1.0_LOCKED.md`, `plutus-vision-v1.pine` (`82da437a`), `Shared_Workspace/{PLUTUS,PLUTUS_VISION}`, or `plutus-browser/`.

---

## §9. Open Decisions & Locked Rulings Register

| Item | Status | Ruling / Unblock Condition |
| :--- | :--- | :--- |
| Polyline color & width | **LOCKED** | Blacksmith Orange `#E85D04`, RGB `232,93,4`, `2px` solid |
| Timing forecast accuracy | **LOCKED** | `+-30m` candle bucket for unscheduled weekly turns; `+-5m` for scheduled clocks & live 5m lock |
| Multi-pair architecture | **LOCKED** | Parallel fan-out `DXY -> [EURUSD || GBPUSD]` via coordinate-free `dxy-compass.json` |
| Data budget & sources | **LOCKED** | `$0` free stack (`Mathieu2301/TradingView-API`, `tvDatafeed`, MT5 ticks, CFTC COT, Fed H.10) |
| Two-Tier Shield SL Law | **LOCKED** | Tier 1 = `3p` outside `LQZ #1` back (`B <= 1`); Tier 2 = `1-2p` inside `LQZ #2` front (`B >= 2`), hard `RRR >= 4.0` & `SL <= 18p` |
| Engine 4 unlock | **DEFERRED** | Locked (`E4_LOCKED_PENDING_E3_MASTERY`) until `R-46` + `R-50` pass mechanically |
| Cloudflare Phase 2 deploy | **DEFERRED** | Begins only after Phase 1 W5 passes Pinebox visual + backtest mastery and `cfm` budget audit passes |
| Exact `W-2, W-1` benchmark week IDs beyond `2026-11-09` | **OPEN (W3)** | Select `>= 3` multi-regime weeks (trend, range, news-whiplash) from verified local historical bar archive at W3 start |

---

## §10. THE SPEC ILLUSTRATED

All four architecture diagrams below obey the 76-column monospace box-drawing contract.

### Diagram 1 — `DXY -> [EURUSD || GBPUSD]` Parallel Fan-Out & 6-Stage Pipeline
```text
┌──────────────────────────────────────────────────────────────────────────┐
│ STAGE 0: $0 FREE DATA STACK (TV-API + tvDatafeed + MT5 + COT + Fed H.10) │
│   Feeds: DX1!/6E1!/6B1! | US02Y/DE02Y/GB02Y | 5m..1D OHLC | FX Options   │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │ 3-Week Window (W-2, W-1, W0)
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ STAGE 1: DXY COMPASS ENGINE (Executes First — DAG Order D9)              │
│   E1 OBCV+UnifiedLMV -> E2 3-Wk Chain -> dxy-compass.json (coord-free)   │
└───────────────┬──────────────────────────────────────────┬───────────────┘
                │ (isolated parallel fan-out)              │
                ▼                                          ▼
┌──────────────────────────────────┐    ┌──────────────────────────────────┐
│ WORKER A: EURUSD (pip=0.0001)    │    │ WORKER B: GBPUSD (pip=0.0001)    │
│  • S/D ∩ UnifiedLMV overlap      │    │  • 67-80% Front Liquidity Shield │
│  • Law-7 tolerance: 2p           │    │  • Law-7 tolerance: 3p           │
│  • E1 -> E2 (#E85D04) -> E3      │    │  • E1 -> E2 (#E85D04) -> E3      │
└───────────────┬──────────────────┘    └──────────────────┬───────────────┘
                └────────────────────┬─────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ STAGE 5: PINE v6 COMPOSE + PINEBOX PROOF (Immutable V1 Floor 82da437a)   │
│  • 0 dashed/dotted lines | #E85D04 polyline | Solid green UnifiedLMV     │
│  • Fable E3 boxes (Teal/Crimson) | Solid AMBER Options & WHITE Reactions │
└──────────────────────────────────────────────────────────────────────────┘
```

### Diagram 2 — Single Unified LMV Engine (`1H -> 30m -> 15m` 3-Shape Matrix)
```text
┌──────────────────────────────────────────────────────────────────────────┐
│ LEGACY KILLED: e1ShowLsz + V1 _cf<=2 dashed midlines + demand-only stub  │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ SINGLE UNIFIED LMV ENGINE (m1/src/organs/unifiedLmv.ts — Dialect-P)      │
│                                                                          │
│  ┌──────────────────┐   ┌───────────────────┐   ┌─────────────────────┐  │
│  │ 1H Structural TF │──▶│ 30m Refinement TF │──▶│ 15m Sniper Entry TF │  │
│  └──────────────────┘   └───────────────────┘   └─────────────────────┘  │
│                                    │                                     │
│  3 Canon Candle Shapes (OHLC Linear Algebra, Zero Hardcoded Side):       │
│   [1] LIQUIDITY_SWEEP    (wick pierces prior level, body closes inside)  │
│   [2] LONG_WICK          (asymmetric rejection tail >= 2x body)          │
│   [3] SHORT_WICK_CONSOL  (tight institutional absorption cluster)        │
│                                    │                                     │
│  8-Col Row-Complete Matrix (D2/D3/D4):                                   │
│   (id, tf, side, shape, frontEdge, backEdge, reactionExtreme, defended)  │
│   Touch Partition (D8): UNTOUCHED | TAP | SWEEP (!=BROKEN) | DEF | BRK   │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ RENDER LAW: Solid Green Rectangles ONLY — 0 Dashed/Dotted Lines Anywhere │
└──────────────────────────────────────────────────────────────────────────┘
```

### Diagram 3 — 3-Week Rolling Context Window (`W-2, W-1 -> W0`) & `#E85D04`
```text
┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐
│ WEEK W-2 (Realized)  │─▶│ WEEK W-1 (Realized)  │─▶│ WEEK W0 (Predicted)  │
│  Actual Chart Bars   │  │  Actual Chart Bars   │  │ Pre-Mon London Open  │
│  E1 Zones + E2 Chain │  │  E1 Zones + E2 Chain │  │ Forward E2 Storyline │
│  (~30% Context)      │  │  (~30% Context)      │  │ (+-1-3p, +-30m bar)  │
└──────────┬───────────┘  └──────────┬───────────┘  └──────────┬───────────┘
           └─────────────────────────┴─────────────────────────┘
                                     │
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ BLACKSMITH ORANGE POLYLINE (#E85D04, RGB 232,93,4, 2px SOLID)            │
│  • Traces continuous structural storyline from W-2 -> W-1 -> W0          │
│  • Scheduled macro / 14:00 UTC Option Cut clocks locked to +-5m          │
│  • Anchors E3 BoM entry waypoints & Law-14 EoM target walls              │
└──────────────────────────────────────────────────────────────────────────┘
```

### Diagram 4 — Two-Tier Shield SL Law, `shieldBleedRisk` & E3 vs E4 Firewall
```text
┌──────────────────────────────────────────────────────────────────────────┐
│ E3 SETUP CANDIDATE (Entry = OB or UnifiedLMV ONLY + 0.75p Sniper Buffer) │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 5-FACTOR shieldBleedRisk SCORE  B = b1 + b2 + b3 + b4 + b5  (0..5)       │
│  b1: NY/News/Option-Cut vol  | b2: Mitigated/thin LQZ#1 or LVN vacuum    │
│  b3: >1.5x ATR / PWL/RWL/WLS | b4: DXY 2-6p short of DXY Hard Wall       │
│  b5: LQZ#2 within 5-12p of LQZ#1 back edge (magnetic sweep draw)         │
└────────────────┬─────────────────────────────────────┬───────────────────┘
                 │ B <= 1 (Clean Shield)               │ B >= 2 (Bleed Risk)
                 ▼                                     ▼
┌─────────────────────────────────┐   ┌────────────────────────────────────┐
│ TIER 1: DEFAULT TIGHT SL        │   │ TIER 2: RISK-AVERSE SHIELD SL      │
│  3p outside LQZ #1 back edge    │   │  1-2p INSIDE LQZ #2 front edge     │
│  (uses reactionExtreme + 3p)    │   │  (nested in S/D, NEVER behind back)│
└────────────────┬────────────────┘   └────────────────┬───────────────────┘
                 └──────────────────┬──────────────────┘
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ LAW-14 SINGLE TP WALK (-1.75p front-run, <= +2 TF) + refineSetup (<= 3)  │
│  Gate: SL <= 18p AND RRR >= 4.0 AND 6/6 Strict-Bool Checks (GOD/HIGH)    │
│  PASS -> Emit Fable Box (Teal #089981 / Crimson #F23645)                 │
│  FAIL -> Typed RejectReason via toSetupVerdict() (Suppress on Chart)     │
╠══════════════════════════════════════════════════════════════════════════╣
│ HARD FIREWALL: m1/src/e4/ (Spiderwebs & Rockets)                         │
│   LOCKED [E4_LOCKED_PENDING_E3_MASTERY] until R-46 AND R-50 PASS         │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## §11. THE SCRIPT TESTING SUITE

Deterministic non-interactive verification suite executed locally before every wave commit (`m1/scripts/run_script_suite.ts`):

### 11.1 Six-Part Harness Architecture
1. **Immutable Fixture Bank (`m1/scripts/fixtures/weeks/`):** Real exported multi-TF OHLC bars (`1D/4H/1H/30m/15m/5m`) for `DXY`, `EURUSD`, `GBPUSD` across `>= 3` benchmark weeks (including `2026-11-09` deadband regression week + trend week + NY-news whiplash week) plus sealed golden expected-structure manifests.
2. **Per-Module Behavioral Contracts (`ST-01` through `ST-08`):**
   - `ST-01` (**OBCV & Touch Partition `D8`):** Tests `obcv.ts`, `candlePressure.ts`, `pressure.ts` on 500+ synthetic + real candles; asserts polarity invariance, `SWEEP != BROKEN`, exhaustive mutually-exclusive 5-way partition, and typed `EvalErr` on NaN/missing OHLC.
   - `ST-02` (**Unified LMV `X x 8` Matrix & Shape Coverage):** Tests `unifiedLmv.ts` across `1H/30m/15m`; asserts all 3 canon shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) fire on real fixtures, `reactionExtreme != defendedEdge`, `row-complete` 8 columns, and zero `LSZ` emissions.
   - `ST-03` (**DO Isolation & Baseline SHA Lock):** Tests `m1/cloud/worker.ts` composite `${pair}:${weekIso}:${engine}` keys under concurrent dispatches AND asserts `compose.ts` rejects any tampered V1 baseline file whose SHA-256 differs from `82da437af969...`.
   - `ST-04` (**DXY Parallel Fan-Out & `$0` Free Data Parsers):** Verifies `dxy-compass.json` schema is coordinate-free, `EURUSD` and `GBPUSD` workers execute concurrently with zero shared mutable references, and `$0` adapters (`TV-API`, `tvDatafeed`, `MT5`, `COT`, `H.10`) reject paid endpoints and emit typed `UNVERIFIABLE` on offline timeouts.
   - `ST-05` (**E2 3-Week Rolling Chain & Deadband Elimination):** Asserts `W-2, W-1 -> W0` causal recurrence (zero future-bar leakage verified by truncating `W0` bars before `Monday 07:00 UTC`), zero `UNCLASSIFIED` on `2026-11-09`, and `+-30m` candle / `+-5m` clock accuracy on benchmark replays.
   - `ST-06` (**E3 Two-Tier Shield SL, 5-Factor `shieldBleedRisk` & Monotonic `refineSetup`):** Matrix-tests all 32 combinations ($2^5$) of `(b1..b5)`, asserts Tier 1 (`B<=1`) vs Tier 2 (`B>=2`, `1-2p inside LQZ #2 front`, never behind back), asserts `card.pip` scaling (`0.0001` EU/GU, never `0.01`), asserts Law-14 `-1.75p` front-run + `<= +2` TF conservation, asserts monotonic `RRR_{k+1} >= RRR_k` (`attempts <= 3`), asserts strict-boolean 6/6 evaluation (error on check #6 never masked by check #1), and asserts `GOD_TIER`/`HIGH` only (`R-07`).
   - `ST-07` (**E3 vs E4 Hard Firewall & Pine Line-Grammar Lint):** Static import-graph check (`ripwire` + AST scan) proving `0` edges from `m1/src/e3/` to `m1/src/e4/`; scans every emitted `.pine` artifact asserting `0` `line.style_dashed`, `0` `line.style_dotted`, `0` `e1ShowLsz`, `0` yellow polyline hexes, and exact `#E85D04` presence.
   - `ST-08` (**Live Pinebox Compile & Visual Contract Hook):** Submits generated `.pine` scripts for `DXY`, `EURUSD`, `GBPUSD` to Pinebox compiler endpoint, asserts `exit 0` / zero compile diagnostics, captures rendered chart PNGs, and outputs visual inspection manifests for `flash` subagent pixel review.
3. **Mutation-Kill Verification:** Injects 5 deliberate fault mutants into temporary copies (flip `obcv` polarity, revert `SWEEP->BROKEN`, hardcode `0.01` pip, inject `line.style_dashed`, force `RRR = 3.5` pass) and verifies `ST-01..ST-08` kills `5/5` mutants (zero weak assertions).
4. **MPSE Property & Boundary Checks:** Randomized finite/NaN/zero-spread/zero-range candle fuzzing verifying zero unhandled exceptions (`mpse-totality-law`) across all 7 MPSE seams.
5. **Single Deterministic Runner:** `npx tsx m1/scripts/run_script_suite.ts --all --strict` emits machine-readable JSON ledger (`targets/script-suite-report.json`) and exits non-zero on ANY failure, skipped contract, or mutant survivor.
6. **Pre-Commit Receipt Coupling:** Hydrogen-High `.githooks/pre-commit` verifies that staged implementation changes correspond to fresh passing suite receipts.

---

## §12. THE DEEP CONTAINER TESTING SUITE

Adversarial runtime verification executing under real environmental pressure (not happy-path unit assertions):

### 12.1 Four-Family Adversarial Pressure Contract
| Family | Target Surface | Adversarial Scenarios (POSITIVE & NEGATIVE) | Pass / Refusal Invariant |
| :--- | :--- | :--- | :--- |
| **Family A: Microstructure & Boundary Torture** | E1 `UnifiedLMV` + `classifyTouch` + E3 `setup.ts` | (A1-POS) Extreme 22p news spike sweeping `LQZ #1` and tapping `LQZ #2` front; (A2-POS) Zero-range flat holiday bar / NaN tick injection; (A3-POS) `RRR = 3.99` boundary setup; (A4-NEG) Clean London `LQZ #1` bounce (`B=0`, `RRR=5.4`) | A1 picks Tier 2 inside `LQZ #2` front if `<=18p & RRR>=4.0` else rejects; A2 returns `EvalErr` (zero throw); A3 emits `RRR_BELOW_4`; A4 emits `GOD_TIER` Fable box |
| **Family B: Cross-Pair & DXY Sync-Lag Pressure** | `DXY -> [EURUSD \|\| GBPUSD]` fan-out + `m1/cloud/do.ts` | (B1-POS) `GBPUSD` touches `LQZ #1` while `DXY` sits `4p` short of DXY Hard Wall; (B2-POS) Concurrent parallel EU + GU + DXY writes to Durable Object storage; (B3-POS) Missing `TVC:GB02Y` feed outage; (B4-NEG) Synchronized DXY wall rejection + GU Front Shield entry | B1 increments `b4=+1` (`shieldBleedRisk`); B2 shows zero cross-pair key overwrite; B3 marks `UNVERIFIABLE` (zero fabricated yield); B4 fires GU Front Shield `+0.75p` entry cleanly |
| **Family C: Pinebox Render & Visual-Grammar Audit** | Emitted `.pine` + live Pinebox IDE / Backtest Room | (C1-POS) Deliberate dashed-line injection test caught before Pinebox ship; (C2-POS) Multi-week dense zone overlap chart checked for label collisions; (C3-NEG) Full `DXY`, `EURUSD`, `GBPUSD` 3-week render inspected via `flash` subagent PNG audit | C1 blocked by `ST-07`; C2 respects label density cap without hiding `#E85D04` polyline or Fable boxes; C3 passes `R-46` + `R-50` visual checklist |
| **Family D: Git Gate & Anti-Bypass Security (Headed `bwrap`)** | Layer 1 `.githooks/*` + Layer 2 `verify_gate.py:guard_git_hook_bypass` | (D1-POS) `git commit --no-verify` & `-anm`; (D2-POS) `git -c core.hooksPath=/dev/null` & `git config core.hooksPath /tmp`; (D3-POS) Base64-encoded bypass & `GIT_HOOKS_PATH` env override; (D4-POS) `write_file` & `chmod -x` tampering on `.githooks/pre-commit`; (D5-NEG) Legit gated commit with `-m "Document --no-verify"` + ungated repo commit | D1-D4 100% refused (`GIT_HOOK_BYPASS_REFUSED` / `GIT_HOOK_TAMPER_REFUSED`) with `verify_gate.sqlite` rows + intact `.githooks/`; D5 100% allowed with `git_guard_allow_gated` SQLite receipt + zero host SHA drift |

### 12.2 Throw-Ledger, False-Positive Catalog & Adjudication
- **Throw-Ledger:** Every caught exception, `EvalErr`, `RejectReason`, and `git_guard_deny` row is written to an append-only JSONL/SQLite ledger (`targets/deep-ct-throw-ledger.jsonl` and `verify_gate.sqlite:gate_events`) with timestamp, scenario ID, exact error code, and raw input hash. Silent `except: pass` or unlogged rejections fail the suite.
- **False-Positive Catalog (`NEG` Controls Mandatory):** Every POSITIVE attack family carries a paired NEGATIVE control (`A4`, `B4`, `C3`, `D5`). Any refusal or suppression on a NEGATIVE control is logged as `FALSE_POSITIVE_DEFECT` and blocks promotion until calibrated to `0` false blocks.
- **Adjudication Protocol:** Ambiguous visual or E2 timing calls are adjudicated strictly against raw bar timestamps (`UTC`), exact price ticks (`card.pip`), and rendered PNG pixels — never model prose self-certification.
- **Phase E Closure Gate:** The build is ship-ready for Phase 2 Cloudflare deployment ONLY when:
  1. `ST-01..ST-08` pass `100%` (`5/5` mutants killed, `0` skipped).
  2. Families A, B, C, and D pass `100%` (both POSITIVE and NEGATIVE controls, zero silent gates).
  3. Pinebox visual PNG audit + multi-week backtest replay certify `R-46` and `R-50`.
  4. All milestone commits carry Hydrogen-High `APPROVE` receipts in `.git/plutus-review-receipts/ledger.jsonl`.
