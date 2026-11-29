#!/usr/bin/env python3
"""Multi-Pair +500p Future-Bar Shock Causality Check for Plutus Vision V4.

Proves strict zero lookahead leakage across DXY, EURUSD, and GBPUSD:
  1. Runs plutus.run(pair, monday, daily=False) on clean TradingView bars -> sha256_clean.
  2. Mutates EVERY bar in 15m/30m/60m/240m whose close time > boundary_ms(monday) by +500 pips
     in memory (without mutating disk bars) and re-runs -> sha256_shocked.
  3. Asserts 0-byte diff (exact SHA-256 identity) for every tested pair & week!
"""
from __future__ import annotations

import copy
import hashlib
import os
import sys

REPO_ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
V4_DIR = os.path.join(REPO_ROOT, "src", "plutus_v4")
sys.path.insert(0, V4_DIR)

import e1_data as D  # noqa: E402
import plutus  # noqa: E402

PAIRS = ("DXY", "EURUSD", "GBPUSD")
DEFAULT_WEEKS = ("2026-04-20", "2026-07-06", "2026-09-14")


def run_shock(weeks=DEFAULT_WEEKS) -> int:
    failures = 0
    total = 0
    for mon in weeks:
        b0 = D.boundary_ms(mon)
        # 1. Clean pass
        D.clear_cache()
        plutus._MEMO.clear()
        clean = {}
        for pair in PAIRS:
            _, _, _, src = plutus.run(pair, mon, daily=False)
            clean[pair] = hashlib.sha256(src.encode("utf-8")).hexdigest()

        # 2. Mutate ALL bars closing strictly AFTER Monday London open by +500p in D._cache
        D.clear_cache()
        for pair in PAIRS:
            delta = 500.0 * D.PIP[pair]
            for tf in ("15", "30", "60", "240"):
                tfms = D.TFMS[tf]
                raw = copy.deepcopy(D.bars(pair, tf))
                shocked_count = 0
                for b in raw:
                    if b["time"] + tfms > b0:
                        b["open"] += delta
                        b["high"] += delta
                        b["low"] += delta
                        b["close"] += delta
                        shocked_count += 1
                assert shocked_count > 0, f"No future bars shocked for {pair} {tf} {mon}"
                D._cache[(pair, tf)] = raw

        plutus._MEMO.clear()
        for pair in PAIRS:
            total += 1
            _, _, _, src_s = plutus.run(pair, mon, daily=False)
            h_s = hashlib.sha256(src_s.encode("utf-8")).hexdigest()
            if h_s == clean[pair]:
                print(f"[PASS] SHOCK_+500P {mon} {pair:<6} 0-byte diff (sha={h_s[:12]})")
            else:
                failures += 1
                print(f"[FAIL] SHOCK_+500P {mon} {pair:<6} LEAK DETECTED! clean={clean[pair][:12]} shocked={h_s[:12]}")

    print(f"SHOCK_SUMMARY passed={total - failures}/{total} failures={failures}")
    return 1 if failures else 0


if __name__ == "__main__":
    wks = tuple(sys.argv[1:]) if len(sys.argv) > 1 else DEFAULT_WEEKS
    raise SystemExit(run_shock(wks))
