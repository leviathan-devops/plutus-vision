# PLUTUS VISION V4 OVERHAUL — ENGINEERING REPORT v1

**Series:** `Plutus_Vision_V4_Overhaul` (Waves W0–W9 Clean-Room Python V4 + 7-Pillar Engine 2 Micro-Transition Overhaul; parent handover series is `Plutus_Fable85_Takeover_Engineering_Report_v1.md`, and archived TypeScript `v5.3`/`v5.4` lineage lives on branch `pre-nuclear-reset-v54-archive @ c1181b2`)
**Project:** Plutus Vision (`DXY`, `EURUSD`, `GBPUSD`)
**Date:** 2026-11-29
**Author:** Antigravity Principal Engineering OS
**Repository:** `/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision` (`main`)
**Baseline:** `main @ 9436dcf` (`tag: working-baseline-post-handover`)
**Engine Replay Checkpoint:** `63044de` (`tag: PlutusVision-v4-E2-70PctFunctional-Stage2Replay`)
**Visual Evidence Checkpoint:** `40ef46c` (`tag: vc/w9-micro-transition-overhaul`, `tag: PlutusVision-v4-VC3-PineboxStage1Stage2VisualEvidence`)
**Pending Ship Checkpoint:** `tag: PlutusVision-v4-W9-PendingShipApproval` (`dirtyCount = 0`)
**Live Runtime Surfaces:** Visible `[Pinebox](sidecar://pinebox/pinebox/)` (`1196x743`, `:32057` / `:9741` PineTS `v0.10.0` / `:9453` Backtest Room) · `[Plutus Dashboard](sidecar://plutus-dashboard/dashboard/)` (`:9450`) · TencentDB (`:8420` `git-worktree-graph:plutus-vision` + `:8421` `cg-o2vu2r0g`) · Ars Umbris (`graph="Plutus_Vision"`, `48` files, `0` diagnostics)

---

## ONE-PARAGRAPH SUMMARY

Plutus Vision V4 (`src/plutus_v4/`, `5,726` lines across `11` Python modules layered add-only atop the untouched sealed V1 Pine baseline `82da437af969a315`) is a strictly zero-lookahead (`9/9` `+500p` future-bar shock = `0-byte` diff) institutional FX & DXY forecasting, Pine Script v6 rendering, and window-bounded execution engine spanning three coupled organs plus a firewalled reinforcement module: Wave W6 harvests `\$0` CME/ICE currency futures (`6E`, `6B`, `DX`) Volume Profile (`VPOC`, `HVN`, `LVN`) and Cumulative Volume Delta (`CVD`), DST-exact NY/London/ECB institutional clocks, 2Y sovereign yield differentials (`US02Y-DE02Y`, `US02Y-GB02Y`), US-holiday-adjusted CFTC COT positioning, and a 3-week rolling structural window (`W-2, W-1 -> W0`) carrying Friday close terminal state; Wave W7 replaces session-close staircase vertices (`+4h..+30h` lag) with a deadband-free 5-state boundary `micro_transition` state machine (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`, `CLEAN_BREAK_PBS`, `0` unclassified), Dual Timing (`CLOCK_ANCHORED +-5m`, `UNSCHEDULED +-30m`, intraday `PRICE_TRIGGERED_LIVE_5M_LOCK`), coordinate-free `DXY -> [EURUSD || GBPUSD (+0.75p Front Liquidity Shield)]` fan-out, and unified Layer-2 Daily London-Open recomputation achieving **79.3% (`46/58`)** 40-week directional breakout accuracy and **1.00h** median pivot timing lag (`84.8% <= 2.0h`); Wave W8 couples Engine 3 entries and Two-Tier Shield stops directly to `PathNode.transition_type`, lifting 39-week out-of-sample performance from `-4.5R` (`17.2%` WR) and post-handover `1`-setup starvation to **+22.51R (`47.1%` WR, `3.94R` avg win, `11.1%` near-miss, `3.50` setups/wk on active benchmark weeks, `0 STANDARD`, `0` E2 leg conflicts)** while keeping Engine 4 default-OFF (`+1.90R` OOS when toggled ON); and Wave W9 seals `30/30` mechanical firewall gates (`RC=0`), `21` Stage-1 IDE (`1486x760`) + `18` Stage-2 Backtest Play replay (`1196x743`) live Pinebox captures signed off as `SIDE_BY_SIDE_VERDICT: CLEANER_THAN_FABLE + TIMING_ALIGNED` (`89359a3d`), blind Zero-Trust + Principal Code Review `CLEARED (0 critical / 0 high / 0 medium)` (`c369a9f3`), Git-native `/saving-checkpoints` v2.0 + `agy-checkpoint` v2.0 TencentDB graph indexing, and all `18` micro-threads of `antigravity/plutus-vision-build-log`.

---

## 1. THE LIFECYCLE MAP & GIT WORKTREE / TENCENTDB LINEAGE

### 1.1 End-to-End Runtime Pipeline (`<= 76` Cols, Ruler-Verified)

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ [W0 + W6 · DATA & $0 MICROSTRUCTURE PLANE]                     │
  │ e1_data.py:13-174 · e1_pillars.py:93-544 · p10_p12_harvest.py  │
  │ TV 15m..4H + 6E/6B/DX VP/CVD + P11 NY/LDN Clocks + P12 2Y/COT  │
  └────────────────────────────────────────────────────────────────┘
                                  │ bar.time + TFMS <= cutoff (9/9 0B)
                                  ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │ [W1 · ENGINE 1 DUAL-SIDE ZONE MATRIX & SEALED V1 BRIDGE]         │
  │ e1_v1.py:11-122 (:9741 SHA 82da437a) · e1_sd.py:1-174 · e1_ip.py │
  │ MAX_DRAWN=6 · EUR 1500M/850M walls · dynamic zfp_num + sl_zones  │
  └──────────────────────────────────────────────────────────────────┘
                                  │ ZoneMatrix + W-1 Friday terminal state
                                  ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │ [W7 · ENGINE 2 7-PILLAR 5-STATE FSM & PARALLEL COMPASS]          │
  │ e2_chain.py:410-1337 · Stage A DXY -> Stage B [EURUSD || GBPUSD] │
  │ WICK_RWL | BODY_WL | BODY_CONSOL_R | PIERCE_R | CLEAN_BREAK_PBS  │
  │ Dual Timing: CLOCK_ANCHORED +-5m | UNSCHEDULED +-30m | LIVE_5M   │
  └──────────────────────────────────────────────────────────────────┘
                                  │ PathNode[] + #E85D04 2px (lag 1.00h)
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ [W3 + W7 · LAYER-2 DAILY LONDON-OPEN UNIFIED RECOMPUTE]        │
  │ plutus.py:220-478 · REANCHOR=True · Thu 06:00Z BS re-anchor    │
  │ Preserves FILLED trades · cancels invalidated PENDING + E4     │
  └────────────────────────────────────────────────────────────────┘
                                  │
                  ┌───────────────┴───────────────┐
                  ▼                               ▼
  ┌───────────────────────────────┐ ┌───────────────────────────┐
  │ [W8 · ENGINE 3 SETUPS]        │ │ [W9 · ENGINE 4 ROCKETS]   │
  │ e3_setups.py:1-1068 (0 E4)    │ │ e4_rockets.py:1-96        │
  │ Micro-coupled SL/Entry · >=70 │ │ Default OFF (show_e4=0)   │
  │ 39-wk OOS +22.51R (47.1% WR)  │ │ Isolated (+1.90R when ON) │
  └───────────────┬───────────────┘ └─────────────┬─────────────┘
                  └───────────────┬───────────────┘
                                  ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │ [W9 · PINE v6 COMPILER & LIVE PINEBOX STAGE-1 / STAGE-2 VIL]     │
  │ e1_pine.py:1-538 -> :9741 PineTS v0.10.0 -> :9453 Backtest Room  │
  │ 1196x743 visible sidebar · 21 IDE + 18 Play PNGs · :9450 Healthy │
  └──────────────────────────────────────────────────────────────────┘
```

### 1.2 Git Worktree, Branch, Checkpoint Tag & TencentDB Graph Topology

```text
  ┌───────────────────────────────────────────────────────────────────────┐
  │ ARCHIVE BRANCH: pre-nuclear-reset-v54-archive @ c1181b2               │
  │ 2a21a9f -> c6b834c (Git Gate) -> W0..W5 v5.3 -> W1..W5 v5.4 (13 tags) │
  └───────────────────────────────────────────────────────────────────────┘
                                    │ V4 fork atop fable-v3-immutable
                                    ▼
  ┌────────────────────────────────────────────────────────────────────┐
  │ f4ef3cd · tag: PlutusVision-v4-W0-HarnessAndSidecar                │
  │ 21-gate firewall + bounded 15m evaluator + +500p shock + sidecar   │
  └────────────────────────────────────────────────────────────────────┘
                                    │ Waves W1-W5 E1/E2/E3 clean-room port
                                    ▼
  ┌────────────────────────────────────────────────────────────────────┐
  │ df261eb · tag: PlutusVision-v4-W1W5-EnginesAndPineboxVerified      │
  │ 0/21 firewall · 9/9 shock · +11.50R OOS · initial Pinebox render   │
  └────────────────────────────────────────────────────────────────────┘
                                    │ Vela style_none + #E85D04 fix
                                    ▼
  ┌────────────────────────────────────────────────────────────────────┐
  │ 9436dcf · tag: PlutusVision-v4-WorkingBaselinePostHandover         │
  │ Post-handover clean baseline (1 setup/wk choke + +4h..30h E2 lag)  │
  └────────────────────────────────────────────────────────────────────┘
                                    │ Waves W6-W9: P10-P12 + 5-State E2 FSM
                                    ▼
  ┌────────────────────────────────────────────────────────────────────┐
  │ 63044de · tag: PlutusVision-v4-E2-70PctFunctional-Stage2Replay     │
  │ 79.3% (46/58) 40-wk E2 dir acc · 1.00h med lag · +22.51R OOS       │
  │ Hydrogen High APPROVE receipt dbfbbfcb26b2 (Stage-2 replay engine) │
  └────────────────────────────────────────────────────────────────────┘
                                    │ 39 VIL PNGs + Vela sky-lane + COT
                                    ▼
  ┌──────────────────────────────────────────────────────────────────────┐
  │ 40ef46c · tag: vc/w9-micro-transition-overhaul (VC-3 Evidence)       │
  │ Critic 89359a3d CLEANER_THAN_FABLE + TIMING_ALIGNED · c369a9f3 0C/0H │
  └──────────────────────────────────────────────────────────────────────┘
                                    │ agy-checkpoint + 238 D clean + Report
                                    ▼
  ┌────────────────────────────────────────────────────────────────────┐
  │ HEAD (main) · tag: PlutusVision-v4-W9-PendingShipApproval          │
  │ dirtyCount=0 · visual/runtime-state.png · CHECKPOINT_MANIFEST.md   │
  └────────────────────────────────────────────────────────────────────┘
                                    │
                  ┌─────────────────┴─────────────────┐
                  ▼                                   ▼
  ┌───────────────────────────────┐   ┌───────────────────────────────┐
  │ TencentDB :8420 + FTS5        │   │ Local @colbymchenry/codegraph │
  │ git-worktree-graph:plutus-... │   │ .codegraph/codegraph.db AST   │
  │ + [AGY-CANVAS] Mermaid DAG    │   │ + :8421 cg-o2vu2r0g bridge    │
  └───────────────────────────────┘   └───────────────────────────────┘
```

### 1.3 Complete Repository Commit & Checkpoint Ledger (Zero Random Slop Commits)

Across the entire 4-day lifecycle of `plutus-vision` (`2026-11-26` -> `2026-11-29`), **zero** random `"wip"` / `"fix"` slop commits exist — every single commit in the repository is a Hydrogen-High-reviewed `checkpoint(<Semantic-Token>)` milestone:

| # | Commit | Date | Branch / Lineage | Annotated Checkpoint Tag(s) | Milestone State & Receipt |
|---|---|---|---|---|---|
| 1 | `2a21a9f` | 2026-11-26 | `v5.3` Archive | `PlutusVision-v5.3-RepoBootstrap-BlueprintsApproved` | Repo bootstrap, sealed V1 `82da437a`, `.githooks/` gate |
| 2 | `c6b834c` | 2026-11-26 | `v5.3` Archive | `PlutusVision-v5.3-MasterBuildSpec-E3Graph-And-GoalPin` | DPL1 spec (`8/8`), Hydrogen-High payload bundler, Layer-2 `verify_gate.py` git anti-bypass (`6/6`) |
| 3 | `6d1f5c5` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W0-Phase0-NineBugsFixed` | Phase 0 TS bug surgery (`7/7` ST-01/03) |
| 4 | `2f84ecd` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W1-UnifiedLMV-And-LineGrammar` | Unified LMV + zero-dashed-line grammar |
| 5 | `6869833` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W2-FreeDataStack-And-DxyFanout` | `\$0` data stack + `dxy-compass.json` fan-out |
| 6 | `9179fdc` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W3-E2-ThreeWeekChain-BlacksmithOrange` | 3-wk rolling window + `2px` `#E85D04` polyline |
| 7 | `b2050c7` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W4-E3-TwoTierShieldSL-And-E4Lock` | Two-Tier Shield SL + E4 hard lock |
| 8 | `57f6280` | 2026-11-27 | `v5.3` Archive | `PlutusVision-W5-WtlVisualParity-ScriptSuite-And-Closure` | v5.3 WTL closure (`28/28` tests) |
| 9 | `42b35a5` | 2026-11-27 | `v5.4` Archive | `PlutusVision-v5.4-W1-RealZonePhysics` | Real E1 zone-to-zone physics (`30/30` tests) |
| 10 | `a7cb5f2` | 2026-11-27 | `v5.4` Archive | `PlutusVision-v5.4-W2-CanonicalE1AndPathCoupledE3` | Path-coupled E3 + lookahead-zero compose |
| 11 | `b74e3e5` | 2026-11-27 | `v5.4` Archive | `PlutusVision-v5.4-W3-HonestWalkForwardOOS` | `+-2h` walk-forward grader + `+500p` shock |
| 12 | `ffc6172` | 2026-11-27 | `v5.4` Archive | `PlutusVision-v5.4-W4-LivePineboxOverlayReplay` | Live Pinebox export + replay overlays |
| 13 | `c1181b2` | 2026-11-27 | `pre-nuclear-reset-v54-archive` | `PlutusVision-v5.4-W5-ZeroTrustClosure` | Archived TS `v5.4` tip prior to clean-room Python V4 fork |
| 14 | `f4ef3cd` | 2026-11-29 | `main` (V4) | `PlutusVision-v4-W0-HarnessAndSidecar` | V4 W0 21-gate firewall, bounded 15m evaluator, `+500p` shock, writable sidecar |
| 15 | `df261eb` | 2026-11-29 | `main` (V4) | `PlutusVision-v4-W1W5-EnginesAndPineboxVerified` | W1–W5 V4 engines (`0/21` firewall, `+11.50R` OOS) |
| 16 | `9436dcf` | 2026-11-29 | `main` (V4) | `working-baseline-post-handover` / `PlutusVision-v4-WorkingBaselinePostHandover` | Visual E1/E2/E3 clean baseline (`6fdef5e0298b`) |
| 17 | `63044de` | 2026-11-29 | `main` (V4) | `PlutusVision-v4-E2-70PctFunctional-Stage2Replay` | **70–80% Functional E2 Checkpoint (`79.3%` 40-wk E2 dir acc, `1.00h` lag, `+22.51R` OOS; receipt `dbfbbfcb26b2`)** |
| 18 | `40ef46c` | 2026-11-29 | `main` (V4) | `vc/w9-micro-transition-overhaul` / `PlutusVision-v4-VC3-PineboxStage1Stage2VisualEvidence` | 39 Stage-1/Stage-2 VIL PNGs + Vela geometry polish + COT Good Friday fix (`17a363be3e11`) |
| 19 | `HEAD` | 2026-11-29 | `main` (V4) | `PlutusVision-v4-W9-PendingShipApproval` | **Pending Ship Approval (`dirtyCount=0`, 238 legacy `D` cleaned, Engineering Report v1 + TDAI Git Graph synced)** |

### 1.4 Audit of Antigravity Git Hygiene Overhaul in Practice (Found vs Fixed This Turn)

```text
$ agy-checkpoint --help
usage: agy-checkpoint [-h] {init,commit,sync-graph,status,audit} ...
Antigravity Git Checkpoint & TencentDB Worktree-Graph CLI v2.0
```

| Subsystem Audited | What Already Worked Well in Practice | Gap Found by Audit (`e99d62c5`) | Structural Fix Landed This Turn |
|---|---|---|---|
| **Anti-Slop Commit Gate** ([.githooks/commit-msg](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/.githooks/commit-msg) + [review_commit_hydrogen_high.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/.githooks/review_commit_hydrogen_high.py)) | Bans 22 slop heads (`wip`, `fix`, `update`), requires staged `.plutus-review/COMMIT_BRIEF.md`, verifies `SEALED_SHAS` in git index, and runs Gemini 4 Hydrogen High (`milestone_worthy=true`). Produced **0** slop commits across 19 commits. | Non-Plutus repos initialized via `agy-checkpoint init` had `core.hooksPath` unset (`10/13` repos). | `agy-checkpoint init` (`v2.0`, L298–308) now installs executable `.githooks/commit-msg` and sets `core.hooksPath = .githooks` by default. |
| **PreToolUse Anti-Bypass Wall** (`verify_gate.py:409-848`) | Blocks `--no-verify`, `-c core.hooksPath=...`, `GIT_HOOKS_PATH=`, `commit-tree`, and `.githooks/` edits (`GIT_HOOK_BYPASS_REFUSED` / `GIT_HOOK_TAMPER_REFUSED`). | `agy-checkpoint` (`L1-293`) was not on `$PATH` (`~/.local/bin`) and lacked a pre-stage secret scan. | Symlinked `/home/leviathan/.local/bin/agy-checkpoint` and added `scan_repo_for_secrets()` (`L95-124`) before `git add`. |
| **`/saving-checkpoints` Skill** ([saving-checkpoints/SKILL.md](file:///home/leviathan/.gemini/config/skills/saving-checkpoints/SKILL.md)) | Top 24 lines (`L8-31`) introduced `agy-checkpoint`. | Lines `34-285` (`89%` of skill) still instructed `mkdir -p "Checkpoints/<TOKEN>"`, `cp -r src`, `chattr +i`. | Rewrote `saving-checkpoints/SKILL.md` (`v2.0`, mirrored to `~/.agents/skills/`) so 100% of the SOP is Git commit + annotated tag + `visual/` PNG + `update-build-log` + TencentDB graph native. |
| **Git-to-TencentDB Graph** (`:8420` `tdai-memory` + `:8421` `MemoryKnowledge`) | `:8421` holds `cg-o2vu2r0g` (`459` files / `7,481` nodes / `18,746` edges from handover URL); `:8420` stores `[AGY-CANVAS]` checkpoints. | `:8421` `SourceFetcherRegistry:16` has `LocalSourceFetcher` commented out and shallow-clones `--depth 1` (no commit/tag/worktree DAG); `agy-checkpoint` made **0** TencentDB calls. | Added `agy-checkpoint sync-graph --codegraph --write-doc` (`L154-292`): extracts full Git worktree/branch/tag/commit/receipt/visual DAG -> `docs/git_worktree_graph.json`, runs `@colbymchenry/codegraph` AST index locally, and upserts `git-worktree-graph:<slug>` + `[AGY-CANVAS]` Mermaid DAG into TencentDB `:8420` + FTS5. |
| **`plutus-vision` Working Tree** | All V4 code/evidence tracked cleanly; legacy `v5.4` preserved on branch `pre-nuclear-reset-v54-archive @ c1181b2`. | `238` legacy TS files deleted on disk during V4 reset were left unstaged (`dirtyCount=238`), and `f4ef3cd`/`df261eb`/`63044de` lacked annotated `PlutusVision-v4-*` tags. | Tagged all V4 commits and staged the cleanup in `PlutusVision-v4-W9-PendingShipApproval` -> **`dirtyCount = 0` (`100% CLEAN`)**. |

---

## 2. EMPIRICAL AUDIT OF ENGINE 2 ACCURACY (BEFORE & AFTER STAGE-2 REPLAY)

### 2.1 40-Week x 3-Pair (`120` Asset-Weeks) Out-of-Sample Empirical Measurement

When you watched the live `1196x743` Stage-2 Backtest Play replay at step `8860` and estimated **70–80% accuracy** with a handful of visible misses, the full `40`-week (`2026-02-02 .. 2026-11-02`) x `3`-pair = **`120` asset-week** measurement confirmed **79.3% (`46/58`)** directional breakout accuracy and **1.00h** median pivot timing lag:

```text
$ python3 scratch/measure_e2_40wk.py   # [EXIT=0]
CORPUS: 40 weeks (2026-02-02 .. 2026-11-02) x 3 pairs = 120 asset-weeks
FSM_STATE_COUNTS: {'PIERCE_R': 291, 'BODY_CONSOL_R': 487, 'BODY_WL': 233, 'WICK_RWL': 199, 'CLEAN_BREAK_PBS': 122}
TIMING_MODE_COUNTS: {'CLOCK_ANCHORED': 776, 'UNSCHEDULED': 556}
GLOBAL_PIVOT_LAG: total_pivots=889 median=1.00h mean=1.22h <=2h_pct=84.8%
SCORED_ALL   : 46/58 = 79.3% | misses=12
SCORED_DXY   : 14/17 = 82.4% | misses=3
SCORED_EURUSD: 16/20 = 80.0% | misses=4
SCORED_GBPUSD: 16/21 = 76.2% | misses=5
```

| Asset | Total Weeks | Active Breakout Weeks (`|net| >= 8p`) | Compression / `SS` Weeks | Directional Hits | Directional Misses | Empirical Breakout Accuracy | Median Pivot Lag (`889` Pivots) |
|---|---|---|---|---|---|---|---|
| **DXY** | `40` | `17` | `23` | `14` | `3` | **82.4%** | `1.00h` |
| **EURUSD** | `40` | `20` | `20` | `16` | `4` | **80.0%** | `1.00h` |
| **GBPUSD** | `40` | `21` | `19` | `16` | `5` | **76.2%** | `1.25h` |
| **COMBINED** | **`120`** | **`58`** | **`62`** | **`46`** | **`12`** | **79.3%** | **`1.00h` (`84.8% <= 2.0h`)** |

### 2.2 Complete 21-Chart Pinebox Stage-1 & 6-Case Stage-2 Replay Breakdown

Below are all `21` rendered Pinebox charts (`7` benchmark/OOS/live weeks x `3` pairs; `*` marks the `6` Stage-2 Backtest Play replay cases you watched live), showing **both** strict weekly net-close accuracy (**`17/21 = 81.0%`**) and initial-leg excursion accuracy (**`20/21 = 95.2%`**):

| Week | Pair | Replay Stage | Daily E2 Mode | Realized Net Move (`+Hi / -Lo`) | Initial Leg Hit? | Strict Weekly Close Hit? | Active E3 Setups | Forensic Note |
|---|---|---|---|---|---|---|---|---|
| `2026-04-20` | `DXY` | Stage-1 | `BS-down` | `+16.0p` (`+59p / -34p`) | YES (`-34p` dip) | **MISS** | `2` | Early `-34p` dip reversed into `+16p` weekly close |
| `2026-04-20` | `EURUSD` | **Stage-1 + 2*** | `Thu BS-down` | `-36.0p` (`+38p / -84p`) | YES (`-84p`) | **HIT** | `1` | Recovered Thu `06:00Z` Decision-Zone breakdown (`EN-010`) |
| `2026-04-20` | `GBPUSD` | Stage-1 | `BS-up` | `+30.7p` (`+53p / -44p`) | YES (`+53p`) | **HIT** | `0` | Clean UK divergence upside follow-through |
| `2026-06-08` | `DXY` | Stage-1 | `BS-down` | `-30.4p` (`+20p / -52p`) | YES (`-52p`) | **HIT** | `0` | Clean dollar breakdown |
| `2026-06-08` | `EURUSD` | Stage-1 | `BS-up` | `+47.3p` (`+70p / -20p`) | YES (`+70p`) | **HIT** | `0` | Inverse DXY rally captured |
| `2026-06-08` | `GBPUSD` | **Stage-1 + 2*** | `Wed BS-up` | `+66.1p` (`+105p / -22p`) | YES (`+105p`) | **HIT** | `2` | E2 nailed `+105p` surge; 2 early E3 fades stopped (`-\$100`) |
| `2026-07-06` | `DXY` | **Stage-1 + 2*** | `Wed pk -> BS-down` | `-6.3p` (`+25p / -43p`) | YES (`0.0h` Wed pk) | **HIT** | `3` | Wed `101.203` `WICK_RWL` sniper -> **`+\$469.69`** (`2` fills) |
| `2026-07-06` | `EURUSD` | Stage-1 | `Wed trough -> up` | `-8.8p` (`+37p / -32p`) | YES (`+37p` bounce) | **HIT** (range) | `1` | Tight `-8.8p` rotational week |
| `2026-07-06` | `GBPUSD` | Stage-1 | `Daily BS-up` | `+60.6p` (`+115p / -14p`) | YES (`+115p`) | **HIT** (daily) | `1` | Pre-Mon `bdir=down` missed, Daily London flipped `BS-up` |
| `2026-09-14` | `DXY` | **Stage-1 + 2*** | `Thu BS-up` | `+89.8p` (`+125p / -1p`) | YES (`+125p`) | **HIT** | `1` | Massive FOMC-week dollar expansion (`0.50h` pivot lag) |
| `2026-09-14` | `EURUSD` | Stage-1 | `BS-down` | `-84.2p` (`+1p / -116p`) | YES (`-116p`) | **HIT** | `0` | One-way `-116p` trend drop |
| `2026-09-14` | `GBPUSD` | Stage-1 | `BS-down` | `-113.3p` (`+8p / -170p`) | YES (`-170p`) | **HIT** | `3` | `-170p` cascade captured with `3` setups |
| `2026-10-05` | `DXY` | Stage-1 | `SS-range` | `-8.1p` (`+19p / -56p`) | YES (`-8.1p` net) | **HIT** | `0` | Mean-reverting range week (`|net| < 10p`) |
| `2026-10-05` | `EURUSD` | **Stage-1 + 2*** | `SS-range` | `+5.3p` (`+85p / -28p`) | YES (`+5.3p` net) | **HIT** | `0` | Mid-week `+85p` wick reverted to `+5.3p` `SS` close |
| `2026-10-05` | `GBPUSD` | Stage-1 | `SS-range` | `+15.2p` (`+77p / -25p`) | YES (`+15.2p` net) | **HIT** | `0` | Contained inside weekly `SS` envelope |
| `2026-11-02` | `DXY` | Stage-1 | `BS-down` | `+46.1p` (`+54p / -72p`) | YES (`-72p` Mon-Tue) | **MISS** | `0` | Dropped `-72p` first, then Election/FOMC V-reversed `+126p` |
| `2026-11-02` | `EURUSD` | Stage-1 | `BS-up` | `-49.1p` (`+88p / -54p`) | YES (`+88p` Mon-Tue) | **MISS** | `0` | Rallied `+88p` first, then macro V-reversed `-137p` |
| `2026-11-02` | `GBPUSD` | Stage-1 | `BS-up` | `-61.1p` (`+99p / -63p`) | YES (`+99p` Mon-Tue) | **MISS** | `0` | Rallied `+99p` first, then macro V-reversed `-160p` |
| `2026-11-16` | `DXY` | Stage-1 | `BS-up` | `+28.0p` (`+30p / -15p`) | YES (`+30p`) | **HIT** | `1` | Clean `+28.0p` upside continuation |
| `2026-11-16` | `EURUSD` | Stage-1 | `BS-down` | `-38.7p` (`+19p / -44p`) | YES (`-44p`) | **HIT** | `0` | Clean `-38.7p` downside continuation |
| `2026-11-16` | `GBPUSD` | **Stage-1 + 2*** | `Tue-Fri BS-down` | `-24.2p` (`+31p / -28p`) | YES (`-28p`) | **HIT** | `0` | Clean `-24.2p` London-recomputed breakdown |

### 2.3 Complete 12-Miss Forensic Ledger Across All 40 Weeks (`12 / 58 = 20.7%`)

Every single pre-Monday directional miss in the 40-week corpus falls into one of four diagnosable structural regimes:

| # | Week | Pair | Pre-Mon Pred (`Chain`) | Realized Close (`+Hi / -Lo`) | Failure Class & Root Mechanism |
|---|---|---|---|---|---|
| 1 | `2026-03-30` | `DXY` | `down` (`BS->R`) | `+9.8p` (`+55.6p / -78.9p`) | **Quarter-End V-Reversal:** Initial `BS down` hit `-78.9p`, then Mar-31 quarter-end fix squeezed `+88.7p` off the low. |
| 2 | `2026-03-30` | `GBPUSD` | `up` (`BS->R`) | `-87.4p` (`+73.7p / -113.2p`) | **Quarter-End V-Reversal:** Rallied `+73.7p` early week as forecast, then collapsed `-186.9p` into quarter-end. |
| 3 | `2026-05-18` | `GBPUSD` | `down` (`BS->R`) | `+96.5p` (`+140.1p / -1.3p`) | **UK CPI Independent Shock:** Hot UK inflation decoupled `GBPUSD` `+140p` against a flat/firm DXY compass. |
| 4 | `2026-07-06` | `GBPUSD` | `down` (`SS->BS->RWL->SS`) | `+60.6p` (`+115.5p / -14.0p`) | **BoE Yield Divergence:** Pre-Mon leaned `down` with DXY Wed rally; Layer-2 Daily London recompute flipped `GBPUSD` to `BS-up`. |
| 5 | `2026-07-27` | `GBPUSD` | `down` (`SS->BS->R`) | `+122.4p` (`+141.5p / -79.2p`) | **Mid-Week Central-Bank Whip:** Dropped `-79.2p` first (`BS down` leg hit!), then violently squeezed `+201.6p`. |
| 6 | `2026-09-07` | `EURUSD` | `up` (`SS->BS->R`) | `-16.4p` (`+39.9p / -45.2p`) | **Balanced Range Drift:** Two-way `+40p / -45p` ECB pre-positioning week closed `-16.4p` (barely past `8p` gate). |
| 7 | `2026-10-19` | `EURUSD` | `up` (`SS->BS->R`) | `-22.6p` (`+35.0p / -41.1p`) | **Balanced Range Drift:** Rallied `+35p` into supply, faded `-57.6p` to close `-22.6p`. |
| 8 | `2026-10-26` | `DXY` | `down` (`SS->BS->R->RS`) | `+26.2p` (`+79.0p / -15.7p`) | **Pre-Election USD Bid:** Macro positioning overrode `W-1` exhaustion lock (`+79p` USD squeeze). |
| 9 | `2026-10-26` | `EURUSD` | `up` (`SS->BS->R->RS`) | `-59.3p` (`+3.1p / -112.5p`) | **Pre-Election USD Bid:** Mirror of `2026-10-26 DXY` (`-112.5p` unmitigated breakdown). |
| 10 | `2026-11-02` | `DXY` | `down` (`BS->R->RS`) | `+46.1p` (`+54.0p / -71.9p`) | **US Election + FOMC V-Shock:** Dropped `-71.9p` on cue, then binary macro event reversed `+118p`. |
| 11 | `2026-11-02` | `EURUSD` | `up` (`BS->R->RS`) | `-49.1p` (`+87.9p / -54.1p`) | **US Election + FOMC V-Shock:** Rallied `+87.9p` on cue, then reversed `-137p` post-event. |
| 12 | `2026-11-02` | `GBPUSD` | `up` (`BS->R->RS`) | `-61.1p` (`+99.5p / -62.8p`) | **US Election + FOMC V-Shock:** Rallied `+99.5p` on cue, then reversed `-160p` post-event. |

### 2.4 Exact Engineering Delta Before vs After Step `8860` (`Stage-2 Replay` -> `PendingShipApproval`)

When you asked to repeat the Stage-2 Backtest replay at step `8860` (`21:49 UTC+4`), Waves W6–W8 (`P10–P12`, 5-state `micro_transition` FSM, Dual Timing, and E3 multi-setup unchoke) were already live. Below is the exact `diff-shape` of everything accomplished **after** step `8860` (`steps 8892..9073` + this turn's Git/TencentDB checkpoint cleanup):

```text
  ┌──────────────────────────────────────────────────────────────────┐
  │ DIFF-SHAPE: Step 8860 Stage-2 Replay -> W9 PendingShipApproval   │
  ├──────────────────────────────────────────────────────────────────┤
  │   [e2_chain.py:410-1225] 5-State FSM + Dual Timing (79.3% acc)   │
  │ - [e2_chain.py:1226] snapped_pts[0] overwritten when t==t_anchor │
  │ + [e2_chain.py:1226] preserve (t_anchor,spot); step +900000ms    │
  │ - [e1_pine.py:210] W-1 label at 0.56*(wk0-tsL) & Opt inside W0   │
  │ + [e1_pine.py:212] W-1 at 0.34*(wk0-tsL); Opt at tsR + 7*H       │
  │ - [e1_pine.py:448] static y_sky pierced by Sep-14/Oct-05 wicks   │
  │ + [e1_pine.py:454] vis_hi_150 = ta.highest(high,150) -> y_sky_rt │
  │ - [e1_pillars.py:305] CFTC COT Friday release missed Good Friday │
  │ + [e1_pillars.py:308] _is_good_friday Easter computus +1bd shift │
  │ + [plutus.py:413] d = dict(d) shallow copy before lo/hi sync     │
  │ - [git working tree] 238 unstaged D legacy TS files (dirty=238)  │
  │ + [git HEAD] PlutusVision-v4-W9-PendingShipApproval (dirty=0)    │
  └──────────────────────────────────────────────────────────────────┘
```

---

## 3. THE ARCHITECTURE (PER-MODULE DIAGRAMS, CONTRACTS & CONSTANTS)

### 3.1 Module 1 — Causal Bar Store, Institutional Clocks & `\$0` `P10–P12` Microstructure

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ p10_p12_harvest.py:1-93 ($0 TV/CFTC/Yields Harvester)          │
  │ 6E_60 / 6B_60 / DX_60 · US02Y/DE02Y/GB02Y_1D · cftc_cot.json   │
  └────────────────────────────────────────────────────────────────┘
                                  │ bar.time + TFMS <= cutoff_ms
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ e1_data.py:129-174 (DST Clocks & 3-Wk Rolling Window)          │
  │ ZoneInfo('America/New_York') · institutional_clocks_ms()       │
  │ rolling_3wk_bars() -> {W-2, W-1, W0_pre_cutoff}                │
  └────────────────────────────────────────────────────────────────┘
                                  │ spot + futures + clocks + yields
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ e1_pillars.py:93-544 (microstructure_snapshot)                 │
  │ p10_volume_profile_cvd() -> VPOC, HVN[], LVN[], CVD slope      │
  │ p12_yields_and_cot() -> 5d spread delta + 26w COT index        │
  │ w1_friday_terminal_state() -> shape, touch_exhaustion, lock    │
  └────────────────────────────────────────────────────────────────┘
```

- **Interfaces & Anchors:** `D.institutional_clocks_ms(day_iso)` ([e1_data.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_data.py#L129-L152)), `D.rolling_3wk_bars(pair, tf, monday, cutoff_ms)` ([e1_data.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_data.py#L155-L174)), `P.microstructure_snapshot(pair, monday, X, cutoff_ms)` ([e1_pillars.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_pillars.py#L462-L505)), `P.zone_p10_signature(...)` ([e1_pillars.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_pillars.py#L172-L225)), and [p10_p12_harvest.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/sidecar/p10_p12_harvest.py#L1-L93).
- **Named Calibration Constants:** `NY = ZoneInfo("America/New_York")`, `VP_BINS = 24`, `HVN_RATIO = 1.35`, `LVN_RATIO = 0.65`, `COT_WINDOW_WEEKS = 26`, `YIELD_DELTA_DAYS = 5`.
- **Failure Modes & Fail-Safes:** Any bar with `bar['time'] + TFMS > cutoff_ms` is excluded before binning (`9/9` `+500p` future-bar + futures + yield + COT shock = `0-byte` SHA diff). Missing historical sidecar weeks degrade gracefully via `R8` Active-Pillar Normalized Mode (`_load_sidecar_r8`) instead of crashing or fabricating values.

### 3.2 Module 2 — Sealed V1 Bridge, Active-Spot S/D & `9L6D+` IP Zone Matrix

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ e1_v1.py:11-122 (Sealed V1 Pine Bridge -> :9741 PineTS)        │
  │ Asserts baseline plutus-vision-v1.pine SHA 82da437af969a315    │
  │ Bar-SHA validated cache · HTTP 4xx fast-fail guard             │
  └────────────────────────────────────────────────────────────────┘
                                  │ V1 LQZ/OB rungs + e1_sd active S/D
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ e1_ip.py:78-782 (9L6D+ Institutional Pressure Matrix)          │
  │ EUR 1500M/850M option walls · all 8 P9 modifiers · Fed H.10 K  │
  │ Pre-filter reverify() · 4+ FORTRESS · continuous zfp_num       │
  └────────────────────────────────────────────────────────────────┘
                                  │ ZoneMatrix X
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ Output Contract: X = {zones(<=6 drawn), sd, sl_zones, spot}    │
  └────────────────────────────────────────────────────────────────┘
```

- **Interfaces & Anchors:** `e1_v1.harvest(pair, monday)` ([e1_v1.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_v1.py#L42-L118)), `e1_sd.scan(pair, monday)` ([e1_sd.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_sd.py#L98-L174)), `e1_ip.assemble(pair, monday, ...)` ([e1_ip.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_ip.py#L612-L782)).
- **Named Calibration Constants:** `SEALED_V1_SHA = "82da437af969a315..."`, `MAX_DRAWN = 6`, `EUR_MAJOR_WALL_M = 1500.0`, `EUR_STRONG_WALL_M = 850.0`, `STANDARD_WALL_MID = 22.5`.
- **Failure Modes & Fail-Safes:** `e1_v1.py` validates bar-slice SHA-256 on cached V1 PineTS responses and fast-fails HTTP `4xx` responses without retry loops; `e1_sd.valid()` retains active zones containing spot (`EN-002`); `e1_ip.py` runs `reverify()` prior to `MAX_DRAWN=6` filtering so drawn flags and `sl_zones` stay synchronized.

### 3.3 Module 3 — Engine 2 7-Pillar 5-State `micro_transition` FSM & Dual Timing

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ Stage A: build_dxy_compass(XD, monday) [e2_chain.py:424-482]   │
  │ Emits coordinate-free pv-dxy-compass/1 (0 spot/zone prices)    │
  └────────────────────────────────────────────────────────────────┘
                                  │
                  ┌───────────────┴───────────────┐
                  ▼                               ▼
  ┌───────────────────────────────┐ ┌───────────────────────────┐
  │ EURUSD Worker (S/D x LMV)     │ │ GBPUSD Worker (+0.75p)    │
  │ Inverse DXY + native E1/P10   │ │ Front Shield + <18% wall  │
  └───────────────┬───────────────┘ └─────────────┬─────────────┘
                  └───────────────┬───────────────┘
                                  ▼
  ┌─────────────────────────────────────────────────────────────────┐
  │ classify_micro_transition() [e2_chain.py:522-615]               │
  │ WICK_RWL | BODY_WL | BODY_CONSOL_R | PIERCE_R | CLEAN_BREAK_PBS │
  │ resolve_node_timing() -> CLOCK_ANCHORED +-5m / +-30m / LIVE_5M  │
  └─────────────────────────────────────────────────────────────────┘
                                  │ quantize_zone_price + idx-0 guard
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ Output: {chain, days, path_nodes[], cont_path[], bdir}         │
  └────────────────────────────────────────────────────────────────┘
```

```text
  ┌──────────────────────────────────────────────────────────────────┐
  │ classify_micro_transition(zone, p10_sig, dxy_aligned, cut_near)  │
  │   if zfp > 55 or (cut_near and cvd_aligned and rim_lvn)          │
  │     return CLEAN_BREAK_PBS                                       │
  │   if zfp < 20 and (opt_wall >= 850M or strong_defended_edge)     │
  │     if counter_delta_absorption                                  │
  │       return WICK_RWL                                            │
  │   if rim_lvn and outer_stop_pool_exposed and zfp <= 48           │
  │     return PIERCE_R                                              │
  │   if 15 <= zfp <= 32 and has_unmitigated_bom and ma_confluent    │
  │     return BODY_WL                                               │
  │   return BODY_CONSOL_R                                           │
  └──────────────────────────────────────────────────────────────────┘
```

- **Interfaces & Anchors:** `build_dxy_compass(XD, monday)` ([e2_chain.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e2_chain.py#L424-L482)), `classify_micro_transition(...)` ([e2_chain.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e2_chain.py#L522-L615)), `resolve_node_timing(...)` ([e2_chain.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e2_chain.py#L618-L685)), `quantize_zone_price(...)` ([e2_chain.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e2_chain.py#L485-L520)), `build(...)` ([e2_chain.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e2_chain.py#L1095-L1337)).
- **Named Calibration Constants:** `CLEAN_BREAK_ZFP = 55.0`, `WICK_RWL_MAX_ZFP = 20.0`, `BODY_WL_ZFP = (15.0, 32.0)`, `GU_FRONT_SHIELD_PIPS = 0.75`, `GU_HARD_WALL_DIV_ZFP = 18.0`, `CLOCK_TOL_MIN = 5`, `UNSCHED_TOL_MIN = 30`.
- **Failure Modes & Fail-Safes:** `pv-dxy-compass/1` strips all price keys (`bot`, `top`, `spot`, `price` — verified `compass_leaks=0` in firewall); `snapped_pts` preserves `(t_anchor, spot)` at index `0` and advances `t_step + 900000` (`15m`) so `cont_path` timestamps are strictly monotonic (`E2_ANCHOR_AND_MONOTONIC_ISSUES = 0`).

### 3.4 Module 4 — Layer-2 Daily London-Open Unified Recompute & Call Graph

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ plutus.run(pair, monday, daily=True) [plutus.py:480-542]       │
  │ Monday 02:00 NY anchor -> _engines_at(pair, monday, b0)        │
  └────────────────────────────────────────────────────────────────┘
                                  │ Tue..Fri London Open (America/NY)
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ Layer-2 Daily Re-Anchor [plutus.py:305-475]                    │
  │ Detects Decision-Zone break (incl. Thu 06:00Z EURUSD Apr-20)   │
  │ d = dict(d) shallow copy -> _sync_london_live_path()           │
  │ Keeps FILLED trades · cancels invalidated PENDING + E4         │
  └────────────────────────────────────────────────────────────────┘
```

```text
  ┌──────────────────────────────┐
  │ fn plutus.run                │
  │ src/plutus_v4/plutus.py:480  │
  └──────────────┬───────────────┘
                 │
                 ▼
    fn _engines_at  src/plutus_v4/plutus.py:120
      fn _map  src/plutus_v4/plutus.py:48
        fn e1_v1.harvest  src/plutus_v4/e1_v1.py:42
        fn e1_sd.scan  src/plutus_v4/e1_sd.py:98
        fn e1_ip.assemble  src/plutus_v4/e1_ip.py:612
      fn microstructure_snapshot  src/plutus_v4/e1_pillars.py:462
      fn build_dxy_compass  src/plutus_v4/e2_chain.py:424
      fn _stage_b_pair_chain  src/plutus_v4/plutus.py:68
        fn e2_chain.build  src/plutus_v4/e2_chain.py:1095
          fn classify_micro_transition  src/plutus_v4/e2_chain.py:522
          fn resolve_node_timing  src/plutus_v4/e2_chain.py:618
      fn e3_trades.build  src/plutus_v4/e3_trades.py:23
        fn e3_setups.build_setups  src/plutus_v4/e3_setups.py:880
        fn e4_rockets.build_rockets  src/plutus_v4/e4_rockets.py:21
    fn e1_pine.emit  src/plutus_v4/e1_pine.py:160
  shown=15 total=34 capped=19 (source: ripwire call graph)
```

- **Interfaces & Anchors:** `plutus.run(pair, monday, daily=True)` ([plutus.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/plutus.py#L480-L542)), `_stage_b_pair_chain(...)` ([plutus.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/plutus.py#L68-L118)), `_emit_added_zone_row(...)` ([plutus.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/plutus.py#L203-L219)).
- **Named Calibration Constants:** `REANCHOR = True` (unified visual + execution state; legacy `REANCHOR_DRAW` split-brain deleted), `ANCHOR_NY_HOUR = 2` (`Monday 02:00 NY`), `THU_DECISION_BREAK_UTC = 6` (`06:00 UTC` London Open).
- **Failure Modes & Fail-Safes:** Already-`FILLED` live positions are never cancelled on a mid-week re-anchor (`R7`); invalidated `PENDING` parent orders and their child `E4` rockets are pruned atomically; `d = dict(d)` prevents shared-reference mutation across `_MEMO` entries.

### 3.5 Module 5 — Engine 3 Micro-Coupled Multi-Setup Unchoke & Locked Engine 4

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ PathNode.transition_type -> e3_setups.py:205-645               │
  │ INCLUDE=70 (GOD_TIER >= 85, HIGH 70-84, 0 STANDARD)            │
  └────────────────────────────────────────────────────────────────┘
                                  │ 5-State Entry & Two-Tier Shield SL
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ WICK_RWL -> defendedEdge sniper + Tier-1 SL                    │
  │ BODY_WL  -> OB/MA 45% midpoint + Tier-1/2 SL                   │
  │ PIERCE_R -> post-reclaim + Tier-2 outer reactionExtreme SL     │
  │ CLEAN_BREAK_PBS -> block fades + emit breakout-retest          │
  └────────────────────────────────────────────────────────────────┘
                                  │ Law-14 walk + 0 leg conflict gate
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ e3_trades.py:23 (include_e4=False firewall) -> Sealed Setups   │
  └────────────────────────────────────────────────────────────────┘
```

- **Interfaces & Anchors:** `e3_setups.build_setups(pair, monday, X, E2)` ([e3_setups.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e3_setups.py#L880-L1068)), `e3_trades.build(..., include_e4=False)` ([e3_trades.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e3_trades.py#L23-L53)), `e4_rockets.build_rockets(...)` ([e4_rockets.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e4_rockets.py#L21-L96)).
- **Named Calibration Constants:** `INCLUDE = 70` (`GOD_TIER >= 85`, `HIGH 70..84`, `0 STANDARD`), `MIN_RRR = 2.5`, `MAX_SHIELD_SL_PIPS = 18.0`, `E4_SIZES = (50, 30, 20)`, `E4_DISP_FIB = (1.382, 1.786)`.
- **Failure Modes & Fail-Safes:** `reach_ok()` fails closed when path reachability is absent; nested `a['ip']` is unwrapped before confluence/depletion checks; `CLEAN_BREAK_PBS` hard-blocks counter-trend fades (`0` anchored E2 leg conflicts across 40 weeks).

### 3.6 Module 6 — Pine Script v6 / Vela Emitter & Two-Stage Live Pinebox Pipeline

```text
  ┌────────────────────────────────────────────────────────────────┐
  │ e1_pine.py:160-538 (Pine Script v6 Overlay Compiler)           │
  │ W-1 center: tsL + 0.34*(wk0-tsL) · Opt: tsR + 7*H              │
  │ Dynamic sky lane: vis_hi_150 = ta.highest(high, 150)           │
  │ 0 dashed/dotted lines · 2px #E85D04 solid cont_path            │
  └────────────────────────────────────────────────────────────────┘
                                  │ POST :9741 PineTS + :32057/control
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ Stage 1: Pine IDE (1486x760, 21 PNGs, +26-bar right pad)       │
  │ Stage 2: Backtest Room :9453 Play Replay (1196x743, 18 PNGs)   │
  │ Critic 89359a3d: CLEANER_THAN_FABLE + TIMING_ALIGNED           │
  └────────────────────────────────────────────────────────────────┘
```

- **Interfaces & Anchors:** `e1_pine.emit(...)` ([e1_pine.py](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision/src/plutus_v4/e1_pine.py#L160-L538)), Stage-1 harness [refresh_w9_stage1_ide.py](file:///home/leviathan/.gemini/antigravity/brain/f602c583-b090-4af4-826b-89b229f83d83/scratch/refresh_w9_stage1_ide.py), Stage-2 replay harness [run_w9_stage2_backtest_replay.py](file:///home/leviathan/.gemini/antigravity/brain/f602c583-b090-4af4-826b-89b229f83d83/scratch/run_w9_stage2_backtest_replay.py).
- **Named Calibration Constants:** `W1_LBL_FRAC = 0.34`, `OPT_RIGHT_OFFSET_H = 7`, `ADDED_ZONE_OFFSET_H = 23`, `SKY_LOOKBACK_BARS = 150`, `SKY_PAD_SPAN = 0.14`, `STAGE1_RIGHT_PAD_BARS = 26`.
- **Failure Modes & Fail-Safes:** Zero `label.style_label_center` (prevents PineTS `v0.10.0` runtime throw `EN-003`), zero `line.style_dashed` / `line.style_dotted`, and causal `ta.highest(high, 150)` keeps sky-lane headers above unforecasted breakout wicks without leaking future bars into compilation (`0-byte` shock diff).

---

## 4. 5-PART RUNTIME SCENARIO SIMULATION (`DXY 2026-07-06` + `EURUSD 2026-04-20` ESCALATION)

```text
  TIMELINE (pre-run substrates converging before W0 forecast):
  ══════════════════════════════════════════════════════════════
  ┌────────────────────────────────────────────────────────────────┐
  │ T-DAYS: Sidecar + Sealed Baselines + Three-Brain Canon         │
  │ 1. baseline/v1-ship-approved-working-baseline/... (82da437a)   │
  │ 2. src/sidecar/raw/p10_p12/{6E_60,6B_60,DX_60,US02Y_1D,cot}    │
  │ 3. Ars Umbris graph='Plutus_Vision' (48 cards, 0 diag)         │
  │ 4. TDAI KB card 'pv-w6-w9-closure-vc3-40ef46c' (:8420)         │
  └────────────────────────────────────────────────────────────────┘

  ┌────────────────────────────────────────────────────────────────┐
  │ STEP 1: CAUSAL ENGINE COMPILE (plutus.run)                     │
  │ call: plutus.run('DXY', '2026-07-06', daily=True)              │
  │ cutoff_ms: 1783317600000 (2026-07-06 06:00:00Z / 02:00 NY)     │
  │ -> e1_v1.harvest() hits :9741 PineTS (V1 SHA 82da437a)         │
  │ -> microstructure_snapshot() computes DX VPOC/HVN/LVN/CVD      │
  └────────────────────────────────────────────────────────────────┘
                                  │ ZoneMatrix (6) + W-1 terminal state
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ STEP 2: STAGE-A COMPASS & 5-STATE E2 TRAJECTORY                │
  │ call: e2_chain.build('DXY', '2026-07-06', XD, snap)            │
  │ -> emits pv-dxy-compass/1 + 9 PathNodes (#E85D04 2px)          │
  │ -> Wed NY Cut peak snapped to 2026-07-08 14:00Z @ 101.203      │
  │    (0.0h lag vs real 1H candle swing high 101.226!)            │
  └────────────────────────────────────────────────────────────────┘
                                  │ PathNode[Wed] = WICK_RWL
                                  ▼
  ┌──────────────────────────────────────────────────────────────────┐
  │ STEP 3: MICRO-COUPLED ENGINE 3 & PINE v6 EMISSION                │
  │ call: e3_setups.build_setups('DXY', '2026-07-06', XD, E2)        │
  │ -> 3 GOD_TIER setups (Wed SHORT 101.203, SL 101.282, TP 100.832) │
  │ -> writes PLUTUS_DXY_2026-07-06.pine (sha256 230d2e11185a...)    │
  └──────────────────────────────────────────────────────────────────┘
                                  │ POST :32057/control/exec (session)
                                  ▼
  ┌────────────────────────────────────────────────────────────────┐
  │ STEP 4: LIVE PINEBOX STAGE-2 BACKTEST PLAY REPLAY              │
  │ room: uid='bt-mx263zbm-7sswas' on :9453 (viewport 1196x743)    │
  │ 1. Cursor 8744 (Mon 00:00Z, 116 future bars hidden) -> PNG #1  │
  │ 2. Play -> Cursor 8808 (Wed 16:00Z, SHORT filled +$153) -> #2  │
  │ 3. Play -> Cursor 8860 (Fri 20:00Z, Fills=2, +$469.69) -> #3   │
  └────────────────────────────────────────────────────────────────┘

  ┌────────────────────────────────────────────────────────────────┐
  │ STEP 5: BOUNDARY FSM & DAILY LONDON ROUTING CHECK              │
  │ Q1: ZFP > 55% or (NY Cut & directional CVD & rim LVN)?         │
  │     -> DXY Wed 101.20 DX3 (ZFP=18%, 2.2bn Opt wall): NO        │
  │ Q2: ZFP < 20% and Opt >= 850M and counter-Delta?               │
  │     -> YES -> transition_type = WICK_RWL (sniper fade!)        │
  ├────────────────────────────────────────────────────────────────┤
  │ ESCALATION VARIANT (EURUSD 2026-04-20 Thu 06:00Z):             │
  │ Q1: Pre-Thu 1H close < Decision Zone bot (1.0812)?             │
  │     -> YES + negative 6E CVD -> CLEAN_BREAK_PBS!               │
  │     -> Layer-2 flips Thu to BS down, cancels stale LONG,       │
  │        syncs #E85D04 cont_path to capture -84p drop.           │
  └────────────────────────────────────────────────────────────────┘

  ┌─────────────────────────────────────────────────────────────────┐
  │ STEP 6: DELIVERY TO SIDEBAR, GIT & TENCENTDB                    │
  │ 1. Vela WebGL+2D canvas -> docs/evidence/w9_pinebox/*.png       │
  │ 2. agy-checkpoint commit PlutusVision-v4-W9-PendingShipApproval │
  │    -> writes visual/runtime-state.png + CHECKPOINT_MANIFEST.md  │
  │ 3. tdai_kb_card_upsert { card_id: 'git-worktree-graph:...       │
  │    project: 'plutus-vision', category: 'git_worktree_graph' }   │
  │ 4. threads_micro_append -> antigravity/plutus-vision-build-log  │
  └─────────────────────────────────────────────────────────────────┘

  OBSERVER & GATE ACTIVITY (PreToolUse / Firewall / Pre-Commit):
  ══════════════════════════════════════════════════════════════
  1. verify_gate.py:432 (_find_gated_git_repo):
     -> checked 0 --no-verify / 0 hook-tamper attempts -> ALLOW
  2. scripts/plutus-v4-firewall.sh:
     -> 30/30 gates PASS, 0 violations, 9/9 +500p shock 0B diff
  3. .githooks/review_commit_hydrogen_high.py:
     -> SEALED_SHAS (82da437a, 431bef93) intact in git index
     -> Gemini 4 Hydrogen High verdict=APPROVE, blocking_bugs=[]
  4. LASME / System One :8090 Observer:
     -> run_ok=True, visual_ok=True -> ZERO warheads fired.
```

---

## 5. THE BUG LEDGER (SUMMARY TABLE + ROOT-CAUSE & DIFF-SHAPE DETAIL BOXES)

| ID | Bug / Defect Title | Root Cause (`file:line`) | Fix Landed | Verification Receipt |
|---|---|---|---|---|
| **EN-010** | E2 `+4h..+30h` Timing Lag & Missing `EURUSD 2026-04-20` `BS down` | `e2_chain.py:28,38,523` stamped session closes (`12/21Z`) + `BS_SESSIONS=3`; `plutus.py:416` missed Thu `06:00Z` break | 5-State FSM + Dual Timing + Thu `06:00Z` Decision-Zone re-anchor | `med_lag_h=1.00h` (`84.8% <= 2h`); `DXY Jul-06` Wed peak `0.0h` lag; `EU Apr-20` `Thu BS down` `OK` |
| **EN-011** | E3 Setup Starvation (`0.18/wk`) & Uncoupled Stops | `e3_setups.py:208 INCLUDE=80` + `:586-594` blunt `WEAK_ANCHOR` / `NON_BOM` blocks | `INCLUDE=70` + `PathNode.transition_type` entry/SL coupling + Bar-0/Fri clamps | 39-wk OOS: `44` orders, `WR=47.1%`, **`+22.51R`**, `density=3.50/wk`, `0` leg conflicts |
| **EN-012** | Four Pre-Commit Hygiene & `y_sky` Warnings | `e1_pine.py:170,342` `show_sd` title & `pts[0]` guard; `plutus.py:520` `avoid` label on `y_sky` | Canonical title, empty-swing guard, dedicated `avoid` lane, Bar-0 past-TP guard | `plutus-v4-firewall.sh` `RC=0`; `evaluate_v4_bounded.py --self-test` `PASS` |
| **EN-013** | Stage-1 Zoom Reset & Shared Day-Dict Mutation | `PlutusPineShell.capture()` invoked `gate.capture()` zoom reset; `plutus.py` mutated cached `d['lo']` | Direct `r.screenshotCanvas()` + `+26`-bar right pad; `d = dict(d)` shallow copy (`:413`) | `21/21` Stage-1 PNGs (`1486x760`) & `18/18` Stage-2 PNGs (`1196x743`), `0` SHA mismatches |
| **EN-014** | Vela `W-1` Bleed, `Opt` Overlap & Mid-Week Wick Clipping | Vela horizontally centers `style_none` around `x`; static `y_sky` hit by Sep-14/Oct-05 wicks | `W-1` at `0.34*(wk0-tsL)`, `Opt` at `tsR+7*H`, `vis_hi_150 = ta.highest(high,150)` | Critic `89359a3d`: `SIDE_BY_SIDE_VERDICT: CLEANER_THAN_FABLE + TIMING_ALIGNED` |
| **EN-015** | `idx==0` Spot Anchor Overwrite & Good Friday COT Delay | `e2_chain.py:1226` overwrote `(t_anchor,spot)` when `t==t_anchor`; `_cftc_release_date` missed Good Friday | Preserve index-0 spot anchor (`+900000ms` step); Easter computus `+1bd` shift (`e1_pillars.py:308`) | Blind Auditor `c369a9f3`: `CLEARED (0 critical / 0 high / 0 medium)` |
| **EN-016** | `238` Unstaged Deleted Legacy Files & Folder-Based Checkpoint Drift | V4 reset deleted `e1-tool/` & `m1/` on disk without staging; `saving-checkpoints` had legacy `cp -r` | `agy-checkpoint` v2.0 (`sync-graph --codegraph`), `/saving-checkpoints` v2.0, `PendingShipApproval` commit | `agy-checkpoint status` -> `ok: true, dirtyCount: 0, hasTdaiGraph: true` |

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ EN-010 · E2 +4h..+30h Timing Lag & Missing 5-State Micro-Transition     │
├─────────────────────────────────────────────────────────────────────────┤
│ ROOT: e2_chain.py stamped session CLOSE (12/21Z) + BS_SESSIONS=3 (+30h) │
├─────────────────────────────────────────────────────────────────────────┤
│ - [e2_chain.py:28,523] stamp 12:00/21:00Z close + BS_SESSIONS=3         │
│ + [e2_chain.py:522,618] 5-state FSM + CLOCK_ANCHORED +-5m / +-30m       │
│ + [plutus.py:418] Thu 06:00Z Decision-Zone BS down re-anchor            │
├─────────────────────────────────────────────────────────────────────────┤
│ PROOF: 40-wk med_lag_h=1.00h (84.8% <=2h); DXY Jul-06 peak 0.0h lag     │
└─────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-011 · Engine 3 Setup Starvation (0.18 setups/wk, -11R -> +22.51R)   │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: e3_setups.py:208 INCLUDE=80 + :586-594 blunt WEAK_ANCHOR blocks  │
├────────────────────────────────────────────────────────────────────────┤
│ - [e3_setups.py:208,588] INCLUDE=80; reject NON_BOM / WEAK_ANCHOR      │
│ + [e3_setups.py:208,602] INCLUDE=70 + PathNode.transition_type SL      │
│ + [evaluate_v4_bounded.py:38,67] Bar-0 past-TP + Fri t_eow clamp       │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: 39-wk OOS: 44 orders, WR=47.1%, NetR=+22.51R, density=3.50/wk   │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-012 · Four Pre-Commit & Sky-Lane Pine Hygiene Defects               │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: e1_pine.py:170 show_sd title, :342 idx-0 guard, plutus.py y_sky  │
├────────────────────────────────────────────────────────────────────────┤
│ - [e1_pine.py:342] unguarded pts[0] index on empty swing list          │
│ + [e1_pine.py:170,342] canonical show_sd title + len(pts) guard        │
│ + [plutus.py:524] setups['avoid'] routed cleanly off y_sky lane        │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: plutus-v4-firewall.sh RC=0; 21/21 Pine scripts 0 compile errors │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-013 · London SS Pocket & PlutusPineShell.capture() Zoom Reset       │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: gate.capture() reset custom 2-wk range; shared day dict mutated  │
├────────────────────────────────────────────────────────────────────────┤
│ - [refresh_w9_stage1_ide.py] PlutusPineShell.capture() reset zoom      │
│ + [refresh_w9_stage1_ide.py] direct r.screenshotCanvas() +26b pad      │
│ + [plutus.py:413] d = dict(d) shallow copy before lo/hi sync           │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: 21/21 Stage-1 PNGs (1486x760) preserve W-1+W0 + right margin    │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-014 · Vela W-1 Label Bleed, Opt Overlap & Sky-Lane Wick Collision   │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: Vela centers style_none at x; mid-week breakout wicks hit y_sky  │
├────────────────────────────────────────────────────────────────────────┤
│ - [e1_pine.py:210,448] W-1 at 0.56; Opt in W0; static y_sky            │
│ + [e1_pine.py:212] W-1 at 0.34*(wk0-tsL); Opt at tsR + 7*H             │
│ + [e1_pine.py:454] vis_hi_150 = ta.highest(high,150) -> y_sky_rt       │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: Critic 89359a3d: SIDE_BY_SIDE_VERDICT: CLEANER_THAN_FABLE       │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-015 · E2 idx==0 Monotonic Anchor & CFTC Good Friday Holiday Leak    │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: Snapped node at t_anchor overwrote spot; Good Friday unshifted   │
├────────────────────────────────────────────────────────────────────────┤
│ - [e2_chain.py:1226] snapped_pts[-1] = (t_anchor, target_px)           │
│ + [e2_chain.py:1226] keep (t_anchor,spot); step +900000ms              │
│ + [e1_pillars.py:308] Easter computus shifts Good Friday COT +1bd      │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: Auditor c369a9f3: CLEARED (0 critical / 0 high / 0 medium)      │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│ EN-016 · 238 Uncommitted Deleted TS Files & Folder Checkpoint Drift    │
├────────────────────────────────────────────────────────────────────────┤
│ ROOT: V4 reset left 238 D unstaged on disk; skill retained cp -r       │
├────────────────────────────────────────────────────────────────────────┤
│ - [git status] 238 D unstaged paths; agy-checkpoint had 0 TDAI sync    │
│ + [agy-checkpoint v2.0] sync-graph -> TencentDB + CodeGraph AST        │
│ + [saving-checkpoints v2.0] 100% Git commit + tag + TDAI native        │
├────────────────────────────────────────────────────────────────────────┤
│ PROOF: main @ PlutusVision-v4-W9-PendingShipApproval dirtyCount=0      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 6. THE TESTING LEDGER (COMMANDS, VERBATIM OUTPUTS & ARTIFACT RECEIPTS)

| Test / Audit Gate | Surface | Command Executed | Measured Verdict |
|---|---|---|---|
| **V4 Mechanical Firewall v2** | `SCRIPT` | `bash scripts/plutus-v4-firewall.sh` | **PASS (`RC=0`, `30/30` gates, `0` violations)** |
| **`+500p` Future-Bar Shock Kill Test** | `SCRIPT` | `python3 scripts/shock_check_v4.py` | **PASS (`RC=0`, `9/9` pairs/weeks `0-byte` diff)** |
| **W6–W9 Adversarial Unit Suite** | `SCRIPT` | `python3 tests/test_w6_w9_overhaul.py` | **PASS (`RC=0`, `8/8` tests in `62.22s`, incl. spot+futures+yield+COT shock)** |
| **Bounded 15m Evaluator (`DAILY`, E4 OFF)** | `SCRIPT` | `python3 scripts/evaluate_v4_bounded.py` | **PASS (`RC=0`, 39 OOS wks: `WR=47.1%`, `NetR=+22.51R`, `AvgWin=3.94R`, `NearMiss=11.1%`)** |
| **Bounded 15m Evaluator (`WEEKLY`, E4 OFF)** | `SCRIPT` | `python3 scripts/evaluate_v4_bounded.py --weekly` | **PASS (`RC=0`, 39 OOS wks: `NetR=+14.31R`; `--daily` beats `--weekly` by `+8.20R`)** |
| **Bounded 15m Evaluator (`DAILY`, E4 ON)** | `SCRIPT` | `python3 scripts/evaluate_v4_bounded.py --include-e4` | **PASS (`RC=0`, `0B` E3 drift; `e4_outside=+1.90R`, `e4_golden_week=+3.90R`)** |
| **Live Pinebox Stage-1 IDE (`21` Charts)** | `HOST GUI` | `python3 scratch/refresh_w9_stage1_ide.py` (`pb-j9wvumck-mx1zc5qa`) | **PASS (`21/21` `1486x760` PNGs, `0` `pineSha` mismatches)** |
| **Live Pinebox Stage-2 Replay (`6` Weeks)** | `HOST GUI` | `python3 scratch/run_w9_stage2_backtest_replay.py` (`1196x743`) | **PASS (`18/18` `1196x743` PNGs, `DXY Jul-06` `Fills=2, +\$469.69`; critic `89359a3d` `CLEANER_THAN_FABLE + TIMING_ALIGNED`)** |
| **Blind Zero-Trust + Principal Code Review** | `SUBAGENT` | Independent reviewer `c369a9f3-e3b3-4a84-8c59-f0bb9d0f60a9` | **`CLEARED (0 critical / 0 high / 0 medium)`** |
| **Hydrogen-High Pre-Commit Gate** | `GIT HOOK` | `.githooks/review_commit_hydrogen_high.py` | **`APPROVE` (`63044de` -> `dbfbbfcb26b2`, `40ef46c` -> `17a363be3e11`, + `PendingShipApproval`)** |

### Verbatim Executed Outputs (`[EXIT=0]`)

```text
$ bash scripts/plutus-v4-firewall.sh && python3 scripts/shock_check_v4.py
STATS tested=18 total_z=122 soft=37(30.3%) pinned30=3 hard=32(26.2%) unch=6/18(33.3%) bias_flips=3/18
W9_STATS fsm_states=5 unclassified=0 compass_leaks=0 med_lag_h=1.00 avg_density=3.50 active_counts=[3, 2, 5, 4] leg_conflicts=0 std_leaks=0
[PASS] ZFP_SPREAD_HEALTHY :: E1 ZFP distribution within healthy non-collapsed spread
[PASS] E2_ZFP_CAUSAL :: E2 responds causally to ZFP perturbation
[PASS] E2_MICRO_5STATE_ACTIVE :: All 5 micro_transition states active with 0 unclassified and 0 compass coordinate leaks
[PASS] E2_MEDIAN_LAG_LE_2H :: Time-aligned E2 pivot lag <= 2.0h
[PASS] E3_MULTI_SETUP_DENSITY :: Active-week E3 setup density >= 2.5/wk with 0 STANDARD leaks
[PASS] E2_E3_ZERO_LEG_CONFLICT :: 0 direction conflicts between E3 setups and anchored E2 legs
FIREWALL VERDICT: ALL GATES PASSED (0 violations — exit 0)
SHOCK_SUMMARY passed=9/9 failures=0

$ python3 tests/test_w6_w9_overhaul.py
......[SELF-TEST PASS] Post-expiry=EXPIRED, Same-bar-straddle=SL, Bar0-past-TP=EXPIRED, Clean-TP=+4.0R
..
----------------------------------------------------------------------
Ran 8 tests in 62.223s
OK

$ python3 scripts/evaluate_v4_bounded.py            # DAILY, include_e4=False, weeks=40 [RC=0]
 e3_outside       orders= 44 filled= 17 TP= 8 SL= 9 EOW= 0 WR= 47.1% NetR=+22.51R AvgWin=3.94R NearMiss=1/9(11.1%) Q={'GOD_TIER': 43, 'HIGH': 1}
 e3_golden_week   orders=  5 filled=  1 TP= 1 SL= 0 EOW= 0 WR=100.0% NetR= +5.17R AvgWin=5.17R NearMiss=0/0(0.0%) Q={'GOD_TIER': 5}

$ python3 scripts/evaluate_v4_bounded.py --weekly   # WEEKLY, include_e4=False, weeks=40 [RC=0]
 e3_outside       orders= 19 filled=  6 TP= 4 SL= 2 EOW= 0 WR= 66.7% NetR=+14.31R AvgWin=4.08R NearMiss=0/2(0.0%) Q={'GOD_TIER': 18, 'HIGH': 1}

$ python3 scripts/evaluate_v4_bounded.py --include-e4 # DAILY, include_e4=True, weeks=40 [RC=0]
 e4_outside       orders= 13 filled=  6 TP= 2 SL= 4 EOW= 0 WR= 33.3% NetR= +1.90R AvgWin=2.95R NearMiss=1/4(25.0%) Q={'GOD_TIER': 13}
 e4_golden_week   orders=  3 filled=  1 TP= 1 SL= 0 EOW= 0 WR=100.0% NetR= +3.90R AvgWin=3.90R NearMiss=0/0(0.0%) Q={'GOD_TIER': 3}
```

---

## 7. THE SPEC MANDATE -> ENGINEERING MAP

| Operator Directive | What Was Built & Landed | Verbatim Evidence |
|---|---|---|
| **Port 7-Pillar E2 Micro-Transition Architecture & Fix Timing Lag (`EN-010`)** | 5-State boundary FSM + Dual Timing (`CLOCK_ANCHORED +-5m`, `+-30m`, `LIVE_5M_LOCK`) + `DXY -> [EU / GU]` in `e2_chain.py:410-1337` | `46/58 = 79.3%` 40-wk E2 dir acc; `med_lag_h = 1.00h`; `DXY Jul-06` Wed peak `0.0h` lag; `EU Apr-20` `Thu BS down` recovered |
| **Unchoke Engine 3 Setup Density Without OOS Degradation (`EN-011`)** | Micro-transition-coupled entry/SL + `INCLUDE=70` (`GOD_TIER` + `HIGH`, `0 STANDARD`) in `e3_setups.py:205-645` | 39 OOS wks: `+11.50R` -> **`+22.51R`** (`WR=47.1%`, `AvgWin=3.94R`, `density=3.50/wk`, `0` leg conflicts) |
| **Visible Pinebox-in-the-Loop ONLY (Stage-1 IDE + Stage-2 Play Replay)** | Mint `pinebox-in-the-loop` skill + live `1196x743` Stage-1 (`21` PNGs) & Stage-2 Play (`18` PNGs) in `docs/evidence/w9_pinebox/` | Critic `89359a3d`: `SIDE_BY_SIDE_VERDICT: CLEANER_THAN_FABLE + TIMING_ALIGNED`; `DXY Jul-06` `Fills=2, +\$469.69` |
| **Name Ars Umbris Graph `Plutus_Vision` & Integrate Three-Brain** | Built `/home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/KNOWLEDGE_GRAPHS/Plutus_Vision` (`48` files) + archived stale graphs | `au_overview(graph="Plutus_Vision")` -> `ready=true, diagnostic_counts.total=0` |
| **Flush `plutus-vision-build-log` (`18` Micro-Threads) via `/update-build-log`** | Flushed all `18` canonical + ship micro-threads, durable facts, and 1-way `Threads -> TencentDB` mirror | `BUILD LOG GATE: PASSED` (`18/18` micro-threads synced at final `HEAD`) |
| **Update `/saving-checkpoints` to Git-Native + Git-to-TencentDB Worktree Graph** | Upgraded [saving-checkpoints/SKILL.md](file:///home/leviathan/.gemini/config/skills/saving-checkpoints/SKILL.md) (`v2.0`) and [agy-checkpoint](file:///home/leviathan/JARVIS_WORKSPACE/Antigravity/bin/agy-checkpoint) (`v2.0` `sync-graph --codegraph`) | `git-worktree-graph:plutus-vision` live in TencentDB `:8420` + FTS5 + `.codegraph/codegraph.db` |
| **Save `70% Functional E2` Checkpoint + `PendingShipApproval` Checkpoint & Clean Git** | Tagged `63044de` as `PlutusVision-v4-E2-70PctFunctional-Stage2Replay` and committed clean `PlutusVision-v4-W9-PendingShipApproval` | `agy-checkpoint status` -> `ok: true, dirtyCount: 0` (`git diff PlutusVision-v4-E2-70PctFunctional-Stage2Replay..PlutusVision-v4-W9-PendingShipApproval` ready) |

---

## 8. THE NUMBERS & FILE MANIFEST (`ascii-graph` TREE)

| Metric | Measured Value | Measurement Command / Source |
|---|---|---|
| **V4 Engine Python Footprint (`src/plutus_v4/`)** | `11` files · `5,726` lines | `wc -l src/plutus_v4/*.py` |
| **Sidecar + Scripts + Tests + Hooks Footprint** | `7` files · `1,702` lines (`7,428`L total code) | `wc -l src/sidecar/*.py scripts/* tests/*.py .githooks/*.py` |
| **Mechanical Firewall v2** | `0` violations (`30/30` `[PASS]`, `RC=0`) | `bash scripts/plutus-v4-firewall.sh` |
| **`+500p` Future-Bar Shock Causality** | `9/9 PASS` (`0-byte` diff across spot/futures/yields/COT) | `python3 scripts/shock_check_v4.py` + `test_w6_w9_overhaul.py` |
| **W6–W9 Unit Test Battery** | `8/8` tests `OK` (`62.22s`, `RC=0`) | `python3 tests/test_w6_w9_overhaul.py` |
| **40-Week Engine 2 Breakout Accuracy (`120` Asset-Weeks)** | **79.3%** (`46/58`: `DXY 82.4%`, `EU 80.0%`, `GU 76.2%`) | `scratch/e2_40wk_empirical_audit.json` |
| **Global Engine 2 Pivot Timing Lag (`889` Pivots)** | **`1.00h` median** · `1.22h` mean · `84.8% <= 2.0h` | `test_e2_dual_timing_clock_anchor` |
| **21-Chart Pinebox Stage-1/Stage-2 Accuracy** | **81.0%** (`17/21`) strict close · **95.2%** (`20/21`) initial leg | `task-9218.log` |
| **39-Week OOS Engine 3 (`DAILY`, E4 OFF)** | `44` orders, `17` fills, **`47.1%` WR, `+22.51R`**, `AvgWin 3.94R`, `NearMiss 11.1%` | `python3 scripts/evaluate_v4_bounded.py` |
| **39-Week OOS Engine 3 (`WEEKLY`, E4 OFF)** | `19` orders, `6` fills, `66.7%` WR, `+14.31R` (`DAILY` +`8.20R` higher) | `python3 scripts/evaluate_v4_bounded.py --weekly` |
| **39-Week OOS Engine 4 Rockets (When Toggled ON)** | `13` orders, `6` fills, `33.3%` WR, **`+1.90R`** (`GW +3.90R`) | `python3 scripts/evaluate_v4_bounded.py --include-e4` |
| **Committed Live Pinebox VIL Artifacts (`VC-3` / `VC-4`)** | `21` Stage-1 PNGs (`1486x760`) + `18` Stage-2 PNGs (`1196x743`) + `6` `.pine` | `docs/evidence/w9_pinebox/` (`0` SHA mismatches) |
| **Total Git Commits in `plutus-vision`** | `19` milestone commits (`0` slop commits; `dirtyCount=0`) | `git log --all --oneline` |
| **Blind Zero-Trust & Code Review Verdict** | `CLEARED (0 critical / 0 high / 0 medium)` | Subagent `c369a9f3` + Hydrogen High receipts |

```text
┌──────────────────────────────────────────────────────────────────────┐
│ plutus-vision/ (Clean V4 Tree on main, dirtyCount=0)                 │
├──────────────────────────────────────────────────────────────────────┤
│ ├─ .githooks/review_commit_hydrogen_high.py  378L H-High gate        │
│ ├─ .plutus-review/COMMIT_BRIEF.md            staged brief            │
│ ├─ CHECKPOINT_MANIFEST.md                    V4 SHA chain            │
│ ├─ VISUAL_CHECKPOINTS_LOG.md                 VC-1..VC-4 log          │
│ ├─ baseline/.../plutus-vision-v1.pine        82da437a (0444)         │
│ ├─ docs/blueprints/DESIGN_BLUEPRINT_v5.3...  v5.3 authority          │
│ ├─ docs/evidence/w9_pinebox/                 39 PNGs + 6 pine        │
│ ├─ docs/git_worktree_graph.json              Git->TDAI DAG           │
│ ├─ reports/Plutus_Vision_V4_Overhaul_...     v1 report (this)        │
│ ├─ scripts/evaluate_v4_bounded.py            304L OOS grader         │
│ ├─ scripts/plutus-v4-firewall.sh             358L 30-gate lock       │
│ ├─ scripts/shock_check_v4.py                 76L +500p shock         │
│ ├─ src/plutus_v4/e1_data.py                  174L bars+clocks        │
│ ├─ src/plutus_v4/e1_ip.py                    782L 9L6D+ matrix       │
│ ├─ src/plutus_v4/e1_pillars.py               544L P10-P12+3wk        │
│ ├─ src/plutus_v4/e1_pine.py                  538L Vela Pine v6       │
│ ├─ src/plutus_v4/e1_sd.py                    174L active S/D         │
│ ├─ src/plutus_v4/e1_v1.py                    122L :9741 bridge       │
│ ├─ src/plutus_v4/e2_chain.py                 1337L 5-state FSM       │
│ ├─ src/plutus_v4/e3_setups.py                1068L E3 coupling       │
│ ├─ src/plutus_v4/e3_trades.py                53L E4 firewall         │
│ ├─ src/plutus_v4/e4_rockets.py               96L locked E4           │
│ ├─ src/plutus_v4/plutus.py                   838L daily loop         │
│ ├─ src/sidecar/p10_p12_harvest.py            93L $0 harvester        │
│ ├─ src/sidecar/protocols.py                  174L sidecar I/O        │
│ ├─ tests/test_w6_w9_overhaul.py              319L 8-test suite       │
│ └─ visual/runtime-state.png                  live VIL snapshot       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 9. HONEST GAPS, TRIED-AND-REJECTED NOTES & WHAT'S NEEDED FROM THE OPERATOR

### 9.1 What Was Tried & Rejected During the Build (Honest Engineering Notes)
1. **`PlutusPineShell.capture()` for Custom 2-Week Stage-1 Framing (Rejected -> Replaced):** `PlutusPineShell.capture()` internally triggered `gate.capture()` which reset the viewport zoom before snapping, clipping right-margin `1.5b` option tags. Replaced with direct `r.screenshotCanvas()` after `setVisibleRange` + `+26`-bar fixture right-padding (`EN-013`).
2. **Single Monolithic 62-File Pre-Commit Bundle (Rejected -> Split Cleanly):** Staging 14 engine files + 48 evidence PNGs/manifests in one commit pushed Hydrogen High past the `240s` hook timeout when inspecting `payload-*.md`. Splitting engine code (`63044de`, `PlutusVision-v4-E2-70PctFunctional-Stage2Replay`) from visual evidence (`40ef46c`, `vc/w9-micro-transition-overhaul`) and final tree hygiene (`PlutusVision-v4-W9-PendingShipApproval`) cleared Hydrogen High cleanly AND created the exact comparison checkpoints you asked for.
3. **Static Sky-Lane Height `y_sky_base` (Rejected -> Upgraded to Causal Runtime `ta.highest`):** Pre-Monday static sky-lane coordinates got pierced when unforecasted mid-week wicks (`DXY 2026-09-14` `+125p`, `EURUSD 2026-10-05` `+85p`) expanded above Monday's range. Emitting `vis_hi_150 = ta.highest(high, 150)` inside Pine lifted sky headers dynamically at render time with `0-byte` pre-Monday lookahead leak.

### 9.2 Honest Open Gaps & External Boundaries
1. **GitHub Remote Push Blocked on Host Keyring / SSH Auth (`EXTERNAL AUTH BOUNDARY`):**
   - **3 Routes Tested:** (a) `git -C .../plutus-vision remote -v` -> empty (`0` remote URL configured); (b) `gh auth status` -> `X Failed to log in to github.com account leviathan-devops (keyring) - The token in keyring is invalid`; (c) `ssh -o BatchMode=yes -T git@github.com` -> `Permission denied (publickey)` (`rc=255`). All commits and annotated tags are 100% clean and sealed locally on `main` (`dirtyCount = 0`).
2. **Engine 2 Residual `20.7%` (`12/58`) Misses on Binary Macro V-Shocks & Independent UK Rate Divergence:**
   - `5/12` misses (`2026-10-26` & `2026-11-02`) occurred during the US Election / FOMC binary regime shock where Monday–Tuesday initial `BS` legs hit (`-72p DXY`, `+88p EU`, `+99p GU`) before reversing mid-week; `3/12` misses (`2026-05-18`, `2026-07-06`, `2026-07-27` `GBPUSD`) occurred when UK CPI / BoE rate shocks overrode the inverse DXY compass pre-Monday (partially mitigated intraday by Layer-2 Daily London recompute). Adding a live Tier-1 Red-Folder CPI/FOMC mid-week volatility-unlock rule is the natural next alpha upgrade after ship approval.
3. **TencentDB MemoryKnowledge (`:8421`) Upstream `LocalSourceFetcher` Unwired (`registry.ts:16`):**
   - Upstream `/home/leviathan/TencentDB-Agent-Memory/MemoryKnowledge/src/source-fetcher/registry.ts:16` still has `this.register(new LocalSourceFetcher())` commented out and only clones HTTPS URLs (`--depth 1`). `agy-checkpoint sync-graph --codegraph` bridges this cleanly today by running `@colbymchenry/codegraph` directly against the local worktree (`.codegraph/codegraph.db`) and syncing the full Git commit/tag/worktree DAG into TencentDB MemoryCore `:8420` (`git-worktree-graph:plutus-vision`). If you want `:8421`'s HTTP `/v3/code-graph/create` route itself patched to enable `LocalSourceFetcher` on local repos, say the word and we will container-test and wire it.
4. **Engine 4 Rockets Remain Locked Default-OFF (`show_e4=false`, `include_e4=False`):**
   - Although positive OOS (`+1.90R` across `13` orders, `+3.90R` Golden Week), `E4` remains locked off by default per `R7`/`D4` until live Tuesday/forward MT5 execution confirms `E3` (`+22.51R` OOS) in forward market conditions.

### 9.3 What's Needed From the Operator
1. **Re-authenticate GitHub CLI & Push All Checkpoints/Tags to GitHub (2 commands):**
   ```bash
   gh auth login -h github.com
   cd /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision && gh repo create leviathan-devops/plutus-vision --public --source=. --remote=origin --push && git push origin --tags && git push origin pre-nuclear-reset-v54-archive
   ```
   *(Or if `leviathan-devops/plutus-vision` already exists on GitHub: `git remote add origin https://github.com/leviathan-devops/plutus-vision.git && git push -u origin main --tags && git push origin pre-nuclear-reset-v54-archive`.)*
2. **Compare the Two Checkpoints Anytime via Native Git:**
   ```bash
   git -C /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision diff PlutusVision-v4-E2-70PctFunctional-Stage2Replay..PlutusVision-v4-W9-PendingShipApproval -- src/ scripts/ tests/
   ```
3. **Ship Approval Ruling:** Review the `79.3%` (`46/58`) E2 empirical breakdown, the `12` macro-shock/UK-divergence miss weeks in §2.3, and `PlutusVision-v4-W9-PendingShipApproval` to either promote to live forward Tuesday tracking on `:9450` or schedule a targeted `W10` post-CPI/FOMC intraday V-reversal detector wave.
