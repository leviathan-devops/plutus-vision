# Commit Brief

## Milestone Token
`PlutusVision-v4-WorkingBaselinePostHandover`

## Blueprint Sections
- `docs/blueprints/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md` (Wave W5 visual composition & live Pinebox VIL parity)
- `docs/specs/PLUTUS_VISION_V4_OVERHAUL_GOAL_PROMPT_v1.md` (Live headed Pinebox sidebar visual standard)
- `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (Blacksmith Orange `#E85D04`, zero dashed/dotted lines, crisp institutional typography)

## What Was Accomplished
Sealed the live-verified visual and E2 polyline continuity overhaul directly in the operator's visible Antigravity Pinebox sidebar (`662×739`, `pb-ezsb35nw-mx13w5rq`) as `working-baseline-post-handover` prior to optimizing E2 session timing and E3 multi-setup coverage:

- **E1 Zone Aesthetics & Signal-to-Noise (`src/plutus_v4/e1_pine.py`, `src/plutus_v4/plutus.py`):**
  - Replaced opaque dark charcoal pill blobs (`label.style_label_*`) with transparent floating typography (`label.style_none`), eliminating candlestick blackouts across all viewports.
  - Removed the vertical label-shift loop that inverted `UPPER RESISTANCE` below `KEY SUPPORT BAND`; every E1 zone label is now locked strictly to its own box midpoint and centered in the prior-week lane (`tsL + 0.56*(wk0 - tsL)`), eliminating left-edge clipping and semantic inversion.
  - Eliminated the "green venetian blind" box soup and `wk0` vertical seam by skipping duplicate `joined` S&D/LSZ boxes, keeping `show_sd` to unmitigated `4H` zones by default (`1H/30m/15m` under `show_ltf`), and defaulting `show_lq`, `show_lq4`, `show_lv`, `show_lsz_reach`, `show_disc`, `show_e2_boxes`, and `show_alt_e2` to `false` (all 1-click toggleable). Reduced live DXY chart clutter from `64` boxes / `80` lines to `9` core institutional boxes / `18` lines.
  - Tightened `_new_zones_pine()` in `plutus.py` to emit only genuinely new `IP` and `4H` S&D zones with clean right-margin `style_none` labels, and upgraded `table()` to `var table tb` with explicit header row indexing.
- **E2 Continuous Polyline & Sky-Lane Headers (`src/plutus_v4/plutus.py`, `src/plutus_v4/e1_pine.py`):**
  - Replaced `daily_anchor`'s 6 disconnected flat-shelf fragments with ONE continuous chronological `#E85D04` polyline (`cont_path`), pivoting smoothly at exact London Open `(t_L, opL)` only on real Layer-2 re-anchor.
  - Added `_clean_swing_path()` to collapse consecutive duplicate-price plateaus into sharp point-to-point swing pivots (eliminating all 7 flat horizontal shelves).
  - Anchored centered `size.tiny` high-contrast day headers (`Mon..Fri`) on a uniform open sky lane strictly above `max(d['hi'], y_ceil)` with an invisible 1-bar auto-scale headroom anchor (`y_pad_top`), and docked E3 setup labels cleanly outside the TP boundary.

## Verification
- `bash scripts/plutus-v4-firewall.sh` -> **`EXIT=0` (`0/21` violations; `Hard=26.2%`, `Soft=30.3%`, `unch=4/18=22.2%`, `bias_flips=5/18`)**.
- `python3 scripts/shock_check_v4.py` -> **`SHOCK_SUMMARY passed=9/9 failures=0`** (`0`-byte diff across DXY, EURUSD, GBPUSD × 3 weeks).
- Live visible Pinebox sidebar (`662×739`, `pb-ezsb35nw-mx13w5rq`) compiled `PLUTUS VISION DXY 2026-07-06` in `566ms` (`9` boxes, `18` lines, `18` labels) and verified via independent side-by-side vision critic against `docs/oracles/fable_split_test/fable_ref_DXY_2026-07-06.jpg`.
- Tag created upon commit: `working-baseline-post-handover`.
