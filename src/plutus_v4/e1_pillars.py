"""e1_pillars.py - Engine 1 & Microstructure Mathematical Primitives (Pillar 1 Pivots, Pillar 3/8 Fed H.10 K-factor,
and Wave W6 $0 Microstructure Expansion P10-P12 + 3-Week Rolling W-2/W-1 -> W0 Terminal State).

Strict Zero-Lookahead Invariant:
  Every calculation for target `monday` / `cutoff_ms` strictly excludes any candle, yield bar, or CFTC report
  whose close/release timestamp is `>= cutoff_ms` (or `> cutoff_ms` for bar close `open_ms + tf_ms <= cutoff_ms`).
"""
from __future__ import annotations

import datetime as dt
import json
import math
import os
import statistics
from pathlib import Path

import e1_data as D

HERE = Path(__file__).resolve().parent
RAW_P10_P12 = HERE.parent / 'sidecar' / 'raw' / 'p10_p12'
PROTOCOLS_OUT = HERE.parent / 'sidecar' / 'out' / 'protocols'

FUT_FILE = {'EURUSD': '6E_60.json', 'GBPUSD': '6B_60.json', 'DXY': 'DX_60.json'}
COT_CODE = {'EURUSD': '099741', 'GBPUSD': '096742', 'DXY': '098662'}

_RAW_CACHE: dict[str, object] = {}
_SNAP_CACHE: dict[tuple, dict] = {}


def clear_raw_cache() -> None:
    _RAW_CACHE.clear()
    _SNAP_CACHE.clear()


def _load_raw_json(filename: str):
    if filename not in _RAW_CACHE:
        p = RAW_P10_P12 / filename
        _RAW_CACHE[filename] = json.loads(p.read_text(encoding='utf-8')) if p.exists() else None
    return _RAW_CACHE[filename]


def pivots(H, L, C):
    """Pillar 1 (P533:967-1059): Classic, Fibonacci, and Camarilla pivot sets with mechanical self-checks."""
    PP = (H + L + C) / 3
    R = H - L
    classic = {
        'PP': PP,
        'R1': 2 * PP - L,
        'S1': 2 * PP - H,
        'R2': PP + R,
        'S2': PP - R,
        'R3': H + 2 * (PP - L),
        'S3': L - 2 * (H - PP),
    }
    fib = {
        'PP': PP,
        'R1': PP + 0.382 * R,
        'S1': PP - 0.382 * R,
        'R2': PP + 0.618 * R,
        'S2': PP - 0.618 * R,
        'R3': PP + R,
        'S3': PP - R,
    }
    cam = {
        'R4': C + R * 1.1 / 2,
        'S4': C - R * 1.1 / 2,
        'R3': C + R * 1.1 / 4,
        'S3': C - R * 1.1 / 4,
        'R2': C + R * 1.1 / 6,
        'S2': C - R * 1.1 / 6,
        'R1': C + R * 1.1 / 12,
        'S1': C - R * 1.1 / 12,
    }
    checks = {
        'formula': abs(classic['R1'] + L - 2 * PP) < 1e-9 and abs(classic['S1'] + H - 2 * PP) < 1e-9,
        'sanity': classic['R2'] > classic['R1'] > PP > classic['S1'] > classic['S2'] > classic['S3'],
        'range': abs((classic['R2'] - classic['S2']) - 2 * R) < 1e-9,
        'fib_symmetry': abs((fib['R1'] - PP) - (PP - fib['S1'])) < 1e-9,
    }
    return {'classic': classic, 'fib': fib, 'camarilla': cam, 'checks': checks}


def k_factor(rates):
    """Pillar 3 / 8 (P533:928-952): DXY basket K-factor from live Fed H.10 component rates."""
    return (
        50.14348112
        * rates['USDJPY'] ** 0.136
        * rates['GBPUSD'] ** -0.119
        * rates['USDCAD'] ** 0.091
        * rates['USDSEK'] ** 0.042
        * rates['USDCHF'] ** 0.036
    )


def _bar_delta(o: float, h: float, l: float, c: float, vol: float) -> float:
    """Deterministic intrabar signed volume delta from OHLC + real volume (CLV + body impulse blend)."""
    if vol <= 0:
        return 0.0
    rng = max(h - l, 1e-12)
    clv = ((c - l) - (h - c)) / rng
    body_frac = (c - o) / rng
    signed_frac = max(-1.0, min(1.0, 0.65 * clv + 0.35 * body_frac))
    return float(vol) * signed_frac


def _p10_causal_bars(pair: str, cut: int, spot_bars: list[dict]) -> tuple[str, float, list[dict]]:
    raw_fut = _load_raw_json(FUT_FILE[pair])
    fut_closed = []
    if raw_fut and isinstance(raw_fut.get('candles'), list):
        for r in raw_fut['candles']:
            t_ms = int(r['time']) * 1000
            vol = float(r.get('volume') or 0.0)
            if t_ms + 3600000 <= cut and vol > 0:
                fut_closed.append({
                    'time': t_ms, 'open': float(r['open']), 'high': float(r['high']),
                    'low': float(r['low']), 'close': float(r['close']), 'volume': vol,
                })
    fut_window = fut_closed[-240:]
    spot_by_t = {b['time']: b for b in spot_bars}
    overlaps = [spot_by_t[f['time']]['close'] - f['close'] for f in fut_window[-48:] if f['time'] in spot_by_t]
    if len(fut_window) >= 24 and len(overlaps) >= 6:
        basis = float(statistics.median(overlaps[-24:]))
        src = f"futures_{FUT_FILE[pair].split('_')[0]}_basis_adjusted"
        adj = [
            {
                'time': f['time'], 'open': f['open'] + basis, 'high': f['high'] + basis,
                'low': f['low'] + basis, 'close': f['close'] + basis, 'volume': f['volume'],
                'delta': _bar_delta(f['open'], f['high'], f['low'], f['close'], f['volume']),
            }
            for f in fut_window
        ]
        return src, basis, adj
    adj = [
        {
            'time': b['time'], 'open': float(b['open']), 'high': float(b['high']),
            'low': float(b['low']), 'close': float(b['close']), 'volume': float(b.get('volume') or 1.0),
            'delta': _bar_delta(float(b['open']), float(b['high']), float(b['low']), float(b['close']), float(b.get('volume') or 1.0)),
        }
        for b in spot_bars
    ]
    return 'spot_tv_volume_fallback', 0.0, adj


def _p10_bin_profile(adj_bars: list[dict], bin_w: float) -> tuple[float, float, list[dict], list[dict], dict[float, float]]:
    bins: dict[int, float] = {}
    for b in adj_bars:
        v = b['volume']
        lo_idx, hi_idx = int(math.floor(b['low'] / bin_w)), int(math.floor(b['high'] / bin_w))
        w_rng = (0.5 * v) / max(1, hi_idx - lo_idx + 1)
        for idx in range(lo_idx, hi_idx + 1):
            bins[idx] = bins.get(idx, 0.0) + w_rng
        blo, bhi = int(math.floor(min(b['open'], b['close']) / bin_w)), int(math.floor(max(b['open'], b['close']) / bin_w))
        w_bod = (0.5 * v) / max(1, bhi - blo + 1)
        for idx in range(blo, bhi + 1):
            bins[idx] = bins.get(idx, 0.0) + w_bod

    sorted_idx = sorted(bins.keys())
    vols = [bins[i] for i in sorted_idx]
    vpoc = round((max(sorted_idx, key=lambda i: bins[i]) + 0.5) * bin_w, 6)
    sv = sorted(vols)
    p70 = sv[int(0.70 * (len(sv) - 1))] if sv else 0.0
    p35 = sv[int(0.35 * (len(sv) - 1))] if sv else 0.0
    hvns, lvns = [], []
    for pos, idx in enumerate(sorted_idx):
        v = bins[idx]
        lv = bins[sorted_idx[pos - 1]] if pos > 0 else 0.0
        rv = bins[sorted_idx[pos + 1]] if pos + 1 < len(sorted_idx) else 0.0
        pm = round((idx + 0.5) * bin_w, 6)
        if v >= p70 and v >= lv and v >= rv:
            hvns.append({'price': pm, 'volume': round(v, 2)})
        elif 0 < pos < len(sorted_idx) - 1 and v <= p35 and v < lv and v < rv:
            lvns.append({'price': pm, 'volume': round(v, 2)})
    mean_v = round(sum(vols) / max(1, len(vols)), 2)
    bin_map = {round((i + 0.5) * bin_w, 6): round(bins[i], 2) for i in sorted_idx}
    return vpoc, mean_v, sorted(hvns, key=lambda x: -x['volume'])[:16], sorted(lvns, key=lambda x: x['volume'])[:16], bin_map


def p10_volume_profile_cvd(pair: str, monday: str, cutoff_ms: int | None = None) -> dict:
    """Pillar P10 ($0 CME 6E/6B / ICE DX futures basis-adjusted to spot, fallback to TV spot tick volume):
    Computes rolling 2-week (W-2 + W-1) Volume Profile (VPOC, HVN shelves, LVN sweep vacuums) and signed CVD.
    Strictly causal: every futures and spot bar satisfies `bar_close_ms <= cutoff_ms`."""
    cut = D.boundary_ms(monday) if cutoff_ms is None else int(cutoff_ms)
    bin_w = 2.0 * D.PIP[pair]
    spot_bars = D.closed_until(pair, '60', cut)[-240:]
    if not spot_bars:
        return {'available': False, 'source': 'empty', 'basis': 0.0, 'vpoc': None, 'hvns': [], 'lvns': [], 'cvd_24h': 0.0, 'cvd_w1': 0.0, 'cvd_z': 0.0, 'bars': []}
    src_kind, basis, adj_bars = _p10_causal_bars(pair, cut, spot_bars)
    vpoc, mean_v, hvns, lvns, bin_map = _p10_bin_profile(adj_bars, bin_w)
    deltas = [b['delta'] for b in adj_bars]
    cvd_24h, cvd_w1 = sum(deltas[-24:]), sum(deltas[-120:])
    chunks = [sum(deltas[max(0, k - 24):k]) for k in range(24, len(deltas) + 1, 12)]
    std_chunk = statistics.pstdev(chunks) if len(chunks) >= 2 else (abs(cvd_24h) or 1.0)
    cvd_z = round(cvd_24h / max(std_chunk, 1e-9), 3)
    return {
        'available': True, 'source': src_kind, 'basis': round(basis, 6), 'bin_width': bin_w,
        'vpoc': vpoc, 'mean_bin_vol': mean_v, 'hvns': hvns, 'lvns': lvns, 'bins': bin_map,
        'cvd_24h': round(cvd_24h, 2), 'cvd_w1': round(cvd_w1, 2), 'cvd_z': cvd_z,
        'cvd_dir': 'up' if cvd_z >= 0.45 else ('down' if cvd_z <= -0.45 else 'balanced'),
        'bars': adj_bars[-120:],
    }


def zone_p10_signature(p10: dict, bot: float, top: float, pair: str, approach_dir: str = 'up') -> dict:
    """Inspect a candidate zone `[bot, top]` against P10 Volume Profile & CVD to drive Pillar B's 5-State FSM:
      - `in_hvn`: High Volume Node inside `[bot, top]` (absorption -> BODY_CONSOL_R)
      - `rim_lvn`: Low Volume Node vacuum on the approached rim (sweep vacuum -> PIERCE_R or CLEAN_BREAK_PBS)
      - `counter_delta_absorption`: prior touches inside/near `[bot, top]` showed delta rejecting `approach_dir` (-> WICK_RWL)
      - `breakout_cvd_aligned`: strong directional CVD pushing WITH `approach_dir` (-> CLEAN_BREAK_PBS)"""
    pip = D.PIP[pair]
    if not p10 or not p10.get('available'):
        return {'in_hvn': False, 'rim_lvn': False, 'counter_delta_absorption': False, 'breakout_cvd_aligned': False, 'vol_ratio': 1.0}
    pad = 3.0 * pip
    rim = bot if approach_dir == 'up' else top
    in_hvn = any(bot - 1.5 * pip <= h['price'] <= top + 1.5 * pip for h in p10.get('hvns', []))
    rim_lvn = any(abs(l['price'] - rim) <= 4.0 * pip for l in p10.get('lvns', []))
    bins = p10.get('bins', {})
    in_vols = [v for p, v in bins.items() if bot - pip <= float(p) <= top + pip]
    mean_v = max(float(p10.get('mean_bin_vol') or 1.0), 1e-9)
    vol_ratio = round((sum(in_vols) / len(in_vols)) / mean_v, 3) if in_vols else 1.0

    # Check bar-level counter-delta absorption on recent touches of `[bot - pad, top + pad]`
    touches = [b for b in p10.get('bars', [])[-72:] if b['low'] <= top + pad and b['high'] >= bot - pad]
    if touches:
        if approach_dir == 'up':
            counter_abs = sum(1 for b in touches if b['delta'] < 0 and b['close'] <= top) >= max(1, len(touches) // 2)
        else:
            counter_abs = sum(1 for b in touches if b['delta'] > 0 and b['close'] >= bot) >= max(1, len(touches) // 2)
    else:
        counter_abs = (p10.get('cvd_dir') == ('down' if approach_dir == 'up' else 'up'))

    cvd_z = float(p10.get('cvd_z') or 0.0)
    brk_cvd = (cvd_z >= 0.55) if approach_dir == 'up' else (cvd_z <= -0.55)
    return {
        'in_hvn': in_hvn or vol_ratio >= 1.25,
        'rim_lvn': rim_lvn or vol_ratio <= 0.65,
        'counter_delta_absorption': bool(counter_abs),
        'breakout_cvd_aligned': bool(brk_cvd),
        'vol_ratio': vol_ratio,
        'vpoc_inside': (p10.get('vpoc') is not None and bot - pip <= p10['vpoc'] <= top + pip),
    }


def p11_institutional_clocks(monday: str, expiries_for_pair: list | None = None) -> dict:
    """Pillar P11: Deterministic institutional turn clocks across Mon-Fri + announced auction/EIA/Option-Cut windows."""
    clocks = D.week_institutional_clocks(monday)
    prot_file = PROTOCOLS_OUT / f"{monday}.json"
    prot = json.loads(prot_file.read_text(encoding='utf-8')) if prot_file.exists() else None
    events = []
    for day_nm, c in clocks.items():
        di = c['date']
        events.append({'day': day_nm, 'date': di, 'ms': c['london_open'], 'kind': 'LONDON_OPEN', 'tol_min': 5})
        events.append({'day': day_nm, 'date': di, 'ms': c['ny_open'], 'kind': 'NY_OPEN', 'tol_min': 5})
        has_cut = any(e.get('cut') == di or e.get('cut_date') == di for e in (expiries_for_pair or []))
        events.append({'day': day_nm, 'date': di, 'ms': c['ny_option_cut'], 'kind': 'NY_OPTION_CUT', 'active_expiry': has_cut, 'tol_min': 5})
        events.append({'day': day_nm, 'date': di, 'ms': c['ecb_fix'], 'kind': 'ECB_FIX', 'tol_min': 5})
        events.append({'day': day_nm, 'date': di, 'ms': c['london_fix'], 'kind': 'LONDON_FIX', 'tol_min': 5})
    if prot:
        for auc in (prot.get('D') or {}).get('week_auctions', []):
            if auc.get('close_ms'):
                events.append({'day': None, 'date': auc['close_et'][:10], 'ms': int(auc['close_ms']), 'kind': f"TREASURY_AUCTION_{auc.get('term', '')}", 'tol_min': 5})
        eia = (prot.get('G') or {}).get('week_release') or {}
        if eia.get('in_week') and eia.get('release_ms'):
            events.append({'day': None, 'date': eia['release_et'][:10], 'ms': int(eia['release_ms']), 'kind': 'EIA_CRUDE_RELEASE', 'tol_min': 5})
    events.sort(key=lambda x: x['ms'])
    return {'days': clocks, 'events': events}


def _yield_series_until(fn: str, cut: int) -> list[tuple[int, float]]:
    raw = _load_raw_json(fn)
    if not raw or not isinstance(raw.get('candles'), list):
        return []
    pts = [(int(r['time']) * 1000, float(r['close'])) for r in raw['candles'] if int(r['time']) * 1000 + 86400000 <= cut]
    pts.sort(key=lambda x: x[0])
    return pts


def _at_or_before(series: list[tuple[int, float]], target_ms: int) -> float:
    for t, v in reversed(series):
        if t <= target_ms:
            return v
    return series[0][1]


def _p12_yield_spread(pair: str, cut: int) -> tuple[float, float, str | None]:
    us, de, gb = _yield_series_until('US02Y_1D.json', cut), _yield_series_until('DE02Y_1D.json', cut), _yield_series_until('GB02Y_1D.json', cut)
    if not (us and de and gb):
        return 0.0, 0.0, None
    t_now = min(us[-1][0], de[-1][0], gb[-1][0])
    t_5d = t_now - 7 * 86400000
    u0, u5 = _at_or_before(us, t_now), _at_or_before(us, t_5d)
    d0, d5 = _at_or_before(de, t_now), _at_or_before(de, t_5d)
    g0, g5 = _at_or_before(gb, t_now), _at_or_before(gb, t_5d)
    if pair == 'EURUSD':
        s_now, s_5d = (d0 - u0) * 100.0, (d5 - u5) * 100.0
    elif pair == 'GBPUSD':
        s_now, s_5d = (g0 - u0) * 100.0, (g5 - u5) * 100.0
    else:
        s_now, s_5d = (u0 - (0.75 * d0 + 0.25 * g0)) * 100.0, (u5 - (0.75 * d5 + 0.25 * g5)) * 100.0
    chg = round(s_now - s_5d, 2)
    bias = 'up' if chg >= 3.5 else ('down' if chg <= -3.5 else None)
    return round(s_now, 2), chg, bias


def _good_friday(yr: int) -> dt.date:
    a, b, c = yr % 19, yr // 100, yr % 100
    d, e = b // 4, b % 4
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month = (h + l - 7 * m + 114) // 31
    day = ((h + l - 7 * m + 114) % 31) + 1
    return dt.date(yr, month, day) - dt.timedelta(days=2)


def _cftc_release_date(rep_d: dt.date) -> dt.date:
    rel_d = rep_d + dt.timedelta(days=3)
    # CFTC delays Friday 15:30 NY release to Monday 15:30 NY across Thursday/Friday US federal/market holidays (incl. Thanksgiving & Good Friday)
    nov1_wd = dt.date(rel_d.year, 11, 1).weekday()
    thanksgiving = dt.date(rel_d.year, 11, 1 + ((3 - nov1_wd) % 7) + 21)
    gf = _good_friday(rel_d.year)
    fixed_hols = {(1, 1), (6, 19), (7, 3), (7, 4), (11, 11), (12, 24), (12, 25)}
    th_d = rep_d + dt.timedelta(days=2)
    if rel_d in (thanksgiving + dt.timedelta(days=1), gf) or (rel_d.month, rel_d.day) in fixed_hols or (th_d.month, th_d.day) in fixed_hols:
        return rel_d + dt.timedelta(days=3)
    return rel_d


def _p12_cot_state(pair: str, cut: int) -> tuple[dict | None, float, float, str | None]:
    cot_rows = _load_raw_json('cftc_cot_2025_2026.json') or []
    code = COT_CODE[pair]
    known = []
    for r in cot_rows:
        if r.get('cftc_contract_market_code') != code:
            continue
        rep_str = (r.get('report_date_as_yyyy_mm_dd') or '')[:10]
        if not rep_str:
            continue
        rel_d = _cftc_release_date(dt.date.fromisoformat(rep_str))
        rel_ms = int(dt.datetime(rel_d.year, rel_d.month, rel_d.day, 15, 30, tzinfo=D.NY).timestamp() * 1000)
        if rel_ms < cut:
            net = float(r.get('noncomm_positions_long_all') or 0.0) - float(r.get('noncomm_positions_short_all') or 0.0)
            oi = max(float(r.get('open_interest_all') or 1.0), 1.0)
            known.append({'report_date': rep_str, 'release_ms': rel_ms, 'net': net, 'net_pct_oi': round(net / oi * 100.0, 2)})
    known.sort(key=lambda x: x['release_ms'])
    if not known:
        return None, 50.0, 0.0, None
    win = known[-26:]
    nets = [x['net'] for x in win]
    cur_n = win[-1]['net']
    idx_26w = round((cur_n - min(nets)) / max(max(nets) - min(nets), 1.0) * 100.0, 1)
    wow = round(cur_n - win[-2]['net'], 1) if len(win) >= 2 else 0.0
    if 8.0 < idx_26w < 92.0:
        bias = 'up' if wow > 0 else ('down' if wow < 0 else None)
    elif idx_26w >= 92.0 and wow < 0:
        bias = 'down'
    elif idx_26w <= 8.0 and wow > 0:
        bias = 'up'
    else:
        bias = None
    return known[-1], idx_26w, wow, bias


def p12_yields_and_cot(pair: str, monday: str, cutoff_ms: int | None = None) -> dict:
    """Pillar P12 ($0 Sovereign 2Y Yield Differentials + CFTC COT Positioning)."""
    cut = D.boundary_ms(monday) if cutoff_ms is None else int(cutoff_ms)
    spread_bps, spread_5d_chg_bps, yield_bias = _p12_yield_spread(pair, cut)
    cot_latest, cot_idx_26w, cot_wow, cot_bias = _p12_cot_state(pair, cut)
    votes = [v for v in (yield_bias, cot_bias) if v in ('up', 'down')]
    if len(votes) == 2 and votes[0] == votes[1]:
        conv_dir, conv_str = votes[0], 1.0
    elif len(votes) == 1:
        conv_dir, conv_str = votes[0], 0.55
    else:
        conv_dir, conv_str = 'neutral', 0.0
    return {
        'yield_spread_bps': spread_bps, 'yield_5d_chg_bps': spread_5d_chg_bps, 'yield_bias': yield_bias,
        'cot_latest': cot_latest, 'cot_index_26w': cot_idx_26w, 'cot_wow_change': cot_wow,
        'cot_bias': cot_bias, 'conviction_dir': conv_dir, 'conviction_strength': conv_str,
    }


def _classify_week_bars(bars_1h: list[dict], u_scale: float) -> dict:
    """Hybrid deadband-free causal classification of a completed week's 1H bars (Pillar A & Pillar C)."""
    if not bars_1h:
        return {'bars': 0, 'shape': 'SS', 'dir': 'range', 'er': 0.0, 'alternating_sweeps': 0}
    o, c = bars_1h[0]['open'], bars_1h[-1]['close']
    hi = max(b['high'] for b in bars_1h)
    lo = min(b['low'] for b in bars_1h)
    rng = max(hi - lo, 1e-12)
    path_sum = sum(abs(bars_1h[i]['close'] - bars_1h[i - 1]['close']) for i in range(1, len(bars_1h))) or rng
    er = round(abs(c - o) / max(path_sum, 1e-12), 4)
    net_frac = (c - o) / rng
    direction = 'up' if net_frac >= 0.22 else ('down' if net_frac <= -0.22 else 'range')

    # Count alternating 24h swing sweeps to distinguish WLS / RWL / WL / BS / SS
    chunks = [bars_1h[k:k + 8] for k in range(0, len(bars_1h), 8) if bars_1h[k:k + 8]]
    swings = []
    for ch in chunks:
        co, cc = ch[0]['open'], ch[-1]['close']
        if abs(cc - co) >= 0.12 * u_scale:
            d_ = 'up' if cc > co else 'down'
            if not swings or swings[-1] != d_:
                swings.append(d_)
    alt_sweeps = max(0, len(swings) - 1)

    if er >= 0.28 and abs(net_frac) >= 0.55 and rng >= 0.95 * u_scale:
        shape = 'PBS' if rng >= 1.55 * u_scale else 'BS'
    elif alt_sweeps >= 3 and abs(net_frac) < 0.35:
        shape = 'WLS'
    elif abs(net_frac) < 0.22 and er < 0.18:
        shape = 'SS'
    elif abs(net_frac) < 0.35 and swings and len(swings) >= 2:
        shape = 'RWL'
    elif abs(net_frac) >= 0.35:
        shape = 'BS' if er >= 0.20 else 'R'
    else:
        shape = 'WL' if alt_sweeps >= 2 else 'SS'

    return {
        'bars': len(bars_1h),
        'open': o,
        'high': hi,
        'low': lo,
        'close': c,
        'range_pips': round(rng / (u_scale / 100.0), 1),
        'er': er,
        'net_frac': round(net_frac, 3),
        'dir': direction,
        'shape': shape,
        'alternating_sweeps': alt_sweeps,
    }


def _zone_touch_ledger(zones: list[dict], hist_bars: list[dict], u_scale: float) -> tuple[dict[str, str], dict[str, int]]:
    ledger, exhaustion_map = {}, {}
    for idx, z in enumerate(zones):
        zid = f"{z.get('name') or 'IP'}_{idx}"
        z_bot, z_top = float(z['bot']), float(z['top'])
        touches, in_touch = 0, False
        for b in hist_bars:
            hit = b['low'] <= z_top and b['high'] >= z_bot
            if hit and not in_touch:
                touches += 1
                in_touch = True
            elif not hit and (b['low'] > z_top + 0.08 * u_scale or b['high'] < z_bot - 0.08 * u_scale):
                in_touch = False
        rx = int((z.get('mech') or {}).get('reactions', touches))
        broken = bool((z.get('mech') or {}).get('broken'))
        if broken:
            state = 'VIOLATED'
        elif rx >= 4:
            state = 'FORTRESS'
        elif touches == 0:
            state = 'FRESH'
        elif touches == 1:
            state = 'TESTED_1X'
        elif touches == 2:
            state = 'TESTED_2X'
        else:
            state = 'DEPLETED'
        ledger[zid] = state
        exhaustion_map[zid] = 0 if state == 'FORTRESS' else min(3, touches)
    return ledger, exhaustion_map


def w1_friday_terminal_state(pair: str, monday: str, zones: list[dict] | None = None, sd_zones: list[dict] | None = None, cutoff_ms: int | None = None) -> dict:
    """Pillar C: 3-Week Rolling Structural Context Window (`W-2, W-1 -> W0`)."""
    cut = D.boundary_ms(monday) if cutoff_ms is None else int(cutoff_ms)
    u_scale = D.PIP[pair] * 100.0
    rw = D.rolling_3wk_bars(pair, '60', monday, cutoff_ms=cut)
    w2_bars, w1_bars, w0_pre = rw['W-2'], rw['W-1'], rw['W0_pre_cutoff']
    w2_summary, w1_summary = _classify_week_bars(w2_bars, u_scale), _classify_week_bars(w1_bars, u_scale)

    tail_bars = (w1_bars + w0_pre)[-48:]
    blocks = [tail_bars[k:k + 8] for k in range(0, len(tail_bars), 8) if len(tail_bars[k:k + 8]) >= 4]
    pierce_streak, last_leg_dir = 0, w1_summary['dir']
    for bl in blocks[-3:]:
        bo, bc = bl[0]['open'], bl[-1]['close']
        b_rng = max(x['high'] for x in bl) - min(x['low'] for x in bl)
        if abs(bc - bo) >= 0.32 * u_scale and (b_rng <= 0 or abs(bc - bo) / b_rng >= 0.55):
            pierce_streak += 1
            last_leg_dir = 'up' if bc > bo else 'down'
        else:
            pierce_streak = 0
    energy_lock = pierce_streak >= 2
    ledger, exhaustion_map = _zone_touch_ledger(zones or [], w2_bars + w1_bars + w0_pre, u_scale)
    sd_fresh = {'unmitigated': 0, 'tested': 0, 'depleted': 0}
    for q in (sd_zones or []):
        m = int(q.get('mit', 0))
        sd_fresh['unmitigated' if m == 0 else ('tested' if m <= 2 else 'depleted')] += 1
    return {
        'cutoff_ms': cut, 'W-2': w2_summary, 'W-1': w1_summary,
        'terminal_shape': 'SS' if energy_lock else w1_summary['shape'],
        'terminal_dir': 'range' if energy_lock else last_leg_dir,
        'pierce_streak': pierce_streak, 'energy_recovery_lock': energy_lock,
        'touch_exhaustion': exhaustion_map, 'zone_freshness_ledger': ledger, 'sd_freshness_counts': sd_fresh,
    }


def _raw_candles_sig(fn: str) -> tuple[int, int, float]:
    raw = _load_raw_json(fn)
    rows = (raw.get('candles') or raw.get('bars') or []) if isinstance(raw, dict) else (raw or [])
    if not rows:
        return (0, 0, 0.0)
    last = rows[-1]
    return (len(rows), int(last.get('time', 0)), float(last.get('close', 0.0)))


def microstructure_snapshot(pair: str, monday: str, X: dict | None = None, cutoff_ms: int | None = None) -> dict:
    """Unified Wave W6 P10 + P11 + P12 + 3-Week Rolling Terminal State bundle for Engine 2 & Engine 3."""
    cut = D.boundary_ms(monday) if cutoff_ms is None else int(cutoff_ms)
    b60 = D.bars(pair, '60')
    spot_sig = (len(b60), b60[-1]['time'], b60[-1]['close']) if b60 else (0, 0, 0.0)
    fut_sig = _raw_candles_sig(FUT_FILE[pair])
    yld_sig = (_raw_candles_sig('US02Y_1D.json'), _raw_candles_sig('DE02Y_1D.json'), _raw_candles_sig('GB02Y_1D.json'))
    cot_raw = _load_raw_json('cftc_cot_2025_2026.json') or []
    cot_sig = (len(cot_raw), cot_raw[-1].get('report_date_as_yyyy_mm_dd'), cot_raw[-1].get('noncomm_positions_long_all')) if cot_raw else (0, None, None)
    expiries = [l for l in (X or {}).get('L', []) if l.get('pillar') == 8]
    sd_list = (X or {}).get('sd') if (X or {}).get('sd') is not None else ((X or {}).get('z4') or [])
    z_list = (X or {}).get('zones') or []
    x_sig = (len(z_list), round(float(z_list[0].get('top', 0.0)), 6) if z_list else 0.0, len(sd_list), len(expiries))
    key = (pair, monday, cut, x_sig, spot_sig, fut_sig, yld_sig, cot_sig)
    if key in _SNAP_CACHE:
        return _SNAP_CACHE[key]
    res = {
        'pair': pair,
        'monday': monday,
        'cutoff_ms': cut,
        'p10': p10_volume_profile_cvd(pair, monday, cutoff_ms=cut),
        'p11': p11_institutional_clocks(monday, expiries_for_pair=expiries),
        'p12': p12_yields_and_cot(pair, monday, cutoff_ms=cut),
        'rolling_3wk': w1_friday_terminal_state(
            pair,
            monday,
            zones=(X or {}).get('zones'),
            sd_zones=sd_list,
            cutoff_ms=cut,
        ),
    }
    _SNAP_CACHE[key] = res
    return res
