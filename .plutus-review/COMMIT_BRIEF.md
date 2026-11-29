# Commit Brief

## Milestone Token
`PlutusVision-v4-W0-HarnessAndSidecar`

## Blueprint Sections
- `docs/blueprints/PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md` (Wave W0: Mechanical Firewall, Strict Bounded Evaluator, `+500p` Shock Test, Writable `src/sidecar/` Fork, Ruling Defaults R1–R8)
- `docs/specs/PLUTUS_VISION_V4_OVERHAUL_GOAL_PROMPT_v1.md` (SC-01..SC-07 Stop Conditions & Live Pinebox VIL Contract)
- `docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md` & `docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md` (Untouched sealed V1 `82da437a` & locked v1.0 `431bef93`)

## Scope Note (2-Commit Milestone Split)
This is Commit 1 of 2 for the completed W0–W5 Plutus Vision V4 overhaul (split cleanly from the 7,052-line combined diff to stay well below the pre-commit reviewer's 240s timeout). Commit 1 lands the governing V4 Overhaul Blueprint v1.1, Goal Prompt v1, `.gitignore`, mechanical verification suite (`scripts/`), and independent writable `src/sidecar/` fork. Commit 2 immediately follows with all 11 Python modules in `src/plutus_v4/`. Prior `m1/`/`e1-tool/` TypeScript code remains preserved on branch `pre-nuclear-reset-v54-archive` (`c1181b2`).

## What Was Accomplished
- **Governing V4 Specs in Repo (`docs/blueprints/`, `docs/specs/`):** Added `PLUTUS_VISION_V4_OVERHAUL_NEXT_STEPS_BLUEPRINT_v1.1.md` and `PLUTUS_VISION_V4_OVERHAUL_GOAL_PROMPT_v1.md` codifying Ruling Defaults R1–R8 (R1 keeps Sealed V1 `82da437a` untouched + Python E1 Matrix on top; R8 keeps writable `src/sidecar/` Active-Pillar Normalized Mode).
- **Mechanical 21-Gate Firewall (`scripts/plutus-v4-firewall.sh`):** Enforces zero `tplist.py`, E3/E4 module boundary, unified daily `REANCHOR`, active Law-14, honest dynamic ZFP spread, E2 ZFP causality, dynamic `e1_v1.SEALED` file existence check, strict zero-`e1_pine` check in `e2_chain.py`, `#E85D04` Blacksmith Orange, zero dashed/dotted lines, and writable `src/sidecar/`.
- **Strict Window-Bounded Evaluator & Causality Harness (`scripts/evaluate_v4_bounded.py`, `scripts/shock_check_v4.py`):** Zero post-expiry fills, fixed wrong-side Bar-0 limit/stop check, strict `E3C:625` parent-fill gating for E4 rockets, separated E3 vs E4 scorecards, and `+500p` future-bar byte-identical shock check across DXY, EURUSD, and GBPUSD.
- **Writable Sidecar Fork (`src/sidecar/`):** Replaced read-only `fable-v3-immutable/` symlink with independent writable fork and fixed `src/sidecar/protocols.py` `sys.path` to point to `src/plutus_v4`.
- **`.gitignore` Hygiene:** Excluded `fable-v3-immutable/`, `graphify-out/`, `src/plutus_v4/cache/`, and `src/plutus_v4/out/`.

## Verification
- `python3 src/sidecar/protocols.py --help` -> `EXIT=0` (verified zero `ModuleNotFoundError`).
- `python3 scripts/evaluate_v4_bounded.py --self-test` -> **`[SELF-TEST PASS]`** (`Post-expiry=EXPIRED, Same-bar-straddle=SL, Clean-TP=+4.0R`).
- `bash scripts/plutus-v4-firewall.sh` -> **`EXIT=0` (`0/21` violations)** against `src/plutus_v4/`.
- `python3 scripts/shock_check_v4.py` -> **`SHOCK_SUMMARY passed=9/9 failures=0`** (`0`-byte diff).
