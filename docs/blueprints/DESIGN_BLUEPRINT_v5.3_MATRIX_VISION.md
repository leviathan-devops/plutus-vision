# DESIGN BLUEPRINT v5.3 — PLUTUS VISION: MATRIX VISION (UNIFIED 4-ENGINE PRODUCTION ARCHITECTURE)

**Object:** The production **Plutus Vision v5.3 (Matrix Vision)** multi-engine indicator system (`PLUTUS_VISION/m1/src/*` + `e1-tool/src/*` → `m1/out/plutus-vision-v5.3.pine`) layered add-only atop the untouched sealed V1 checkpoint (`Checkpoints/v1-ship-approved-working-baseline/dist/plutus-vision-v1.pine`, SHA `82da437a`) across strictly 3 assets (`DXY`, `EURUSD`, `GBPUSD`): Engine 1 Unified Dual-Side Zone Matrix (Merged Side-1 `Unified SMC/OBCV S/D` + `Unified LMV` solid green rectangles + Side-2 `9L6D+` Institutional Pressure & CME Futures/Clock/Rates Microstructure), Engine 2 Macro Shape Chain + Micro-Transition Engine + Blacksmith Orange (`#E85D04`) Forward Trajectory Polyline via parallel `DXY → [EURUSD ∥ GBPUSD]` fan-out, Engine 3 Pure Initial Trade Setups (`GOD_TIER`/`HIGH` only, Fable/Pinebox stacked green/red boxes), and a separate gated Engine 4 (`m1/src/e4/` Air Spiderwebs & Reinforcement Rockets, locked until E1–E3 profitability).
**Class:** system (Deterministic TypeScript/Bun off-chart multi-engine card compiler + compiled Pine Script v6 overlay + Phase 2 Cloudflare 24/7 migration contract)
**Manufacture:** Built means (a) all 8 confirmed live defects in `PLUTUS_VISION/m1/src/` and `m1/cloud/worker.ts` are fixed and covered by passing unit regression tests, (b) `bun m1/src/run.ts <monday>` executes `DXY → [EURUSD ∥ GBPUSD]` deterministically and `bun m1/src/compose.ts` compiles `m1/out/plutus-vision-v5.3.pine` (asserting untouched V1 SHA `82da437a`), (c) Pinebox loads the compiled overlay with verified `onChart` readback, non-empty pixels, zero label collisions, and zero dashed-line liquidity clutter, (d) independent subagents grade `>= 80–90%` E1/E2/E3/Coverage across 5 weeks including 2 blind weeks (`R-46`) plus unanimous 3-week bar-by-bar Pinebox backtest replay (`R-50`), and (e) the proven runtime migrates cleanly to 24/7 Cloudflare Workers/DO/D1 in Phase 2 ahead of an isolated read-only Phase 3 Plutus Agent.

## REVISION TABLE (v5.2 → v5.3)

| Rev | Change | Source / Authority |
| :--- | :--- | :--- |
| `v5.2` | Compiler-grade E1-only blueprint (`DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md`, E2/E3 deferred, Cloudflare-first, `Clairic`/`Bend`, fragmented liquidity layers). | Preserved untouched as historical parent. |
| `v5.3` | **Retired `Clairic` & `Bend` permanently; adopted Phase 1 Local-First (`R-51`) → Phase 2 Cloudflare 24/7 → Phase 3 Isolated Plutus Agent → Phase 4 RSI.** Local Phase 1 uses `~96%` pure TS/Bun + 2 bounded `:8090 imajev-4b` calls (138/138 OCR cells + P4 noul) for immediate live MetaTrader money proof; Phase 2 ports proven compute to Cloudflare so laptop-closed 24/7 operation holds. | Operator approval 2026-11-26 (`R-51` + 4-phase vision). |
| `v5.3` | **Collapsed 6 competing liquidity components into ONE `UnifiedLMVEngine` & merged Z1+Z2.** Replaces V1 dashed midlines (`_cf >= 3` unreachable bug in `plutus-vision-v1.pine:1173`), `compose.ts:262` dashed `e1ShowLsz` boxes, D1-only swings, and truncated `lmv.ts` with ONE `1H→30m→15m` linear-algebra LMV engine encoding the 3 canon candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) rendered strictly as solid green rectangles. | Operator feedback 2026-11-26 + forensic audit of `plutus-vision-v1.pine` & `v4.5.3 lqz-lobe.ts`/`lmv.ts`. |
| `v5.3` | **Promoted Engine 2 & Engine 3 into active v5.3 scope and separated Engine 4 (Reinforcements).** Engine 2 adds Micro-Transition Geometry + forged **Blacksmith Orange (`#E85D04`, `2px`)** forward predicted trajectory polyline inside hollow white shape boxes; Engine 3 emits pure initial BoM→EoM `GOD_TIER`/`HIGH` setups rendered as Fable-style stacked green/red boxes; Engine 4 (Spiderwebs + Rockets) is isolated in `m1/src/e4/` and locked behind E3 mastery. | Operator feedback 2026-11-26 + Fable visual `/home/leviathan/Downloads/image-1795704442449.png`. |
| `v5.3` | **Replaced serial `DXY→EU→GU` with Parallel Fan-Out `DXY → [EURUSD ∥ GBPUSD]`.** Isolates `EURUSD` direct S/D∩LMV overlap from `GBPUSD` 67–80% Front Liquidity Shield front-run while sharing immutable coordinate-free `DXY` compass state. | Operator feedback 2026-11-26 (zero cross-pair confusion). |
| `v5.3` | **Expanded 9L6D to `9L6D+` with `P10` CME `6E`/`6B`/`DX` Futures Volume Profile & Delta, `P11` Institutional Fixing/Option-Cut Clocks, and `P12` 2Y Sovereign Yield Spreads / COT / Retail Stop-Book.** Feeds E2 Micro-Transitions for `±1–3p` price & `±5m` clock/live-5m precision. | Operator question on missing order-flow/market data beyond 9L6D. |
| `v5.3` | **Mapped all 8 confirmed live bugs in `m1/src/` + `m1/cloud/worker.ts` into Phase 0 failable repair gates** (`obcv.ts:77`, `lmv.ts:65/80/93`, `candlePressure.ts:75`/`pressure.ts:24`, `assemble.ts:116/165/237`, `e2/classify.ts`, `e3/setup.ts:132,242`, `e3/index.ts:54/66/82`, `worker.ts:141`). | First-hand live code inspection 2026-11-26. |

---

## §0 — THE CONSTRAINT

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  TRADINGVIEW PINE SCRIPT v6 EXECUTES ON A CAUSAL, SINGLE-PASS OHLCV BAR      │
│  LOOP WITH ZERO OUTBOUND NETWORK I/O, NO ORDER-BOOK DEPTH FEED, AT MOST 40   │
│  request.security() CALLS, AND AT MOST 500 BOX / 500 LINE / 500 LABEL        │
│  OBJECTS PER INDICATOR INSTANCE — SO OFF-CHART 9L6D+ DATA AND MULTI-TF OHLC  │
│  MATRICES MUST COMPILE OUTSIDE PINE INTO SEALED WEEKLY CARD ARRAYS.          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### The Split Forced by Substrate Physics

1. **Off-Chart Deterministic Compiler (`m1/src/` + `e1-tool/src/`):** Runs `~96%` pure TypeScript/Bun math plus strictly 2 bounded perceptual calls (option-board OCR cell choice + P4 sentence `noul`) over strictly pre-cutoff inputs (`< Mon 09:00 London`), emitting SHA-256 sealed JSON cards (`e1-card`, `e2-card`, `e3-card`) per `(asset, week)`. Runs on local Linux host in Phase 1 (`R-51`), then migrates identically (byte-identical card SHAs) to Cloudflare Workers + per-`(asset, week)` Durable Objects + D1/R2 in Phase 2 for 24/7 laptop-independent operation.
2. **Add-Only Compiled Pine Script v6 Overlay (`m1/src/compose.ts` → `m1/out/plutus-vision-v5.3.pine`):** Asserts the untouched SHA-256 (`82da437a...`) of the sealed V1 checkpoint on disk, applies deterministic compile-time hygiene transforms (disables LuxAlgo BOS/CHoCH text labels, suppresses V1's broken dashed-midline `f_lqzRender` when a sealed card matches, applies `F-327` 8,841-bar bounds), and appends compiled `var` arrays for E1, E2, and E3 rendered on `barstate.islast` with Active-Week auto-detection from the latest candle.
3. **Hard Runtime Isolation (Indicator vs Autonomous Agent):** The Indicator backend (Phase 2 Cloudflare) and the future Plutus Agent (Phase 3 Cloudflare) execute in physically separate runtimes with separate credentials; the Plutus Agent holds strictly **READ-ONLY** access to sealed indicator cards and can never mutate indicator computation or cards.

---

## §1 — THE STACK

Dependency direction is strictly bottom-up (`L0 → L1 → L2 → L3 → L4`). No lower plane imports state from a higher plane.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  L4 · VERIFY     Independent Subagent Pinebox Grader (R-44) · FRONT_SCOPES   │
│                  5-Week + 2 Blind Weeks (R-46) · 3-Week Replay (R-50)        │
├──────────────────────────────────────────────────────────────────────────────┤
│  L3 · RENDER     m1/out/plutus-vision-v5.3.pine (Zero-Latency Chart Overlay) │
│                  Z0 IP+Options · Z1 Unified S/D+LMV · Z2 E2 Frames+Polyline  │
│                  Z3 Fable Trade Boxes (E4 Locked Off Until E3 Mastery)       │
├──────────────────────────────────────────────────────────────────────────────┤
│  L2 · DELIVER    Immutable Sealed Cards (e1/e2/e3-card-<asset>-<mon>.json)   │
│                  + m1/src/compose.ts (SHA-asserted V1 82da437a + var arrays) │
│                  Phase 1: Local Disk  →  Phase 2: Cloudflare DO(asset:week)  │
├──────────────────────────────────────────────────────────────────────────────┤
│  L1 · COMPUTE    [E4 · SEPARATE/LOCKED: m1/src/e4/ Spiderwebs + Rockets]     │
│                        ▲ (unlocked ONLY after R-46 + R-50 pass)              │
│                  E3 · Pure Initial Trade Setups (BoM→EoM, GOD_TIER+HIGH)     │
│                        ▲ (R3 Law: E2 Designates, E3 Obeys)                   │
│                  E2 · Macro Shape + Micro-Transitions + Blacksmith Orange Polyline      │
│                        ▲ (Parallel Fan-Out: DXY → [EURUSD ∥ GBPUSD])         │
│                  E1 · Side 1 Unified S/D+LMV  +  Side 2 9L6D+ IP (P1..P12)   │
├──────────────────────────────────────────────────────────────────────────────┤
│  L0 · DATA       Pinebox TV Bars (D1..5m) · Options/H.10/P4 · Red Folder     │
│                  P10 CME 6E/6B/DX VP/Delta · P11 Clocks · P12 Yields/COT     │
│                  Hard Cutoff (< Mon 09:00 London) · Zero Repainting          │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## §2 — THE MACRO ARCHITECTURE IT REUSES (UNIFIED LIQUIDITY & S/D CONSOLIDATION)

V5.3 eliminates the 6-way liquidity fragmentation measured across `plutus-vision-v1.pine`, `m1/src/`, and `v4.5.3` by collapsing every liquidity detector into ONE `UnifiedLMVEngine` and reconciling S/D into ONE `UnifiedObcvSdEngine`:

| Legacy Component | Measured Location & Defect | V5.3 Unified Disposition |
| :--- | :--- | :--- |
| **V1 `f_lqzRender()`** | `plutus-vision-v1.pine:5-9,1089,1165-1175`: `lqzV1*` stubs = `na` → `_cf <= 2` → `_cf >= 3` box fill unreachable → emits solid rails + **dashed center midlines** (0 green boxes) | Sealed V1 file stays untouched (`82da437a`); `compose.ts` suppresses legacy dashed lines whenever a sealed card matches (upgraded to clean green `box.new` fill on uncarded fallback only) |
| **V1 LuxAlgo BOS/CHoCH & EQH/EQL** | `plutus-vision-v1.pine:414,576`: dashed internal lines & dotted EQH/EQL | Kept forced `false` via `LABEL_INPUTS_OFF` (`compose.ts:22,49-54`) |
| **V5 `e1ShowLsz` Dashed Boxes** | `m1/src/compose.ts:159-160,259-262`: draws D1-only `ACTIVE SL TRIGGER` LSZs as **green dashed-border boxes** atop V1 | **Deleted as a separate drawer.** D1 LSZ tags merge as metadata into `UnifiedLMVEngine` bands |
| **M1 Truncated `organs/lmv.ts`** | `m1/src/organs/lmv.ts:65,80,93` (98L): 1H-only, hardcodes `side: 'demand'`, conflates `reactionExtreme` with `defendedEdge`, never renders | **Replaced** by full `m1/src/organs/unifiedLmv.ts` (fixed polarity, `1H→30m→15m` modal clusters, renders solid green boxes) |
| **Unported `v4.5.3` 3-Candle Lobe & Matrix** | `v4.5.3_CLEAN_BASELINE/src/{brains/lqz-lobe.ts, mdve/lmv.ts, mdve/lqz-matrix.ts}`: canon 3 candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) + `1H→30m→15m` $X \times 8$ OHLC matrix (`E3_LQZ_ORGAN_NOT_PORTED`) | **Ported cleanly** via typed adapters into `m1/src/organs/unifiedLmv.ts` (zero old repo imports) |
| **V1 LuxAlgo OBs + P5 `scanSd` + Unwired `obcv.ts`** | `plutus-vision-v1.pine:114` (swing OBs OFF, 5-box cap, 1st-wick delete); `m1/src/organs/obcv.ts:77` (origin polarity bug + unwired from `run.ts`) | **Merged** into `UnifiedObcvSdEngine`: fixed `obcv.ts` (`side = dir === 1 ? 'demand' : 'supply'`) reconciled with `p5.ts:scanSd` + Freshness + Pressure → ONE deduplicated S/D box layer |

---

## §3 — THE PROCESS IT PRESERVES (A-TO-Z 6-STEP LIFECYCLE)

```
  [1] L0 HARVEST (Local Phase 1 / CF Cron Phase 2 · Cutoff < Mon 09:00 London)
      ├── TV Bars (D1/4H/1H/30m/15m/5m) · Options (Tesseract+:8090 or CME/DTCC)
      ├── Fed H.10 XML · P4 Analyst (:8090 noul) · Red Folder Economic Calendar
      └── P10 CME 6E/6B/DX VP+CVD · P11 Institutional Clocks · P12 2Y Yields/COT
                                       │
                                       ▼
  [2] ENGINE 1 · DUAL-SIDE ZONE MATRIX (DXY Stage A → [EURUSD ∥ GBPUSD] Stage B)
      ├── Side 1 (Merged): UnifiedLMVEngine (3 shapes + 1H/30m/15m OHLC matrix → solid green boxes)
      │                  + UnifiedObcvSdEngine (fixed OBCV + P5 + Freshness + Pressure → red/blue S/D)
      └── Side 2 (9L6D+): P1..P12 → 5-6 organic IP zones (g.length>=3, 1/rung) + continuous strength ZFP
                                       │
                                       ▼
  [3] ENGINE 2 · MACRO SHAPE + MICRO-TRANSITION + FORWARD POLYLINE
      ├── DXY emits coordinate-free dxy-compass.json (bias, shapes, session turn clocks)
      ├── EURUSD (overlap) ∥ GBPUSD (front-shield) run concurrently with zero cross-pair price leak
      └── Emit Hollow White Shape Windows + Micro-Transition tags + Bright Blacksmith Orange (`#E85D04`) 2px Forward Polyline
                                       │
                                       ▼
  [4] ENGINE 3 · PURE INITIAL TRADE SETUPS (BoM→EoM ONLY · E4 LOCKED IN m1/src/e4/)
      ├── R3 Law: E2 Polyline sets Entry+TP direction; E1 Unified LMV+S/D sets exact SL+Entry
      ├── Mechanical GOD_TIER (>=85) & HIGH (>=65) ONLY (6-10/wk, 1-3/day, RRR>=2.5/3.0/4.0+)
      └── Emit sealed e3-card-<asset>-<monday>.json (card.pip scaling verified for EU/GU/DXY)
                                       │
                                       ▼
  [5] COMPILE SINGLE-FILE PINE OVERLAY (m1/src/compose.ts)
      ├── Assert untouched V1 baseline SHA-256 (82da437a...) on disk
      ├── Suppress LuxAlgo BOS/CHoCH text + legacy dashed LQZ when sealed card matches
      └── Serialize e1/e2/e3 cards into native Pine v6 var arrays → m1/out/plutus-vision-v5.3.pine
                                       │
                                       ▼
  [6] PINEBOX VISUAL PROOF, BAR-BY-BAR REPLAY & 4-PHASE ROLLOUT
      ├── Load in Pinebox → verify onChart + non-empty PNG + zero label collisions
      ├── Rewind Backtest Room to Mon 00:00 UTC → watch candles trace Blacksmith Orange E2 polyline into E3 boxes
      └── Phase 1 Local Money → Phase 2 CF 24/7 → Phase 3 Isolated Read-Only Agent → Phase 4 RSI
```

---

## §4 — PLANE L0: DATA & PARALLEL FAN-OUT

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `PineboxBarSource` (`e1-tool/src/bars.ts`) | `/home/leviathan/.local/share/pinebox/data/tv-bars/` (`D1`/`4H`/`1H`/`30m`/`15m`/`5m`) | `PreCutoffBars` for `DXY`, `EURUSD`, `GBPUSD` | Strictly `time < cutoffMs`; `high >= max(O,C) && low <= min(O,C)`; prior Friday `>= 20` 1H bars; zero `yfinance` (`R-23`) | Throws `BAR_STORE_UNAVAILABLE` or `BOUNDARY_BARS_MISSING` |
| `OptionAndAnalystPlane` (`e1-tool/src/{protocolA,h10,analyst,judge}.ts`) | Local headed `plutus-browser` + Tesseract + `:8090 imajev-4b` (Phase 1); CME QuikStrike/DTCC + CF Browser Rendering + remote classifier (Phase 2) | `ProtocolAOptions` (`$850M+`/`$1.5B+`), `H10KFactor`, `P4Consensus`, `RedFolderEvents` | Exactly 2 bounded perceptual calls (8-cell option choice + P4 sentence `noul`); `Clairic` & `Bend` absent; never modifies `plutus-browser/` (`R-39`) | Past weeks without web archives activate `ACTIVE_PILLAR_NORMALIZED_MODE` with `ARCHIVE_ABSENT_P3_P4` badge |
| `MicrostructurePlane` (`m1/src/microstructure.ts`) | Strictly `$0` free feeds: `@mathieuc/tradingview` (`TradingView-API`) + `tvDatafeed` for `CME:6E1!`/`CME:6B1!`/`ICEUS:DX1!` OHLCV+volume & `TVC:US02Y`/`DE02Y`/`GB02Y` yields, free MT5 `copy_ticks_range` tick delta, free CFTC COT CSV, institutional session clock table (ZERO paid API keys) | `P10VolumeProfile` (`VPOC`, `HVN`, `LVN`, `CVD`), `P11ClockAnchors`, `P12MacroRatesAndCot` | Zero paid third-party data dependencies; spot-futures basis offset applied deterministically; never fabricates spot FX Level-2 DOM | Emits `MICROSTRUCTURE_UNAVAILABLE` and falls back to 9L6D core without crashing |
| `ParallelFanoutCoordinator` (`m1/src/run.ts`) | `week_monday` CLI arg + L0 feeds for all 3 assets | Stage A `DXY` cards + immutable `dxy-compass.json`; Stage B concurrent `EURUSD` & `GBPUSD` cards | `dxy-compass.json` carries zero EU/GU price coordinates; EU & GU workers execute concurrently on independent native bar/option streams | Emits `DXY_COMPASS_UNAVAILABLE` if Stage A fails; refuses silent cascade |

### Exact `dxy-compass.json` & Parallel Fan-Out Contract (`jsonc`)

```jsonc
{
  "schema": "pv-dxy-compass/1",
  "week_monday": "2026-11-09",
  "cutoff_utc": "2026-11-09T09:00:00Z",
  "dxy_e1_sha": "sha256:...",
  "dxy_e2_sha": "sha256:...",
  "macro_bias": "down",
  "regime_state": "TRENDING_PRESSURE",
  "energy_recovery_lock": false,
  "day_shapes": [
    { "day": "Monday",    "shape": "SS", "dir": "range", "clock_anchors_utc": ["08:00Z", "15:00Z"] },
    { "day": "Tuesday",   "shape": "BS", "dir": "down",  "clock_anchors_utc": ["13:30Z", "15:00Z"] }
  ],
  "pair_polarity": { "EURUSD": -1, "GBPUSD": -1 }
}
```

---

## §5 — PLANE L1: ENGINE 1 (UNIFIED DUAL-SIDE ZONE MATRIX)

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `UnifiedLMVEngine` (`m1/src/organs/unifiedLmv.ts`) | Pre-cutoff `1H`, `30m`, `15m` bars (`720`-bar window) + D1 LSZ tags | `UnifiedLiquidityBand[]` (`bottom`, `top`, `defendedEdge`, `reactionExtreme`, `side ∈ {BUY_SIDE, SELL_SIDE}`, `tf`, `patterns[]`, `recurrenceWindows`, `thicknessClass`, `isShield`, `isZoC`) | Encodes all 3 canon candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) + `k=1` sparse swing clustering (`2p` link, `4p` span) + $X \times 8$ OHLC matrix (`>= 3` reactions across `>= 2` `(day, session)` windows, `>= 2` kinds) + L1 modal `bodyClose` quantum (`1H:1p`, `30m:0.5p`, `15m:0.25p`); side classified strictly by approach majority (fixes Bug #2); never feeds `zone.zfp` | Emits `E1_LMV_LOOKBACK_TRUNCATED` if `< 720` bars; rejects single-wick noise (`LMV_UNCONFIRMED_NOISE`) |
| `UnifiedObcvSdEngine` (`m1/src/organs/{obcv,reconcile,candlePressure,freshness,pressure}.ts`) | Pre-cutoff `4H`, `1H`, `30m` bars + `p5.ts:scanSd` + `UnifiedLiquidityBand[]` | `CanonicalSDZone[]` (`lo`, `hi`, `side`, `tf`, `classification`, `battles`, `lifecycle`, `operativeDefense ∈ {SHIELD_FUEL, PRESSURE_STRUCTURE}`, `shieldBandId`, `brokenAt`) | Fixes Bug #1 (`side = dir === 1 ? 'demand' : 'supply'`); fixes Bug #3 (reclaiming `SWEEP` sets `pierce = false`, only close-through `PASS_THROUGH` marks `BROKEN`); `4+` held battles = `FORTRESS`; `30m` clamped to `MoM` (`PHANTOM_BOM` exempt) | Emits `E1_OBCV_30M_DATA_MISSING` if 30m bars absent; never fabricates candidates |
| `NinePillarPlusAssembler` (`m1/src/assemble.ts`) | `P1..P9` levels + `P10..P12` microstructure + reconciled S/D + LMV metadata | `e1-card-<asset>-<monday>.json` (`5–6` organic primary IP zones + full map for `e1ShowAll`) | Fixes Bug #4: enforces `g.length >= 3` + 1 winning zone per canonical rung (replaces `MAX_DRAWN=6` hard cap `R-37`), scales quarters by `0.25 * inp.unit`, computes continuous strength-only ZFP inside Appendix B.1 bands (`R-17`) | Emits `ARCHIVE_ABSENT_P3_P4` on unarchived historical weeks and normalizes 6D over active pillars |

### Exact Unified LMV + Canonical S/D Card Extension Schema (`jsonc`)

```jsonc
{
  "schema_version": "pv-e1-card/3",
  "asset": "GBPUSD",
  "week_monday": "2026-11-09",
  "unified_lmv_bands": [
    {
      "id": "LMV_1H_BUY_1.33275_1.33340",
      "tf": "1H",
      "nested_ltf_ids": ["LMV_15M_BUY_1.33290_1.33335"],
      "side": "BUY_SIDE",
      "bottom": 1.33275,
      "top": 1.33340,
      "defended_edge": 1.33330,
      "reaction_extreme": 1.33262,
      "patterns": ["LIQUIDITY_SWEEP", "LONG_WICK"],
      "reactions": 7,
      "recurrence_windows": 4,
      "thickness_class": "THICK",
      "is_shield_for_sd_id": "OB|1H|1794100000000|1.33150"
    }
  ],
  "unified_sd_zones": [
    {
      "id": "OB|1H|1794100000000|1.33150",
      "tf": "1H",
      "side": "demand",
      "lo": 1.33150,
      "hi": 1.33335,
      "classification": "BoM",
      "lifecycle": "VIRGIN",
      "operative_defense": "SHIELD_FUEL",
      "shield_lmv_id": "LMV_1H_BUY_1.33275_1.33340",
      "reconcile_status": "AGREED"
    }
  ]
}
```

---

## §6 — PLANE L1: ENGINE 2 (HYBRID SHAPE CHAIN, MICRO-TRANSITIONS & FORWARD POLYLINE)

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `HybridShapeClassifier` (`m1/src/e2/{classify,chain}.ts`) | `e1-card` continuous ZFP zones, pre-cutoff `1H`/`4H` bars, `dxy-compass.json` | `e2-card` (`current`, `primary`, `alternative`, `days[5]` with ID-only `ShapeDayZone`) | Fixes Bug #5: eliminates `30–45%` SS and `40–60%` BS ZFP deadbands by fusing continuous ZFP with bar efficiency ratio `ER`, retrace ratio, and touch count; enforces 2-pierce `energyRecoveryLock` | Stops with `E2_TARGET_UNAVAILABLE` if no opposing zone exists; never fabricates prices |
| `MicroTransitionClassifier` (`m1/src/e2/microTransition.ts`) | Target IP zone, `UnifiedLMVEngine` bands, Option walls, MA grid, `P10` CME VP/CVD, `P11` Session Clocks | `TransitionNode[]` classifying exact pivot geometry (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`, `CLEAN_BREAK_PBS`) | Pivot price quantized to `±1–3p` (`OBCV ∩ LMV_defendedEdge ∩ Option/VPOC`); distinguishes `CLOCK_ANCHORED` (`±5m` at NY 08:30, NY 10:00 Option Cut, LDN Open, LDN 16:00 Fix) from `PRICE_TRIGGERED_LIVE_5M_LOCK` | Emits `MICRO_TRANSITION_NO_CLOB` if P10 futures feed absent and computes cleanly from OHLC + Options/MA |
| `ForwardPolylineBuilder` (`m1/src/e2/polyline.ts`) | `ShapeDayZone[5]`, `TransitionNode[]`, `P11ClockAnchors` | Monotonic `PathNode[]` rendered as forged **Blacksmith Orange (`#E85D04`, `2px`)** forward zigzag polyline inside hollow white macro shape rectangles | Strictly pre-cutoff causal on weekly generation; live chart mode updates upcoming node ETA on `5m` bar entry into target zone; directly verifiable by rewinding Pinebox Backtest Room to Monday open | Emits `POLYLINE_INSUFFICIENT_ANCHORS` if `< 2` verified pivot zones exist |

### 3-Week Rolling Structural Context Window (`W-2, W-1 → W0`)

Engine 2 never predicts `W0` from a cold start on Monday. Every weekly run constructs a **3-trading-week rolling context window** before Monday London Open:

1. **`W-2` (Two Weeks Past — Realized Chart Candles):** Maps historical E1 zones that remain structurally active and segments the realized `W-2` E2 macro shape sequence on actual historical bars.
2. **`W-1` (Prior Week — Realized Chart Candles, ~60% of Forward Context):** Maps exact realized `W-1` E2 macro shape boxes (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) onto actual chart candles and identifies the exact terminal shape/state at Friday close (e.g., `SS → BS → R → WL` ending Friday in `SS`).
3. **`W0` (Upcoming Present/Future Week — Forward Prediction at `±1–3p` & `±30m` Candle Accuracy):** Continues the canonical E2 storyline seamlessly from `W-1`'s terminal state across persistent multi-week E1 zones + fresh `W0` 9L6D+ feeds, projecting the full-week Blacksmith Orange (`#E85D04`) forward trajectory polyline before Monday London Open (`±30m` candle granularity for intraday pivots; `±5m` on scheduled macro/option-cut clocks & live 5m recalibration).

### Verbatim Macro Shape & Micro-Transition Coupling Table

| Shape | Continuous ZFP + Bar Geometry Criterion | Default Micro-Transition at Boundary | Next Permitted States |
| :--- | :--- | :--- | :--- |
| `SS` | Bounding ceiling/floor ZFP `< 35%` (or `35–45%` with `ER < 0.28` & `>= 3` channel touches) | `WICK_RWL` at `LMV defendedEdge` / Option Wall | `SS`, `BS`, `PBS` |
| `BS` | Body close past zone with `ZFP > 45%` (`ER >= 0.48`), stalls at opposing outer zone | `BODY_CONSOL_R` (`ZFP 20–40%` + `HVN`) or `WICK_RWL` (`ZFP < 20%`) | `R`, `RS`, `RWL`, `SS` |
| `PBS` | Pierces `>= 2` zones or HTF shield (`ZFP > 55%` / Option Cut spring release, `ER >= 0.50`) | `CLEAN_BREAK_PBS` → `PIERCE_R` at outer 4H pool | `R`, `RS`, `SS`, `WLS` |
| `R` / `RS` | Retraces `44%–78%` of prior `BS`/`PBS`/`RWL` into mid-range zone (`ZFP 20–40%`) | `BODY_CONSOL_R` (`R`) or `WICK_RWL` (`RS`) | `WL`, `PWL`, `BS`, `SS` |
| `WL` / `PWL` | Sharp reversal snapping `80%–112%` (`WL`) or piercing shield to `>= 2.382` (`PWL`) | `WICK_RWL` or `BODY_WL` | `RWL`, `R`, `SS` (forced after 2 pierces) |
| `RWL` | Immediate mirror reversal erasing `63%–90%` off Hard Wall (`ZFP < 20%`, `<= 3` pause bars) | `WICK_RWL` off Hard Wall / `$1.5B+` option strike | `R`, `RS`, `SS`, `WLS` |
| `WLS` | `>= 3` opposing full-arena sweeps inside compressed multi-zone cage (`<= 0.50 * unit`) | Alternating `PIERCE_R` sweeps until weakest wall breaks | `BS`, `PBS`, `SS` |

---

## §7 — PLANE L1: ENGINE 3 (PURE INITIAL TRADE SETUPS) & ENGINE 4 (SEPARATE GATED REINFORCEMENTS)

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `E3SetupCompiler` (`m1/src/e3/{index,zones,setup,bridge}.ts`) | `e1-card`, `e2-card` (`days` + `polyline`), `dxy-compass.json`, pre-cutoff `1H`/`4H` bars | `e3-card-<asset>-<monday>.json` (`GOD_TIER` & `HIGH` initial BoM→EoM setups ONLY) | Fixes Bug #6 (`4H` exempt from virgin `MoM` death rule; mechanical `GOD_TIER` & `HIGH` restored per `R-07`, `STANDARD`/`CONDITIONAL` rejected; `6–10/wk`, `1–3/day`); fixes Bug #7 (`CONFLICT_PIPS`/`DUPLICATE_PIPS`/`CHAIN_PIPS` scaled by `card.pip` instead of hardcoded `0.01`); `EURUSD` uses `S/D ∩ LMV` overlap, `GBPUSD` uses Front Liquidity Shield front-run (`+0.75p`); **Two-Tier Shield SL Law (RRR target `>= 4.0`, `< 4.0` flags SL-too-wide / entry-too-early):** Default SL = `3p` outside back edge of entered `LQZ #1` (`reactionExtreme ± 3p`); Risk-Averse SL = `1–2p` INSIDE front edge of next `LQZ #2` (typically nested inside S/D); hard D17 ceiling `<= 36p`; ONE TP per primary via `Law-14` + Zone Element Conservation (`<= +2` TF jump) | Refuses invalid candidate with explicit coded reason (`RRR_BELOW_FLOOR`, `QUALITY_BELOW_HIGH_REJECTED`, `FLOATING_SL_REFUSED`, `RED_FOLDER_DEFERRED`) |
| `E4ReinforcementEngine` (`m1/src/e4/reinforcements.ts` — SEPARATE) | Winning `e3-card` setups (read-only) + `UnifiedLMVEngine` bands + `SessionClock` | Fibonacci Air Spiderwebs (`0..3.786` wormholes) + `E+FLR/FR/LR` rockets (`<= 3` rec / `<= 7` max, NY `SL >= 3.0p`) | **LOCKED OFF BY DEFAULT (`E4_LOCKED_PENDING_E3_MASTERY`).** Zero coupling into `m1/src/e3/`; unlocks strictly after operator approval following E1–E3 `R-46` + `R-50` pass | Emits `E4_LOCKED_PENDING_E3_MASTERY` and returns empty reinforcement list |

### Exact `e3-card` Setup Schema (`jsonc`)

```jsonc
{
  "schema": "pv-e3-card/2",
  "asset": "GBPUSD",
  "week_monday": "2026-07-06",
  "e4_reinforcements_status": "E4_LOCKED_PENDING_E3_MASTERY",
  "setups": [
    {
      "setupId": "GU1",
      "pair": "GBPUSD",
      "day": "Tuesday",
      "shapeTrigger": "BS",
      "direction": "LONG",
      "quality": "GOD_TIER",
      "confidenceScore": 91.5,
      "entryMode": "FRONT_LIQUIDITY_SHIELD_FRONTRUN",
      "entry": 1.33338,
      "sl": 1.33185,
      "tp": 1.34442,
      "primaryRrr": 7.22,
      "chartLabel": "GU1 BS LONG 7.22R",
      "anchorLmvId": "LMV_1H_BUY_1.33275_1.33340",
      "anchorSdId": "OB|1H|1794100000000|1.33150",
      "slShieldExtreme": 1.33215,
      "e2PolylineSeqRange": [1, 2]
    }
  ]
}
```

### Threshold Derivation Table (Every Constant Traced to Source — Zero Invented Numbers)

| Constant / Parameter | Value | Scope | Derivation |
| :--- | :--- | :--- | :--- |
| `SWEEP_THICK_BODY_MULT` / `MIN_BEYOND` / `REV_WIN` | `1.5x avgBody` / `>= 2p` / `6 bars` | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:119` & `v4.5.3 lqz-lobe.ts:15-18` |
| `LONG_WICK_BODY_MULT` / `MIN_PIPS` / `SHARP_MOVE` | `2.5x body` / `>= 5p` / `max(15p, 1.5*ATR)` in `3` bars | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:120` & `v4.5.3 lqz-lobe.ts:20-23` |
| `SHORT_WICK_MAX` / `TOL` / `MIN_BARS` / `MAX_SPAN` | `<= 3p` / `2p` / `>= 3 bars` / `<= 25p` | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:121` & `v4.5.3 lqz-lobe.ts:25-28` |
| `LMV_MODAL_QUANTUM` | `1H: 1.0p`, `30m: 0.5p`, `15m: 0.25p` | E1 `UnifiedLMVEngine` | Verbatim `v4.5.3_CLEAN_BASELINE/src/mdve/lmv.ts:633-698` (L1 modal clusters) |
| `OBCV_DISP_FLOORS` | `4H: 50p`, `1H: 30p`, `30m: 20p` (`1.5x avg4`, `1.5x ATR14 excl.`) | E1 `UnifiedObcvSdEngine` | Verbatim `m1/src/organs/obcv.ts:17,53-64` & `v4.5.3 obcv.ts` |
| `QUARTER_STEP` / `ORGANIC_CLUSTER_MIN` | `0.25 * inp.unit` / `g.length >= 3` + 1 winning zone/rung | E1 `NinePillarPlusAssembler` | Fixes `m1/src/assemble.ts:116,237` + Operator Ruling `R-37` |
| `PIVOT_PRICE_TOL` / `CLOCK_TIME_TOL` | `±1–3 pips` / `±30-minute candle` pre-week (`10:00`/`10:30`/`11:00` accuracy; `±5m` on scheduled macro/option-cut clocks & live 5m lock) | E2 `MicroTransitionClassifier` | Derived from operator precision ruling (2026-11-26) + institutional session clocks |
| `SL_BUFFER_LAW7` / `SL_CEILING_D17` | `DXY: 5p`, `EURUSD: 2p`, `GBPUSD: 3p` / max `36p` | E3 `E3SetupCompiler` | Verbatim `TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md` Law 7 & D17 (`m1/src/e3/setup.ts:67,76`) |
| `E3_QUALITY_FLOOR` / `WEEKLY_CAP` | `GOD_TIER` (`>= 85`) & `HIGH` (`>= 65`) ONLY · `6–10/wk`, `1–3/day` | E3 `E3SetupCompiler` | Verbatim Operator Ruling `R-07` (`OPERATOR_RULINGS_PV.md`) |
| `TP_FRONTRUN_PIPS` / `GU_SHIELD_FRONTRUN` | `1.75p` (`1.5–2.0p`) / `0.75p` (`0.5–1.0p`, `67–80%` GU prior) | E3 `E3SetupCompiler` | Verbatim `Fibonacci Spiderwebs.pdf` p2 & `Trading Infrastructure.pdf` p7 |

---

## §8 — PLANES L2, L3 & L4: COMPOSE, RENDER, VERIFY & NAMED FAILURE SURFACE

### Plane L3 — Clean 4-Layer Render Spec (`m1/src/compose.ts`)

| Layer | Visual Spec | Horizontal Label Lane | Object Cap |
| :--- | :--- | :--- | :--- |
| **Z0 · Backwash (9L6D+ IP + Options)** | 5–6 organic IP bands (`84–88%` transp, `1px` solid border, `R-36` 2-wk clip) + **Solid Amber Horizontal Lines** for Option Strikes (`$850M+`, `2px` T1 / `1px` T2) + **Solid White Horizontal Lines** for relevant data-backed reaction levels (~80–85% inside zones; ~15–20% labeled near S/D+LMV overlap zones, never floating randomly in empty space) — **ZERO dashed or dotted lines anywhere** | IP text: **Far-Right Lane** (`e1WkE`, staggered `>= 3p`); Option text: **Mid-Left X-Offset** (fixes Fable `DX3`/`DX4` option overlap!) | `16` boxes, `16` lines, `24` labels |
| **Z1 · Unified Side-1 Floor** | **Unified LMV:** solid translucent green rectangular bands (`#22C55E`, `84%` transp, `1px` solid border — **ZERO dashed lines anywhere, incl. uncarded fallback**) + **Unified S/D:** Red Supply / Blue Demand (`78%` transp, `1px` solid border, terminated on `brokenAt`) | S/D labels: **Far-Left Lane** (`e1WkO`); LMV bands: **zero default text** | `70` boxes, `24` labels |
| **Z2 · E2 Macro Story + Forward Path** | Hollow white macro shape boxes (`bgcolor = na`, `#FFFFFF 1px`) + top-center ALL-CAPS header + **forged **Blacksmith Orange (`#E85D04`, RGB `232,93,4`, `2px`)** forward trajectory polyline** (`PathNode[]`) + day-shape tags (`Mon: SS`, `Wed: BS down`) | Top-center box border + optional micro-transition tooltip (`e2ShowMicro` default OFF) | `20` boxes, `35` lines, `25` labels |
| **Z3 · E3 Money (Fable Trade Visuals)** | Stacked translucent **green/teal TP box** (`#10B981`, `82%` transp) + **red SL box** (`#EF4444`, `80%` transp) sharing Entry seam (verified against `/home/leviathan/Downloads/image-1795704442449.png`) | Crisp white inline label inside TP outer edge (`DX1 SS SHORT 5.01R`, `GU1 BS LONG 7.22R`) | `24` boxes, `12` labels |

### Plane L4 — Named Failure Surface

| Token | Plane | Trigger | Action |
| :--- | :--- | :--- | :--- |
| `BAR_STORE_UNAVAILABLE` | L0 | Missing TV/Pinebox bars or `< MIN_BARS` | Aborts week compile cleanly |
| `ARCHIVE_ABSENT_P3_P4` | L0/L1 | Historical week lacks web options/analyst archive | Runs Active-Pillar Normalized Mode + prints badge |
| `MICROSTRUCTURE_UNAVAILABLE` | L0/L1 | CME `6E`/`6B`/`DX` VP/Delta feed absent | Degrades cleanly to 9L6D core + prints badge |
| `DXY_COMPASS_UNAVAILABLE` | L0/L1 | Stage A `DXY` card missing/failed | Blocks cascade bonus; flags isolated pair run |
| `E1_ORGAN_INPUT_POST_CUTOFF` | L1 | Any bar with `time >= cutoff` passed to E1/E2/E3 | Hard throw; blocks lookahead contamination |
| `E2_TARGET_UNAVAILABLE` | L1.2 | No zone exists beyond frontier in breakout direction | Stops chain cleanly with named gap |
| `QUALITY_BELOW_HIGH_REJECTED` | L1.3 | Setup below `HIGH` (`< 65` conf) | Suppressed from chart and execution card (`R-07`) |
| `E4_LOCKED_PENDING_E3_MASTERY` | L1.4 | E4 invoked prior to E1–E3 `R-46` + `R-50` pass | Refuses rocket/spiderweb emission |
| `COMPOSE_BASELINE_DRIFT` | L2 | Sealed V1 SHA != `82da437a...` | Aborts `.pine` generation immediately |
| `DO_KEY_COLLISION_REFUSED` | L2 (Cloud) | Cloud request attempts legacy global `'e1'` DO key | Refuses unless keyed `e1:<asset>:<monday>` (fixes `worker.ts:141`) |
| `RENDER_EMPTY_OR_STALE` | L3/L4 | Pinebox `onChart` mismatch or blank `<= 200 KB` PNG | Fails `checkRoomBudget.ts` (`exit 1`) |

### Scope

Scope nouns, each delivered and accepted: zones, liquidity, shape, polyline, setup, indicator, pine.

The manufactured deliverable comprises the deterministic TypeScript/Bun multi-engine compiler (`PLUTUS_VISION/m1/src/*` + `e1-tool/src/*`), unified `UnifiedLMVEngine` + `UnifiedObcvSdEngine`, `9L6D+` IP assembler, parallel `DXY → [EURUSD ∥ GBPUSD]` Engine 2 shape/micro-transition/polyline engine, pure initial-setup Engine 3 (`GOD_TIER`/`HIGH` only), locked Engine 4 boundary (`m1/src/e4/`), add-only Pine v6 composer (`m1/src/compose.ts` → `m1/out/plutus-vision-v5.3.pine`), Pinebox verification/replay suite, and Phase 2 Cloudflare `e1:<asset>:<monday>` worker migration contract.

### Acceptance Criteria

- **Process Execution (Liveness):** `bun m1/src/run.ts <monday>` + `bun m1/src/compose.ts` run end-to-end across `DXY`, `EURUSD`, and `GBPUSD` with `0` uncaught errors, compile `m1/out/plutus-vision-v5.3.pine` with `0` warnings and `<= 220` default boxes, and load in Pinebox with exact `onChart` readback and non-empty PNG frames (`exit 0`).
- **zones:** Fixed `OBCV` + `P5` S/D `zones` and 5–6 organic `9L6D+` IP `zones` (`g.length >= 3`, `0.25 * unit` quarters, continuous strength ZFP) achieve `>= 80–90%` E1 grade across 5 weeks (incl. 2 blind weeks, `R-46`) while holding vertical coverage `<= 28%`.
- **liquidity:** Single `UnifiedLMVEngine` encodes all 3 canon candle shapes + `1H→30m→15m` linear-algebra modal clusters, renders exclusively solid green rectangular `liquidity` bands (`0` dashed lines, `0` `e1ShowLsz` duplicates), and supplies `100%` of E3 `reactionExtreme` SL anchors.
- **shape:** Hybrid Engine 2 `shape` Chain emits valid non-null classifications on `2026-11-09` and `2026-07-06`, achieving `>= 80–90%` E2 blind grade (`R-46`) with `0` `UNCLASSIFIED` deadband crashes and `0` `WLS` energy-lock violations.
- **polyline:** Engine 2 Blacksmith Orange (`#E85D04`) forward predicted `polyline` (`PathNode[]`) and Micro-Transition classifier hit realized pivot prices within `±1–3p` and clock/live-5m windows within `±30-minute` candle accuracy pre-week (`±5m` on scheduled clocks & live 5m lock) during Pinebox bar-by-bar replay with `0` lookahead (`AP-01`).
- **setup:** Engine 3 emits ONLY `GOD_TIER` & `HIGH` initial `setup`s (`6–10/wk`, `1–3/day`, `EURUSD` overlap vs `GBPUSD` Front Liquidity Shield front-run), renders Fable-style stacked green/red boxes, passes unanimous 3-week Pinebox replay (`R-50`), and keeps Engine 4 locked (`E4_LOCKED_PENDING_E3_MASTERY`).
- **indicator:** Opened Pinebox PNG captures across `DXY`, `EURUSD`, and `GBPUSD` prove crisp dark-theme legibility, zero label collisions across the 4 disjoint X-lanes, and passing real-pixel `checkRoomBudget.ts`.
- **pine:** Static `pine` gate verifies untouched V1 SHA (`82da437a`), `0` `lookahead_on` calls, `0` hardcoded week literals (`R-15`/`R-42`), and `0` formula remnants.

---

## §9 — THE DELIVERY (4-PHASE LIFECYCLE)

| Rank | Delivery Architecture | Runtime Surface | Trade-Offs | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **1 (Phase 1 — Immediate)** | **Local Host TS/Bun Compiler (`:8090 imajev-4b` + Pinebox) → Single-File `plutus-vision-v5.3.pine`** | Local Linux host for weekly compute; compiled `.pine` runs natively in Pinebox & TradingView for immediate live MetaTrader trading (`R-51`) | Host must run weekly compile; eliminates Cloudflare debugging overhead during core accuracy sprint | **BUILD NOW (PHASE 1)** |
| **2 (Phase 2 — Week 2)** | **Cloudflare 24/7 Device-Agnostic Backend (`Workers` + `DO(e1:<asset>:<monday>)` + `D1`/`R2` + Cron + CME/DTCC/Browser Rendering)** | 100% cloud-resident 24/7 (works with laptop closed or on airplane); serves compiled `.pine` & JSON cards to any device and to Phase 3 READ-ONLY Plutus Agent | Migrates cleanly ONLY after Phase 1 passes `R-46` and `R-50`; fixes `worker.ts:141` global DO collision | **MIGRATE NEXT (PHASE 2)** |
| **3 (Phase 3–4 — Post-Cloud)** | **Isolated Autonomous Plutus Agent (Cloudflare, READ-ONLY Indicator Consumer) + Dashboard RSI Split-Testing** | Separate Cloudflare runtime executing MT5 trades inside Plutus Dashboard; cannot write to indicator backend | Gated strictly behind live indicator profitability and Phase 2 cloud uptime | **DEFERRED UNTIL PHASE 2 PASS** |
| **4 (Named Impossible)** | **✗ IMPOSSIBLE — Pure Pine v6 Indicator Executing Off-Chart HTTP, Browser Scraping, or LLM Inference** | TradingView Pine Script v6 sandbox | **Physically impossible on substrate:** Pine v6 blocks all outbound network I/O and provides no spot FX order book. | **✗ IMPOSSIBLE — NEVER BUILD** |

---

## §10 — THE LEARN LOOP

1. **Pre-Release Verification (`FRONT_SCOPES §1`):** Independent subagent grading (`R-44`) on 5 weeks (including 2 blind weeks, `R-46`) + unanimous 3-week bar-by-bar Pinebox backtest replay (`R-50`) measuring E1 recall/coverage, E2 polyline pivot error (`Δpips`, `Δminutes`), and E3 net expectancy / realized RRR.
2. **Phase 4 Live Telemetry & Split-Test RSI:** Immutable per-trade and per-`PathNode` prediction logs in D1/SQLite power controlled A/B split tests inside Plutus Dashboard (comparing e.g. `GBPUSD` front-shield front-run thresholds or `P10` futures delta cutoffs) while preserving strict read-only separation between the autonomous Plutus Agent and the Indicator compiler.

---

## §11 — THE ANTI-PATTERNS — WIRED

| ID | Defect Class | Failure Mechanism | Mechanical Detector (Must Exit Non-Zero on Violation) |
| :--- | :--- | :--- | :--- |
| `AP-01` | **Post-Cutoff Lookahead** | Post-cutoff bars entering E1/E2/E3 or `lookahead_on` in Pine | `bun test m1/test/cutoff.test.ts` + `grep -c "lookahead_on" m1/out/plutus-vision-v5.3.pine` (`== 0`, else `exit 1`) |
| `AP-02` | **Zone Clutter Wallpaper** | Drawing 18–33 IP zones (`CP-005`) or single-wick noise (`> 28%` vertical coverage) | `bun m1/src/grade/run.ts --check-coverage` (`<= 0.28`, `g.length >= 3`, else `exit 1`) |
| `AP-03` | **Fragmented Dashed Liquidity Drawers** | V1 dashed midlines + `e1ShowLsz` dashed green boxes coexisting with `UnifiedLMVEngine` | `bun test m1/test/unified-lmv-render.test.ts` asserts single solid-green LMV array and `0` dashed liquidity emitters on card match (`exit 1` on violation) |
| `AP-04` | **Hardcoded `0.01` Pair Math or Unshielded SL** | `e3/index.ts:54,66,82` 100x pip bug on EU/GU or floating SL | `bun test m1/test/e3-pair-physics.test.ts` asserts `card.pip` everywhere and `100%` `reactionExtreme`-backed SLs (`exit 1` on violation) |
| `AP-05` | **OBCV Polarity / SWEEP-Broken / Unscaled Quarters** | `obcv.ts:77`, `candlePressure.ts:75`, `assemble.ts:237` bugs | `bun test m1/test/live-bugs-regression.test.ts` asserts all 8 bug fixes green (`exit 1` on regression) |
| `AP-06` | **Global Cloudflare DO Overwrite** | `m1/cloud/worker.ts:141` routing all weeks to single `'e1'` DO | `bun test m1/cloud/scripts/checkPersistence.ts` asserts distinct DO keys `e1:<asset>:<monday>` (`exit 1` on collision) |
| `AP-07` | **Empty-Frame False Green / `F-327` Timeout** | `room-budget-P4-RENDER.json` passing on 194 KB empty frame or `executeMs > 60s` | `bun m1/src/checkRoomBudget.ts` asserts non-empty pixel ratio, exact `onChart`, `executeMs < 15000` (`exit 1` on blank/timeout) |
| `AP-08` | **Engine 4 / `STANDARD` Setup Leakage** | Rockets emitted prior to unlock or `STANDARD`/`CONDITIONAL` setups violating `R-07` | `bun test m1/test/e3-gate.test.ts` asserts `GOD_TIER`/`HIGH` only and `e4 === locked` (`exit 1` on leak) |

---

## §12 — THE BUILD SEQUENCE

Every phase has a mechanically failable `EXIT` gate. No phase starts until the prior phase exits `0`.

| Phase | Deliverable | Failable Exit Criterion |
| :--- | :--- | :--- |
| **Phase 0 · Forensic Bug Surgery** | Fix all 8 live bugs (`obcv.ts:77`, `lmv.ts:65/80/93`, `candlePressure.ts:75`/`pressure.ts:24`, `assemble.ts:116/165/237`, `e2/classify.ts`, `e3/setup.ts:132,242`, `e3/index.ts:54/66/82`, `worker.ts:141`) | **EXIT 0** iff `bun test m1/test/live-bugs-regression.test.ts` exits `0` AND `2026-11-09` DXY + EURUSD produce non-null E1/E2/E3 cards. **FAIL** on any remaining bug or `UNCLASSIFIED` crash. |
| **Phase 1 · Unified Engine 1 & `9L6D+` Data Plane** | Build `m1/src/organs/unifiedLmv.ts` (3 canon shapes + `1H→30m→15m` matrix), wire `OBCV` + `P5` reconciliation, unify multi-asset `e1-tool` CLI + Active-Pillar Normalized Mode + `P10–P12` microstructure adapter | **EXIT 0** iff `DXY`, `EURUSD`, `GBPUSD` produce solid-green unified LMV bands + reconciled S/D + 5–6 organic IP zones (`<= 28%` coverage, `>= 85–90%` reaction recall `<= 3p`). **FAIL** on duplicate liquidity drawers or coverage overflow. |
| **Phase 2 · Engine 2 Parallel Fan-Out, Micro-Transitions & Blacksmith Orange Polyline** | Ship Stage A `DXY` compass → Stage B parallel `[EURUSD ∥ GBPUSD]`, `microTransition.ts`, and `polyline.ts` (`PathNode[]`) | **EXIT 0** iff golden-week shape edit similarity `>= 88%`, pivot price error `<= 3p`, zero EU/GU price contamination, and `0` post-cutoff lookahead diffs. **FAIL** on any lookahead or deadband failure. |
| **Phase 3 · Engine 3 Initial Setups + Fable Z0–Z3 Composer + Locked E4** | Ship `E3` mechanical `GOD_TIER`/`HIGH` gate, `EURUSD` overlap vs `GBPUSD` front-shield front-run, Z0–Z3 `compose.ts` (solid green LMV, hollow white E2 + Blacksmith Orange (`#E85D04`) polyline, Fable green/red boxes, 4 non-colliding label lanes), real-pixel `checkRoomBudget.ts`, and locked `m1/src/e4/reinforcements.ts` | **EXIT 0** iff `plutus-vision-v5.3.pine` compiles with `0` warnings, loads in Pinebox with verified `onChart` + non-empty PNGs across all 3 assets, zero label collisions on direct PNG audit, and `E4` emits `0` objects. **FAIL** on any overlap, dashed LQZ artifact, or `STANDARD` leak. |
| **Phase 4 · Independent Blind Grading (`R-46`) & Replay (`R-50`)** | Independent subagent grading across 5 weeks (incl. 2 blind weeks) + unanimous 3-week Pinebox bar-by-bar backtest replay | **EXIT 0** iff all 3 assets achieve `>= 80–90%` E1/E2/E3/Coverage AND unanimous `R-50` replay pass. **FAIL** on any self-grade or failed blind week. |
| **Phase 5 · Cloudflare 24/7 Cutover, E4 Unlock & Isolated Agent Boundary** | Deploy proven E1–E3 compiler to Cloudflare Workers + `DO(e1:<asset>:<monday>)` + D1/R2 + cloud option/futures feeds; unlock `m1/src/e4/` after live profitability; expose READ-ONLY card API for Phase 3 Plutus Agent | **EXIT 0** iff Cloudflare card SHAs match local run byte-for-byte with host offline and agent API token rejects all writes (`403`). **FAIL** on any SHA drift or write access. |

---

## §13 — WHAT IT INHERITS

1. **Sealed V1 Baseline (Untouched):** `Checkpoints/v1-ship-approved-working-baseline/dist/plutus-vision-v1.pine` (1,179L, SHA `82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`).
2. **Binding Canon & Rulings:** `OPERATOR_RULINGS_PV.md` (`R-01..R-51`), `Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md` (E1/E2), `TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md` (E3), `PLUTUS_ANCHOR_DOCTRINE.md` (3 canon LQ candle shapes), `DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md` (preserved parent), and locked clean-room `TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT.md` (`v1.0` + `v1.1`).
3. **Quarantined Donors & Visual Oracles:** `v4.5.3_CLEAN_BASELINE/src/{brains/lqz-lobe.ts, mdve/{lmv,lqz-matrix,obcv,freshness,zone-pressure}.ts}`, 47 Winning Trade Library PNGs, Fable Pinebox trade visual (`/home/leviathan/Downloads/image-1795704442449.png`), and `approved-2026-11-09-DXY.json` / `operator-zones-eurusd/operator-zones.json`.

---

## §14 — THE FILE LAYOUT

```
PLUTUS_VISION/
├── design/
│   ├── DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md        # Historical parent (preserved)
│   └── DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md         # This authoritative v5.3 blueprint
├── Checkpoints/v1-ship-approved-working-baseline/
│   └── dist/plutus-vision-v1.pine                     # Sealed V1 SHA 82da437a (immutable)
├── e1-tool/src/                                       # Multi-asset L0 harvest + :8090 judge
├── m1/src/
│   ├── run.ts                                         # Parallel DXY → [EURUSD ∥ GBPUSD] runner
│   ├── microstructure.ts                              # P10 CME VP/CVD + P11 Clocks + P12 Yields/COT
│   ├── organs/{unifiedLmv,obcv,reconcile,candlePressure,freshness,pressure}.ts
│   ├── assemble.ts                                    # 9L6D+ IP (g.length>=3, 0.25*unit, cont ZFP)
│   ├── e2/{classify,chain,events,microTransition,polyline,index}.ts
│   ├── e3/{index,zones,setup,bridge,reader}.ts        # Pure initial setups (GOD_TIER + HIGH only)
│   ├── e4/reinforcements.ts                           # Separate gated Spiderwebs + Rockets
│   ├── compose.ts                                     # Z0–Z3 Pine v6 add-only compiler
│   └── checkRoomBudget.ts                             # Real PNG pixel + onChart verifier
├── m1/cloud/                                          # Phase 2 CF Worker + DO(e1:<asset>:<monday>)
└── m1/out/plutus-vision-v5.3.pine                     # Compiled overlay artifact
```

---

## §15 — THE RISK REGISTER

| Severity | Risk | Structural Cause | Mitigation |
| :--- | :--- | :--- | :--- |
| **CRIT** | **Pre-Week Timing Tolerance Calibration (`±30m` Candle vs `±5m` Clocks)** | Full-week pre-Monday-London prediction requires the 3-week rolling E1+E2 history (`W-2, W-1 → W0`) and realistic `±30m` candle granularity rather than uncalibrated 1m–5m guessing | Explicitly tag `CLOCK_ANCHORED` (`±5m` at scheduled macro/option-cut/fix clocks) vs `PRICE_TRIGGERED_LIVE_5M_LOCK` (locks exact 5m vertex when live candles enter zone) |
| **CRIT** | **Legacy Liquidity Drawers Re-Entering Visual Output** | V1 `f_lqzRender` dashed midlines or `e1ShowLsz` overlapping `UnifiedLMVEngine` | Mechanical detector `AP-03` fails build if any dashed liquidity emitter survives card-matched compose output |
| **CRIT** | **Spot FX Lack of Central Order Book** | OTC spot FX has no global DOM | Use centralized CME `6E`/`6B` & ICE `DX` futures CLOB Volume Profile/CVD (basis-adjusted) with explicit `MICROSTRUCTURE_UNAVAILABLE` fallback |
| **HIGH** | **GBPUSD 20–33% Deeper S/D Pierce Stopping Out Front-Shield Entries** | GU front-runs the Liquidity Shield 67–80% of the time but pierces into S/D on 20–33% of trades | Apply Two-Tier Shield SL Law preserving `RRR >= 4.0`: Default SL = `3p` outside back edge of entered `LQZ #1`; Risk-Averse SL = `1–2p` inside front edge of next `LQZ #2` (nested inside S/D) — never blindly past full S/D far edge |
| **HIGH** | **Phase 2 Cloudflare Dependency on Local `plutus-browser` / `:8090`** | Local scraping and local GPU judge cannot run when laptop is closed | Keep Phase 1 local (`R-51`), then replace local scraping/judge in Phase 2 with CME/DTCC APIs or Cloudflare Browser Rendering + remote classifier |
| **MED** | **Label Collisions Between Option Strikes & Trade Boxes** | Amber option labels overlapped `DX3`/`DX4`/`Fri` in Fable's `Jul 6` render | Enforce 4 physically separated X-lanes (`Z0` Far-Right, `Z1` Far-Left, Options Mid-Left, `Z3` inline inside TP box) + `>= 3p` stagger |
| **MED** | **Agent Mutating Indicator Backend in Phase 3** | Shared runtime credentials could let autonomous RSI corrupt indicator logic | Physically separate Cloudflare runtimes; Phase 3 Plutus Agent holds strictly read-only token (`403` on writes) |

---

# SUMMARY

Design Blueprint v5.3 upgrades Plutus Vision into a unified four-engine Matrix Vision compiler across `DXY`, `EURUSD`, and `GBPUSD` while honoring Pine Script v6's zero-network sandbox and spot FX's decentralized order book. Off-chart deterministic TypeScript/Bun pipelines (`~96%` pure code plus two bounded `:8090 imajev-4b` perceptual calls, retiring `Clairic` and `Bend`) ingest TradingView/Pinebox bars, 9L6D institutional feeds, and expanded `P10–P12` CME futures volume/delta, institutional clocks, and yield-spread microstructure, then compile sealed weekly cards add-only atop the untouched V1 LuxAlgo baseline (`82da437a`). Engine 1 collapses six legacy liquidity layers into one `UnifiedLMVEngine` encoding the three canon candle shapes across `1H→30m→15m` as solid green rectangles alongside fixed `OBCV` S/D and 5–6 organic `9L6D+` IP zones; Engine 2 runs a parallel `DXY → [EURUSD ∥ GBPUSD]` fan-out emitting hollow white macro shape windows, micro-transition pivot profiles, and a forged Blacksmith Orange (`#E85D04`) forward trajectory polyline; Engine 3 compiles strictly `GOD_TIER` and `HIGH` initial trade setups rendered as clean Fable-style stacked green/red boxes while Engine 4 (spiderwebs and reinforcement rockets) stays physically separated and locked until Phase 1 local money proof unlocks Phase 2 24/7 Cloudflare migration, Phase 3 isolated autonomous agent execution, and Phase 4 RSI.
