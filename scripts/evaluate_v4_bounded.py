#!/usr/bin/env python3
"""Strict Window-Bounded Plutus Vision V4 Evaluator (Replaces Banned tplist.py).

Rules enforced mechanically:
  1. Entry fill ONLY on 15m bars strictly inside [max(valid_from, day_anchor), valid_to]
     (NEVER post-expiry; a move hitting entry or TP after valid_to is EXPIRED, never TP).
  2. Conservative worst-case intrabar ordering:
     - If entry bar also touches SL, SL wins immediately (no free entry straddle).
     - If any bar after fill touches BOTH SL and TP, SL wins (conservative).
  3. Open trades still alive at Friday NY close (week_end_ms) are marked EOW_CLOSE at Friday close R.
  4. Strict separation:
     - Golden Week (2026-07-06) vs Outside Weeks (all other corpus weeks).
     - Engine 3 Primary (category != 'Reinforcement') vs Engine 4 Rockets (category == 'Reinforcement').
  5. Tracks near-miss stop-outs: SL trades where price subsequently reached original TP within 12h
     (48x 15m bars) without exceeding SL by more than 10 pips (tight stop-hunt diagnostic).
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import sys
from collections import Counter

REPO_ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
V4_DIR = os.path.join(REPO_ROOT, "src", "plutus_v4")
sys.path.insert(0, V4_DIR)

import e1_data as D  # noqa: E402
import plutus  # noqa: E402

GOLDEN_WEEK = "2026-07-06"
PAIRS = ("DXY", "EURUSD", "GBPUSD")


def score_trade_bounded(setup: dict, bars_15m: list[dict], pair: str, week_end_ms: int) -> dict:
    """Strictly evaluate a single setup on 15m bars with zero post-expiry laundering."""
    lng = setup["dir"] == "LONG"
    entry = float(setup["entry"])
    sl = float(setup["sl"])
    tp = float(setup["tp"])
    risk = abs(entry - sl)
    if risk <= 1e-12:
        return {"outcome": "INVALID", "r": 0.0, "near_miss": False}

    t_from = max(int(setup.get("valid_from") or 0), int(setup.get("day_anchor") or 0))
    t_to = int(setup.get("valid_to") or week_end_ms)
    t_eow = int(week_end_ms)
    pip = D.PIP[pair]

    is_stop = setup.get("role") == "transition" or setup.get("category") == "Reinforcement"
    fill_idx = None
    for idx, b in enumerate(bars_15m):
        bt = int(b["time"])
        if bt < t_from:
            continue
        if bt > t_to:
            break
        # Strictly require price to ACTUALLY trade through entry (never phantom-fill a limit order whose open is already past SL, or a stop order below entry!)
        if idx == 0 or bars_15m[idx - 1]["time"] < t_from:
            if not is_stop and ((lng and b["open"] < entry) or (not lng and b["open"] > entry)):
                # Limit order placed on wrong side of market at activation -> invalid/unfillable at open
                return {"outcome": "EXPIRED", "r": 0.0, "near_miss": False}
            if is_stop and ((lng and b["open"] > entry) or (not lng and b["open"] < entry)):
                return {"outcome": "EXPIRED", "r": 0.0, "near_miss": False}
        hit_entry = b["low"] <= entry <= b["high"]
        if hit_entry:
            fill_idx = idx
            break

    if fill_idx is None:
        return {"outcome": "EXPIRED", "r": 0.0, "near_miss": False}

    # Resolve strictly from fill_idx forward, stopping at Friday close (week_end_ms)
    last_close = entry
    for idx in range(fill_idx, len(bars_15m)):
        b = bars_15m[idx]
        bt = int(b["time"])
        if bt > t_eow:
            break
        last_close = float(b["close"])
        hit_sl = (b["low"] <= sl) if lng else (b["high"] >= sl)
        hit_tp = (b["high"] >= tp) if lng else (b["low"] <= tp)
        # Conservative ordering: SL wins on entry bar or simultaneous SL+TP touch
        if hit_sl:
            # Near-miss diagnostic: within next 12h (48 15m bars), did price reverse to TP
            # while never going more than 10p past SL?
            near_miss = False
            max_overshoot = 0.0
            for nb in bars_15m[idx : min(len(bars_15m), idx + 48)]:
                if int(nb["time"]) > t_eow:
                    break
                ov = ((sl - nb["low"]) if lng else (nb["high"] - sl)) / pip
                if ov > max_overshoot:
                    max_overshoot = ov
                if ((nb["high"] >= tp) if lng else (nb["low"] <= tp)) and max_overshoot <= 10.0:
                    near_miss = True
                    break
            return {"outcome": "SL", "r": -1.0, "near_miss": near_miss, "fill_ms": int(bars_15m[fill_idx]["time"])}
        if hit_tp and idx > fill_idx:
            rrr = abs(tp - entry) / risk
            return {"outcome": "TP", "r": round(rrr, 4), "near_miss": False, "fill_ms": int(bars_15m[fill_idx]["time"])}
        if hit_tp and idx == fill_idx:
            # Entry bar hit TP without touching SL
            rrr = abs(tp - entry) / risk
            return {"outcome": "TP", "r": round(rrr, 4), "near_miss": False, "fill_ms": int(bars_15m[fill_idx]["time"])}

    # EOW mark-to-market at Friday close
    eow_r = ((last_close - entry) if lng else (entry - last_close)) / risk
    return {"outcome": "EOW", "r": round(eow_r, 4), "near_miss": False, "fill_ms": int(bars_15m[fill_idx]["time"])}


def run_self_test() -> int:
    """Negative + positive mechanical self-test proving zero post-expiry laundering."""
    # Setup expires at t=1000; bar at t=1000+900_000 (15m later) hits entry & TP -> MUST be EXPIRED!
    setup = {
        "dir": "LONG",
        "entry": 1.1000,
        "sl": 1.0990,
        "tp": 1.1040,
        "valid_from": 1000,
        "valid_to": 1900,
    }
    bars_post_expiry = [
        {"time": 1000, "open": 1.1020, "high": 1.1025, "low": 1.1015, "close": 1.1020},
        {"time": 2800, "open": 1.1005, "high": 1.1050, "low": 1.0998, "close": 1.1045},  # > valid_to!
    ]
    res1 = score_trade_bounded(setup, bars_post_expiry, "EURUSD", week_end_ms=10_000)
    assert res1["outcome"] == "EXPIRED", f"Post-expiry leak! Got {res1}"

    # Simultaneous SL+TP on same bar -> conservative SL wins!
    bars_ambig = [
        {"time": 1000, "open": 1.1002, "high": 1.1045, "low": 1.0985, "close": 1.1040},
    ]
    res2 = score_trade_bounded(setup, bars_ambig, "EURUSD", week_end_ms=10_000)
    assert res2["outcome"] == "SL" and res2["r"] == -1.0, f"Straddle leak! Got {res2}"

    # Clean fill at t=1000, clean TP at t=1900 -> TP +4.0R
    bars_clean = [
        {"time": 1000, "open": 1.1005, "high": 1.1010, "low": 1.0999, "close": 1.1008},
        {"time": 1900, "open": 1.1008, "high": 1.1042, "low": 1.1005, "close": 1.1040},
    ]
    res3 = score_trade_bounded(setup, bars_clean, "EURUSD", week_end_ms=10_000)
    assert res3["outcome"] == "TP" and abs(res3["r"] - 4.0) < 1e-3, f"Clean TP failed! Got {res3}"
    print("[SELF-TEST PASS] Post-expiry=EXPIRED, Same-bar-straddle=SL, Clean-TP=+4.0R")
    return 0


def summarize(records: list[dict]) -> dict:
    filled = [r for r in records if r["outcome"] in ("TP", "SL", "EOW")]
    tp = [r for r in filled if r["outcome"] == "TP"]
    sl = [r for r in filled if r["outcome"] == "SL"]
    eow = [r for r in filled if r["outcome"] == "EOW"]
    nm = [r for r in sl if r.get("near_miss")]
    net_r = sum(r["r"] for r in filled)
    wr = (100.0 * len(tp) / len(filled)) if filled else 0.0
    avg_win_r = (sum(r["r"] for r in tp) / len(tp)) if tp else 0.0
    nm_pct = (100.0 * len(nm) / len(sl)) if sl else 0.0
    quals = Counter(r.get("quality", "NONE") for r in records)
    return {
        "total_orders": len(records),
        "filled": len(filled),
        "expired": len(records) - len(filled),
        "tp": len(tp),
        "sl": len(sl),
        "eow": len(eow),
        "wr_pct": round(wr, 2),
        "net_r": round(net_r, 2),
        "avg_win_r": round(avg_win_r, 2),
        "near_miss": len(nm),
        "near_miss_pct": round(nm_pct, 2),
        "qualities": dict(quals),
    }


def list_corpus_weeks(max_weeks: int | None = None) -> list[str]:
    files = sorted(glob.glob(os.path.join(REPO_ROOT, "src", "sidecar", "out", "202*.json")))
    weeks = []
    for f in files:
        mon = os.path.basename(f).replace(".json", "")
        # Ensure we have full week 15m bars through Friday close for all 3 pairs
        w_end = D.week_end_ms(mon)
        ok = True
        for p in PAIRS:
            b15 = D.bars(p, "15")
            if not b15 or b15[-1]["time"] < w_end - 3600_000:
                ok = False
                break
            b60 = D.closed(p, "60", mon)
            if len(b60) < 200:
                ok = False
                break
        if ok:
            weeks.append(mon)
    if max_weeks:
        weeks = weeks[:max_weeks]
    return weeks


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--weekly", action="store_true", help="Evaluate --weekly mode instead of --daily")
    ap.add_argument("--include-e4", action="store_true", help="Also run with E4 rockets enabled")
    ap.add_argument("--weeks", nargs="*", help="Explicit list of monday ISO dates")
    ap.add_argument("--limit", type=int, default=None, help="Limit number of weeks")
    ap.add_argument("--json-out", type=str, default=None)
    args = ap.parse_args()

    if args.self_test:
        return run_self_test()

    weeks = args.weeks if args.weeks else list_corpus_weeks(args.limit)
    daily = not args.weekly
    mode_lbl = "DAILY" if daily else "WEEKLY"
    e3_gw, e3_out, e4_gw, e4_out = [], [], [], []
    errors = []

    import e3_trades as E3

    orig_build = E3.build
    if args.include_e4:
        E3.build = lambda pair, monday, X, E2, source=None, include_e4=True: orig_build(
            pair, monday, X, E2, source=source, include_e4=True
        )

    try:
        for mon in weeks:
            plutus._MEMO.clear()
            w_end = D.week_end_ms(mon)
            for pair in PAIRS:
                try:
                    _, _, R, _ = plutus.run(pair, mon, daily=daily)
                except Exception as exc:
                    errors.append(f"{mon} {pair}: {exc}")
                    continue
                b15 = D.bars(pair, "15")
                # Score E3 parents first so E4 rockets strictly enforce E3C:625 (live ONLY after parent fills and before parent resolves)
                setups_all = [s for s in R.get("setups", []) if not s.get("clone")]
                parent_res = {}
                for s in setups_all:
                    if s.get("category") == "Reinforcement":
                        continue
                    res = score_trade_bounded(s, b15, pair, w_end)
                    parent_res[id(s)] = res
                    if s.get("id"):
                        parent_res[s["id"]] = res
                    rec = {
                        "week": mon, "pair": pair, "id": s.get("id"),
                        "category": s.get("category"), "quality": s.get("quality", "NONE"), **res,
                    }
                    (e3_gw if mon == GOLDEN_WEEK else e3_out).append(rec)
                for s in setups_all:
                    if s.get("category") != "Reinforcement":
                        continue
                    pref = s.get("parent_ref")
                    pres = parent_res.get(id(pref)) or parent_res.get(s.get("parent"))
                    if not pres or pres.get("outcome") not in ("TP", "SL", "EOW") or pres.get("fill_ms") is None:
                        res = {"outcome": "EXPIRED", "r": 0.0, "near_miss": False}
                    else:
                        # Rocket activates strictly AFTER parent fills (bar >= parent fill_ms)
                        s_live = dict(s, valid_from=max(int(s.get("valid_from") or 0), int(pres["fill_ms"]) + 900_000))
                        res = score_trade_bounded(s_live, b15, pair, w_end)
                    rec = {
                        "week": mon, "pair": pair, "id": s.get("id"),
                        "category": s.get("category"), "quality": s.get("quality", "NONE"), **res,
                    }
                    (e4_gw if mon == GOLDEN_WEEK else e4_out).append(rec)
    finally:
        E3.build = orig_build

    report = {
        "mode": mode_lbl,
        "include_e4": bool(args.include_e4),
        "weeks_evaluated": len(weeks),
        "outside_weeks": len([w for w in weeks if w != GOLDEN_WEEK]),
        "errors": errors,
        "e3_outside": summarize(e3_out),
        "e3_golden_week": summarize(e3_gw),
        "e4_outside": summarize(e4_out),
        "e4_golden_week": summarize(e4_gw),
    }

    print("=" * 74)
    print(f" PLUTUS V4 STRICT BOUNDED SCORECARD | mode={mode_lbl} | include_e4={args.include_e4} | weeks={len(weeks)}")
    print("=" * 74)
    for name in ("e3_outside", "e3_golden_week", "e4_outside", "e4_golden_week"):
        s = report[name]
        print(
            f" {name:<16} orders={s['total_orders']:3d} filled={s['filled']:3d} "
            f"TP={s['tp']:2d} SL={s['sl']:2d} EOW={s['eow']:2d} "
            f"WR={s['wr_pct']:5.1f}% NetR={s['net_r']:+6.2f}R AvgWin={s['avg_win_r']:4.2f}R "
            f"NearMiss={s['near_miss']}/{s['sl']}({s['near_miss_pct']:.1f}%) Q={s['qualities']}"
        )
    if errors:
        print(f" ERRORS ({len(errors)}): {errors[:5]}")
    if args.json_out:
        with open(args.json_out, "w") as fh:
            json.dump(report, fh, indent=2)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
