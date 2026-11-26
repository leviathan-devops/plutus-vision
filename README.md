# Plutus Vision (Matrix Vision v5.3) — Antigravity Production Repository

Clean, standalone Antigravity repository for **Plutus Vision v5.3 (Matrix Vision)** across **`DXY` → `[EURUSD ∥ GBPUSD]`**. Historical repos under `/home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/{PLUTUS,PLUTUS_VISION}` remain strictly untouched.

## Authoritative Design Blueprints
- **Production Architecture (Approved):** `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (`BLUEPRINT PASS` + `spec_audit 8/8 APPROVED`)
- **Clean-Room Upgraded v1.1:** `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md` (`BLUEPRINT PASS` + `spec_audit 8/8 APPROVED`)
- **Clean-Room v1.0 (LOCKED IMMUTABLE, SHA-enforced):** `docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md`
- **Sealed V1 Visual Baseline (LOCKED IMMUTABLE, SHA-enforced):** `baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine` (`SHA 82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43`)

## 4-Engine Separation
1. **Engine 1 — Unified Dual-Side Zone Matrix:** Side 1 merges `UnifiedLMVEngine` (3 canon candle shapes + `1H→30m→15m` linear-algebra OHLC matrix → solid green rectangles only, zero dashed lines) with fixed `OBCV` + `P5` S/D; Side 2 computes `9L6D+` Institutional Pressure (`P1..P9` + `$0` free `P10–P12` CME futures volume/delta, institutional clocks, 2Y yields/COT).
2. **Engine 2 — Macro Shape Chain + Micro-Transitions + Forward Polyline:** 3-week rolling window (`W-2, W-1 → W0`) via parallel `DXY → [EURUSD ∥ GBPUSD]` fan-out emitting hollow white macro shape windows + forged **Blacksmith Orange (`#E85D04`)** forward predicted trajectory polyline (`±1–3p`, `±30m` candle / `±5m` clock & live 5m lock).
3. **Engine 3 — Pure Initial Trade Setups (`BoM → EoM`):** Mechanical `GOD_TIER` & `HIGH` only (`R-07`, `6–10/wk`, `1–3/day`, `RRR >= 4.0` target, Two-Tier Shield SL Law, Fable stacked green/red trade boxes across 4 disjoint X-lanes).
4. **Engine 4 — Reinforcements (`m1/src/e4/` — SEPARATE & LOCKED):** Fibonacci Air Spiderwebs + `E+FLR/FR/LR` rockets; physically locked until E1–E3 passes `R-46` blind grading and `R-50` 3-week Pinebox backtest replay.

## Mechanical Commit & Checkpoint Law (`.githooks/`)
- Commits are gated strictly on **tangible, verified build milestones** (zero garbage/WIP commits).
- Every commit MUST use a **semantic context token** via `agy-checkpoint commit <Unique-Semantic-Token> --summary "..." --repo .` (enforced by `.githooks/commit-msg`).
- Every commit triggers **`.githooks/pre-commit`** which:
  1. Verifies immutable SHA-256 locks on `plutus-vision-v1.pine` and `v1.0_LOCKED.md`.
  2. Requires a freshly populated `.plutus-review/COMMIT_BRIEF.md`.
  3. Invokes an **independent external Gemini 4 Hydrogen High reviewer (`agy --model gemini-4-hydrogen-high --effort high`)** with the commit brief, approved design blueprint (`v5.3`), and staged diff.
  4. **Fails closed (`exit 1`)** unless Hydrogen High returns `verdict == "APPROVE"`, `milestone_worthy == true`, `blueprint_aligned == true`, and `blocking_bugs == []`, sealing a SHA-bound receipt in `.git/plutus-review-receipts/`.
