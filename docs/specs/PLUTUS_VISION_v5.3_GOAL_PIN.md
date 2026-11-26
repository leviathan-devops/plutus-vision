/goal Build, verify, and ship Plutus Vision v5.3 (Matrix Vision) Phase 1 local mastery end-to-end across DXY -> [EURUSD || GBPUSD] in /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision.

HONEST_CLASS: product_browser (live TradingView/Pinebox visual indicator + multi-week backtest)

GOAL
Deliver the complete, deterministic Plutus Vision v5.3 TradingView Pine Script v6 indicator and off-chart pipeline (m1/src, m1/cloud, m1/scripts) that maps E1 Supply/Demand zones and ONE UnifiedLMV liquidity matrix (1H->30m->15m, solid green boxes, zero dashed lines), projects E2 3-week rolling shape trajectories (W-2, W-1 -> W0) as a 2px Blacksmith Orange (#E85D04) polyline via parallel fan-out DXY -> [EURUSD || GBPUSD], and emits E3 initial BoM->EoM Fable trade setups (GOD_TIER + HIGH only, RRR >= 4.0, Two-Tier Shield SL Law, Law-14 single TP, hard E3/E4 firewall) proven live inside Pinebox with rendered PNG pixel inspection and multi-week backtest mastery (R-46 + R-50).

Governing Build Package (read before editing code):
- Master Build Spec (DPL1, spec_audit 8/8 APPROVED): docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md
- Matrix Vision Blueprint (BLUEPRINT PASS + 8/8): docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md
- Indicator Blueprint v1.1 (BLUEPRINT PASS + 8/8): docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md
- Immutable v1.0 Historical Ref (READ-ONLY): docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md
- Immutable V1 Pine Floor (SHA 82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43): baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine
- TencentDB Opt-In Working Memory (boot here + after compaction):
  1) Parent MCG wiki-i0w0o7n1 (POST :8421/v3/wiki/search, x-tdai-service-id: default, hop=2) + tdai_kb_lookup(project="plutus-vision-mcg") + tdai_csa_lookup("plutus-vision-matrix")
  2) Engine 3 Mechanics wiki-384iehkw (hop=2) + tdai_kb_lookup(project="plutus-e3-mechanics")

BASELINE
Repo: /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision
HEAD SHA: 2a21a9fb854f (branch main, core.hooksPath=.githooks, 147 tracked files)
Measured source surface: m1/src (52 files, 4,785L), m1/cloud (12 files, 1,550L), m1/scripts (30 files, 1,651L), e1-tool/src (36 files, 4,787L), baseline/plutus-vision-v1.pine (1,179L, SHA 82da437a).
Known starting defects (9 targets): obcv.ts:77 polarity; lmv.ts:65/80/93 demand-only + reactionExtreme/defendedEdge conflation; candlePressure.ts:75 + pressure.ts:24 SWEEP->BROKEN; assemble.ts:116/165/237 cluster/ZFP/0.25*unit; e2/classify.ts deadband (2026-11-09 UNCLASSIFIED); e3/setup.ts:132,242 missing 4H exemption + deleted GOD_TIER; e3/index.ts:54/66/82 hardcoded 0.01 pip instead of card.pip; m1/cloud/worker.ts:141 global 'e1' DO key; compose.ts:20 baseline path + SHA lock.
FIRST REPLY CONTRACT: On your first reply, re-verify HEAD SHA, git status, baseline/plutus-vision-v1.pine sha256sum, and exact line numbers of the 9 Phase 0 defects directly from disk before editing a single file.

WAVES
Execute strictly in wave order (wave-plan W0 -> W5); seal every wave via Hydrogen-High gated `agy-checkpoint commit` before advancing:
- W0 Phase 0 Bug Surgery & Baseline Lock
  Own: m1/src/organs/{obcv,lmv,candlePressure,pressure}.ts, m1/src/assemble.ts, m1/src/e2/classify.ts, m1/src/e3/{setup,index}.ts, m1/cloud/worker.ts, m1/src/compose.ts
  Tests: ST-01 (test_obcv_polarity_and_sweep), ST-03 (test_do_composite_key_and_v1_sha)
  Exit: All 9 defects fixed, composite ${pair}:${weekIso}:${engine} DO keys verified, V1 SHA 82da437a enforced at load, benchmark 2026-11-09 produces 0 UNCLASSIFIED.
- W1 Single Unified LMV Engine & Visual Line Grammar
  Own: m1/src/organs/unifiedLmv.ts, m1/src/organs/index.ts, m1/src/assemble.ts, m1/src/levels.ts, m1/src/options.ts, m1/src/compose.ts
  Tests: ST-02 (test_unified_lmv_matrix), ST-07 (test_pine_line_grammar)
  Exit: Single 1H->30m->15m UnifiedLMV Xx8 row-complete matrix encoding LIQUIDITY_SWEEP, LONG_WICK, SHORT_WICK_CONSOL; e1ShowLsz deleted; V1 _cf<=2 dashed bug patched out in compose.ts; solid green LMV boxes + solid AMBER options (>=$850M) + solid WHITE data-backed reaction levels; 0 dashed/dotted lines.
- W2 $0 Free Data Stack (P10-P12) & Parallel DXY Compass Fan-Out
  Own: m1/src/sources/{tvApi,tvDatafeed,mt5Ticks,cot,h10}.ts, m1/src/run.ts, m1/src/window.ts
  Tests: ST-04 (test_free_data_adapters_and_dxy_fanout)
  Exit: Live $0 fetch proofs for DX1!/6E1!/6B1!, US02Y/DE02Y/GB02Y, MT5 copy_ticks_range, CFTC COT, Fed H.10; coordinate-free dxy-compass.json emitted strictly before parallel isolated EURUSD || GBPUSD workers.
- W3 E2 3-Week Rolling Shape Chain & Blacksmith Orange Polyline
  Own: m1/src/e2/{events,classify,chain,index}.ts, m1/src/grade/e2*.ts
  Tests: ST-05 (test_e2_three_week_chain)
  Exit: Realized W-2 + W-1 zones/chains plotted on historical candles + W0 predicted pre-Monday-London (zero future-bar leakage); 2px solid #E85D04 polyline; +-1-3p price, +-30m candle / +-5m scheduled clock accuracy across >=3 benchmark weeks.
- W4 E3 Two-Tier Shield SL, Monotonic Refinement & Hard E4 Firewall
  Own: m1/src/e3/{zones,setup,bridge,index}.ts, m1/src/e4/lock.ts, m1/src/grade/e3.ts
  Tests: ST-06 (test_two_tier_shield_sl), ST-07 (test_e3_e4_firewall)
  Exit: OB+UnifiedLMV entry only (+0.75p sniper buffer), EU overlap (2p Law-7) vs GU 67-80% Front Shield (3p Law-7), 5-factor shieldBleedRisk (0..5) driving Tier 1 (3p outside LQZ #1 back) vs Tier 2 (1-2p inside LQZ #2 front nested in S/D), SL <= 18p, Law-14 single TP (-1.75p, <=+2 TF), 3-attempt monotonic refineSetup (RRR >= 4.0), strict-boolean 6/6 consensus, GOD_TIER + HIGH only (R-07), m1/src/e4 locked behind E4_LOCKED_PENDING_E3_MASTERY.
- W5 Pine v6 Compose, Script Suite, Pinebox Visual/Backtest Mastery & Zero-Trust Closure
  Own: m1/src/compose.ts, m1/src/e2/{chain,rollingWindow}.ts, m1/src/e3/{setup,index}.ts, m1/scripts/run_script_suite.ts, m1/scripts/grade_benchmark_weeks.ts, targets/*
  Tests: ST-08 (test_pinebox_compile_and_visual_audit) + 5/5 mutation-kill verification + full zero-trust re-verification claims table + Winning Trade Library 80%+20% Boolean ViL Oracle.
  Exit: Zero-error Pinebox compile across DXY/EURUSD/GBPUSD; rendered chart PNGs (live Pine IDE + Monday-open Backtest Room replay) pass independent flash ViL audit against the Winning Trade Library (80% WTL visual parity: 70%+ open canvas, origin-anchored non-overlapping Red Supply / Blue Demand S/D boxes with centered `<TF> (<Mitigation>) | <BoM|MoM>` labels, 2-5 razor-thin solid emerald UnifiedLMV bands, hollow white 1px macro shape boxes with top-center uppercase titles, crisp TradingView-style Teal/Crimson E3 Position boxes across ALL 3 pairs, 0 dashed/dotted lines, 0 overlapping/clipped labels) PLUS the 20% WTL delta (subtle E1 9L6D+ IP backwash zones + full-trading-week multi-leg 2px Blacksmith Orange #E85D04 forward shape chain polyline); R-46 + R-50 passed mechanically; Cloudflare Phase 2 stays queued until W5 closes.

LAWS
- RIPWIRE FIRST-CLASS: Before editing any TypeScript module or checking E3/E4 isolation, orient and trace blast radius with ripwire (analyze / for / impact / edit_check). Keep rg/grep for literal error strings only.
- MPSE DIALECT-P TOTALITY (ZERO CARGO-CULTING): Apply Dialect-P total Checked<T> returns, D8 exhaustive partitions, D7 branded finite pips (card.pip), strict non-short-circuiting booleans, and single-producer toSetupVerdict() at the 7 math seams in DPL1 §4. Never force MPSE ASTs into CLI parsing, Pine string codegen, or HTTP plumbing. Ban Dialect-H expected-fallback, magic-42, and shadow test twins.
- ADVERSARIAL-FIRST (HAPPY PATH LAST): Design and execute adversarial/boundary/mutation tests (NaN bars, 22p news spikes, DXY 4p sync lag, RRR=3.99, dashed-line injection, 5-mutant kill suite) BEFORE celebrating happy-path passes.
- VISUAL & CACHE HYGIENE: Delegate all PNG screenshot inspections (Pinebox renders, backtest charts) to a flash subagent returning structured text findings; never bloat the primary coding session with raw PNG reads.
- DISJOINT PARALLELISM OVER FREE-FOR-ALL SWARM: Keep ONE primary architect on coupled E1->E2->E3 math; spawn parallel flash subagents ONLY on disjoint boundary slices (e.g., EURUSD || GBPUSD benchmark replay, P10-P12 free data adapters, PNG visual audits).
- COMMIT GATE DISCIPLINE: Commit every wave strictly via `agy-checkpoint commit PlutusVision-W<N>-<SemanticToken> --repo /home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision` so external Hydrogen-High pre-commit review approves and records a receipt in .git/plutus-review-receipts/ledger.jsonl.
- VIOLATION = AUTOMATIC FAILURE: Any theatrical stub, mocked shadow twin, skipped test, unverified prose claim, dashed line in Pine output, paid API call, E4 leak into E3, or git hook bypass attempt fails the wave on sight.

HARD STOPS
- NEVER modify docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md or baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine (SHA 82da437a).
- NEVER touch /home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/{PLUTUS,PLUTUS_VISION}, SHIP_PACKAGES/, plutus-browser/ (R-39), or read-only Ars Umbris graphs.
- NEVER introduce paid API keys or endpoints (strictly $0 data stack).
- NEVER unlock or import m1/src/e4/ (Spiderwebs/Rockets) before R-46 and R-50 both pass mechanically.
- NEVER bypass or tamper with .githooks/*, .git/config, --no-verify, -n, or core.hooksPath (enforced mechanically by Layer 1 + Layer 2 hooks).
- NEVER write to Threads or Ars Umbris without explicit operator approval.
- NEVER deploy to Cloudflare production (Phase 2) before Phase 1 W5 closes cleanly and `cfm` budget audit passes.

PROOF CONTRACT
Every wave exit and final closure claim MUST be backed by verbatim tool-result evidence (prose-only claims are rejected as theatrical):
- Script Suite Receipt: `npx tsx m1/scripts/run_script_suite.ts --all --strict` -> tool-result exit 0 (RC=0), targets/script-suite-report.json artifact showing 100% ST-01..ST-08 PASS and 5/5 mutants killed.
- Pine Line-Grammar Receipt: verbatim tool-result grep/lint count confirming 0 line.style_dashed, 0 line.style_dotted, 0 e1ShowLsz, 0 yellow polyline hexes, and >=1 #E85D04 match in every generated .pine artifact.
- Live Pinebox Visual & Backtest Receipt: real Pinebox IDE compile exit 0 + Backtest Room replay artifact across >=3 benchmark weeks (DXY, EURUSD, GBPUSD) + captured screenshot PNG path inspected by flash subagent returning verbatim visual audit verdict.
- Host-Live & Container Pressure Receipt: Families A-D from DPL1 §12 verified with append-only targets/deep-ct-throw-ledger.jsonl and zero false positives on paired NEGATIVE controls.
- Git Gate Receipt: tail of .git/plutus-review-receipts/ledger.jsonl showing `verdict: APPROVE` and `blocking_bugs: []` for every wave commit SHA.
- Independent Zero-Trust Audit: Before declaring STOP, re-run the full suite and Pine lint from scratch and publish a complete claims table mapping every SC-01..SC-08 to its observed command, exit code, and artifact path.

STOP
Session completion applies ONLY when ALL 6 waves (W0-W5) are committed with Hydrogen-High APPROVE receipts, SC-01..SC-08 pass 100% in the zero-trust re-verification claims table, Pinebox visual PNG inspection + multi-week backtest replay certify R-46 and R-50 across DXY/EURUSD/GBPUSD, and TencentDB checkpoint is sealed.

ANTI-DERAIL: If stuck >2 attempts on any market-data adapter, E2 transition edge case, or Pinebox quirk, consult wiki-i0w0o7n1 + wiki-384iehkw and inspect real upstream source with ripwire before inventing workarounds; never weaken thresholds (RRR >= 4.0, SL <= 18p, 0 dashed lines) to force a green test.
ANTI-STOP: Do not pause for passive permission between approved waves W0-W5; proceed autonomously from W0 through W5 unless an external hard boundary (missing local MT5/TV credentials or irreconcilable benchmark conflict) blocks progress — in which case report exact file:line, 3 routes tested, and exact unblock condition.
