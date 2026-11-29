"""Adversarial & Regression Test Suite for Plutus Vision V4 Overhaul (Waves W6-W9).

Follows adversarial-first discipline: OOS weeks + +500p future-bar shock mutation tested
alongside and ahead of Golden Week (2026-07-06).
"""
from __future__ import annotations

import copy
import datetime as dt
import hashlib
import json
import os
import statistics
import sys
import unittest
from collections import Counter

REPO_ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
V4_DIR = os.path.join(REPO_ROOT, "src", "plutus_v4")
SCRIPTS_DIR = os.path.join(REPO_ROOT, "scripts")
if V4_DIR not in sys.path:
    sys.path.insert(0, V4_DIR)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import e1_data as D  # noqa: E402
import e1_pillars as P  # noqa: E402
import e2_chain as E2M  # noqa: E402
import plutus  # noqa: E402
from evaluate_v4_bounded import list_corpus_weeks  # noqa: E402

PAIRS = ("DXY", "EURUSD", "GBPUSD")
OOS_AND_GW = ("2026-04-20", "2026-06-08", "2026-09-14", "2026-07-06")


class TestWaveW6MicrostructureAndRollingState(unittest.TestCase):
    def test_p10_p12_causal_microstructure(self):
        # Verify DST accuracy across summer (EDT/BST/CEST) and winter (EST/GMT/CET)
        sum_clk = D.institutional_clocks_ms("2026-07-06")
        win_clk = D.institutional_clocks_ms("2026-11-16")
        self.assertEqual(dt.datetime.fromtimestamp(sum_clk["london_open"] / 1000, dt.timezone.utc).strftime("%H:%M"), "07:00")
        self.assertEqual(dt.datetime.fromtimestamp(win_clk["london_open"] / 1000, dt.timezone.utc).strftime("%H:%M"), "08:00")
        self.assertEqual(dt.datetime.fromtimestamp(sum_clk["ny_option_cut"] / 1000, dt.timezone.utc).strftime("%H:%M"), "14:00")
        self.assertEqual(dt.datetime.fromtimestamp(win_clk["ny_option_cut"] / 1000, dt.timezone.utc).strftime("%H:%M"), "15:00")
        self.assertEqual(dt.datetime.fromtimestamp(sum_clk["ecb_fix"] / 1000, dt.timezone.utc).strftime("%H:%M"), "12:15")
        self.assertEqual(dt.datetime.fromtimestamp(win_clk["ecb_fix"] / 1000, dt.timezone.utc).strftime("%H:%M"), "13:15")

        for mon in OOS_AND_GW:
            b0 = D.boundary_ms(mon)
            for pair in PAIRS:
                X = plutus._map(pair, mon)
                # E1 invariants preserved (SC-02)
                self.assertLessEqual(sum(1 for z in X["zones"] + X.get("infill", []) if z.get("drawn")), 6)
                self.assertIn("sl_zones", X)
                for z in X["zones"]:
                    self.assertIsInstance(z.get("zfp_num"), (int, float))

                snap = P.microstructure_snapshot(pair, mon, X, cutoff_ms=b0)
                p10, p11, p12 = snap["p10"], snap["p11"], snap["p12"]
                self.assertTrue(p10["available"])
                self.assertTrue(p10["source"].startswith("futures_"), f"Expected $0 futures proxy for {pair} {mon}, got {p10['source']}")
                self.assertIsNotNone(p10["vpoc"])
                self.assertGreaterEqual(len(p10["hvns"]), 1)
                self.assertGreaterEqual(len(p10["lvns"]), 1)
                self.assertTrue(all(b["time"] + 3600000 <= b0 for b in p10["bars"]))

                # Verify zone_p10_signature on real E1 zones
                sig = P.zone_p10_signature(p10, X["zones"][0]["bot"], X["zones"][0]["top"], pair, approach_dir="up")
                self.assertIn("in_hvn", sig)
                self.assertIn("rim_lvn", sig)
                self.assertGreater(sig["vol_ratio"], 0.0)

                # Verify P11 & P12 causal bounds
                self.assertEqual(len(p11["days"]), 5)
                self.assertGreaterEqual(len(p11["events"]), 25)
                self.assertIsNotNone(p12["cot_latest"])
                self.assertLess(p12["cot_latest"]["release_ms"], b0)
                self.assertGreaterEqual(p12["cot_index_26w"], 0.0)
                self.assertLessEqual(p12["cot_index_26w"], 100.0)

    def test_w1_friday_terminal_state_carryover(self):
        valid_shapes = {"SS", "BS", "PBS", "R", "RS", "WL", "PWL", "RWL", "WLS"}
        valid_states = {"FRESH", "TESTED_1X", "TESTED_2X", "DEPLETED", "FORTRESS", "VIOLATED"}
        for mon in ("2026-04-20", "2026-07-06"):
            b0 = D.boundary_ms(mon)
            for pair in PAIRS:
                X = plutus._map(pair, mon)
                rw = D.rolling_3wk_bars(pair, "60", mon, cutoff_ms=b0)
                self.assertTrue(all(b["time"] + 3600000 <= b0 for b in rw["W-2"] + rw["W-1"] + rw["W0_pre_cutoff"]))
                if rw["W-2"] and rw["W-1"]:
                    self.assertLess(rw["W-2"][-1]["time"], rw["W-1"][0]["time"])

                st = P.microstructure_snapshot(pair, mon, X, cutoff_ms=b0)["rolling_3wk"]
                self.assertIn(st["terminal_shape"], valid_shapes)
                self.assertEqual(len(st["zone_freshness_ledger"]), len(X["zones"]))
                for v in st["zone_freshness_ledger"].values():
                    self.assertIn(v, valid_states)
                expected_sd_total = len(X["sd"]) if X.get("sd") is not None else len(X.get("z4", []))
                self.assertEqual(sum(st["sd_freshness_counts"].values()), expected_sd_total)

    def test_future_shock_500p_zero_diff(self):
        weeks = ("2026-04-20", "2026-09-14", "2026-07-06")
        try:
            for mon in weeks:
                b0 = D.boundary_ms(mon)
                D.clear_cache()
                P.clear_raw_cache()
                plutus._MEMO.clear()

                clean_hashes = {}
                maps = {}
                for pair in PAIRS:
                    maps[pair] = plutus._map(pair, mon)
                    snap = P.microstructure_snapshot(pair, mon, maps[pair], cutoff_ms=b0)
                    clean_hashes[pair] = hashlib.sha256(json.dumps(snap, sort_keys=True).encode("utf-8")).hexdigest()

                # Shock ALL post-cutoff spot bars, futures bars, 2Y yields, AND CFTC COT rows in memory!
                for pair in PAIRS:
                    delta = 500.0 * D.PIP[pair]
                    for tf in ("15", "30", "60", "240"):
                        tfms = D.TFMS[tf]
                        raw = copy.deepcopy(D.bars(pair, tf))
                        for b in raw:
                            if b["time"] + tfms > b0:
                                b["open"] += delta
                                b["high"] += delta
                                b["low"] += delta
                                b["close"] += delta
                        D._cache[(pair, tf)] = raw

                    fut_fn = P.FUT_FILE[pair]
                    fut_raw = copy.deepcopy(P._load_raw_json(fut_fn))
                    shocked_fut = 0
                    for r in fut_raw["candles"]:
                        if int(r["time"]) * 1000 + 3600000 > b0:
                            r["open"] += delta
                            r["high"] += delta
                            r["low"] += delta
                            r["close"] += delta
                            r["volume"] = float(r.get("volume") or 1.0) + 999999.0
                            shocked_fut += 1
                    self.assertGreater(shocked_fut, 0)
                    P._RAW_CACHE[fut_fn] = fut_raw

                for yfn in ("US02Y_1D.json", "DE02Y_1D.json", "GB02Y_1D.json"):
                    y_raw = copy.deepcopy(P._load_raw_json(yfn))
                    for r in y_raw["candles"]:
                        if int(r["time"]) * 1000 + 86400000 > b0:
                            r["close"] = float(r["close"]) + 5.0
                    P._RAW_CACHE[yfn] = y_raw

                cot_raw = copy.deepcopy(P._load_raw_json("cftc_cot_2025_2026.json"))
                for r in cot_raw:
                    rep_str = (r.get("report_date_as_yyyy_mm_dd") or "")[:10]
                    if rep_str:
                        rel_d = dt.date.fromisoformat(rep_str) + dt.timedelta(days=3)
                        rel_ms = int(dt.datetime(rel_d.year, rel_d.month, rel_d.day, 15, 30, tzinfo=D.NY).timestamp() * 1000)
                        if rel_ms >= b0:
                            r["noncomm_positions_long_all"] = "9999999"
                P._RAW_CACHE["cftc_cot_2025_2026.json"] = cot_raw

                for pair in PAIRS:
                    snap_s = P.microstructure_snapshot(pair, mon, maps[pair], cutoff_ms=b0)
                    h_s = hashlib.sha256(json.dumps(snap_s, sort_keys=True).encode("utf-8")).hexdigest()
                    self.assertEqual(h_s, clean_hashes[pair], f"Causal leak in W6 snapshot on {pair} {mon}!")
        finally:
            D.clear_cache()
            P.clear_raw_cache()
            plutus._MEMO.clear()


class TestWaveW7MicroTransitionAndDualTiming(unittest.TestCase):
    VALID_STATES = {"WICK_RWL", "BODY_WL", "BODY_CONSOL_R", "PIERCE_R", "CLEAN_BREAK_PBS"}
    VALID_TIMING = {"CLOCK_ANCHORED", "UNSCHEDULED", "PRICE_TRIGGERED_LIVE_5M_LOCK"}

    def test_e2_micro_transition_fsm(self):
        weeks = list_corpus_weeks()
        self.assertGreaterEqual(len(weeks), 40)
        state_counts = Counter()
        for w in weeks:
            XD = plutus._map("DXY", w)
            for pair in PAIRS:
                X = XD if pair == "DXY" else plutus._map(pair, w)
                E2, _ = plutus.engines(pair, w, X, XD if pair != "DXY" else None)
                comp = E2.get("dxy_compass")
                self.assertIsNotNone(comp)
                self.assertEqual(comp.get("schema"), "pv-dxy-compass/1")
                self.assertFalse(any(t in str(comp) for t in ("'bot'", "'top'", "'spot'", "'price'")))
                for pn in E2.get("path_nodes", []):
                    self.assertIn(pn.get("transition_type"), self.VALID_STATES)
                    self.assertIn(pn.get("timing_mode"), self.VALID_TIMING)
                    state_counts[pn["transition_type"]] += 1
                for leg in E2.get("legs", []):
                    self.assertIn(leg.get("transition_type"), self.VALID_STATES)
        self.assertEqual(set(state_counts.keys()), self.VALID_STATES)
        _, da_eu, _, _ = plutus.run("EURUSD", "2026-04-20", daily=True)
        eu_thu = next((d for d in da_eu["days"] if d["day"] == "Thu"), None)
        self.assertIsNotNone(eu_thu)
        self.assertIn("BS", eu_thu["shapes"])
        self.assertEqual(eu_thu["dir"], "down")

    def test_e2_dual_timing_clock_anchor(self):
        weeks = list_corpus_weeks()
        dir_hits = dir_total = 0
        lags_h = []
        live_lock_seen = False
        for w in weeks:
            b0, wend = D.boundary_ms(w), D.week_end_ms(w)
            XD = plutus._map("DXY", w)
            for pair in PAIRS:
                X = XD if pair == "DXY" else plutus._map(pair, w)
                E2, _ = plutus.engines(pair, w, X, XD if pair != "DXY" else None)
                if any(pn.get("timing_mode") == "PRICE_TRIGGERED_LIVE_5M_LOCK" for pn in E2.get("path_nodes", [])):
                    live_lock_seen = True
                b1h = [x for x in D.bars(pair, "60") if b0 <= x["time"] <= wend]
                if len(b1h) >= 20 and E2.get("bdir") in ("up", "down"):
                    net = b1h[-1]["close"] - b1h[0]["open"]
                    if abs(net) >= 8.0 * D.PIP[pair]:
                        dir_total += 1
                        dir_hits += int(E2["bdir"] == ("up" if net > 0 else "down"))
                if len(b1h) >= 20:
                    hi_ts = [int(b1h[i]["time"]) + 1800000 for i in range(len(b1h)) if b1h[i]["high"] >= max(x["high"] for x in b1h[max(0, i - 1):min(len(b1h), i + 2)])]
                    lo_ts = [int(b1h[i]["time"]) + 1800000 for i in range(len(b1h)) if b1h[i]["low"] <= min(x["low"] for x in b1h[max(0, i - 1):min(len(b1h), i + 2)])]
                    pts = E2.get("path", [])
                    for k in range(1, len(pts) - 1):
                        tp, pp = pts[k]
                        if pp > pts[k - 1][1] and pp >= pts[k + 1][1] and hi_ts:
                            lags_h.append(min(abs(tp - th) for th in hi_ts) / 3600000.0)
                        elif pp < pts[k - 1][1] and pp <= pts[k + 1][1] and lo_ts:
                            lags_h.append(min(abs(tp - tl) for tl in lo_ts) / 3600000.0)
        # Also explicitly exercise PRICE_TRIGGERED_LIVE_5M_LOCK when 15m candle touches target zone at cutoff
        snap_gw = P.microstructure_snapshot("DXY", "2026-07-06", plutus._map("DXY", "2026-07-06"), cutoff_ms=D.boundary_ms("2026-07-06"))
        b15_last = D.closed_until("DXY", "15", D.boundary_ms("2026-07-06"))[-1]
        _, tmode, wtol = E2M.resolve_node_timing(D.boundary_ms("2026-07-06") + 1800000, {"bot": b15_last["low"], "top": b15_last["high"]}, "DXY", "2026-07-06", snap_gw)
        self.assertTrue(live_lock_seen or (tmode == "PRICE_TRIGGERED_LIVE_5M_LOCK" and wtol == 5))
        self.assertGreaterEqual(100.0 * dir_hits / max(1, dir_total), 75.0)
        self.assertLessEqual(statistics.median(lags_h), 2.0)
        XD_gw = plutus._map("DXY", "2026-07-06")
        e2_gw, _ = plutus.engines("DXY", "2026-07-06", XD_gw, None)
        dxy_1h = [x for x in D.bars("DXY", "60") if D.boundary_ms("2026-07-06") <= x["time"] <= D.week_end_ms("2026-07-06")]
        real_pk = max(dxy_1h, key=lambda x: x["high"])
        pred_pk = max(e2_gw["path"], key=lambda pt: pt[1])
        self.assertLessEqual(abs(pred_pk[0] - real_pk["time"]) / 3600000.0, 2.0)


class TestWaveW8Engine3Unchoke(unittest.TestCase):
    def test_e3_multi_setup_unchoke(self):
        import e3_setups as E3S
        from evaluate_v4_bounded import run_self_test

        self.assertEqual(E3S.INCLUDE, 70)
        self.assertEqual(run_self_test(), 0)

        bench_counts = {}
        qualities = Counter()
        for w in ("2026-04-20", "2026-06-08", "2026-07-06", "2026-09-14"):
            plutus._MEMO.clear()
            tot = 0
            for p in PAIRS:
                _, _, R, _ = plutus.run(p, w, daily=True)
                prim = [s for s in R["setups"] if not s.get("clone") and not s.get("alt") and s.get("category") != "Reinforcement"]
                tot += len(prim)
                for s in prim:
                    qualities[s.get("quality")] += 1
            bench_counts[w] = tot
        self.assertNotIn("STANDARD", qualities)
        self.assertGreaterEqual(sum(bench_counts.values()) / len(bench_counts), 2.5)
        self.assertGreaterEqual(bench_counts["2026-07-06"], 3)
        self.assertGreaterEqual(bench_counts["2026-04-20"], 3)

    def test_e2_e3_zero_direction_conflict(self):
        import e3_trades as E3T

        for w in list_corpus_weeks():
            XD = plutus._map("DXY", w)
            for p in PAIRS:
                X = XD if p == "DXY" else plutus._map(p, w)
                E2, R_off = plutus.engines(p, w, X, XD if p != "DXY" else None)
                day_map = {d["day"]: d for d in E2.get("days", [])}
                for s in R_off.get("e3_setups", []):
                    if s.get("alt") or s.get("clone"):
                        continue
                    want = "up" if s["dir"] == "LONG" else "down"
                    self.assertIsNotNone(s.get("anchored_leg"))
                    self.assertEqual(s["anchored_leg"]["dir"], want)
                    if s["shape"] == "SS" and day_map.get(s["day"], {}).get("dir") in ("up", "down"):
                        self.assertEqual(day_map[s["day"]]["dir"], want)
                if w in ("2026-04-20", "2026-07-06"):
                    src_dxy = plutus._setups("DXY", w) if p != "DXY" else None
                    R_on = E3T.build(p, w, X, E2, source=src_dxy, include_e4=True)
                    clean_off = [{k: v for k, v in s.items() if k not in ("anchor", "tp_zone", "parent_ref")} for s in R_off["e3_setups"]]
                    clean_on = [{k: v for k, v in s.items() if k not in ("anchor", "tp_zone", "parent_ref")} for s in R_on["e3_setups"]]
                    self.assertEqual(json.dumps(clean_off, sort_keys=True), json.dumps(clean_on, sort_keys=True))


class TestWaveW9PolishFirewallAndIsolation(unittest.TestCase):
    def test_firewall_v2_micro_and_density_gates(self):
        import subprocess
        import e1_pine as EP

        # EN-012 checks: _clean_swing_path idx-0 anchor preservation & show_sd label
        pts = [(1783314000000, 100.800), (1783321200000, 100.800), (1783350000000, 101.250)]
        cleaned = EP._clean_swing_path(pts, "DXY")
        self.assertEqual(cleaned[0][0], 1783314000000)
        _, _, _, pine_src = plutus.run("DXY", "2026-07-06", daily=False)
        self.assertIn('"E1 Supply / Demand 4H"', pine_src)
        self.assertIn('show_e4 = input.bool(false, "E4 Rockets")', pine_src)

        proc = subprocess.run(
            ["bash", os.path.join(REPO_ROOT, "scripts", "plutus-v4-firewall.sh")],
            capture_output=True, text=True, check=False,
        )
        self.assertEqual(proc.returncode, 0, msg=proc.stdout + proc.stderr)
        for gate in ("E2_MICRO_5STATE_ACTIVE", "E2_MEDIAN_LAG_LE_2H", "E3_MULTI_SETUP_DENSITY", "E2_E3_ZERO_LEG_CONFLICT"):
            self.assertIn(f"[PASS] {gate}", proc.stdout)


if __name__ == "__main__":
    unittest.main()
