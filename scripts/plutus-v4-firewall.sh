#!/usr/bin/env bash
# Plutus Vision V4 — 1-Command Mechanical Anti-Regression & Anti-Theatrical Firewall
# Exits NONZERO on ANY active Fable V3 defect or canon regression in src/plutus_v4/.
# Usage: bash scripts/plutus-v4-firewall.sh
set -u

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
V4="$REPO_ROOT/src/plutus_v4"
FAILS=0

fail() {
  local token="$1"
  local msg="$2"
  echo "[FAIL] ${token} :: ${msg}"
  FAILS=$((FAILS + 1))
}

pass() {
  local token="$1"
  local msg="$2"
  echo "[PASS] ${token} :: ${msg}"
}

echo "========================================================================"
echo " PLUTUS VISION V4 MECHANICAL FIREWALL :: $V4"
echo "========================================================================"

# GATE 1: Immutable Fable V3 checkpoint stays read-only & untouched
if [ -d "$REPO_ROOT/fable-v3-immutable" ] && [ ! -w "$REPO_ROOT/fable-v3-immutable/e1_tool/plutus.py" ]; then
  pass "IMMUTABLE_FABLE_LOCK" "fable-v3-immutable/e1_tool/plutus.py is read-only"
else
  fail "IMMUTABLE_FABLE_LOCK_BROKEN" "fable-v3-immutable/ is missing or writable"
fi

# GATE 2: Laundered backtest script tplist.py must NEVER exist in src/plutus_v4/
if [ -f "$V4/tplist.py" ] || grep -rq "tplist" "$V4"/*.py 2>/dev/null; then
  fail "BACKTEST_POST_EXPIRY_LEAK" "Laundered tplist.py referenced or present in src/plutus_v4/"
else
  pass "BACKTEST_NO_TPLIST" "No tplist.py present or imported in src/plutus_v4/"
fi

# GATE 3: E3 vs E4 Hard Firewall (e3_setups.py must NEVER import or define _reinforce/e4_rockets)
if grep -qE "import e4_rockets|from e4_rockets|def _reinforce" "$V4/e3_setups.py" 2>/dev/null; then
  fail "E4_ROCKET_CONTAMINATION_IN_E3" "e3_setups.py imports e4_rockets or defines _reinforce"
else
  pass "E3_E4_MODULE_FIREWALL" "e3_setups.py has zero imports/definitions of E4 rockets"
fi

# GATE 4: No E2<->E3 Daily Split-Brain (REANCHOR=False or REANCHOR_DRAW visual-only override banned)
if grep -qE "^REANCHOR\s*=\s*False|^REANCHOR_DRAW\s*=\s*True" "$V4/plutus.py"; then
  fail "DAILY_REANCHOR_SPLIT_BRAIN" "plutus.py still sets REANCHOR=False or visual-only REANCHOR_DRAW=True"
else
  pass "DAILY_REANCHOR_UNIFIED" "No REANCHOR=False / REANCHOR_DRAW=True split-brain constants"
fi

# GATE 5: No Dead Law-14 Filter (holds = lambda z: True banned in e3_setups.py)
if grep -q "holds = lambda z: True" "$V4/e3_setups.py"; then
  fail "LAW14_VIRGIN_TRUNCATION_ACTIVE" "e3_setups.py still short-circuits Law-14 with 'holds = lambda z: True'"
else
  pass "LAW14_FILTER_ACTIVE" "No 'holds = lambda z: True' dead Law-14 stub in e3_setups.py"
fi

# GATE 6: No Hardcoded ZFP_RANGE[ztype] Print Lie in e1_ip.py
if grep -q "zfp=ZFP_RANGE\[ztype\]" "$V4/e1_ip.py"; then
  fail "ZFP_HARDCODED_RANGE_LIE" "e1_ip.py still prints hardcoded ZFP_RANGE[ztype] instead of real zfp_num"
else
  pass "ZFP_HONEST_DISPLAY" "e1_ip.py does not hardcode ZFP_RANGE[ztype]"
fi

# GATE 7: No Golden-Week Stop Overfit Switches in e3_setups.py (EU_INSIDE=False / SL_CLEAR_LQZ=False)
if grep -qE "^EU_INSIDE\s*=\s*False|^SL_CLEAR_LQZ\s*=\s*False" "$V4/e3_setups.py"; then
  fail "E3_GOLDEN_WEEK_STOP_OVERFIT" "e3_setups.py still hardcodes EU_INSIDE=False or SL_CLEAR_LQZ=False"
else
  pass "E3_CANON_STOPS_ENABLED" "No Golden-Week EU_INSIDE=False / SL_CLEAR_LQZ=False disables"
fi

# GATE 8: No Golden-Week 0.786-1.0 / 0.618 Rocket Fib Override in e4_rockets.py
if grep -q "lv(0.786), lv(1.0)" "$V4/e4_rockets.py" || grep -q "0.618 \* (grid\[1\] - grid\[0\])" "$V4/e4_rockets.py"; then
  fail "E4_GOLDEN_WEEK_FIB_OVERFIT" "e4_rockets.py still contains Golden-Week D-83 0.786-1.0/0.618 Fib hack"
else
  pass "E4_CANON_ROCKET_FIB" "No Golden-Week D-83 Fib override in e4_rockets.py"
fi

# GATE 9: Pine Visual Grammar (Blacksmith Orange #E85D04 required; zero dashed OR dotted lines across ALL emitters)
if ! grep -qi "E85D04" "$V4/e1_pine.py" "$V4/e2_chain.py"; then
  fail "PINE_MISSING_BLACKSMITH_ORANGE" "e1_pine.py / e2_chain.py do not emit Blacksmith Orange (#E85D04) E2 polyline"
else
  pass "PINE_BLACKSMITH_ORANGE" "Blacksmith Orange (#E85D04) present"
fi
if grep -qE "line\.style_dashed|line\.style_dotted" "$V4/e1_pine.py" "$V4/e2_chain.py" "$V4/e3_setups.py"; then
  fail "PINE_DASHED_OR_DOTTED_VIOLATION" "line.style_dashed or line.style_dotted found in e1_pine.py / e2_chain.py / e3_setups.py"
else
  pass "PINE_ZERO_DASHED_OR_DOTTED" "Zero line.style_dashed or line.style_dotted across all 3 Pine emitters"
fi

# GATE 9B (GLM-5.4 C1-F06): Wrong-currency option wall thresholds (USD 1.0/0.5/0.85 vs canon EUR 1500M/850M)
if grep -qE "wall >= 1\.0|wall >= 0\.5|wall >= 0\.85" "$V4/e1_ip.py"; then
  fail "E1_WALL_CURRENCY_MISMATCH" "e1_ip.py compares wall against USD 1.0/0.5/0.85 instead of canon EUR 1500M/850M"
else
  pass "E1_WALL_CURRENCY_CANON" "No USD 1.0/0.5/0.85 wall threshold mismatch in e1_ip.py"
fi

# GATE 9C (GLM-5.4 BRAVO-B09 + R-07): Fail-open reach_ok(), dead 'is False' guard, and R-07 STANDARD setup emission
if grep -qE "len\(path_\) < 2" "$V4/e3_setups.py" && grep -A1 "len(path_) < 2" "$V4/e3_setups.py" | grep -q "return True"; then
  fail "E3_REACH_OK_FAIL_OPEN" "e3_setups.py reach_ok() returns True on missing/empty path (fail-open)"
else
  pass "E3_REACH_OK_FAIL_CLOSED" "reach_ok() does not fail open on missing path"
fi
if grep -q "'STANDARD'" "$V4/e3_setups.py"; then
  fail "E3_R07_STANDARD_LEAK" "e3_setups.py still emits 'STANDARD' quality tier (violates R-07 GOD_TIER+HIGH only)"
else
  pass "E3_R07_QUALITY_GATE" "Zero 'STANDARD' emission in e3_setups.py"
fi
if grep -q "is False:" "$V4/e3_setups.py"; then
  fail "E3_DEAD_CHAINED_GUARD" "e3_setups.py contains dead chained '== ... is False:' guard"
else
  pass "E3_NO_DEAD_CHAINED_GUARD" "No dead 'is False:' guard in e3_setups.py"
fi

# GATE 9D (GLM-5.4 C4-10): Hardcoded EDT session strings off by -1h in EST winter (live right now!)
if grep -q "'London Open': '06:00-09:00'" "$V4/plutus.py"; then
  fail "PLUTUS_HARDCODED_EDT_SESSIONS" "plutus.py hardcodes EDT '06:00-09:00' London Open (off by -1h in EST winter!)"
else
  pass "PLUTUS_DST_AWARE_SESSIONS" "No hardcoded EDT session strings in plutus.py"
fi

# GATE 9E (GLM-5.4 C3-F8): E4 Rocket size mismatch (30, 20, 20) vs canon 50/30/20
if grep -q "(30, 20, 20)" "$V4/e4_rockets.py"; then
  fail "E4_SIZE_CANON_MISMATCH" "e4_rockets.py hardcodes (30, 20, 20) instead of canon (50, 30, 20)"
else
  pass "E4_SIZE_CANON" "No (30, 20, 20) size mismatch in e4_rockets.py"
fi

# GATE 9F (Hydrogen 38f19ad9 / GLM 01+02): V1 sealed Pine path exists, E4 default-OFF, no lazy pine cycle, ZFP midpoint parity
if ! python3 -c "import os, sys; sys.path.insert(0, '$V4'); import e1_v1; assert os.path.isfile(e1_v1.SEALED), e1_v1.SEALED" 2>/dev/null; then
  fail "V1_SEALED_FILE_EXISTS" "e1_v1.SEALED does not resolve to an existing file on disk"
else
  pass "V1_SEALED_FILE_FOUND" "e1_v1.SEALED resolves to an existing sealed V1 Pine file on disk"
fi
if grep -q 'show_e4 = input.bool(true' "$V4/e1_pine.py" || grep -q 'include_e4=True' "$V4/e3_trades.py"; then
  fail "E4_DEFAULT_LOCKED" "E4 Rockets still default-ON (show_e4=true or include_e4=True) — violates D4 E4_LOCKED_PENDING_E3_MASTERY"
else
  pass "E4_DEFAULT_OFF" "E4 Rockets default-OFF per D4 firewall"
fi
if grep -q "e1_pine" "$V4/e2_chain.py"; then
  fail "NO_LAZY_PINE_CYCLE" "e2_chain.py references or imports e1_pine"
else
  pass "NO_PINE_CYCLE" "Zero e1_pine imports or references in e2_chain.py"
fi
if grep -q "'Standard Wall', 22" "$V4/e1_ip.py" && grep -q "'Standard Wall': 22.5" "$V4/e3_setups.py"; then
  fail "E1_ZFP_MIDPOINT_PARITY" "Standard Wall midpoint conflict: e1_ip.py uses 22 while e3_setups.py hardcodes 22.5"
else
  pass "E1_ZFP_MIDPOINT_CONSISTENT" "No Standard Wall 22 vs 22.5 midpoint conflict"
fi

# GATE 9G (Hydrogen 00125b07 / GLM 03): Nested-ip bypass in e3_setups.py & read-only sidecar symlink
if grep -q "a.get('score', 99) < 7" "$V4/e3_setups.py"; then
  fail "E3_NESTED_IP_UNWRAP_BYPASS" "e3_setups.py:530 reads top-level a.get('score', 99) without unwrapping nested a['ip'], bypassing confluence>=7 & ZONE_DEPLETED"
else
  pass "E3_NESTED_IP_UNWRAPPED" "e3_setups.py unwraps nested a['ip'] before confluence/depletion gates"
fi
if [ -L "$REPO_ROOT/src/sidecar" ] && readlink -f "$REPO_ROOT/src/sidecar" | grep -q "fable-v3-immutable"; then
  fail "SIDECAR_READONLY_SYMLINK" "src/sidecar symlinks into read-only fable-v3-immutable/sidecar (blocks live Tuesday sidecar updates)"
else
  pass "SIDECAR_WRITABLE_FORK" "src/sidecar is an independent writable fork"
fi

# GATE 9H (Hydrogen 2c8f367d / GLM 02): GOD_TIER must exist per R-07; reverify() must not run after final score>=6 filter
if ! grep -q "GOD_TIER" "$V4/e3_setups.py"; then
  fail "E3_GOD_TIER_MISSING" "e3_setups.py has 0 occurrences of GOD_TIER (violates R-07 GOD_TIER + HIGH tiering)"
else
  pass "E3_GOD_TIER_DEFINED" "GOD_TIER tier present in e3_setups.py"
fi
if python3 -c "s=open('$V4/e1_ip.py').read(); i1=s.find('final = [z for z in zones'); i2=s.find('reverify(final'); import sys; sys.exit(0 if (i1!=-1 and i2>i1) else 1)"; then
  fail "E1_REVERIFY_AFTER_FILTER" "e1_ip.py runs reverify() after final score>=6 filter without recomputing degree/zfp or pruning <6"
else
  pass "E1_REVERIFY_SYNCED" "e1_ip.py does not run stale post-filter reverify()"
fi

# GATE 10 + 11: LIVE RUNTIME PHYSICS PROBE (E1 ZFP Spread + E2 ZFP-Flip Causality Ablation)
PY_OUT=$(python3 - "$V4" <<'PY'
import sys
sys.path.insert(0, sys.argv[1])
import plutus, e2_chain

mondays = ["2026-04-13", "2026-04-20", "2026-05-18", "2026-07-06", "2026-09-14", "2026-10-05"]
soft = pinned30 = hard = total = unchanged = bias_flips = tested = 0
for mon in mondays:
    for pair in ("DXY", "EURUSD", "GBPUSD"):
        try:
            X = plutus._map(pair, mon)
        except Exception:
            continue
        zs = X.get("zones", [])
        if not zs:
            continue
        total += len(zs)
        for z in zs:
            if z.get("type") == "Soft Wall": soft += 1
            if z.get("zfp_num") == 30: pinned30 += 1
            if z.get("type") == "Hard Wall": hard += 1
        ch0 = e2_chain.build(pair, mon, X)
        X_flip = dict(X)
        X_flip["zones"] = [dict(z, zfp_num=max(5, 100 - z["zfp_num"])) for z in zs]
        ch1 = e2_chain.build(pair, mon, X_flip)
        s0 = [(c.get("shape"), c.get("dir")) for c in ch0.get("chain", [])]
        s1 = [(c.get("shape"), c.get("dir")) for c in ch1.get("chain", [])]
        tested += 1
        if s0 == s1: unchanged += 1
        d0 = s0[0][1] if s0 else None
        d1 = s1[0][1] if s1 else None
        if d0 != d1: bias_flips += 1

soft_pct = 100.0 * soft / max(1, total)
hard_pct = 100.0 * hard / max(1, total)
unch_pct = 100.0 * unchanged / max(1, tested)
print(f"STATS tested={tested} total_z={total} soft={soft}({soft_pct:.1f}%) pinned30={pinned30} hard={hard}({hard_pct:.1f}%) unch={unchanged}/{tested}({unch_pct:.1f}%) bias_flips={bias_flips}/{tested}")
if tested == 0:
    print("ERR:NO_CHARTS_TESTED")
else:
    if soft_pct > 50.0 or hard_pct < 5.0:
        print(f"ERR:ZFP_BUCKET_COLLAPSED:soft={soft_pct:.1f}% hard={hard_pct:.1f}% pinned30={pinned30}/{total}")
    if unch_pct > 35.0 or bias_flips == 0:
        print(f"ERR:E2_ZFP_UNCONSUMED:unchanged={unchanged}/{tested}({unch_pct:.1f}%) bias_flips={bias_flips}/{tested}")
PY
)
PY_RC=$?
echo "$PY_OUT"
if [ "$PY_RC" -ne 0 ] || ! echo "$PY_OUT" | grep -q "^STATS "; then
  fail "RUNTIME_PROBE_CRASHED" "Python ZFP/E2 ablation probe exited $PY_RC without STATS"
else
  if echo "$PY_OUT" | grep -q "ERR:ZFP_BUCKET_COLLAPSED"; then
    fail "ZFP_BUCKET_COLLAPSED" "$(echo "$PY_OUT" | grep 'ERR:ZFP_BUCKET_COLLAPSED')"
  elif echo "$PY_OUT" | grep -q "ERR:NO_CHARTS_TESTED"; then
    fail "RUNTIME_PROBE_EMPTY" "Zero cached charts loaded for ZFP/E2 ablation"
  else
    pass "ZFP_SPREAD_HEALTHY" "E1 ZFP distribution within healthy non-collapsed spread"
  fi

  if echo "$PY_OUT" | grep -q "ERR:E2_ZFP_UNCONSUMED"; then
    fail "E2_ZFP_UNCONSUMED" "$(echo "$PY_OUT" | grep 'ERR:E2_ZFP_UNCONSUMED')"
  elif ! echo "$PY_OUT" | grep -q "ERR:NO_CHARTS_TESTED"; then
    pass "E2_ZFP_CAUSAL" "E2 responds causally to ZFP perturbation"
  fi
fi

echo "========================================================================"
if [ "$FAILS" -gt 0 ]; then
  echo "FIREWALL VERDICT: FAILED ($FAILS active violations — exit 1)"
  exit 1
else
  echo "FIREWALL VERDICT: ALL GATES PASSED (0 violations — exit 0)"
  exit 0
fi
