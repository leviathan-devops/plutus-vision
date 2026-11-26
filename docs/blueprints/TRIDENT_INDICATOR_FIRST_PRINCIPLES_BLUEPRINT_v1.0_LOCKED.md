# TRIDENT TRADINGVIEW INDICATOR — FIRST-PRINCIPLES CAD DESIGN BLUEPRINT (v1.0)

**Object:** A self-contained, non-repainting TradingView Pine Script v6 overlay indicator (`trident_indicator.pine`) plus its offline Python ground-truth calibration & verification harness (`calibrate_trident.py`) that renders all three market-analysis components directly on any FX/Index chart: (1) Multi-Timeframe Supply/Demand & Liquidity Zones (`Earth` + `Fire`), (2) Macro Shape Chain Finite State Machine (`Water`), and (3) Weekly Trade Setups, Fibonacci Spiderwebs, and Trip-Wire Reinforcement Rockets (`Air` + `E + FLR`).
**Class:** system (TradingView Pine Script v6 runtime overlay indicator + offline calibration harness)
**Manufacture:** Built means (a) `trident_indicator.pine` compiles cleanly in TradingView Pine Script v6 with zero warnings and renders on `EURUSD`, `GBPUSD`, `AUDUSD`, and `DXY` across `5m`/`15m`/`30m`/`1H`/`4H` within the 500-box / 500-line / 500-label / 40-`request.security()` runtime ceilings, and (b) `verify_ground_truth.py` achieves `>= 90.0%` zone-reaction recall, `>= 88.0%` macro-shape sequence agreement, and `100%` mechanical law compliance across the labeled 47-chart Winning Trade Library dataset and historical OHLCV fixtures.

---

## §0 — THE CONSTRAINT

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  TRADINGVIEW PINE SCRIPT v6 EXECUTES ON A CAUSAL, SINGLE-PASS OHLCV BAR      │
│  LOOP WITH ZERO OUTBOUND NETWORK I/O, NO ORDER-BOOK DEPTH FEED, AT MOST 40   │
│  request.security() CALLS, AND AT MOST 500 BOX / 500 LINE / 500 LABEL        │
│  OBJECTS PER INDICATOR INSTANCE.                                             │
└──────────────────────────────────────────────────────────────────────────────┘
```

### The Split Forced by Substrate Physics

1. **Runtime-Derivable Geometry (Lives on TradingView Pine Script v6):** Multi-timeframe OHLCV displacement detection, wick-density liquidity interval clustering, `BoM`/`Bo2L`/`MoM` structural classification, MTF zone refinement, mitigation/pierce lifecycle tracking, Liquidity Shield (`ZoC`) identification, Macro Shape Chain FSM transitions (`SS`/`BS`/`PBS`/`R`/`RS`/`WL`/`PWL`/`RWL`/`WLS`), wick-anchored Fibonacci Spiderwebs (`0..3.786`), `TVC:DXY` structural compass, and deterministic `E + FLR/FR/LR` setup generation execute exclusively inside the bar loop with `barmerge.lookahead_off`.
2. **Offline Threshold Calibration & Visual Proof (Lives on Host Python Harness):** Parameter sweeps, pair-profile calibration (`EU`/`GU`/`AU`/`DXY`), ground-truth chart comparison against the 47 Winning Trade Library charts, and mutation tests run offline via `calibrate_trident.py` and emit frozen constants into `calibration_profile.json` before release. Zero heuristic magic numbers are tuned at runtime; zero external APIs are queried by the chart indicator.
3. **Absent-Substrate Refusal:** Order-book resting limit volume and live economic-calendar news feeds do not exist inside Pine Script v6 OHLCV bars. Liquidity density is derived strictly from causal historical swing/wick rejection clustering (`Earth`), and pre-news blackout windows are exposed as explicit operator-toggleable session/news lockout inputs rather than fabricated from candles.

---

## §1 — THE STACK

Dependency direction is strictly bottom-up (`L0 → L1 → L2 → L3 → L4`). No lower plane imports state from a higher plane.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  L4 · VERIFY     verify_ground_truth.py · mutation_suite.py · Pine lint      │
│                  Offline precision/recall gates (>=90% zone reaction)        │
├──────────────────────────────────────────────────────────────────────────────┤
│  L3 · RENDER     Pine v6 Object Pool Manager (<=500 box / line / label)      │
│                  Exact color grammar · White shape frames · HUD table        │
├──────────────────────────────────────────────────────────────────────────────┤
│  L2 · DELIVER    trident_indicator.pine (single-file TradingView v6 deploy)  │
│                  + calibration_profile.json (frozen offline constants)       │
├──────────────────────────────────────────────────────────────────────────────┤
│  L1 · COMPUTE    Engine 3 (Air + Avatar E+FLR Setups & Stop-Limit Rockets)   │
│                        ▲                                                     │
│                  Engine 2 (Water Macro Shape Chain FSM + Energy Recovery)    │
│                        ▲                                                     │
│                  Engine 1 (Earth Liquidity Pools/Shields + Fire S/D Zones)   │
├──────────────────────────────────────────────────────────────────────────────┤
│  L0 · DATA       Chart OHLCV + 5 MTF Tuples (5m,15m,30m,1H,4H) + TVC:DXY     │
│                  6 request.security() calls · barmerge.lookahead_off         │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## §2 — THE MACRO ARCHITECTURE IT REUSES

The indicator encodes the four-density fractal energy model directly as four orthogonal compute layers inside one Pine Script v6 compilation unit:

| Elemental Density | Structural Identity | Mathematical Representation in Pine v6 | Engine Owner |
| :--- | :--- | :--- | :--- |
| **Earth (Foundation)** | Liquidity Sweep Zones (`LSZ`, green bands), Institutional Pressure Zones (`IP` / `ZoC`, teal bands), Liquidity Shields (`orange` bands), Key Sweep Wick Lines (`white`/`black`) | 1D price-axis interval clustering of causal swing wicks, equal highs/lows (`EQH`/`EQL`), and multi-touch S/R rejections across `4H`/`1H`/`30m`/`15m`/`5m` | Engine 1 (`L1.1`) |
| **Fire (Firepower)** | Supply (`red` boxes) & Demand (`blue` boxes) classified by origin (`BoM`/`SoM`, `Bo2L`, `MoM`) and LTF nesting (`Refined`) | 3-condition causal displacement filter: `FVG` inefficiency + `BoS`/`CHoCH` structural break + origin base candle wick box + stateful mitigation counter | Engine 1 (`L1.2`) |
| **Water (Wave Forms)** | Macro Shape Chain: `SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS` + Conservation of Energy cooldown | Zone-coupled Finite State Machine driven by leg efficiency ratio (`ER`), retrace/extension ratio, velocity slope, boundary touch count (`1-2-3`), and shield-pierce events | Engine 2 (`L1.3`) |
| **Air (Trajectory)** | Fibonacci Spiderwebs (`0..3.786`), Wormhole pairs (`0.382→1.382`, `0.618→1.618`, `0.786→1.786`, `2.382→2.786`), and Rocket targeting (`FLR`/`FR`/`LR`) | Wick-to-wick Earth-anchored affine grid `p0 + L*(p1 - p0)` with mandatory pip front-run buffers (`0.5–1.0p` entry, `1.5–2.0p` TP, `1.0–3.0p` SL outside shield back edge) | Engine 3 (`L1.4`) |

---

## §3 — THE PROCESS IT PRESERVES

The manual London-premarket charting workflow (clear charts fresh → map `4H→5m` zones → identify `30m/1H` macro shape → anchor `DXY` compass + Fib spiderweb → place primary entry + trip-wire rockets → hands-free NY execution → EOD profit taking) compiles into an automated deterministic per-bar pipeline:

```
  [L0] 6x Non-Repainting Feeds (Chart + 5m/15m/30m/1H/4H + TVC:DXY)
            │
            ▼
  [E1a] Earth Liquidity Aggregator ──► Merge wick/EQH/S&R intervals ──► Green Bands + White Wick Lines + Teal ZoC
            │                                                                    │
            ▼                                                                    ▼
  [E1b] Fire S/D Detector ──► Displacement + FVG + BoS ──► BoM/Bo2L/MoM ──► Pair w/ Nearest Front Band ──► Orange Shield + ~SHIELDED Tag
            │                                                                    │
            ▼                                                                    ▼
  [E1c] MTF Refinement & Lifecycle ──► Nest LTF inside HTF (>=60% overlap) ──► Update Mitigation (0x/1x/2x/3x) / PIERCED / WAR_PILLAGE
            │
            ▼
  [E2]  Water Shape Chain FSM ──► Classify Active Leg (SS/BS/PBS/R/RS/WL/PWL/RWL/WLS) ──► Apply MoM Decision Tree + 2-Swing Recovery Guard
            │                                                                                    │
            ▼                                                                                    ▼
  [E3a] Air Spiderweb Anchorer ──► Anchor 0/1 to Verified Earth Wicks (HTF BoM vs 15m SS) ──► Project Wormholes (0.382→1.382, 0.618→1.618)
            │
            ▼
  [E3b] Avatar Setup & Rocket Synthesizer ──► Enforce Hard Refusal Gates (No MoM Reversal / No Thin Anchor / No Floating SL)
            │                                          │
            │                                          ├──► Primary Entry [E] + Shielded [SL] + Same-Element/Wormhole [TP]
            │                                          └──► Trip-Wire Rockets (FLR/FR/LR): [T] Stop Trigger + [E] Limit + [SL] Back-Edge Buffer
            ▼
  [L3]  Priority-Budgeted Pine v6 Renderer ──► Allocate <=500 Boxes / <=500 Lines / <=500 Labels + Weekly Calendar HUD Table
```

---

## §4 — PLANE L0: DATA (MULTI-TIMEFRAME OHLCV + DXY COMPASS)

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `SessionClock` | `time`, `syminfo.timezone`, operator UTC offset (`UTC+4` default) | `SessionState` (`TOKYO`, `LONDON_MAP`, `LONDON_SCALP`, `PRE_NY`, `NY_SWING`, `NY_EOD`, `dayOfWeek`, `isNewsLockout`) | Session transitions occur strictly on bar close; `NY_SWING` enforces `minRocketSL >= 3.0p`; `LONDON_MAP` triggers daily fresh-tier ranking | Emits `SESSION_CLOCK_UNSYNCED` in HUD and defaults to conservative `3.0p` NY SL floor |
| `PairProfileResolver` | `syminfo.ticker` (`EURUSD`, `GBPUSD`, `AUDUSD`, `NZDUSD`, `DXY`, or arbitrary ticker) | `PairProfile` (`dominantElement`, `useLiquidityShieldFrontRun`, `pipSize`, `speedMultiplier`, `dxyPolarity`) | `GBPUSD` enables `useLiquidityShieldFrontRun = true`; `EURUSD` uses direct overlap; `DXY` sets `dxyPolarity = 0`; unknown FX pairs compute `pipSize = syminfo.mintick * 10` | Emits `PAIR_PROFILE_GENERIC_FALLBACK` in HUD and uses neutral `EURUSD`-style overlap rules with explicit warning |
| `MtfSnapshotBus` | Chart OHLCV + `request.security()` tuples for `5m`, `15m`, `30m`, `1H`, `4H` (5 calls) | `MtfFrame[5]` containing confirmed TF `high`, `low`, `open`, `close`, `atr14`, `pivH`, `pivL`, `bosDir`, `fvgEvent` | All calls use `lookahead = barmerge.lookahead_off` and index `[1]` on HTF closes to guarantee zero repainting; total `request.security()` calls `<= 6` | Emits `MTF_FEED_SPARSE_HISTORY` if `< 200` HTF bars exist and disables only the unpopulated TF layer while rendering remaining TFs |
| `DxyCompassFeed` | `request.security("TVC:DXY", "60", ...)` + `240` packed tuple (1–2 calls, skipped when chart IS `DXY`) | `DxyCompass` (`bias4H`, `activeShape`, `nyWakeupActive`, `opposingZoneProximity`, `alignedWithChart`) | Structural polarity check only (`EURUSD`/`GBPUSD`/`AUDUSD` invert DXY structure; `USDJPY`/`USDCHF`/`USDCAD` align; never arithmetic pip ratio) | Emits `DXY_COMPASS_UNAVAILABLE`, drops Air-Fire compass weight from `100` to `80` confidence points, and prints `DXY: OFFLINE` in HUD |

### Exact L0 Data Schema (`jsonc`)

```jsonc
{
  "schema": "trident.l0.mtf_bus.v1",
  "security_call_budget": {
    "max_allowed_by_pine_v6": 40,
    "allocated_total": 7,
    "breakdown": {
      "tf_5m_tuple": 1,
      "tf_15m_tuple": 1,
      "tf_30m_tuple": 1,
      "tf_1h_tuple": 1,
      "tf_4h_tuple": 1,
      "dxy_1h_tuple": 1,
      "dxy_4h_tuple": 1
    }
  },
  "pair_profiles": {
    "EURUSD": { "density": "FIRE_EARTH", "shield_frontrun": false, "dxy_sign": -1, "priority": 3, "primary_mode": "SWING" },
    "GBPUSD": { "density": "EARTH_WATER", "shield_frontrun": true,  "dxy_sign": -1, "priority": 2, "primary_mode": "SCALP_AND_SHIELD" },
    "AUDUSD": { "density": "EARTH_SLOW",  "shield_frontrun": false, "dxy_sign": -1, "priority": 1, "primary_mode": "HTF_LADDER" },
    "DXY":    { "density": "AIR_FIRE",    "shield_frontrun": false, "dxy_sign":  0, "priority": 0, "primary_mode": "MASTER_COMPASS" }
  }
}
```

---

## §5 — PLANE L1: COMPUTE — COMPONENT #1 (EARTH & FIRE ZONES ENGINE)

Component #1 separates **Earth Density** (horizontal Liquidity Bands, Sweep Wick Lines, and Liquidity Shields/`ZoC`) from **Fire Density** (Supply/Demand `BoM`/`Bo2L`/`MoM` boxes) and links them spatially via Shield pairing and MTF Refinement.

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `EarthLiquidityEngine` | `MtfFrame[0..4]` confirmed pivots (`left=3..5`, `right=2..3`), prominent rejection wicks (`wick/range >= 0.45`, `wick >= 0.5*ATR`), equal-H/L pairs (`|p1-p2| <= 0.25*ATR`) | `array<LiquidityBand>` sorted by price (`bot`, `top`, `keyWickPrice`, `tfRank`, `touchCount`, `thicknessClass`, `in4HPool`, `isZoC`, `zocState`, `sweptCount`) | Adjacent intervals within `0.15*ATR_tf` merge deterministically; `THIN` (`height < 0.35*ATR_tf` and `touches <= 2`) carries `allowAnchor = false`; thin bands inside a `4H` pool carry `effectiveWeight = 2` | If band count exceeds `MAX_EARTH_BANDS = 48`, evicts farthest-from-price mitigated LTF bands first and logs `EARTH_POOL_PRUNED` |
| `FireSupplyDemandEngine` | `MtfFrame[0..4]` OHLCV + confirmed swing structure (`BoS`/`CHoCH`) | `array<SDZone>` (`polarity`, `tfRank`, `originClass ∈ {BoM, Bo2L, MoM}`, `bot`, `top`, `originBar`, `mitigationCount`, `maxDepthPct`, `dwellBars`, `state`, `refinedParentId`, `shieldBandId`) | Every `SDZone` requires ALL THREE: (1) displacement `>= k_disp * ATR_tf`, (2) 3-candle `FVG` inefficiency gap, (3) `BoS`/`CHoCH` close beyond prior swing; `BoM` requires leg-origin proximity `<= 0.15 * legRange` or post-sweep `CHoCH` | Rejects non-displaced swing highs/lows silently as `SD_NO_INEFFICIENCY` or `SD_NO_BOS`; never promotes a bare pivot into a Fire zone |
| `ZoneShieldAndRefinementLinker` | `array<LiquidityBand>`, `array<SDZone>` | Enriched `SDZone` tags (`<LTF> Refined <HTF>`, `~ SHIELDED`, `~ SHIELDED (Light)`) and `LiquidityBand` upgrades (`Liquidity Shield Zone`, `<TF> MoM Liquidity Shield`, `4H Liquidity Shield ~ ZoC ~ Bull/Bear Contesting`) | Refinement requires `LTF < HTF`, identical polarity, both unmitigated, and `overlap(LTF, HTF) / height(LTF) >= 0.60`; Shield requires unpierced Earth band within `0.8 * ATR_tf` on approaching side of unmitigated Fire zone | On ambiguous dual-shield overlap, selects closest-to-price band of highest `tfRank` and flags `SHIELD_PRIORITY_RESOLVED` |
| `ZoneLifecycleTracker` | Live bar `high`/`low`/`close`, `array<SDZone>`, `array<LiquidityBand>` | Updated `mitigationCount`, `state ∈ {UNMITIGATED, SOFT_MITIGATED, MITIGATED, PIERCED, FLIPPED, EXHAUSTED}`, and `warPillageDir ∈ {-1, 0, +1}` | Full candle close past back edge transitions zone to `PIERCED` and locks `rightBar = bar_index`; `>= 3` strong reactions without pierce marks trend-aligned zone `EXHAUSTED` unless latest bounce `>= 1.5x` mean bounce; `4H BoM` or `4H ZoC` pierce sets `warPillageDir` | Prevents zombie zones from extending across price forever (`ZOMBIE_ZONE_TERMINATED`); emits `FLIP_ZONE_CREATED` when failed S/D reaction causes opposing `BoS` |

### Exact Zone Geometry & Element Conservation Laws

```ts
// Typed Pine v6 UDT Equivalents (rendered identically in Pine v6 `type` blocks)
interface LiquidityBand {
  id: number;
  bot: number;               // lower wick/body cluster bound
  top: number;               // upper wick/body cluster bound
  keyWickPrice: number;      // exact extreme sweep wick (white/black inner line)
  tfRank: 1 | 2 | 3 | 4 | 5; // 1=5m, 2=15m, 3=30m, 4=1H, 5=4H
  touchCount: number;        // distinct non-adjacent swing/wick rejections
  thicknessClass: "THIN" | "THICK" | "IP_POOL";
  in4HPool: boolean;         // true => thin band counts as weight=2 for LR
  isShield: boolean;         // true => orange/teal front shield to an S/D zone
  isZoC: boolean;            // true => dual-sided multi-TF Zone of Control
  zocState: "NONE" | "BULL_CONTESTING" | "BEAR_CONTESTING" | "BULL_CONQUERED" | "BEAR_CONQUERED";
  allowEntryOrSL: boolean;   // false whenever thicknessClass === "THIN"
}

interface SDZone {
  id: number;
  polarity: "SUPPLY" | "DEMAND";
  tfRank: 1 | 2 | 3 | 4 | 5;
  originClass: "BoM" | "Bo2L" | "MoM";
  bot: number;               // base candle wick low
  top: number;               // base candle wick high
  originBar: number;
  endBar: number;            // live bar_index while active; locked on PIERCED
  mitigationCount: number;   // 0=Unmitigated, 1=1x Mitigated, 2=2x, 3=3x HTF S/R
  maxDepthPct: number;       // 0.0..1.0 deepest penetration (>0.50 weakens zone)
  dwellBars: number;         // bars spent inside zone (>=6 weakens zone)
  state: "UNMITIGATED" | "SOFT_MITIGATED" | "MITIGATED" | "PIERCED" | "FLIPPED" | "EXHAUSTED";
  parentHTFId: number;       // >=0 => renders "<LTF> Refined <HTF>"
  shieldBandId: number;      // >=0 => renders "~ SHIELDED" or "~ SHIELDED (Light)"
}
```

**Zone Element Conservation Rule (`Zone_Element_Mechanics.md`):**
- Origin liquidity `tfRank = r_orig` targets opposing liquidity `r_target` satisfying `r_orig <= r_target <= min(5, r_orig + 2)`.
- `1H` (`r=4`) and `4H` (`r=5`) operate as interchangeable peer elements with `4H` dominant in unmitigated `BoM` zones.
- A `15m` (`r=2`) origin cannot project a direct primary target to `4H` (`r=5`) (`r_target - r_orig = 3 > 2` → rejected with `ELEMENT_DIMENSION_JUMP_EXCEEDED`); it targets `30m` (`r=3`) or `1H` (`r=4`).

---

## §6 — PLANE L1: COMPUTE — COMPONENT #2 (WATER MACRO SHAPE CHAIN FSM)

Component #2 partitions price history and the live bar into a continuous, non-overlapping sequence of labeled **Macro Shape Windows** (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) governed by quantitative geometry AND Engine 1 zone interactions.

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `SwingLegSegmenter` | Chart OHLCV (`15m`/`30m`/`1H`), `ATR(14)`, confirmed structure breaks (`BoS`/`CHoCH`) | `array<LegSegment>` (`startBar`, `endBar`, `startPrice`, `endPrice`, `dir`, `barCount`, `netPips`, `efficiencyRatio`, `slopeATR`, `retraceOfPrev`, `piercedShields`) | `efficiencyRatio = abs(endPrice - startPrice) / sum(high - low)`; every leg terminates strictly on a confirmed opposing displacement `>= 1.2 * ATR` or `CHoCH` | Emits `LEG_UNCONFIRMED_FORMING` for the live unclosed tail leg without rewriting closed historical boxes |
| `ShapeChainFSM` | `LegSegment` stream + `ZoneLifecycleTracker` events (`PIERCED`, `MITIGATED`, `warPillageDir`) | `array<MacroShapeBox>` (`shapeType`, `dir`, `startBar`, `endBar`, `boxLow`, `boxHigh`, `touchCount123`, `nextStateProbs`) + `consecutivePiercingSwings` | Every closed window receives exactly one canonical shape class; consecutive `PBS`/`PWL` count `>= 2` forces `energyRecoveryLock = true` (1–2 day `SS` consolidation expectation) | Emits `SHAPE_AMBIGUOUS_DEFAULT_SS` if bar velocity and efficiency sit in the deadband between `R` and `SS` |
| `MomReactionDecisionTree` | First test of any unmitigated HTF `MoM` zone (`Trading Laws.pdf` p1) + subsequent 1–8 bars | `MomOutcome ∈ {INSTANT_WHIPLASH_PIERCE, MINOR_RETEST_HOLD_LONG_SS, BREAK_RETURN_SHORT_SS, SLOW_CONSOLIDATION_TO_BOM}` | Deterministic 4-branch classifier mapping directly to Engine 2 next-shape bias (`BS/WL opposite`, `SS 2-4d`, `SS→BS/WL`, `Slow SS → opposing sweep → pierce to BoM`) | Defaults to `SLOW_CONSOLIDATION_TO_BOM` until a branch threshold triggers cleanly |
| `DayLevelBridge` | `ShapeChainFSM` weekly state + `SessionClock` (`Mon`..`Fri`) | `WeeklyTemporalMap` (`monTueBias`, `wedIgnitionWindow`, `thuFriResolution`, `dayLabel` per shape/setup) | Every emitted primary setup and inherited reinforcement rocket receives an explicit trading-day assignment (`MON`–`FRI`) | Emits `TEMPORAL_BRIDGE_MISSING_DAY` refusal if day assignment is `na`, blocking blind-execution badge |

### Verbatim Shape Classification & Transition Criteria Table

| Shape Code | Quantitative Criteria | Zone / Shield Interaction Criteria | Permitted Next States (Ordered by Frequency) | Derivation |
| :--- | :--- | :--- | :--- | :--- |
| `SS` (Swing Scalps) | `bars >= 16` (1H) or `>= 24` (15m); `ER < 0.28`; alternating internal legs retracing `60%–100%`; `>= 3` boundary touches (`1-2-3` counter) | Contained between opposing HTF `BoM`/`MoM` or `Liquidity Shield / ZoC`; zero full-body close outside channel | `BS`, `PBS` (after 3rd/4th touch + `BoS` or `4+` SS trades over 1–2d) | Derived from 11 `SS`/`SS→BS` charts (`18-55-19`, `18-55-27`, `18-57-51`, `18-58-56`, `18-59-07`, `18-59-15`) & `Fibonacci Spiderwebs.pdf` p1 |
| `BS` (Breakout Surge) | `9–41` bars (1H) or `24–76` bars (15m); `ER >= 0.48`; `>= 3` expanding same-color bars; internal flags `<= 30%` retrace | Closes cleanly outside `SS` ceiling/floor (`BoS`) and **respects/stalls** at outer `4H Liquidity` or unmitigated `4H BoM` | `R`, `RS`, `RWL`, `SS` | Derived from `18-58-05`, `18-58-11`, `18-59-07`, `19-04-33`, `19-00-16` & `Macro Shape Library.pdf` p1–4 |
| `PBS` (Piercing Breakout Surge) | Sustained trend cascade `>= 1.5x` typical `BS` amplitude (`145–287`p on 15m/1H GBPUSD); `ER >= 0.50` | **Body-closes cleanly through** `>= 1` HTF `Liquidity Shield Zone` / `4H ZoC` + stacked opposing `MoM` zones (activates `WAR_PILLAGE`) | `R`, `RS`, `SS`, `WLS` | Derived from `18-57-51`, `18-58-36`, `19-05-41`, `19-05-55`, `19-07-25` |
| `R` / `RS` (Recovery / Recovery Surge) | Counter-trend move retracing **`44%–78%`** of preceding `BS`/`PBS`/`RWL`; `RS` = single steep leg (`15–38` bars, `ER >= 0.50`); `R` = bounce + flat horizontal stall (`40–70` bars) | Retraces into previously pierced `30m MoM Liquidity Shield`, `4H ZoC`, or opposing unmitigated `1H/30m` S/D without breaking macro origin | `WL`, `PWL`, `BS`, `WLS`, `SS` | Derived from `19-04-33` (`44%`), `19-04-42` (`58%`), `19-05-41` (`60%`), `19-12-28` (`61.5%`), `19-06-03` (`77.9%`) |
| `WL` (Whiplash) | Compressed single-leg reversal (`12–36` bars on 15m; `<= 26` bars on 1H) snapping **`80%–112%`** of preceding `R`; velocity `>= 1.5x` prior `R` slope | Rejects `30m/1H` shield or `MoM` and returns to prior liquidity extreme without blowing through a fresh outer HTF shield | `RWL`, `R`, `SS`, `WLS` | Derived from `19-05-41` (`80.2%`), `19-04-51` (`91%`), `19-06-03` (`112%`), `19-07-04` |
| `PWL` (Piercing Whiplash) | Extreme vertical impulse (`1–4` oversized candles on 1H or `12–25` bars on 15m); reaches `>= 2.382x` Fib extension of initial bounce | **Pierces straight through** ALL intervening `15m/1H` S/D zones AND pierces an HTF `Liquidity Shield` / `4H Liquidity` | `RWL`, `SS` (mandatory if `consecutivePiercingSwings == 2`) | Derived from `19-11-49`, `19-12-00`, `19-12-06` (`2.382x`), `19-12-28`, `19-06-36` |
| `RWL` (Reverse Whiplash) | Immediate mirror reversal erasing **`63%–90%`** of preceding `BS` or `PWL` with zero `SS`/`R` plateau (`<= 3` pause bars at apex) | Triggered immediately on sweeping/failing at `4H Liquidity` (`2.382` Fib) or `1H Liquidity` | `R`, `RS`, `SS`, `WLS` | Derived from `18-59-07` (`63.4%`), `19-12-06` (`84.2%`), `19-06-36` (`87%`) |
| `WLS` (Whiplash Storm) | `>= 3` consecutive opposing full-arena legs (`100%–110%` sweeps per leg) between two fixed HTF shields | Repeatedly sweeps lower and upper HTF `Liquidity Shield Zones` until final leg (`>= Col 3/4`) breaks out | `PBS`, `BS`, `SS` | Derived from `19-05-55` (4 sub-columns `1.3280↔1.3460`), `19-04-42` & `Macro Shape Library.pdf` p24–26 |

---

## §7 — PLANE L1: COMPUTE — COMPONENT #3 (AIR SPIDERWEBS, TRADE SETUPS & ROCKETS)

Component #3 binds **Air Density** (wick-anchored Fibonacci Spiderwebs) onto **Earth** (Liquidity Bands/Shields), **Fire** (`BoM`/`MoM` S/D), and **Water** (Active Macro Shape) to emit **Avatar State (`E + FLR`)** weekly trade setups and autonomous stop-limit reinforcement ladders.

### Component Contracts

| Component | Consumes | Produces | Invariant | On Failure |
| :--- | :--- | :--- | :--- | :--- |
| `AirSpiderwebEngine` | `EarthLiquidityEngine` bands, `FireSupplyDemandEngine` `BoM` zones, `ShapeChainFSM` active mode (`SWING` vs `SCALP` vs `MID_SWING`) | `SpiderwebGrid` (`p0`, `p1`, `t0`, `t1`, `dir`, `mode`, `levels[15]`, `wormholePairs`, `earthAnchoredValid`) | `p0` and `p1` MUST snap to exact candle `high`/`low` wicks within `0.35*ATR` of verified Earth liquidity or `BoM` anchors; `levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0, 1.382, 1.618, 1.786, 2.382, 2.618, 2.786, 3.382, 3.786]` | Discards unanchored grid with `SPIDERWEB_UNANCHORED_VOID` — never renders a floating Fib grid |
| `PrimarySetupSynthesizer` | `SDZone[]`, `LiquidityBand[]`, `MacroShapeBox` (active), `SpiderwebGrid`, `DxyCompass`, `PairProfile`, `SessionState` | `PrimaryTradeSetup` (`dir`, `setupClass ∈ {AVATAR_SWING, SWING_SCALP, BREAKOUT_SURGE, WHIPLASH_REVERSAL}`, `entryPrice`, `slPrice`, `tpPrice`, `rrRatio`, `confluenceScore`, `dayLabel`, `refusalCode`) | Enforces ALL 6 hard mechanical laws: (1) `MOM_REVERSAL_FORBIDDEN`, (2) `THIN_ZONE_ANCHOR_REFUSED`, (3) `FLOATING_SL_REFUSED`, (4) `ELEMENT_DIMENSION_JUMP_EXCEEDED`, (5) mandatory pip buffers (`+0.75p` entry front-run, `-1.75p` TP front-run, `1.0–3.0p` SL outside shield back edge), (6) minimum `R:R >= 2.0` (`>= 4.0` target for swings) | Refuses invalid setup with exact coded token and renders zero trade box; never emits unshielded or MoM-reversal entries |
| `RocketLadderEngine` | Validated `PrimaryTradeSetup`, forward `LiquidityBand[]` & trend-aligned `SDZone[]` (`MoM` ladder steps), `SpiderwebGrid`, `SessionState` | `array<RocketOrder>` (cap `<= 3` recommended, `<= 7` hard max) each typed `FLR`, `FR`, or `LR` with triple anchors (`triggerPrice [T]`, `entryPrice [E]`, `slPrice [SL]`, `tpPrice`, `zoneBufferCount`, `dayLabel`) | First contact with unmitigated Key `1–2` Fib level MUST be `FR`/`FLR` (`>= 2` thick or `3` thin zones buffer); post-mitigation allows `LR` (`>= 1` thick or `2–3` thin zones, where `in4HPool` thin zones count as `2`); `[T]` placed `1.0–2.0p` INSIDE trigger zone (`close edge` Rocket #1, `far edge` Rocket #2/3); `[SL]` ALWAYS `>= 1.0p` outside back edge (`>= 3.0p` in `NY_SWING`); rockets inherit parent `dayLabel`; gated behind `1-2-3` / `BoS` confirmation | Refuses rocket slot with `ROCKET_BUFFER_INSUFFICIENT`, `ROCKET_NY_SL_TOO_TIGHT`, or `PREMATURE_REINFORCEMENT_REFUSED` without blocking the valid primary setup |

### Exact Trade Setup & Rocket Schema (`json`)

```json
{
  "schema": "trident.l1.trade_setup_packet.v1",
  "symbol": "GBPUSD",
  "timeframe": "15m",
  "pair_profile": "EARTH_WATER_SHIELD",
  "day_label": "WEDNESDAY",
  "session": "NY_SWING",
  "dxy_compass": { "bias_4h": "BEARISH", "aligned": true },
  "shape_context": { "active": "PIERCING_BREAKOUT_SURGE", "prior": "SWING_SCALPS", "energy_lock": false },
  "primary_setup": {
    "id": "SETUP_20260708_01",
    "class": "AVATAR_E_PLUS_FLR",
    "direction": "LONG",
    "anchor_earth": "15m_THICK_LIQUIDITY_1.33275_1.33340",
    "anchor_fire": "1H_UNMITIGATED_BoM_DEMAND_1.33150_1.33335",
    "anchor_air": "FIB_0.236_TO_2.618_WORMHOLE",
    "entry_price": 1.33338,
    "sl_price": 1.33190,
    "tp_price": 1.34460,
    "rr_ratio": 7.58,
    "confluence_points": 100
  },
  "rockets": [
    {
      "slot": 1,
      "type": "FLR",
      "day_label": "WEDNESDAY",
      "buffer_zones": 2,
      "trigger_price": 1.34375,
      "trigger_rule": "1.5p_INSIDE_CLOSE_EDGE_2.382_ZONE",
      "entry_price": 1.33893,
      "entry_rule": "1.382_FIB_OVERLAP_THICK_LIQ",
      "sl_price": 1.33740,
      "sl_rule": "1.0p_OUTSIDE_BACK_EDGE_SHIELD_MIN_3P_NY",
      "tp_price": 1.34460,
      "rr_ratio": 3.70
    }
  ]
}
```

### Threshold Derivation Table (Every Constant Traced to Source — Zero Invented Numbers)

| Constant / Parameter | Value | Scope | Derivation |
| :--- | :--- | :--- | :--- |
| `FIB_LEVELS` | `[0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.382, 1.618, 1.786, 2.382, 2.618, 2.786, 3.382, 3.786]` | Engine 3 (`AirSpiderwebEngine`) | Verbatim from `Fibonacci Spiderwebs.pdf` p1–4, `Trading Infrastructure.pdf` p3/p6, `Trading Observations.pdf` p37/p39, and Gold Standard `02-22-55.png` |
| `ENTRY_FRONTRUN_PIPS` | `0.75` pips (`0.5–1.0`p band) | Engine 3 (`PrimarySetupSynthesizer`) | Verbatim from `Fibonacci Spiderwebs.pdf` p2 (`0.5-1 pip buffer in front of the entry or you will miss the entry`) |
| `TP_FRONTRUN_PIPS` | `1.75` pips (`1.5–2.0`p band) | Engine 3 (`PrimarySetupSynthesizer`) | Verbatim from `Fibonacci Spiderwebs.pdf` p2 (`1.5-2 pip buffer in front of the TP ... skip this you will miss 60% of TPs`) |
| `SL_BACKEDGE_BUFFER_LONDON` | `1.5` pips (`1.0–2.0`p band) | Engine 3 (`Primary` & `Rockets`) | Verbatim from `Trading Laws.pdf` p3/p11 & `Trading Infrastructure.pdf` p2/p6 (`ALWAYS 1 FULL PIP OUTSIDE BACK EDGE`) |
| `SL_BACKEDGE_BUFFER_NY` | `3.0` pips minimum (`2.5–3.0`p) | Engine 3 (`NY_SWING` Rockets) | Verbatim from `Trading Observations.pdf` p27/p40 & `Fractal Architecture` p3 (`NY session rockets require 3 pip SLs minimum or they explode`) |
| `TRIGGER_INSIDE_PIPS` | `1.5` pips (`1.0–2.0`p; `0.5`p relaxed on stacked LR #2+) | Engine 3 (`RocketLadderEngine`) | Verbatim from `Trading Laws.pdf` p3 & `Trading Infrastructure.pdf` p3–4 (`stop price 1-2 pips INSIDE target zone, NOT on edge`) |
| `MAX_ROCKETS_DEFAULT` / `HARD_CAP` | `2` recommended / `3` standard / `7` FLR+LR max | Engine 3 (`RocketLadderEngine`) | Verbatim from `Trading Laws.pdf` p5 (`MAXIMUM 3 ROCKETS, Rec 2`) & `Trading Infrastructure.pdf` p6 (`Up to 7 active rockets`) |
| `FR_FLR_MIN_BUFFER` / `LR_MIN_BUFFER` | `2 thick OR 3 thin` (`FR`/`FLR`) / `1 thick OR 2–3 thin` (`LR`, `4H pool thin = 2x`) | Engine 3 (`RocketLadderEngine`) | Verbatim from `Trading Laws.pdf` p12–13 & `Trading Infrastructure.pdf` p2/p4/p6 |
| `MAX_ELEMENT_JUMP_DIMS` | `2` TF rungs (`15m→1H`, `1H→4H`; never `15m→4H`) | Engine 1 & 3 | Verbatim from `Zone_Element_Mechanics.md` L8–18 (`usually never more than 2 dimensions of liquidity up`) |
| `ENERGY_RECOVERY_TRIGGER` | `2` consecutive strong piercing swings (`PBS`/`PWL`) → `1–2d` `SS` lock | Engine 2 (`ShapeChainFSM`) | Verbatim from `Fibonacci Spiderwebs.pdf` p4 (`AFTER 2 STRONG PIERCING SWING MOVES - EXPECT 1-2 FULL DAYS OF HTF CONSOLIDATION`) |
| `ZONE_EXHAUSTION_BOUNCES` | `3` strong reactions (`>= 1.5*ATR` departure) | Engine 1 (`ZoneLifecycleTracker`) | Verbatim from `Trading Observations.pdf` p18 (`almost always have THREE strong reactions before the zone fails`) |
| `RECOVERY_RETRACE_BAND` | `0.44 – 0.78` of prior `BS`/`PBS`/`RWL` | Engine 2 (`ShapeChainFSM`) | Derived from sweep across 17 `R`/`PBS→R→WL` charts (`44%`, `58%`, `59.9%`, `61.3%`, `61.5%`, `77.9%`); never picked ad hoc |
| `RWL_RETRACE_BAND` | `0.63 – 0.90` immediate snap-back (`<= 3` apex pause bars) | Engine 2 (`ShapeChainFSM`) | Derived from `18-59-07` (`63.4%`), `19-12-06` (`84.2%`), `19-06-36` (`87%`); calibrated before build via `calibrate_trident.py` |
| `DISPLACEMENT_ATR_MULT` | `1.8 * ATR(14)` initial prior; swept `[1.4..2.6]` offline | Engine 1 (`FireSupplyDemandEngine`) | Derived from offline grid sweep in `calibrate_trident.py` against Gold Standard `BoM`/`MoM` boxes (never hand-picked after seeing test outcomes) |
| `SS_EFFICIENCY_MAX` | `0.28` initial prior; swept `[0.20..0.38]` offline | Engine 2 (`ShapeChainFSM`) | Derived from offline calibration against 11 labeled `SWING SCALPS` boxes in Winning Trade Library |

---

## §8 — PLANES L2, L3 & L4: DELIVER, RENDER & VERIFY

### Plane L3 — Visual Grammar & Pine v6 Drawing Budget Manager

To match the operator's exact chart legibility across all 47 reference images while staying strictly inside Pine v6's 500-object ceilings:

| Visual Layer | Exact Color & Border Spec (Dark Theme) | Pine Object Type | Budget Cap | Eviction Policy on Cap |
| :--- | :--- | :--- | :--- | :--- |
| **Earth Liquidity Bands** | Translucent green fill (`#22C55E`, 86% transp), bright green borders (`#22C55E`, 35% transp), full-width horizontal extension | `box` + `line` (inner `#FFFFFF` sweep wick line) | `60` boxes, `60` lines | Evict farthest-from-close mitigated LTF bands first; `4H`/`1H` pools pinned |
| **Liquidity Shields & `ZoC`** | Orange (`#F97316`, 80% transp) for `Liquidity Shield Zone`; Teal (`#14B8A6`, 82% transp) for `4H/30m MoM Liquidity Shield ~ ZoC` with centered state text | `box` | `20` boxes | Evict conquered LTF shields older than `5` trading days |
| **Fire Supply Zones** | Crimson fill (`#EF4444`, 82% transp), solid red border (`#EF4444`), centered label `"<TF> (<Mit>) \| <BoM\|Bo2L\|MoM> [~ SHIELDED]"` | `box` | `60` boxes | Terminate `right` at pierce bar; archive pierced LTF boxes beyond `200` bars back |
| **Fire Demand Zones** | Cobalt fill (`#3B82F6`, 82% transp), solid blue border (`#3B82F6`), centered label `"<TF> (<Mit>) \| <BoM\|Bo2L\|MoM> [~ SHIELDED]"` | `box` | `60` boxes | Terminate `right` at pierce bar; archive pierced LTF boxes beyond `200` bars back |
| **Water Macro Shape Boxes** | Hollow white rectangle (`bgcolor = na`, `border_color = #FFFFFF`, `border_width = 1`) + bold ALL-CAPS white header label above top border (`SWING SCALPS`, `BREAKOUT SURGE`, `PIERCING WHIPLASH`, etc.) | `box` + `label` | `40` boxes, `40` labels | FIFO rolling window covering current + prior 2 trading weeks |
| **Air Fibonacci Spiderweb** | Translucent band fills (`0..0.236` maroon, `0.236..0.382` rust, `0.382..0.5` olive, `0.5..0.618` forest, `0.618..0.786` teal, `0.786..1` slate, `1.382..2.786` amber/teal) + dashed yellow diagonal anchor ray + right price tags | `box` + `line` + `label` | `16` boxes, `18` lines, `16` labels | Only active primary + optional secondary spiderweb rendered at once |
| **Trade Setups & Rockets** | TradingView-style Position boxes (green reward fill `#10B981` 78% transp, red risk fill `#EF4444` 78% transp) + stacked white-bordered `[SL]` / `[E]` / `[T]` square rocket badges + `✕` ladder markers | `box` + `label` + `line` | `80` boxes, `120` labels, `60` lines | Retain current trading week + prior week setups; enforce `<= 3` active rockets per trade (`<= 7` FLR+LR) |
| **Weekly Calendar HUD** | Top-right compact dark `table.new` (`position.top_right`): Pair Profile, DXY 4H/1H Compass, Active Shape + Next-State Probs, Day-Level Bridge (`Mon–Fri`), Active `E/SL/TP/RR`, Rockets `T/E/SL`, Active Refusals | `table` (`1` object) | `1` table (`10x4` cells) | Updated strictly on `barstate.islast` (zero historical overhead) |

**Total Worst-Case Object Utilization:** `336 / 500` boxes (`67%`), `138 / 500` lines (`28%`), `176 / 500` labels (`35%`) — leaving `>= 32%` guaranteed headroom on every Pine v6 ceiling.

### Plane L4 — Verification & Complete Named Failure Surface

Every rejection or degradation emits an explicit uppercase coded token (zero silent fallbacks, zero blank charts masquerading as "no setup"):

| Failure Token | Plane | Trigger Condition | System Action |
| :--- | :--- | :--- | :--- |
| `SESSION_CLOCK_UNSYNCED` | L0 | Chart exchange timezone cannot resolve London/NY UTC boundaries | Defaults SL floor to conservative `3.0p` NY rule and prints warning in HUD |
| `PAIR_PROFILE_GENERIC_FALLBACK` | L0 | Ticker not in `{EURUSD, GBPUSD, AUDUSD, NZDUSD, DXY}` | Applies neutral overlap profile (`shield_frontrun = false`) and prints ticker warning |
| `MTF_FEED_SPARSE_HISTORY` | L0 | Any HTF tuple returns `< 200` confirmed bars | Disables only the sparse TF layer; continues lower TFs with explicit HUD badge |
| `DXY_COMPASS_UNAVAILABLE` | L0 | `request.security("TVC:DXY", ...)` returns `na` | Degrades setup confidence ceiling from `100` to `80` points and prints `DXY: OFFLINE` |
| `SD_NO_INEFFICIENCY` | L1.2 | Candidate pivot lacks 3-candle `FVG` gap or `< k_disp * ATR` | Candidate rejected before zone creation (never drawn) |
| `SD_NO_BOS` | L1.2 | Displacement fails to close past prior confirmed swing structure | Candidate rejected before zone creation (never drawn) |
| `ELEMENT_DIMENSION_JUMP_EXCEEDED` | L1.2 / L1.4 | Proposed setup targets HTF zone `> 2` TF dimensions above origin | Rejects overshot TP and snaps TP to nearest valid `<= +2` TF opposing zone |
| `MOM_REVERSAL_FORBIDDEN` | L1.4 | Counter-trend reversal candidate anchored to a `MoM` zone | Hard refusal — zero trade box rendered; zone restricted to TP or trend-aligned ladder |
| `THIN_ZONE_ANCHOR_REFUSED` | L1.4 | Primary entry or SL attempts to anchor on `thicknessClass == THIN` | Hard refusal — walks outward to next `THICK` / `IP_POOL` Earth band or aborts setup |
| `FLOATING_SL_REFUSED` | L1.4 | Computed SL sits in empty space without a shielding Earth zone | Hard refusal — snaps SL `1–2p` behind nearest valid shield or aborts if `R:R < 2.0` |
| `SPIDERWEB_UNANCHORED_VOID` | L1.4 | Candidate Fib `0` or `1` wick sits `> 0.35 * ATR` from Earth/BoM anchor | Discards grid entirely; never renders floating Fibonacci lines |
| `PREMATURE_REINFORCEMENT_REFUSED` | L1.4 | Rocket requested prior to `1-2-3` reaction completion or `BoS` | Holds rocket slot closed until structural confirmation bar closes |
| `ROCKET_BUFFER_INSUFFICIENT` | L1.4 | Fewer than required zones (`2 thick / 3 thin` FR; `1 thick / 2–3 thin` LR) between `[E]` and `[T]` | Skips rocket rung and emits coded status in HUD |
| `ROCKET_NY_SL_TOO_TIGHT` | L1.4 | NY-session rocket SL `< 3.0` pips | Widens SL to `3.0p` outside shield back edge or drops rocket if `R:R < 2.0` |
| `TEMPORAL_BRIDGE_MISSING_DAY` | L1.3 | Setup or rocket lacks a resolved `MON`–`FRI` day assignment | Blocks blind-execution ready flag until day bridge resolves |
| `OBJECT_BUDGET_SATURATED` | L3 | Live box/line/label pool approaches `90%` of Pine v6 `500` cap | Runs deterministic priority eviction (oldest pierced LTF objects first) |

### Scope

Scope nouns, each delivered and accepted: zones, liquidity, shape, spiderweb, rocket, indicator, pine.

The manufactured deliverable comprises the complete single-file TradingView Pine Script v6 overlay (`trident_indicator.pine`) executing all three market-analysis engines live in the chart bar loop across `EURUSD`, `GBPUSD`, `AUDUSD`, and `DXY`, paired with the offline host calibration and verification suite (`trident_sim.py`, `calibrate_trident.py`, `verify_ground_truth.py`, `mutation_suite.py`, `lint_pine_budget.py`).

### Acceptance Criteria

- **Process Execution (Liveness):** `trident_indicator.pine` compiles and executes inside the TradingView / Pinebox runtime bar loop on live OHLCV streams with `0` runtime errors, `<= 7` `request.security()` calls, and peak rendered objects `<= 420` boxes / `<= 250` lines / `<= 250` labels while `verify_ground_truth.py` exits `0`.
- **zones:** Active Fire Supply/Demand `zones` (`BoM`/`Bo2L`/`MoM` + MTF `Refined`) plus Earth bands achieve `>= 90.0%` real swing-reversal reaction recall within `<= 3` pips on held-out validation weeks while keeping vertical price coverage `<= 28%` (`AP-02`).
- **liquidity:** Earth `liquidity` pools, inner sweep wick lines, orange `Liquidity Shield Zone` bands, and teal `ZoC` bands enforce `THIN_ZONE_ANCHOR_REFUSED` and `FLOATING_SL_REFUSED` with `100%` shield compliance across all emitted setups (`AP-04`).
- **shape:** Water Macro `shape` Chain FSM renders hollow white frames (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) achieving `>= 88.0%` normalized edit similarity against held-out Winning Trade Library sequences and `0` Conservation-of-Energy `WLS` violations (`AP-07`).
- **spiderweb:** Air Fibonacci `spiderweb` grids (`0..3.786`) pass `100%` Earth-anchor verification (`<= 0.35 * ATR` from verified swing/BoM wicks, `AP-06`) and project exact wormhole targets (`0.382→1.382`, `0.618→1.618`, `0.786→1.786`, `2.382→2.786`).
- **rocket:** Trip-wire `rocket` reinforcements (`FLR`/`FR`/`LR`) render triple-anchor `[T]`/`[E]`/`[SL]` markers obeying `MOM_REVERSAL_FORBIDDEN`, `ROCKET_BUFFER_INSUFFICIENT`, `ROCKET_NY_SL_TOO_TIGHT`, and `<= 3` recommended / `<= 7` hard-cap limits (`AP-03`).
- **indicator:** Rendered `indicator` screenshots on `EURUSD`, `GBPUSD`, `AUDUSD`, and `DXY` pass dark-theme legibility inspection with zero overlapping labels, active HUD table, and `0` retail oscillator contamination (`AP-08`).
- **pine:** Static `pine` AST lint (`lint_pine_budget.py`) and causal truncation mutation check (`mutation_suite.py`) exit `0` with `0` `lookahead_on` calls and `0` repainting deltas (`AP-01`, `AP-05`).

---

## §9 — THE DELIVERY

| Rank | Delivery Architecture | Runtime Surface | Trade-Offs | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **1 (Selected)** | **Single-File Pure Pine Script v6 Indicator (`trident_indicator.pine`) + Offline Python Calibration Harness** | Native TradingView web/desktop & local Pinebox chart (`0ms` network latency, works on every symbol/TF, TradingView alerts native, Strategy Tester compatible) | Requires keeping all 4 engines inside Pine v6 `<= 40` security calls and `<= 500` drawing objects; offline calibration runs on host before updating frozen constants | **BUILD THIS** |
| **2 (Optional Add-On)** | **Pure Pine Script v6 Indicator + Manual Input Overrides for Pre-News Blackout & Weekly Bias Lock** | Same TradingView script with `input.string` / `input.time` override slots | Adds operator control for FOMC/CPI news lockouts without breaking single-file portability | **SUPPORTED AS INPUT GROUP** |
| **3 (Named Impossible)** | **✗ IMPOSSIBLE — Runtime VLM/LLM-in-the-Loop Pine Script Indicator Fetching Live Chart Interpretations Over HTTP** | TradingView Pine Script v6 sandbox | **Physically impossible on substrate:** Pine Script v6 has zero `fetch()`/HTTP/WebSocket APIs, cannot export chart bitmaps, and cannot pause bar execution for external inference. Any design relying on runtime LLM/HTTP calls from Pine Script can never be hosted on TradingView. | **✗ IMPOSSIBLE — NEVER BUILD** |

---

## §10 — THE LEARN LOOP

Accuracy moves from initial prior (`~75%`) to `>= 90%` through a **strictly offline, non-overfitting walk-forward calibration loop** on the host (never runtime self-mutation inside Pine):

1. **Ground-Truth Annotation Manifest (`ground_truth_labels.json`):** Encodes exact `(symbol, tf, timestamp, price_bot, price_top, zone_class, shape_label, entry, sl, tp)` tuples extracted from the 47 Winning Trade Library charts (split `70%` calibration / `30%` held-out validation weeks such as `Jul 6–10` Gold Standard).
2. **Python Mirror Engine (`trident_sim.py`):** Exact bar-for-bar numerical mirror of `trident_indicator.pine` running over historical OHLCV bars (`EURUSD`, `GBPUSD`, `AUDUSD`, `DXY`, `5m`–`4H`).
3. **Causal Walk-Forward Grid Sweep (`calibrate_trident.py`):** Sweeps only the 6 continuous geometric tolerances (`k_disp`, `wick_ratio`, `merge_tol`, `ss_er_max`, `bs_er_min`, `rwl_retrace_min`) on the `70%` calibration split; evaluates untouched on the `30%` held-out split across 3 metrics:
   - **Zone Reaction Precision & Recall (`>= 90%`):** Fraction of real market swing reversals (`>= 2.0 * ATR` bounces) occurring within `<= 3` pips of an active predicted Earth/Fire/Shield zone, AND fraction of drawn active zones that produce a measurable reaction (`>= 1.0 * ATR`) before full pierce.
   - **Shape Chain Edit Similarity (`>= 88%`):** Normalized Levenshtein agreement between FSM-emitted weekly shape chains and labeled Winning Trade Library transitions.
   - **Trade Setup Law Fidelity (`100%`):** Zero violations of `MOM_REVERSAL_FORBIDDEN`, `THIN_ZONE_ANCHOR_REFUSED`, `FLOATING_SL_REFUSED`, or `ROCKET_NY_SL_TOO_TIGHT`.
4. **Freeze & Codegen:** Winning parameters write exclusively to `calibration_profile.json` and update the `const` header block of `trident_indicator.pine`.

---

## §11 — THE ANTI-PATTERNS — WIRED

| ID | Defect Class | Failure Mechanism | Mechanical Detector (Must Exit Non-Zero on Violation) |
| :--- | :--- | :--- | :--- |
| `AP-01` | **Repainting HTF Lookahead** | Using `barmerge.lookahead_on` or unshifted HTF series makes backtest zones look 99% accurate and vanish live | `grep -n "lookahead_on" trident_indicator.pine` must be `0` hits; `mutation_suite.py --check-causal` asserts `bar_t` outputs are byte-identical when truncated at `t` vs `t + 200` (`exit 1` on any delta) |
| `AP-02` | **Noise-Box Pollution (Low Zone Accuracy)** | Drawing boxes on every pivot without `FVG` + `BoS` fills the chart with 40 fake zones so price "hits" a box purely by area coverage | `verify_ground_truth.py --check-coverage` asserts total active zone vertical price coverage `<= 28%` of visible range while reaction recall `>= 90%` (`exit 1` if coverage `> 28%`) |
| `AP-03` | **MoM Reversal Violation** | Firing reversal entries on `MoM` zones instead of restricting `MoM` to ladder steps and opposing TPs | `verify_ground_truth.py --check-laws` asserts `count(setup where is_reversal and anchor == MoM) == 0` (`exit 1` if `> 0`) |
| `AP-04` | **Floating / Thin-Zone SL** | Placing SLs in empty space or anchored to `THIN` liquidity zones, causing wick-outs | `verify_ground_truth.py --check-sl-shield` asserts `100%` of emitted SLs sit `>= 1.0p` (`>= 3.0p` in NY) outside a `THICK`/`IP_POOL` back edge (`exit 1` on any unshielded SL) |
| `AP-05` | **Pine v6 Runtime Budget Overflow** | Exceeding `40` `request.security()` calls or `500` boxes/lines/labels silently deletes oldest active 4H zones | `lint_pine_budget.py` parses AST/call sites and asserts `security_calls <= 10`, `max_boxes_count == 500`, and `trident_sim.py` max simultaneous active boxes `<= 420` (`exit 1` if exceeded) |
| `AP-06` | **Unanchored Floating Spiderweb** | Drawing Fib extensions off internal noise swings instead of Earth/BoM wicks | `mutation_suite.py --check-fib-anchors` asserts `100%` of active spiderwebs have both `0` and `1` within `<= 0.35 * ATR` of a verified Earth/BoM wick (`exit 1` on violation) |
| `AP-07` | **Post-Pierce WLS Hallucination** | Predicting another `PBS`/`WLS` immediately after `2` strong piercing swings instead of `1–2d` `SS` consolidation | `verify_ground_truth.py --check-energy-law` asserts `energyRecoveryLock == true` after every `2`-pierce sequence and `count(unblocked WLS during lock) == 0` (`exit 1` if `> 0`) |
| `AP-08` | **VLM Acronym / Indicator Hallucination** | Importing non-canon concepts (`RSI`, `MACD`, `20/50 MA`, `BoM = Balance of Market`) from noisy pre-inference text | `grep -iE "ta\.rsi|ta\.macd|ta\.ema|ta\.sma" trident_indicator.pine` must be `0` hits (`exit 1` if any retail oscillator enters the indicator) |

---

## §12 — THE BUILD SEQUENCE

Every phase has a mechanically failable `EXIT` gate. No phase starts until the previous phase exits `0`.

| Phase | Deliverable | Failable Exit Criterion |
| :--- | :--- | :--- |
| **Phase 0 · Ground-Truth Harness** | `ground_truth_labels.json` + OHLCV fixture loader + `lint_pine_budget.py` | **EXIT 0** iff `ground_truth_labels.json` validates against schema (`>= 40` labeled charts with `70/30` split, zero duplicate timestamps) AND `lint_pine_budget.py --selftest` passes `100%` positive/negative cases. **FAIL** on any missing fixture or schema error. |
| **Phase 1 · L0 Data Bus & Pair Profiles** | MTF tuple packer (`5m`/`15m`/`30m`/`1H`/`4H` + `TVC:DXY`), `SessionClock`, `PairProfileResolver` in both `trident_sim.py` and `trident_indicator.pine` | **EXIT 0** iff `request.security()` count `<= 7`, `grep lookahead_on == 0`, causal truncation invariance test (`t` vs `t + 200`) shows `0` diffs across `10,000` bars, and `DXY` outage simulation cleanly degrades to `80` confidence points with `DXY_COMPASS_UNAVAILABLE`. **FAIL** on any repaint delta or silent `na`. |
| **Phase 2 · Component #1 (Earth & Fire Zones Engine)** | `EarthLiquidityEngine`, `FireSupplyDemandEngine`, `ZoneShieldAndRefinementLinker`, `ZoneLifecycleTracker` | **EXIT 0** iff on held-out `30%` validation weeks (`Jul 6–10` Gold Standard included): (1) real swing-reversal zone reaction recall `>= 90.0%` within `<= 3p`, (2) active zone vertical coverage `<= 28%`, (3) `GBPUSD` Liquidity Shield detection `>= 90%` match, (4) `0` un-terminated zombie boxes past full-body pierce. **FAIL** if recall `< 90%` or coverage `> 28%`. |
| **Phase 3 · Component #2 (Water Shape Chain FSM)** | `SwingLegSegmenter`, `ShapeChainFSM`, `MomReactionDecisionTree`, `DayLevelBridge`, hollow white shape frames | **EXIT 0** iff held-out shape-chain normalized edit similarity `>= 88.0%` across `SS→BS`, `BS→R→WL`, `PBS→R→WLS`, `PWL→RWL`, AND `2`-pierce Conservation of Energy cooldown fires with `0` false `WLS` violations. **FAIL** if similarity `< 88%` or any `AP-07` violation occurs. |
| **Phase 4 · Component #3 (Air Spiderwebs + Avatar `E + FLR` Setups)** | `AirSpiderwebEngine`, `PrimarySetupSynthesizer`, `RocketLadderEngine`, position boxes + `[SL]/[E]/[T]` markers + HUD | **EXIT 0** iff `verify_ground_truth.py --full` reports `0` law violations (`AP-03`, `AP-04`, `AP-06`, `AP-08`), `100%` mandatory entry/TP/SL pip buffers applied, median simulated primary+rocket `R:R >= 4.0`, and `<= 3` rockets/trade (`<= 7` FLR+LR cap). **FAIL** on any single law violation. |
| **Phase 5 · Pine v6 Render & Live Visual Parity Gate** | Final `trident_indicator.pine` compiled in TradingView / Pinebox + rendered PNG visual audit across `EURUSD`, `GBPUSD`, `AUDUSD`, `DXY` | **EXIT 0** iff Pine v6 compiler returns `0` errors / `0` warnings, peak drawing objects `<= 420` boxes / `<= 250` lines / `<= 250` labels, and direct PNG inspection confirms legible dark-theme contrast, non-overlapping labels, crisp white shape boxes, and exact visual alignment with `Jul_6-10_DXY_Gold_Standard`. **FAIL** on any overlap, clipping, or budget overflow. |

---

## §13 — WHAT IT INHERITS

Clean-room specification inheriting **zero prior indicator source code**. Every rule, color, ratio, and structural transition is inherited strictly from:

1. **Primary Canon Documents (11 files):** `TRIDENT TRADING ENGINE — FRACTAL ARCHITECTURE (v2.2)`, `Zone_Element_Mechanics.md`, `Trading Laws.pdf`, `Trading Infrastructure.pdf`, `Fibonacci Spiderwebs.pdf`, `Macro Shape Library.pdf`, `Trading Observations.pdf`, `Trading Thought Process.pdf`, `Forex SMC Notes-1.pdf`, `Forex SMC Notes-2.pdf`, and `Winning Trade Library.pdf`.
2. **Primary Visual Ground Truth (47 standalone PNGs):** `Jul_6-10_DXY_Gold_Standard` (8), `LIQUIDITY LADDERS` (5), `Swing Scalps` (3), `SS --> BS` (8), `BS --> R\RWL` (5), `R --> BS\WL` (5), `R --> WL` (5), `PBS --> R --> WL(S)` (3), `BS\WL --> SS` (2), `WL --> RWL\R` (1), `WL --> SS` (1), and root leg-grammar reference (`Screenshot from 2026-07-19 17-55-53.png`).
3. **Explicitly Excluded Noise:** Hallucinated retail indicators (`RSI`, `MACD`, `20/50 MA`) and wrong acronym expansions present in legacy `vlm_all_results.json` entries are explicitly quarantined and mechanically blocked by `AP-08`.

---

## §14 — THE FILE LAYOUT

```
trident_v1_cleanroom/
├── pine/
│   └── trident_indicator.pine          # Single-file Pine Script v6 indicator (L0+L1+L2+L3)
├── calibration/
│   ├── calibration_profile.json        # Frozen offline-derived geometric thresholds
│   ├── ground_truth_labels.json        # Labeled zone/shape/setup dataset from 47 charts
│   ├── trident_sim.py                  # Exact bar-for-bar Python mirror of Pine v6 engines
│   └── calibrate_trident.py            # Walk-forward 70/30 threshold sweep & constant freezer
└── verify/
    ├── verify_ground_truth.py          # L4 recall/coverage/shape-similarity/law gate
    ├── mutation_suite.py               # Causal non-repainting & fib-anchor mutation tests
    └── lint_pine_budget.py             # Static AST checker for Pine v6 caps & AP-01/AP-08
```

---

## §15 — THE RISK REGISTER

| Severity | Risk | Structural Cause | Mitigation |
| :--- | :--- | :--- | :--- |
| **CRIT** | **False-Positive Zone Clutter Destroying Signal Clarity** | Drawing every minor swing wick or non-displaced pause box covers >50% of the chart and triggers false bounces | Enforce strict 3-part Fire gate (`FVG` + `BoS` + `k_disp * ATR`), merge Earth intervals within `0.15*ATR`, enforce `<= 28%` vertical coverage ceiling in `verify_ground_truth.py` (`AP-02`), and show only `N` nearest active zones around current price |
| **CRIT** | **HTF Repainting / Bar-Close Drift on Live Markets** | Reading unclosed `4H`/`1H` highs/lows via `request.security()` shifts zones retroactively after candle close | Lock every `request.security()` call to `barmerge.lookahead_off` + confirmed bar `[1]`; enforce byte-identical causal truncation check in `mutation_suite.py` (`AP-01`) |
| **HIGH** | **Pine v6 500-Box / 500-Line Ceiling Evicting Active 4H BoM Zones** | Unbounded historical zone + shape + rocket drawing exceeds 500 objects on 5m/15m charts | Dedicated L3 Priority Pool Manager allocates hard sub-budgets per layer (`60` Earth, `120` Fire, `40` Shapes, `16` Fib, `80` Setups = `316` max) and evicts pierced LTF objects before touching any unmitigated `4H`/`1H` zone |
| **HIGH** | **Pair-Mechanic Mismatch (`GBPUSD` Shield vs `EURUSD` Overlap)** | Applying `EURUSD` direct-overlap entry logic to `GBPUSD` misses moves that reverse off the front Liquidity Shield (`Trading Infrastructure.pdf` p7) | Explicit `PairProfileResolver` activates `shield_frontrun = true` on `GBPUSD` and routes entries to the front Orange/Green Liquidity Shield protecting the unmitigated S/D zone |
| **HIGH** | **Overfitting Calibration Thresholds to the 47 Training Screenshots** | Tuning `k_disp` or `ER` thresholds on all 47 charts simultaneously memorizes Feb–Jul 2026 volatility | Strict `70/30` chronological walk-forward split in `calibrate_trident.py` with `Jul 6–10` Gold Standard held out completely; scale every distance strictly in `ATR(14)` units rather than hardcoded pips (except canonical operator pip buffers) |
| **MED** | **Missing Economic News Blackout Data Inside Pine v6** | Pine v6 cannot fetch Forex Factory calendar events, risking limit orders remaining armed into CPI/NFP | Expose explicit `News Blackout Window` operator time-range inputs that suppress pending limit/rocket triggers (`NEWS_LOCKOUT_ACTIVE`) during high-impact releases |
| **LOW** | **`TVC:DXY` Symbol Unavailable on Non-Standard Broker Datafeeds** | Some retail TradingView workspaces restrict `TVC:DXY` or use alternate index tickers | Expose configurable `dxySymbol` input (`"TVC:DXY"` default) with graceful degradation to `80` confidence points and explicit `DXY_COMPASS_UNAVAILABLE` HUD badge |

---

# SUMMARY

This clean-room CAD blueprint specifies a single-file, non-repainting TradingView Pine Script v6 indicator (`trident_indicator.pine`) paired with an offline Python walk-forward calibration and verification harness (`trident_sim.py`, `calibrate_trident.py`, `verify_ground_truth.py`) derived strictly from TradingView's causal single-pass OHLCV execution constraints (`<= 40` `request.security()` calls, `<= 500` drawing objects, zero outbound network I/O). Seven non-repainting feeds (`5m`/`15m`/`30m`/`1H`/`4H` plus `TVC:DXY`) drive three stacked first-principles engines: Component #1 separates Earth Density (wick-clustered green Liquidity Bands, exact sweep wick lines, orange Liquidity Shields, and teal `ZoC` bands) from Fire Density (`FVG` + `BoS` displaced red/blue `BoM`/`Bo2L`/`MoM` zones with MTF refinement and full pierce/mitigation lifecycles); Component #2 runs a zone-coupled Water Macro Shape Chain FSM (`SS`, `BS`, `PBS`, `R`, `RS`, `WL`, `PWL`, `RWL`, `WLS`) bounded by the HTF `MoM` decision tree and two-swing energy-recovery cooldown rendered in hollow white frames; Component #3 anchors Air Fibonacci Spiderwebs (`0..3.786`) strictly to verified Earth wicks and emits `Avatar State (E + FLR/FR/LR)` weekly setups and trip-wire stop-limit rockets behind hard mechanical refusal gates targeting `>= 90%` zone-reaction recall on held-out validation data.
