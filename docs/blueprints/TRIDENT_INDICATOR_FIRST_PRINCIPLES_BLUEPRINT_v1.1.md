# TRIDENT TRADINGVIEW INDICATOR — FIRST-PRINCIPLES CAD DESIGN BLUEPRINT (v1.1)

**Object:** A deterministic 4-engine market-structure indicator pipeline comprising an off-chart TypeScript/Bun compiler (`m1/src/*`) and a compiled single-file TradingView/Pinebox Pine Script v6 overlay (`plutus-vision-v5.3.pine`) layered add-only atop the preserved sealed V1 LuxAlgo baseline (`plutus-vision-v1.pine`, SHA `82da437a`), rendering across `DXY`, `EURUSD`, and `GBPUSD`: (1) Engine 1 Unified Dual-Side Zone Matrix (Unified SMC S/D + Unified LMV solid green rectangles + 9L6D+ Institutional Pressure & Market Microstructure), (2) Engine 2 Macro Shape Chain with Micro-Transition State Machine & Forward Predicted Trajectory Polyline, (3) Engine 3 Pure Initial Trade Setups (Fable/TradingView stacked green/red position boxes, `GOD_TIER`/`HIGH` only), and (4) Engine 4 Separate Gated Reinforcement Engine (Fibonacci Air Spiderwebs & `E+FLR/FR/LR` Rockets, unlocked strictly after E1–E3 profitability).
**Class:** system (Off-chart deterministic TS/Bun multi-engine card compiler + compiled Pine Script v6 chart overlay + Pinebox bar-by-bar replay harness)
**Manufacture:** Built means (a) the compiler emits deterministic sealed `e1-card`, `e2-card`, and `e3-card` JSON artifacts for `DXY`, `EURUSD`, and `GBPUSD` and compiles `plutus-vision-v5.3.pine` with zero Pine v6 warnings within the 500-box / 500-line / 500-label ceilings, (b) `verify_ground_truth.py` and independent Pinebox `onChart` visual grading achieve `>= 90.0%` zone-reaction recall within `<= 3` pips, `>= 88.0%` macro-shape and forward-polyline pivot agreement, `100%` mechanical law compliance, and unanimous 3-week bar-by-bar Pinebox backtest replay across `DXY`, `EURUSD`, and `GBPUSD`, and (c) Engine 4 remains isolated and locked behind an explicit profitability gate.

## REVISION TABLE (v1.0 → v1.1)

| Rev | Change | Driver |
| :--- | :--- | :--- |
| `v1.0` | Clean-room pure Pine Script v6 single-file indicator (locked immutable at `TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT.md`). | First-principles baseline without prior-code contamination. |
| `v1.1` | Merged Z1/Z2 into ONE Unified Side-1 Candle-Physics Engine (`Unified SMC S/D + Fixed OBCV` + `Unified LMV` encoding the 3 canon candle shapes `LIQUIDITY_SWEEP` / `LONG_WICK` / `SHORT_WICK_CONSOL` across `1H→30m→15m` as solid green rectangles only; eliminated all dashed-line/duplicate liquidity drawers). | Operator feedback on V1 dashed midlines and fragmented liquidity components. |
| `v1.1` | Upgraded Engine 1 Side 2 from pure OHLCV to full `9L6D+` Institutional Pressure + Market Microstructure (`P10` CME `6E`/`6B`/`DX` Volume Profile & Delta, `P11` Institutional Session/Option-Cut/Fix Clocks, `P12` 2Y Yield Spreads / COT / Retail Stop-Book) compiled off-chart into Pine `var` arrays. | Substrate physics: Pine v6 lacks off-chart options, macro, and futures CLOB feeds. |
| `v1.1` | Overhauled Engine 2 to emit BOTH hollow white macro shape frames AND a forged **Blacksmith Orange (`#E85D04`, `2px`)** forward predicted trajectory polyline (`PathNode[]`) with explicit Micro-Transition Geometry (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`) targeting `±1–3p` price accuracy and `±5m` clock/live-recalibrated turn precision. | Operator requirement to see the exact line-chart forward price path and pivot structure inside zones. |
| `v1.1` | Replaced serial `DXY→EU→GU` chain with Parallel Fan-Out `DXY → [EURUSD ∥ GBPUSD]` sharing an immutable coordinate-free `DXY` compass card while isolating EU overlap-pierce vs GU 67–80% Front Liquidity Shield mechanics. | Prevents cross-pair price/volatility confusion while preserving GU's ~50% higher RRR. |
| `v1.1` | Split Engine 3 (Pure Initial Trade Setups ONLY, Fable/Pinebox stacked green/red boxes + inline `RRR` labels) from a separate **Engine 4** (Fibonacci Air Spiderwebs & `E+FLR/FR/LR` Reinforcements, locked until E1–E3 mastered). | Operator ruling: walk before run; initial BoM→EoM setups must be mastered before reinforcement scaling. |
| `v1.1` | Codified 4-Phase delivery architecture: Phase 1 Local Host Money Proof → Phase 2 Cloudflare 24/7 Device-Agnostic Backend → Phase 3 Isolated Read-Only Plutus Agent → Phase 4 Telemetry & Split-Test RSI. | Operator requirement for laptop-independent 24/7 operation and hard agent/indicator isolation. |

---

## §0 — THE CONSTRAINT

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  TRADINGVIEW PINE SCRIPT v6 EXECUTES ON A CAUSAL, SINGLE-PASS OHLCV BAR      │
│  LOOP WITH ZERO OUTBOUND NETWORK I/O, NO ORDER-BOOK DEPTH FEED, AT MOST 40   │
│  request.security() CALLS, AND AT MOST 500 BOX / 500 LINE / 500 LABEL        │
│  OBJECTS PER INDICATOR INSTANCE — SO OFF-CHART 9L6D+ FEEDS AND MULTI-TF      │
│  OHLC MATRICES MUST COMPILE OUTSIDE PINE INTO SEALED WEEKLY CARD ARRAYS.     │
└──────────────────────────────────────────────────────────────────────────────┘
```

### The Split Forced by Substrate Physics

1. **Off-Chart Deterministic Compiler (TS/Bun Local in Phase 1 → Cloudflare 24/7 Workers/DO/D1 in Phase 2):** Ingests TradingView/Pinebox OHLCV bars (`4H`/`1H`/`30m`/`15m`/`5m`), FX Option Strike walls, Fed H.10 `K`-factor, P4 analyst consensus, economic calendar, CME `6E`/`6B`/`DX` futures Volume Profile/Delta, and 2Y yield spreads; executes `~96%` pure deterministic code plus strictly 2 bounded perceptual calls (option-board OCR cell choice + P4 sentence `noul`); emits sealed `e1-card`, `e2-card`, and `e3-card` JSON artifacts per `(asset, week)` across `DXY → [EURUSD ∥ GBPUSD]`.
2. **Compiled Native Pine Script v6 Overlay (`plutus-vision-v5.3.pine`):** `compose.ts` verifies the SHA-256 of the untouched sealed V1 LuxAlgo baseline (`82da437a`), applies compile-time hygiene transforms (suppresses LuxAlgo BOS/CHoCH text and legacy dashed-midline LQZ clutter when a card matches), and compiles the sealed E1/E2/E3 card arrays directly into native Pine v6 `var` arrays rendered on `barstate.islast` with automatic Active-Week detection from the latest candle and zero runtime HTTP calls.
3. **Spot FX vs Futures CLOB Honesty Boundary:** Spot FX (`FX:EURUSD`, `FX:GBPUSD`) has no centralized global order book. Resting liquidity density and volume absorption are derived from (a) causal multi-timeframe OHLC linear-algebra matrices (`Unified LMV` + 3 canon candle shapes), (b) CME FX Futures (`6E`/`6B`) & ICE `DX` Central Limit Order Book Volume Profile / CVD proxies, and (c) FX Option Strike walls + institutional fixing clocks. Any absent external feed degrades explicitly via a named uppercase token (`ARCHIVE_ABSENT`, `MICROSTRUCTURE_UNAVAILABLE`) rather than fabricating order-book depth from spot candles.

---

## §1 — THE STACK

Dependency direction is strictly bottom-up (`L0 → L1 → L2 → L3 → L4`). No lower plane imports state from a higher plane; Engine 4 cannot mutate Engines 1–3.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  L4 · VERIFY     Independent Subagent Pinebox Visual & Metric Grader (R-44)  │
│                  FRONT_SCOPES §1 (>=80-90%) · Blind Weeks (R-46) · R-50 Play │
├──────────────────────────────────────────────────────────────────────────────┤
│  L3 · RENDER     Compiled Pine v6 Single-File Overlay (plutus-vision-v5.3)   │
│                  4 Clean Visual Layers (Z0 IP · Z1 Unified S/D+LMV ·         │
│                  Z2 E2 Frames+Blacksmith Orange Polyline · Z3 Fable Trade Boxes)        │
├──────────────────────────────────────────────────────────────────────────────┤
│  L2 · DELIVER    Immutable Sealed Cards (e1/e2/e3-card-<asset>-<mon>.json)   │
│                  + compose.ts (add-only over sealed V1 SHA 82da437a)         │
│                  Phase 1: Local Disk  →  Phase 2: Cloudflare DO/D1/R2 24/7   │
├──────────────────────────────────────────────────────────────────────────────┤
│  L1 · COMPUTE    [Engine 4 · SEPARATE / LOCKED] Air Spiderwebs + Rockets     │
│                        ▲ (read-only after E1-E3 profitability unlock)        │
│                  Engine 3 (Pure Initial Trade Setups: BoM→EoM, GOD/HIGH)     │
│                        ▲ (R3 Law: E2 Designates, E3 Obeys)                   │
│                  Engine 2 (Macro Shape Chain + Micro-Transitions + Polyline) │
│                        ▲ (Parallel Fan-Out: DXY → [EURUSD ∥ GBPUSD])         │
│                  Engine 1 (Side 1 Unified S/D+LMV  +  Side 2 9L6D+ IP)       │
├──────────────────────────────────────────────────────────────────────────────┤
│  L0 · DATA       Pinebox TV Bars (5m..D1) · Options/H.10/P4 · Red Folder     │
│                  P10 CME 6E/6B/DX VP+Delta · P11 Clocks · P12 Yields/COT     │
│                  Strict Pre-Cutoff (< Mon 09:00 London) · Zero Repainting    │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## §2 — THE MACRO ARCHITECTURE IT REUSES

The indicator maps the four-density fractal market model cleanly across four separated engines with zero overlapping responsibility:

| Elemental Density | Structural Identity | Mathematical & Data Representation | Engine Owner |
| :--- | :--- | :--- | :--- |
| **Earth (Foundation)** | **Unified LMV Liquidity Matrix** (solid green horizontal rectangles ONLY — zero dashed lines), Liquidity Shields (`orange`/`teal ZoC`), Sweep Extremes | Single consolidated linear-algebra $X \times 8$ OHLC matrix across `1H → 30m → 15m` fused with the 3 canon candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) + L1 modal `bodyClose` (`defendedEdge`) & `min/max wickTip` (`reactionExtreme`) | Engine 1 Side 1 (`L1.1a`) |
| **Fire (Firepower)** | **Unified SMC Supply/Demand** (Crimson Supply / Cobalt Demand boxes: `BoM`, `Bo2L`, `MoM`, MTF `Refined`) + **9L6D+ Institutional Pressure** (5–6 organic IP zones + Amber Option Strikes) | Fixed `OBCV` (`4H/1H/30m`, displacement `dir` polarity, `1.5x` prior-4 body + `1.5x` ATR excl., `50/30/20p` floors) reconciled with P5 & V1 + Freshness battle ledger + OperativeDefense + `P1..P12` continuous strength-only ZFP | Engine 1 Side 1 & 2 (`L1.1b`) |
| **Water (Wave Forms & Path)** | **Macro Shape Chain** (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) + **Micro-Transition Structures** + **Forward Predicted Polyline** | Hybrid continuous ZFP + causal bar geometry + Micro-Transition classifier (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`) producing exact `(t, p)` `PathNode[]` vertices rendered as hollow white boxes + forged Blacksmith Orange (`#E85D04`, `2px`) forward path | Engine 2 (`L1.2`) |
| **Execution (Initial Money)** | **Pure Initial Trade Setups (`GOD_TIER` & `HIGH` ONLY)** | Corrected R3 12-phase spine (`ORDER_BLOCK` & `LQZ` entries ONLY; `EURUSD` overlap vs `GBPUSD` Front Liquidity Shield front-run; `ZR-3.1` ladder SL; single `Law-14` TP; `RRR >= 2.5/3.0/4.0+`) rendered as Fable/TradingView stacked green/red boxes | Engine 3 (`L1.3`) |
| **Air (Reinforcement — GATED)** | **Fibonacci Air Spiderwebs (`0..3.786`) & Trip-Wire Rockets (`E+FLR/FR/LR`)** | Separate downstream module (`m1/src/e4/`) physically isolated from Engine 3; locked behind E1–E3 profitability gate | Engine 4 (`L1.4` — Gated) |

---

## §3 — THE PROCESS IT PRESERVES (FULL 6-STEP A-TO-Z LIFECYCLE)

```
  STEP 1 · L0 DATA HARVEST (Strict Cutoff < Mon 09:00 London)
     ├── TV/Pinebox Bars (D1, 4H, 1H, 30m, 15m, 5m) for DXY, EURUSD, GBPUSD
     ├── 9L6D Off-Chart Feeds (Options + Fed H.10 + P4 Analyst + Red Folder Calendar)
     └── P10–P12 Microstructure (CME 6E/6B/DX VP/Delta + Session Clocks + 2Y Yields/COT)
                                        │
                                        ▼
  STEP 2 · ENGINE 1 DUAL-SIDE ZONE MATRIX (DXY first, then EU ∥ GU in parallel)
     ├── Side 1a · Unified LMV (1H→30m→15m): 3 Canon Candle Shapes + X×8 OHLC Matrix
     │             ──► Solid Green Rectangles + defendedEdge + reactionExtreme (ZERO dashed lines)
     ├── Side 1b · Unified S/D: Fixed OBCV (4H/1H/30m) + P5 Reconcile + Freshness + Pressure
     │             ──► Canonical Red/Blue S/D Boxes + SHIELD_FUEL / FORTRESS tags
     └── Side 2  · 9L6D+ Institutional Pressure: P1..P12 ──► 5-6 Organic IP Zones + Strength ZFP
                                        │
                                        ▼
  STEP 3 · ENGINE 2 MACRO SHAPE + MICRO-TRANSITION + FORWARD POLYLINE
     ├── Run DXY Master Compass ──► Emit Immutable dxy-compass.json (bias, shapes, turn clocks)
     ├── Parallel Fan-Out ──► [EURUSD Worker (overlap)]  ∥  [GBPUSD Worker (front-shield)]
     └── Emit Hollow White Shape Windows + Micro-Transition Nodes + Blacksmith Orange (`#E85D04`) 2px Forward Polyline
                                        │
                                        ▼
  STEP 4 · ENGINE 3 PURE INITIAL TRADE SETUPS (BoM→EoM ONLY · E4 LOCKED OFF)
     ├── R3 Law: E2 Polyline provides Entry+TP direction; E1 Unified LMV+S/D anchors exact SL+Entry
     ├── Pair Physics: EU direct S/D∩LMV overlap | GU Front Liquidity Shield front-run (~0.75p)
     └── Mechanical GOD_TIER + HIGH Gate (6-10/wk, 1-3/day, conf>=65, RRR>=3.0) ──► e3-card.json
                                        │
                                        ▼
  STEP 5 · PINE v6 SINGLE-FILE COMPILE (m1/src/compose.ts)
     ├── Assert Sealed V1 Baseline SHA (82da437a) untouched on disk
     ├── Apply Hygiene Transforms (LuxAlgo BOS/CHoCH text OFF · legacy dashed LQZ OFF on card match)
     └── Serialize Sealed e1/e2/e3 Cards into Pine var Arrays ──► m1/out/plutus-vision-v5.3.pine
                                        │
                                        ▼
  STEP 6 · PINEBOX REPLAY PROOF & 4-PHASE ROLLOUT
     ├── Rewind Pinebox Backtest to Mon 00:00 UTC → Watch Candles Walk Along Blacksmith Orange E2 Polyline
     └── Phase 1 Local Money Proof → Phase 2 Cloudflare 24/7 → Phase 3 Isolated Agent → Phase 4 RSI
```

---

## §4 — PLANE L0: DATA (MULTI-TIMEFRAME BARS, 9L6D+ FEEDS & PARALLEL DXY FAN-OUT)

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `TvBarLoader` | Pinebox bar store (`D1`, `4H`, `1H`, `30m`, `15m`, `5m`) for `DXY`, `EURUSD`, `GBPUSD` | Strictly pre-cutoff `Bar[]` arrays (`time < cutoffMs`) + validated OHLC geometry (`high >= max(O,C)`, `low <= min(O,C)`) | Zero `yfinance` calls (`R-23`); prior Friday D1 bar has `>= 20` hourly bars; zero post-cutoff bars | Emits `BAR_STORE_UNAVAILABLE` or `BOUNDARY_BARS_MISSING` and aborts week run |
| `OptionsAndMacroHarvester` | Option strike boards (`investinglive` local Phase 1 / CME-DTCC API Phase 2), Fed H.10 XML, P4 analyst text, Red Folder calendar | `OptionsSnapshot` (`$850M+`/`$1.5B+` strikes + `K`-factor), `P4Consensus[]`, `EconomicEvent[]` | Strictly 2 bounded perceptual calls (`:8090 imajev-4b` Phase 1 / remote classifier Phase 2): cell choice + sentence `noul`; zero `Clairic`/`Bend` | On unarchived past week, enters `ACTIVE_PILLAR_NORMALIZED_MODE` with explicit `ARCHIVE_ABSENT` badge; never fabricates options |
| `MicrostructureFeed` (`P10–P12`) | Strictly `$0` free feeds: `@mathieuc/tradingview` (`TradingView-API`) + `tvDatafeed` (`CME:6E1!`/`CME:6B1!`/`ICEUS:DX1!` + `TVC:US02Y`/`DE02Y`/`GB02Y`), free MT5 `copy_ticks_range` tick delta, free CFTC COT CSV, institutional session clocks (ZERO paid APIs) | `VolumeProfileNodes` (`VPOC`, `HVN`, `LVN`, `CVD` per zone), `SessionClockAnchors` (`LDN_OPEN`, `NY_0830`, `NY_1000_CUT`, `ECB_FIX`, `LDN_1600_FIX`), `MacroRatesBias` | Zero paid third-party APIs; spot FX order-book absence never faked; futures strikes adjusted by live spot-futures basis spread `basis = futures_mid - spot_mid` | Emits `MICROSTRUCTURE_UNAVAILABLE` and drops P10/P12 weight cleanly while keeping 9L6D core operational |
| `ParallelAssetDispatcher` | `DXY`, `EURUSD`, `GBPUSD` L0 bundles | Sequential Stage A (`DXY` → immutable `dxy-compass.json`), then concurrent Stage B (`EURUSD` worker $\parallel$ `GBPUSD` worker) | `dxy-compass.json` exports ONLY coordinate-free semantics (bias, shape chain, session clocks, turning timestamps) — zero EU/GU price values | Emits `DXY_COMPASS_UNAVAILABLE`, blocks cascade bonus, and flags isolated pair run in HUD |

### Exact Parallel Pair-Physics Schema (`jsonc`)

```jsonc
{
  "schema": "trident.l0.parallel_fanout.v1.1",
  "stage_a_master": {
    "asset": "DXY",
    "unit": 1.0,
    "pip": 0.01,
    "exports": ["macro_bias", "shape_chain_ids", "turn_clock_windows", "energy_recovery_lock"]
  },
  "stage_b_parallel_workers": {
    "EURUSD": {
      "dxy_polarity": -1,
      "unit": 0.01,
      "pip": 0.0001,
      "entry_physics": "SD_LMV_OVERLAP_PIERCE",
      "shield_frontrun_enabled": false,
      "sl_law7_buffer_pips": 2.0,
      "options_source": "NATIVE_EURUSD_STRIKES"
    },
    "GBPUSD": {
      "dxy_polarity": -1,
      "unit": 0.01,
      "pip": 0.0001,
      "entry_physics": "FRONT_LIQUIDITY_SHIELD_FRONTRUN",
      "shield_frontrun_enabled": true,
      "shield_frontrun_prior_prob": 0.72,
      "entry_frontrun_pips": 0.75,
      "sl_law7_buffer_pips": 3.0,
      "options_source": "NATIVE_GBPUSD_STRIKES"
    }
  }
}
```

---

## §5 — PLANE L1: COMPUTE — ENGINE 1 (UNIFIED DUAL-SIDE ZONE MATRIX)

Engine 1 merges legacy Z1 and Z2 into **ONE authoritative Side-1 Candle-Physics Engine** (`Unified LMV` + `Unified SMC/OBCV S/D`) paired with **Side-2 `9L6D+` Institutional Pressure**. Every legacy scattered liquidity drawer (`f_lqzRender` dashed midlines, `e1ShowLsz` dashed boxes, truncated `lmv.ts`, D1-only swings) collapses into ONE `UnifiedLMVEngine`.

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `UnifiedLMVEngine` (Single Liquidity Authority) | Pre-cutoff `1H`, `30m`, `15m` bars (720-bar lookback) + D1 swing metadata | `array<UnifiedLiquidityBand>` (`id`, `tf`, `side ∈ {BUY_SIDE, SELL_SIDE}`, `bottom`, `top`, `defendedEdge`, `reactionExtreme`, `candleMatrixRows`, `confirmedPatterns`, `recurrenceWindows`, `thicknessClass`, `isShield`, `isZoC`) | Encodes ALL 3 canon candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) + `>= 2` distinct pattern horizontal alignment (`<= 3p`) OR `>= 3` swing reactions across `>= 2` `(day, session)` windows with `>= 2` touch kinds; L1 modal `bodyClose` quantum (`1H=1p`, `30m=0.5p`, `15m=0.25p`); **renders exclusively as solid green rectangles** | Emits `LMV_LOOKBACK_TRUNCATED` if `< 720` bars; rejects single-wick noise with `LMV_UNCONFIRMED_NOISE`; never emits dashed lines |
| `UnifiedObcvSdEngine` (Single S/D Authority) | Pre-cutoff `4H`, `1H`, `30m` bars + P5 canonical scan | `array<CanonicalSDZone>` (`id`, `tf`, `side`, `lo`, `hi`, `classification ∈ {BoM, Bo2L, MoM}`, `mitigations`, `battles`, `lifecycle`, `operativeDefense`, `shieldBandId`, `brokenAt`) | Fixed polarity `side = dir === 1 ? 'demand' : 'supply'` (never origin candle color); `body >= 1.5x prior4` AND `>= 1.5x ATR14 excl.`; floors `4H:50p`, `1H:30p`, `30m:20p`; reclaiming `SWEEP` sets `pierce = false` (defense, never `BROKEN`); `4+` held battles = `FORTRESS`; `4H` exempt from virgin `MoM` death rule | Emits `E1_OBCV_30M_DATA_MISSING` if 30m absent; rejects non-displaced pivots as `SD_NO_DISPLACEMENT` |
| `NinePillarPlusIPEngine` (Side 2 Institutional Pressure) | `P1..P9` levels + `P10` Futures VP/CVD + `P11` Clocks + `P12` Rates/COT + `UnifiedObcvSdEngine` + `UnifiedLMVEngine` | `5–6` organic `IPZone[]` (primary view) + full candidate map (`e1ShowAll`) with continuous **strength-only ZFP** inside Appendix B.1 bands | Quarter grid scaled strictly by `0.25 * inp.unit`; organic selection via `g.length >= 3` + 1 winning zone per canonical rung (zero arbitrary `MAX_DRAWN` slice); width-based ZFP banned (`R-17`); LMV never feeds `zone.zfp` | On unarchived past weeks scales 6D over active pillars and emits `ARCHIVE_ABSENT_P3_P4` |

### Verbatim Canon: The Three Liquidity Candle Shapes Encoded Inside `UnifiedLMVEngine`

| Pattern ID | Canon Formula (From `PLUTUS_ANCHOR_DOCTRINE.md:119-125` & `BIBLE_4.0:1430-1478`) | Exact Zone Bounds | Role in Matrix Reduction |
| :--- | :--- | :--- | :--- |
| **`LIQUIDITY_SWEEP`** (Type 1 — Stop Hunt) | 2 back-to-back THICK bodies (`each >= 1.5x avgBody`) breaking a `24`-bar high/low; wick extends `>= 2 pips` beyond broken level; price reverses back through level within `6` bars | `[broken_level, wickTip]` | High-weight `SWEEP` row; sets `reactionExtreme` SL boundary |
| **`LONG_WICK`** (Type 2 — Liquidity Grab) | Single candle with dominant wick `>= 2.5x body` AND `>= 5 pips` absolute; followed within `3` bars by sharp move `>= max(15p, 1.5 * ATR14)` | `[wickTip, bodyEdge]` | Sets exact `defendedEdge` (body edge) vs `reactionExtreme` (wick tip) |
| **`SHORT_WICK_CONSOL`** (Type 3 — Compressed S/R) | `>= 3` compressed candles with short wicks `<= 3 pips`, wick tips aligned within `2 pips`, total cluster high-low span `<= 25 pips` | `[cluster_low, cluster_high]` | Maps tight institutional defense shelf & modal `bodyClose` rung |
| **Horizontal Confirmation Gate** | Valid ONLY when `>= 2` distinct pattern types align same-side within `3 pips` (`LQZ_ALIGN_TOLERANCE_PIPS = 3`) OR `>= 3` sparse `k=1` swings recur across `>= 2` `(day, session)` windows with `>= 2` distinct `TouchKind`s (`SWEEP`, `WICK_REJECT`, `BODY_DEFEND`, `CONSOL_DWELL`; `PASS_THROUGH` excluded) | Deduplicated `1H → 30m → 15m` solid green rectangle | Prevents single-wick noise wallpaper while preserving `15m` fine rungs inside `1H/30m` bands |

---

## §6 — PLANE L1: COMPUTE — ENGINE 2 (MACRO SHAPE CHAIN + MICRO-TRANSITIONS + FORWARD POLYLINE)

Engine 2 eliminates the `UNCLASSIFIED` deadband by fusing continuous E1 strength-ZFP with causal bar geometry, adds a **Micro-Transition State Machine** to predict HOW price pivots inside every zone, and emits a **Forward Predicted Trajectory Polyline (`PathNode[]`)** rendered directly inside the hollow white shape boxes.

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `HybridShapeClassifier` | Continuous E1 `IPZone[]` (strength-only ZFP), pre-cutoff `1H`/`4H` bars, `UnifiedObcvSdEngine` touch events | `CurrentShape` (`SS`/`BS`/`PBS`/`R`/`RS`/`WL`/`PWL`/`RWL`/`WLS`) + `PrimaryChain` + `AlternativeChain` + `ShapeDayZone[5]` (Mon–Fri, ID-only anchors) | Continuous ZFP thresholds with zero deadband (`SS` ceiling/floor `< 35%` continuous band; `BS` break `> 45%`; transition band `35–45%` resolved by causal bar efficiency ratio `ER` & dwell bars); 2 consecutive `PBS`/`PWL` forces `energyRecoveryLock = true` | Emits `E2_TARGET_UNAVAILABLE` if no opposing zone exists beyond frontier; never fabricates a shape without an anchor zone ID |
| `MicroTransitionEngine` | Target `IPZone`, overlapping `UnifiedLiquidityBand` (`defendedEdge` vs `reactionExtreme`), Option Strikes, MA grid, `P10` Futures `VPOC`/`HVN`/`LVN`/`CVD` | `TransitionProfile` (`type ∈ {WICK_RWL, BODY_WL, BODY_CONSOL_R, PIERCE_R, CLEAN_BREAK_PBS}`, `exactPivotPrice`, `priceTolPips`, `triggerBasis ∈ {CLOCK_ANCHORED, PRICE_TRIGGERED}`, `expectedWindowUtc`, `windowTolMin`) | Every pivot price quantized to `±1–3 pips` via `OBCV ∩ LMV_defendedEdge ∩ OptionWall/VPOC`; `CLOCK_ANCHORED` nodes (`NY 08:30`, `NY 10:00 Option Cut`, `LDN 08:00`, `LDN 16:00 Fix`) carry `±5m` tolerance; non-clock turns carry explicit `PRICE_TRIGGERED` conditional status + live `5m` lock | Emits `MICRO_TRANSITION_NO_CLOB` when P10 futures delta is absent and degrades transition probabilities cleanly to OHLC + Option/MA confluences |
| `ForwardPolylineProjector` | `ShapeDayZone[5]`, `TransitionProfile[]`, `SessionClockAnchors`, live `5m` recalibration state | `array<PathNode>` rendered as forged **Blacksmith Orange (`#E85D04`, RGB `232,93,4`, `2px`)** forward line-chart path inside hollow white macro shape rectangles | Every vertex `(time, price)` is anchored to a verified E1 zone ID and monotonic in time; bar-by-bar Pinebox replay reads strictly pre-cutoff `PathNode[]` with zero lookahead | Emits `POLYLINE_INSUFFICIENT_ANCHORS` if `< 2` verified E1 pivot zones exist |

### 3-Week Rolling Structural Context Window (`W-2, W-1 → W0`)

Engine 2 never predicts `W0` from a cold start on Monday. Every weekly run constructs a **3-trading-week rolling context window** before Monday London Open:

1. **`W-2` (Two Weeks Past — Realized Chart Candles):** Maps historical E1 zones that remain structurally active and segments the realized `W-2` E2 macro shape sequence on actual historical bars.
2. **`W-1` (Prior Week — Realized Chart Candles, ~60% of Forward Context):** Maps exact realized `W-1` E2 macro shape boxes (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) onto actual chart candles and identifies the exact terminal shape/state at Friday close (e.g., `SS → BS → R → WL` ending Friday in `SS`).
3. **`W0` (Upcoming Present/Future Week — Forward Prediction at `±1–3p` & `±30m` Candle Accuracy):** Continues the canonical E2 storyline seamlessly from `W-1`'s terminal state across persistent multi-week E1 zones + fresh `W0` 9L6D+ feeds, projecting the full-week Blacksmith Orange (`#E85D04`) forward trajectory polyline before Monday London Open (`±30m` candle granularity for intraday pivots; `±5m` on scheduled macro/option-cut clocks & live 5m recalibration).

### Exact Micro-Transition Geometry & Forward Polyline Schema (`jsonc`)

```jsonc
{
  "schema": "trident.l1.e2_forward_polyline.v1.1",
  "asset": "GBPUSD",
  "week_monday": "2026-07-06",
  "dxy_compass_sha": "sha256:9f3a...",
  "shape_windows": [
    { "id": "W1", "shape": "SS", "start_utc": "2026-07-06T07:00Z", "end_utc": "2026-07-07T12:30Z", "lo": 1.33180, "hi": 1.33580 },
    { "id": "W2", "shape": "BS", "start_utc": "2026-07-07T12:30Z", "end_utc": "2026-07-07T18:00Z", "lo": 1.33320, "hi": 1.34480 }
  ],
  "polyline_nodes": [
    {
      "seq": 1,
      "time_utc": "2026-07-07T12:30Z",
      "timing_mode": "CLOCK_ANCHORED_NY_0830_MACRO",
      "window_tol_min": 5,
      "price": 1.33338,
      "price_tol_pips": 2.0,
      "anchor_zone_id": "LMV_15M_BUY_1.33275_1.33340",
      "parent_sd_id": "OB_1H_BOM_DEMAND_1.33150_1.33335",
      "transition_type": "WICK_RWL",
      "transition_evidence": ["FRONT_LIQUIDITY_SHIELD", "OPTION_WALL_1.5BN", "CME_6B_ABSORPTION_DELTA"],
      "next_shape": "BS"
    },
    {
      "seq": 2,
      "time_utc": "2026-07-07T17:45Z",
      "timing_mode": "PRICE_TRIGGERED_LIVE_5M_LOCK",
      "window_tol_min": 5,
      "price": 1.34460,
      "price_tol_pips": 2.5,
      "anchor_zone_id": "OB_4H_BOM_SUPPLY_1.34475_1.34620",
      "transition_type": "BODY_CONSOL_R",
      "transition_evidence": ["HVN_ABSORPTION_BAND", "ZFP_24PCT_STRONG_WALL"],
      "next_shape": "R"
    }
  ]
}
```

### Micro-Transition Classification Matrix (How Price Pivots Inside a Zone)

| Transition Type | E1 + P10–P12 Precondition Inside Target Zone | Expected Candle Signature at Pivot | Actionable E3 Impact |
| :--- | :--- | :--- | :--- |
| **`WICK_RWL`** (Wick-and-Reverse Whiplash) | `ZFP < 20%` Hard Wall + Option Strike `>= $850M` or `LMV defendedEdge` + `P10` strong counter-Delta absorption | Sharp single-bar wick sweep past `defendedEdge` + immediate body reclaim (`<= 3` pause bars) | Tight entry at `defendedEdge` (GU: front shield `+0.75p`), tight `ZR-3.1` SL behind `reactionExtreme` |
| **`BODY_WL`** (Solid-Body Whiplash) | `ZFP 15–30%` + unmitigated `BoM` + stacked MA grid + aligned `DXY` compass impulse | Solid candle body fills into upper/lower 50% of zone before aggressive opposite engulfing bar | Entry at `50%` internal LMV rung rather than outer edge; normal Law-7 SL buffer |
| **`BODY_CONSOL_R`** (Solid-Body Consolidation → Recovery) | `ZFP 20–40%` + `P10` High-Volume Node (`HVN`) + balanced delta + non-event session | Solid body settles inside zone, prints `>= 3` compressed `SHORT_WICK_CONSOL` bars before counter-leg | Waits for consolidation boundary sweep (`1-2-3`); avoids premature counter-trend entries |
| **`PIERCE_R`** (Liquidity-Pierce-Below-Zone → Recovery) | `P10` Low-Volume Node (`LVN`) vacuum at zone rim + `LIQUIDITY_SWEEP` fuel sitting directly behind zone edge | Wick pierces completely through zone rim into resting stop pool beneath/above zone, then reclaims | Places SL strictly behind the **outer** swept LMV `reactionExtreme` (prevents wick-out) |
| **`CLEAN_BREAK_PBS`** (Piercing Continuation) | `ZFP > 55%` (or Option Cut spring release) + `P10` strong directional CVD + `LVN` ahead | Full-body close beyond far edge with `15m+` hold | Blocks reversal setups (`MOM_REVERSAL_FORBIDDEN`); flips zone into continuation pullback target |

---

## §7 — PLANE L1: COMPUTE — ENGINE 3 (PURE INITIAL TRADE SETUPS) & SEPARATE ENGINE 4 (GATED REINFORCEMENTS)

### Engine 3 — Pure Initial Trade Setups (`BoM → EoM` ONLY)

Engine 3 translates Engine 2's forward polyline and Engine 1's Unified LMV + S/D zones into high-probability initial trade setups (`Entry`, `SL`, `TP`). **Zero rockets and zero Fibonacci spiderwebs exist inside Engine 3.**

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `E3BridgeAndAnchorSelector` | `ShapeDayZone[5]`, `PathNode[]`, `CanonicalSDZone[]`, `UnifiedLiquidityBand[]`, `PairProfile` | Direction-verified structural entry anchors (`LONG → demand`, `SHORT → supply`) | Structural entries on `ORDER_BLOCK` & `LQZ` ONLY (IP zones = confluence/SL/TP rungs NEVER entries); `4H` zones NEVER rejected by virgin `MoM` death rule (`30m`/`1H` Type-1 virgin MoMs only); `EURUSD` targets `S/D ∩ LMV` overlap, `GBPUSD` targets front `Liquidity Shield` (`+0.75p` front-run) when shield is unpierced | Refuses invalid anchor with `ZONE_NOT_ON_THE_TRADE_SIDE`, `BROKEN_ZONE`, `ZONE_DEPLETED`, or `VIRGIN_MOM_DEATH_ZONE` |
| `E3StopTargetRefiner` | Selected anchor, `UnifiedLiquidityBand[]` (`reactionExtreme`), opposing `CanonicalSDZone[]`, `PairProfile` | Exact `entry`, `sl`, `tp`, `primaryRrr` | **Two-Tier Shield SL Law (RRR target `>= 4.0`, `< 4.0` flags SL-too-wide / entry-too-early):** Default SL = `3p` outside back edge of entered `LQZ #1` (`reactionExtreme ± Law-7`: `DXY 5p`, `EU 2p`, `GU 3p`); Risk-Averse SL = `1–2p` INSIDE front edge of next `LQZ #2` (typically nested inside S/D); hard D17 cap `<= 36p`; ONE TP per primary via `Law-14` walk + Zone Element Conservation (`<= +2` TF jump) + `1.75p` front-run; 3-attempt `refineSetup` (entry fixed); conflict/duplicate/chain distances scaled strictly by `card.pip` (fixes hardcoded `0.01` bug!) | Refuses with `RRR_BELOW_FLOOR`, `FLOATING_SL_REFUSED`, `SL_ENVELOPE_EXCEEDED`, or `NO_OPPOSING_ZONE` |
| `E3MechanicalQualityGate` | Refined setup + 7-layer confluence stack + 6-check direction validation + Red Folder calendar | Final `GOD_TIER` & `HIGH` setups ONLY (`6–10/wk`, `1–3/day`) | Restores mechanical `GOD_TIER` (`OBCV + LMV + Tier-1 BoM + RRR >= 3.5 + conf >= 85`) & `HIGH` (`conf >= 65`); **rejects `STANDARD` and `CONDITIONAL`** (`R-07`); enforces `30m` Red Folder deferral and Friday NY close (zero weekend holds) | Emits `QUALITY_BELOW_HIGH_REJECTED`, `DIRECTION_VALIDATION_FAILED`, or `RED_FOLDER_DEFERRED` |

### Engine 4 — Trade Reinforcement Engine (`m1/src/e4/` — SEPARATE & GATED OFF)

| Component | Consumes | Produces | Unlock Gate (Hard Mechanical Lock) | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `E4ReinforcementEngine` (`AirSpiderwebEngine` + `RocketLadderEngine`) | Verified winning `E3Card` primary setups (read-only), `UnifiedLiquidityBand[]`, `SessionClock` | Wick-anchored Fibonacci Spiderwebs (`0..3.786` wormholes) + `E+FLR/FR/LR` trip-wire rockets (`[T]`/`[E]`/`[SL]`, `<= 3` rec / `<= 7` max, NY `SL >= 3.0p`) | **DISABLED BY DEFAULT (`E4_LOCKED_PENDING_E3_MASTERY`).** Unlocks ONLY after E1→E2→E3 achieves `>= 80–90%` blind grading (`R-46`) AND unanimous 3-week Pinebox backtest replay profitability (`R-50`) | Emits `E4_LOCKED_PENDING_E3_MASTERY` and emits zero spiderweb/rocket objects while locked |

### Exact Unified LMV & Engine 3 Setup Schemas (`ts` / `json`)

```ts
// Engine 1 Side 1 Consolidated Matrix Types (m1/src/organs/unifiedLmv.ts + obcv.ts)
interface UnifiedLiquidityBand {
  id: string;
  tf: "1H" | "30m" | "15m";
  side: "BUY_SIDE" | "SELL_SIDE";       // approach majority, never hardcoded demand
  bottom: number;
  top: number;
  defendedEdge: number;                  // L1 modal bodyClose quantum (entry anchor)
  reactionExtreme: number;               // min(low) or max(high) wickTip (SL anchor)
  patterns: ("LIQUIDITY_SWEEP" | "LONG_WICK" | "SHORT_WICK_CONSOL")[];
  reactions: number;                     // >= 3 required
  recurrenceWindows: number;             // >= 2 distinct (day, session) windows
  thicknessClass: "THIN" | "THICK" | "IP_POOL";
  isShieldForSdId: string | null;        // links front shield for GBPUSD front-run
}

interface E3InitialSetup {
  setupId: string;                       // e.g. "GU1", "DX1"
  pair: "DXY" | "EURUSD" | "GBPUSD";
  day: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday";
  direction: "LONG" | "SHORT";
  quality: "GOD_TIER" | "HIGH";          // R-07: STANDARD/CONDITIONAL rejected
  entryMode: "SD_LMV_OVERLAP_PIERCE" | "FRONT_LIQUIDITY_SHIELD_FRONTRUN";
  entry: number;
  sl: number;                            // anchored behind reactionExtreme + Law-7 buffer
  tp: number;                            // single TP via Law-14 + <=+2 TF conservation
  primaryRrr: number;                    // >= 2.5 consol / 3.0 std / 4.0+ target
  chartLabel: string;                    // e.g. "GU1 BS LONG 7.22R"
  e4Status: "E4_LOCKED_PENDING_E3_MASTERY";
}
```

### Threshold Derivation Table (Every Constant Traced to Source)

| Constant / Parameter | Value | Scope | Derivation |
| :--- | :--- | :--- | :--- |
| `SWEEP_THICK_BODY_MULT` / `MIN_BEYOND` / `REV_WIN` | `1.5x avgBody` / `>= 2p` / `6 bars` | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:119` & `lqz-lobe.ts:15-18` |
| `LONG_WICK_BODY_MULT` / `MIN_PIPS` / `SHARP_MOVE` | `2.5x body` / `>= 5p` / `max(15p, 1.5*ATR)` in `3` bars | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:120` & `lqz-lobe.ts:20-23` |
| `SHORT_WICK_MAX` / `TOL` / `MIN_BARS` / `MAX_SPAN` | `<= 3p` / `2p` / `>= 3 bars` / `<= 25p` | E1 `UnifiedLMVEngine` | Verbatim `PLUTUS_ANCHOR_DOCTRINE.md:121` & `lqz-lobe.ts:25-28` |
| `LMV_MODAL_QUANTUM` | `1H: 1.0p`, `30m: 0.5p`, `15m: 0.25p` | E1 `UnifiedLMVEngine` | Verbatim `v4.5.3_CLEAN_BASELINE/src/mdve/lmv.ts:633-698` (L1 modal clusters) |
| `OBCV_DISP_FLOORS` | `4H: 50p`, `1H: 30p`, `30m: 20p` (`1.5x avg4`, `1.5x ATR14 excl.`) | E1 `UnifiedObcvSdEngine` | Verbatim `m1/src/organs/obcv.ts:17,53-64` & `v4.5.3 obcv.ts` |
| `PIVOT_PRICE_TOL` / `CLOCK_TIME_TOL` | `±1–3 pips` / `±30-minute candle` pre-week (`10:00`/`10:30`/`11:00` accuracy; `±5m` on scheduled macro/option-cut clocks & live 5m lock) | E2 `MicroTransitionEngine` | Operator precision mandate (2026-11-26 feedback) |
| `SL_BUFFER_LAW7` / `SL_CEILING_D17` | `DXY: 5p`, `EURUSD: 2p`, `GBPUSD: 3p` / max `36p` | E3 `E3StopTargetRefiner` | Verbatim `TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md` Law 7 & D17 (`setup.ts:67,76`) |
| `E3_QUALITY_FLOOR` / `WEEKLY_CAP` | `GOD_TIER` (`>=85`) & `HIGH` (`>=65`) ONLY · `6–10/wk`, `1–3/day` | E3 `E3MechanicalQualityGate` | Verbatim Operator Ruling `R-07` (`OPERATOR_RULINGS_PV.md`) |
| `TP_FRONTRUN_PIPS` / `GU_SHIELD_FRONTRUN` | `1.75p` (`1.5–2.0p`) / `0.75p` (`0.5–1.0p`) | E3 `E3StopTargetRefiner` | Verbatim `Fibonacci Spiderwebs.pdf` p2 & `Trading Infrastructure.pdf` p7 |

---

## §8 — PLANES L2, L3 & L4: DELIVER, RENDER & VERIFY

### Plane L3 — Non-Cluttered 4-Layer Matrix Vision Visual Grammar (`m1/src/compose.ts`)

Verified directly against Fable's Pinebox trade reference (`/home/leviathan/Downloads/image-1795704442449.png`) and the Winning Trade Library:

| Layer | Visual Elements & Exact Color/Style Spec | Horizontal Label Lane (Zero Collision) | Pine Budget Cap |
| :--- | :--- | :--- | :--- |
| **Z0 · Backwash (9L6D+ IP)** | 5–6 organic IP zones (`84–88%` transp: Red Res / `#FF9800` Eq / Teal Sup, `1px` solid border, `R-36` 2-week clip `[mon-7d .. fri 21:00 UTC]`) + **Solid Amber Horizontal Lines** for Option Strikes (`$850M+`, `2px` T1 / `1px` T2) + **Solid White Horizontal Lines** for relevant data-backed reaction levels (~80–85% inside zones; ~15–20% labeled near S/D+LMV overlap zones, never floating randomly in empty space) — **ZERO dashed or dotted lines anywhere** | IP text strictly in **Far-Right Lane** (`e1WkE`, staggered `>= 3p`); Option text strictly in **Mid-Left X-Offset** (physically separated from IP text AND E3 trade labels!) | `16` boxes, `16` lines, `24` labels |
| **Z1 · Unified Side-1 Floor (Merged S/D + LMV)** | **Unified LMV:** solid translucent green rectangular bands (`#22C55E`, `84%` transp fill, `1px` solid `#22C55E` border — **ZERO dashed lines anywhere incl. uncarded fallback**, thick `1H/30m` + nested thin `15m`) + **Unified S/D:** Crimson Supply (`#F23645`) / Cobalt Demand (`#2962FF`) `78%` transp solid-border boxes (terminated at `brokenAt`) | Compact S/D tags (`4H (Unmit) \| BoM`) strictly in **Far-Left Lane** (`e1WkO`); LMV bands carry **zero default text** | `70` boxes, `24` labels |
| **Z2 · E2 Macro Story & Forward Path** | Hollow white macro shape rectangles (`bgcolor = na`, `border = #FFFFFF 1px`) + top-center ALL-CAPS header (`SS`, `BS`, `PBS`, `R`, `WL`, `RWL`, `WLS`) + **forged **Blacksmith Orange (`#E85D04`, RGB `232,93,4`, `2px`)** forward predicted trajectory polyline** connecting `PathNode[]` pivots + compact colored day-shape tag (`Mon: SS`, `Wed: BS down`) | Top-center border header + compact pivot micro-transition tooltip (toggleable `e2ShowMicro`) | `20` boxes, `35` lines, `25` labels |
| **Z3 · E3 Money (Fable Normal Trade Visuals)** | TradingView/Fable-style stacked rectangles sharing horizontal Entry seam: **Green/Teal Reward TP box** (`#10B981`, `82%` transp, `1px` solid border) + **Red Risk SL box** (`#EF4444`, `80%` transp, `1px` solid border), `GOD_TIER`/`HIGH` only (`6–10/wk`, `1–3/day`) | Crisp white inline label anchored inside TP box outer edge (`DX1 SS SHORT 5.01R`, `GU2 BS LONG 6.40R`) — zero floating clutter | `24` boxes, `12` labels |
| **Inspect-Only (Default OFF)** | `e1ShowAll` (all IP candidates), `e1ShowIntra`, `e1ShowTbl`, `e2Tbl`, and (post-unlock only) `e4ShowReinforcements` (Spiderwebs + Rockets) | Off by default to keep live chart clean | `0` default (`<= 140` when toggled) |

**Total Default Object Load:** `130 / 500` boxes (`26%`), `51 / 500` lines (`10%`), `85 / 500` labels (`17%`) — leaving `>= 74%` headroom on every Pine v6 ceiling.

### Plane L4 — Named Failure Surface (Zero Silent Fallbacks)

| Failure Token | Plane | Trigger Condition | System Action |
| :--- | :--- | :--- | :--- |
| `BAR_STORE_UNAVAILABLE` | L0 | Missing TV/Pinebox bars or `< MIN_BARS` pre-cutoff | Aborts week compile cleanly; refuses `yfinance` fallback |
| `ARCHIVE_ABSENT_P3_P4` | L0/L1 | Historical week lacks web option/analyst archive | Runs Active-Pillar Normalized Mode (`P1/P2/P5/P6/P9 + OBCV/LMV`) and prints badge |
| `MICROSTRUCTURE_UNAVAILABLE` | L0/L1 | CME `6E`/`6B`/`DX` futures VP/Delta feed unreachable | Degrades cleanly to core 9L6D + OHLC micro-transitions; prints badge |
| `DXY_COMPASS_UNAVAILABLE` | L0/L1 | `DXY` Stage A failed or absent | Blocks cascade bonus; flags isolated pair mode |
| `LMV_UNCONFIRMED_NOISE` | L1.1 | Single-wick candidate fails 3-pattern/multi-session gate | Discarded before matrix emission; zero chart clutter |
| `E2_TARGET_UNAVAILABLE` | L1.2 | No IP/structural zone exists beyond active frontier | Stops chain cleanly with named gap; never invents prices |
| `QUALITY_BELOW_HIGH_REJECTED` | L1.3 | Setup scores `STANDARD` or `CONDITIONAL` (`< 65` conf) | Suppressed from chart and execution card (`R-07`) |
| `FLOATING_SL_REFUSED` | L1.3 | SL sits unshielded without backing LMV `reactionExtreme` | Snaps SL behind nearest shield or aborts setup |
| `E4_LOCKED_PENDING_E3_MASTERY` | L1.4 | Engine 4 invoked before E1–E3 `R-46`/`R-50` pass | Refuses rocket/spiderweb emission; E3 runs unaffected |
| `COMPOSE_BASELINE_DRIFT` | L2 | Sealed V1 SHA-256 differs from `82da437a...` | Aborts composition before emitting `.pine` file |
| `RENDER_EMPTY_OR_STALE` | L3/L4 | Pinebox `onChart` mismatch or `<= 200 KB` empty PNG frame | Fails room-budget gate (`exit 1`); refuses false-green |

### Scope

Scope nouns, each delivered and accepted: zones, liquidity, shape, polyline, setup, indicator, pine.

The manufactured deliverable comprises the unified off-chart TypeScript/Bun multi-engine compiler (`m1/src/*` + `e1-tool/src/*` across `DXY`, `EURUSD`, `GBPUSD`) compiling sealed `e1`/`e2`/`e3` cards into the single-file Pine Script v6 overlay (`plutus-vision-v5.3.pine` layered add-only over sealed V1 `plutus-vision-v1.pine`), plus the Pinebox live render, bare-chart grading, and bar-by-bar replay verification suite — with Engine 4 (`spiderweb`/`rocket` reinforcements) cleanly separated and gated until E1–E3 profitability is proven.

### Acceptance Criteria

- **Process Execution (Liveness):** `bun m1/src/run.ts` + `bun m1/src/compose.ts` execute deterministically across `DXY → [EURUSD ∥ GBPUSD]`, emit sealed `e1`/`e2`/`e3` cards, compile `plutus-vision-v5.3.pine` with `0` Pine v6 warnings and `<= 220` default boxes, and load in Pinebox with exact `onChart` readback and non-empty PNG pixels (`exit 0`).
- **zones:** Unified `OBCV` + `P5` S/D `zones` (`BoM`/`MoM`, fixed `dir` polarity, `SWEEP != BROKEN`) plus 5–6 organic `9L6D+` IP `zones` (`g.length >= 3`, continuous strength ZFP, `0.25 * unit` quarters) achieve `>= 85–90%` reaction recall within `<= 3p` while holding active vertical coverage `<= 28%` (`AP-02`).
- **liquidity:** Single consolidated `UnifiedLMVEngine` encodes all 3 canon candle shapes (`LIQUIDITY_SWEEP`, `LONG_WICK`, `SHORT_WICK_CONSOL`) + `1H→30m→15m` linear-algebra modal matrices, renders solid green rectangular `liquidity` bands ONLY (`0` dashed liquidity lines, `0` duplicate LSZ drawers), and enforces `100%` SL shield compliance (`AP-04`).
- **shape:** Hybrid Engine 2 `shape` Chain FSM eliminates `UNCLASSIFIED` deadbands on `2026-11-09` and `2026-07-06`, renders hollow white `shape` frames achieving `>= 88.0%` sequence agreement across 5 weeks (incl. 2 blind subagent weeks, `R-46`) with `0` `WLS` energy-lock violations (`AP-07`).
- **polyline:** Engine 2 forward predicted Blacksmith Orange (`#E85D04`) `polyline` (`PathNode[]`) and Micro-Transition classifier (`WICK_RWL`, `BODY_WL`, `BODY_CONSOL_R`, `PIERCE_R`) hit pivot prices within `±1–3p` and clock/live-5m windows within `±30-minute` candle accuracy pre-week (`±5m` on scheduled clocks & live 5m lock) across Pinebox bar-by-bar replay with `0` post-cutoff lookahead (`AP-01`).
- **setup:** Engine 3 emits ONLY `GOD_TIER` & `HIGH` initial `setup`s (`6–10/wk`, `1–3/day`, `conf >= 65`, `RRR >= 2.5/3.0/4.0+`, `EURUSD` overlap vs `GBPUSD` Front Liquidity Shield front-run), renders Fable-style stacked green/red position boxes with zero label collisions, and passes unanimous 3-week Pinebox backtest replay (`R-50`) while Engine 4 stays locked (`E4_LOCKED_PENDING_E3_MASTERY`).
- **indicator:** Direct PNG inspection of rendered `indicator` frames across `DXY`, `EURUSD`, and `GBPUSD` confirms crisp dark-theme contrast, physically separated label lanes (`Z0` Right, `Z1` Left, Options Mid-Left, `Z3` Inside TP box), and `0` empty-frame false greens (`AP-09`).
- **pine:** Static `pine` audit verifies untouched sealed V1 SHA (`82da437a`), `0` `lookahead_on` calls, `0` hardcoded week literals (`R-15`/`R-42`), `0` formula remnants, and `<= 500` ceiling compliance (`AP-05`).

---

## §9 — THE DELIVERY (4-PHASE STRATEGIC ARCHITECTURE)

| Rank | Delivery Architecture | Runtime Surface | Trade-Offs | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **1 (Phase 1 — NOW)** | **Local Host TS/Bun Compiler (`m1/src` + `:8090 imajev-4b`) → Compiled Single-File `plutus-vision-v5.3.pine` in Pinebox & TradingView** | Local Linux host + Pinebox + TradingView overlay; zero `Clairic`/`Bend`; fastest iteration to live MetaTrader money proof (`R-51`) | Requires host online during weekly compile; Pine overlay runs anywhere once compiled | **BUILD FIRST (PHASE 1)** |
| **2 (Phase 2 — Week 2)** | **Cloudflare 24/7 Device-Agnostic Backend (`Workers` + per-`(asset, week)` `Durable Objects` + `D1`/`R2` + Cron Feeds + Cloudflare Browser Rendering / CME-DTCC APIs)** | 100% cloud-resident 24/7 (laptop closed / airplane mode safe); serves compiled Pine cards + JSON API to any device and (in Phase 3) to an isolated **READ-ONLY** Cloudflare Plutus Agent | Requires replacing local `plutus-browser` & `:8090` with cloud option/analyst ingestion & Workers AI / remote classifier after Phase 1 logic is proven | **MIGRATE AFTER PHASE 1 PROOF** |
| **3 (Named Impossible)** | **✗ IMPOSSIBLE — Pure Pine Script v6 Fetching Live Options, CME Futures CLOB, Red Folder Calendar & Analyst Consensus Over HTTP** | TradingView Pine Script v6 sandbox | **Physically impossible on substrate:** Pine v6 has zero HTTP/WebSocket APIs and zero spot FX order book. Attempting to run 9L6D+ inside Pine alone silently drops 6 of 9 pillars. | **✗ IMPOSSIBLE — NEVER BUILD** |

---

## §10 — THE LEARN LOOP (PHASE 4 RSI & WALK-FORWARD CALIBRATION)

1. **Ground-Truth Oracle Suite:** 47 Winning Trade Library PNGs (`Jul 6–10` Gold Standard), `e1-tool/targets/approved-2026-11-09-DXY.json`, `m1/evidence/operator-zones-eurusd/operator-zones.json`, and blind subagent-selected random trading weeks (`R-46`).
2. **Independent Blind Grading (`R-44`):** Zero self-grading. Independent subagents grade Pinebox `onChart` renders and bar-by-bar replay logs across E1 zone recall, E2 polyline pivot error (`Δpips`, `Δminutes`), and E3 trade win-rate / realized RRR.
3. **Phase 4 Telemetry & Split-Test RSI:** Every live/backtest E2 `PathNode` prediction vs realized candle pivot and every E3 setup outcome logs into immutable telemetry (`D1` / SQLite) enabling A/B split-testing inside Plutus Dashboard (e.g., `GU` shield front-run probability vs `P10` futures delta thresholds) without ever letting the autonomous Phase 3 Plutus Agent mutate the indicator backend.

---

## §11 — THE ANTI-PATTERNS — WIRED

| ID | Defect Class | Failure Mechanism | Mechanical Detector (Must Exit Non-Zero on Violation) |
| :--- | :--- | :--- | :--- |
| `AP-01` | **Post-Cutoff Lookahead / Repainting** | Any bar with `time >= cutoff` leaking into E1/E2/E3 cards or `lookahead_on` in Pine makes replay fake | `bun test m1/test/cutoff.test.ts` asserts `E1_ORGAN_INPUT_POST_CUTOFF` throw AND `grep -n "lookahead_on" m1/out/plutus-vision-v5.3.pine` returns `0` (`exit 1` on leak) |
| `AP-02` | **Zone Clutter Wallpaper** | Drawing 18–33 IP zones or unconfirmed single-wick bands tiles `> 28%` of chart height | `bun m1/src/grade/run.ts --check-coverage` asserts `activeVerticalCoverage <= 0.28` AND drawn IP count organic via `g.length >= 3` (`exit 1` if exceeded) |
| `AP-03` | **Fragmented / Dashed Liquidity Duplication** | Leaving V1 dashed midlines AND `e1ShowLsz` dashed green boxes AND unrendered `lmv.ts` active simultaneously | `grep -n "e1ShowLsz\|line\.style_dashed" m1/out/plutus-vision-v5.3.pine` verifies zero active liquidity dashed-line emitters when card matched (`exit 1` on duplicate drawer) |
| `AP-04` | **Floating / Unshielded SL or Pair-Scale Bug** | Hardcoded `0.01` pip math on EU/GU (`e3/index.ts:54,66,82`) or SL inside empty air instead of behind `reactionExtreme` | `bun test m1/test/e3-pair-physics.test.ts` asserts `100%` SL backed by `reactionExtreme + Law7` AND `0` hardcoded `0.01` multipliers (`exit 1` on violation) |
| `AP-05` | **Pine v6 Object Budget / 8,841-Bar Timeout** | Exceeding 500 boxes/lines/labels or scanning unretired swings (`F-327` 63s hang) blanks the chart | `bun m1/src/checkRoomBudget.ts` asserts `onChart > 0`, `executeMs < 15000`, `boxes <= 420`, `lines <= 250`, `labels <= 250` (`exit 1` on overflow) |
| `AP-06` | **OBCV Polarity / Sweep-Break / Quarter-Unit Inversion** | `obcv.ts:77` origin color inversion, `candlePressure.ts:75` SWEEP→BROKEN, or `assemble.ts:237` unscaled `0.25` | `bun test m1/test/live-bugs-regression.test.ts` asserts bullish OB from bearish origin = `demand`, reclaiming `SWEEP` = `pierce:false`, EU/GU quarters `> 0` (`exit 1` on regression) |
| `AP-07` | **E2 Deadband `UNCLASSIFIED` & Post-Pierce `WLS`** | ZFP `30–45%`/`40–60%` deadband collapses weekly card to `0` setups or predicts `WLS` after `2` piercing swings | `bun test m1/test/e2-hybrid.test.ts` asserts `2026-11-09` & `2026-07-06` classify non-null with valid `PathNode[]` AND `energyRecoveryLock == true` after `2` pierces (`exit 1` on failure) |
| `AP-08` | **Engine 4 Premature Contamination or `STANDARD` Leakage** | Emitting rockets/spiderwebs before E3 unlock or emitting `STANDARD`/`CONDITIONAL` setups violating `R-07` | `bun test m1/test/e3-gate.test.ts` asserts `setups.every(s => s.quality === 'GOD_TIER' || s.quality === 'HIGH')` AND `e4.emitted === 0` while locked (`exit 1` on violation) |
| `AP-09` | **Empty-Frame False Green** | Logging passing room budget on a `194 KB` blank PNG frame | `checkRoomBudget.ts` inspects PNG non-background pixel ratio + Pinebox `onChart` readback (`exit 1` on empty or stale frame) |

---

## §12 — THE BUILD SEQUENCE

Every phase has a mechanically failable `EXIT` gate. No phase begins until the preceding phase exits `0`.

| Phase | Deliverable | Failable Exit Criterion |
| :--- | :--- | :--- |
| **Phase 0 · Live Bug Surgery (`m1/src/` Forensic Fixes)** | Fix `obcv.ts:77` polarity, `lmv.ts:65/80/93` supply side & `defendedEdge`, `candlePressure.ts:75`/`pressure.ts:24` sweep defense, `assemble.ts:116/165/237` cluster gate + continuous ZFP + `0.25*unit`, `e2/classify.ts` deadbands, `e3/setup.ts:132` 4H death exemption + `GOD_TIER` restore, `e3/index.ts:54/66/82` `card.pip` scaling, `worker.ts:141` DO key | **EXIT 0** iff `bun test m1/test/live-bugs-regression.test.ts` passes `100%` AND `2026-11-09` DXY + EURUSD emit valid E1/E2/E3 cards with `0` `UNCLASSIFIED` collapses. **FAIL** on any single regression. |
| **Phase 1 · Unified Engine 1 (Merged Side 1 + 9L6D+ Side 2)** | Port `v4.5.3 lqz-lobe.ts` (3 canon candle shapes) + `lqz-matrix.ts` + full `lmv.ts` (`1H→30m→15m`) into `UnifiedLMVEngine`; wire `OBCV` + `P5` reconciliation; unify `e1-tool` multi-asset CLI (`DXY`, `EURUSD`, `GBPUSD`) + Active-Pillar Normalized Mode + `P10–P12` microstructure adapter | **EXIT 0** iff `DXY`, `EURUSD`, `GBPUSD` emit `100%` deduplicated solid-green LMV bands + canonical S/D + 5–6 organic IP zones (`coverage <= 28%`) with `>= 85–90%` reaction recall within `<= 3p` on golden weeks. **FAIL** if duplicate liquidity layers or coverage `> 28%` remain. |
| **Phase 2 · Engine 2 Overhaul (Parallel Fan-Out + Micro-Transitions + Blacksmith Orange Polyline)** | Implement Stage A `DXY` compass → Stage B parallel `[EURUSD ∥ GBPUSD]` dispatcher, `MicroTransitionEngine` (`WICK_RWL`/`BODY_WL`/`BODY_CONSOL_R`/`PIERCE_R`), and `ForwardPolylineProjector` (`PathNode[]`) | **EXIT 0** iff held-out shape edit similarity `>= 88%`, `PathNode[]` pivots land within `±1–3p` on golden weeks, zero EU/GU cross-pair price leakage, and `0` post-cutoff lookahead deltas. **FAIL** on any `UNCLASSIFIED` collapse or lookahead leak. |
| **Phase 3 · Engine 3 Pure Initial Setups + Fable Z0–Z3 Composer** | Wire `E3` mechanical `GOD_TIER`/`HIGH` gate (`R-07`), `EURUSD` overlap vs `GBPUSD` Front Liquidity Shield front-run, `m1/src/compose.ts` Z0–Z3 non-colliding render (solid green LMV, hollow white E2 frames + Blacksmith Orange (`#E85D04`) polyline, Fable green/red trade boxes), real-pixel `checkRoomBudget.ts`, and locked `m1/src/e4/` stub | **EXIT 0** iff `plutus-vision-v5.3.pine` compiles with `0` warnings, loads in Pinebox with exact `onChart` match, non-empty PNG verification passes across all 3 assets, zero label collisions on opened PNGs, and `E4` emits `0` objects while locked. **FAIL** on any visual overlap or `STANDARD` leak. |
| **Phase 4 · Blind Subagent Grading (`R-46`) & Unanimous Replay (`R-50`)** | Independent subagent grading across 5 weeks (incl. 2 blind subagent-picked weeks) + 3-week bar-by-bar Pinebox backtest replay across `DXY`, `EURUSD`, `GBPUSD` | **EXIT 0** iff independent graders score `>= 80–90%` E1/E2/E3/Coverage AND unanimous `R-50` bar-by-bar Pinebox replay proves live-tradable expectancy. **FAIL** on any self-grading or sub-threshold blind week. |
| **Phase 5 · Post-Proof Rollout (Cloudflare 24/7 → E4 Unlock → Isolated Agent → RSI)** | Migrate proven E1–E3 compute onto Cloudflare `Workers/DO/D1/R2` (`e1:<asset>:<monday>` DOs + cloud option/futures feeds); unlock Engine 4 (`AirSpiderweb` + `Rockets`) after live profitability; deploy isolated READ-ONLY Plutus Agent & Phase 4 RSI telemetry | **EXIT 0** iff Cloudflare card SHAs match local run byte-for-byte with host offline (`laptop closed` test) and Plutus Agent holds strictly read-only token scope on Indicator API. **FAIL** on any SHA drift or write permission leak. |

---

## §13 — WHAT IT INHERITS

1. **Locked Clean-Room Blueprint v1.0 (Immutable Reference):** `TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT.md` (465L, `BLUEPRINT PASS`, `spec_audit 8/8 APPROVED`).
2. **Untouched Sealed Visual Baseline:** `/home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/PLUTUS_VISION/Checkpoints/v1-ship-approved-working-baseline/dist/plutus-vision-v1.pine` (1,179L, SHA `82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`).
3. **Authoritative Canon & Donor Math:** `Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md` (E1/E2), `TRIDENT_v5.3.3_CORRECTED_E3_ENGINE.md` (E3), `OPERATOR_RULINGS_PV.md` (`R-01..R-51`), `PLUTUS_ANCHOR_DOCTRINE.md` (3 canon LQ candle shapes), `v4.5.3_CLEAN_BASELINE/src/mdve/{lmv,lqz-matrix,obcv,freshness,zone-pressure}.ts` + `src/brains/lqz-lobe.ts` (quarantined reference ports), 47 Winning Trade Library PNGs, and Fable's Pinebox trade visual (`/home/leviathan/Downloads/image-1795704442449.png`).

---

## §14 — THE FILE LAYOUT

```
PLUTUS_VISION/
├── design/
│   ├── DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md        # Historical parent (untouched)
│   └── DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md         # Approved v5.3 production spec
├── Checkpoints/v1-ship-approved-working-baseline/
│   └── dist/plutus-vision-v1.pine                     # Sealed V1 SHA 82da437a (NEVER EDIT)
├── e1-tool/src/                                       # Unified multi-asset L0 harvest + :8090 judge
├── m1/src/
│   ├── run.ts                                         # Parallel DXY → [EURUSD ∥ GBPUSD] orchestrator
│   ├── microstructure.ts                              # P10 CME VP/Delta + P11 Clocks + P12 Rates/COT
│   ├── organs/
│   │   ├── unifiedLmv.ts                              # SINGLE Liquidity Engine (3 shapes + 1H/30m/15m LMV)
│   │   ├── obcv.ts                                    # Fixed OBCV S/D (dir polarity) + reconcile.ts
│   │   ├── candlePressure.ts                          # Fixed SWEEP defense (pierce=false)
│   │   ├── freshness.ts                               # Battle ledger (VIRGIN..FORTRESS)
│   │   └── pressure.ts                                # SHIELD_FUEL vs PRESSURE_STRUCTURE
│   ├── assemble.ts                                    # 9L6D+ IP assembly (g.length>=3, 0.25*unit, cont ZFP)
│   ├── e2/
│   │   ├── classify.ts                                # Hybrid ZFP + bar-geometry classifier (0 deadbands)
│   │   ├── chain.ts                                   # Shape chain + ShapeDayZone IDs + energy lock
│   │   ├── microTransition.ts                         # WICK_RWL / BODY_WL / BODY_CONSOL_R / PIERCE_R
│   │   └── polyline.ts                                # Forward predicted Blacksmith Orange (#E85D04) PathNode[]
│   ├── e3/
│   │   ├── index.ts                                   # Pure initial trade setups ONLY (card.pip fixed)
│   │   ├── zones.ts                                   # Structural entry map (ORDER_BLOCK + Unified LMV)
│   │   └── setup.ts                                   # Mechanical GOD_TIER/HIGH, EU overlap vs GU shield
│   ├── e4/
│   │   └── reinforcements.ts                          # SEPARATE GATED Engine 4 (Spiderwebs + Rockets)
│   ├── compose.ts                                     # Z0–Z3 Pine v6 compiler over sealed V1
│   ├── checkRoomBudget.ts                             # Real PNG pixel + Pinebox onChart verifier
│   └── cloud/                                         # Phase 2 Cloudflare 24/7 Worker + per-week DOs
└── m1/out/plutus-vision-v5.3.pine                     # Compiled zero-latency single-file chart overlay
```

---

## §15 — THE RISK REGISTER

| Severity | Risk | Structural Cause | Mitigation |
| :--- | :--- | :--- | :--- |
| **CRIT** | **Pre-Week Timing Tolerance Calibration (`±30m` Candle vs `±5m` Clocks)** | Full-week pre-Monday-London prediction requires the 3-week rolling E1+E2 history (`W-2, W-1 → W0`) and realistic `±30m` candle granularity rather than uncalibrated 1m–5m guessing | Split `PathNode.timing_mode` explicitly into `CLOCK_ANCHORED` (`±5m` at NY 08:30 / 10:00 Cut / LDN Open / Fix) vs `PRICE_TRIGGERED_LIVE_5M_LOCK` (updates exact turn time when live 5m bar hits zone + micro-transition signature) |
| **CRIT** | **Residual Duplicate Liquidity Drawers Polluting Visuals** | V1 `f_lqzRender` dashed lines, `e1ShowLsz`, and `UnifiedLMVEngine` drawing simultaneously recreate visual soup | Suppress V1 dashed `f_lqzRender` when card matches via compile-time transform; delete `e1ShowLsz`; route 100% of liquidity rendering through ONE solid-green `UnifiedLMVEngine` array (`AP-03`) |
| **CRIT** | **Spot FX Lack of Centralized Order Book** | Spot FX brokers expose only single-dealer tick volume, not true resting depth | Anchor `P10` strictly on centralized CME `6E`/`6B` & ICE `DX` futures CLOB Volume Profile/CVD (spot-basis adjusted) with explicit `MICROSTRUCTURE_UNAVAILABLE` degradation when offline |
| **HIGH** | **GBPUSD Front-Shield Misses vs Premature Entries** | GU bounces off the front Liquidity Shield 67–80% of the time without touching S/D, but pierces into S/D the remaining 20–33% | Apply Two-Tier Shield SL Law targeting `RRR >= 4.0`: Default SL = `3p` outside back edge of entered `LQZ #1`; Risk-Averse SL = `1–2p` inside front edge of next `LQZ #2` (nested inside S/D) — never blindly past full S/D far edge |
| **HIGH** | **Phase 2 Cloudflare Migration Breaking Local Headed `investinglive` Scraping** | Local `plutus-browser` + local `:8090 imajev-4b` depend on the operator's laptop being online | Phase 1 proves money locally first (`R-51`); Phase 2 migrates option walls to CME QuikStrike/DTCC APIs or Cloudflare Browser Rendering API + remote classifier so laptop-closed 24/7 parity holds |
| **MED** | **Label Overlap Between Amber Option Strikes, IP Text & Fable Trade Boxes** | Fable's `Jul 6` screenshot showed amber option labels colliding with `DX3`/`DX4`/`Fri` tags | Enforce 4 physically disjoint horizontal X-lanes in `compose.ts` (IP Far-Right, S/D Far-Left, Options Mid-Left, E3 inline inside TP box) + vertical `>= 3p` stagger pass |
| **MED** | **Premature Engine 4 Complexity Delaying Live Trading** | Building Spiderwebs and Rockets before initial E3 setups win delays Phase 1 profitability | Hard code-level gate `E4_LOCKED_PENDING_E3_MASTERY` keeps `m1/src/e4/` isolated until E1–E3 passes `R-46` and `R-50` |

---

# SUMMARY

This v1.1 CAD blueprint fuses the locked clean-room v1.0 geometric design with the validated six-month TypeScript/Bun off-chart compiler into a four-engine Matrix Vision architecture built specifically for `DXY`, `EURUSD`, and `GBPUSD`. Driven by Pine Script v6's zero-network sandbox and spot FX's decentralized order book, all off-chart market data (TradingView/Pinebox bars, FX option walls, Fed H.10, P4 analyst consensus, Red Folder calendar, plus CME `6E`/`6B`/`DX` futures volume/delta, institutional session clocks, and 2Y yield spreads) compiles off-chart into sealed per-week cards that `compose.ts` layers add-only atop the untouched sealed V1 LuxAlgo baseline (`82da437a`). Engine 1 merges fragmented liquidity and S/D layers into one authoritative Side-1 engine (`Unified LMV` encoding all three canon candle shapes across `1H→30m→15m` as solid green rectangles plus fixed `OBCV` S/D) alongside Side-2 `9L6D+` Institutional Pressure; Engine 2 runs a parallel `DXY → [EURUSD ∥ GBPUSD]` fan-out emitting hollow white shape frames, micro-transition pivot structures, and a forged Blacksmith Orange (`#E85D04`) forward predicted trajectory polyline; Engine 3 emits strictly `GOD_TIER` and `HIGH` initial trade setups rendered as clean Fable-style stacked green/red boxes while Engine 4 (Fibonacci spiderwebs and reinforcement rockets) stays physically separated and locked until Phase 1 local money proof unlocks Phase 2 Cloudflare 24/7 migration, Phase 3 isolated autonomous agent execution, and Phase 4 RSI.
