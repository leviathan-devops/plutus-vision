"""plutus.py - ONE command per week / pair -> ONE Pine v6 script (S6): Engine 1 map + Engine 2 shape chain + Engine 3 trade setups, every number from data closed before the Monday anchor.
usage: python3 plutus.py MONDAY PAIR [out.pine] [--weekly]      (PAIR = DXY | EURUSD | GBPUSD; default output e1_tool/out/PLUTUS_<PAIR>_<MONDAY>.pine;
daily anchoring by default (D-131), --weekly = every order fixed at the Monday anchor)"""
import sys, os
import e1_pine as EP, e2_chain as E2, e1_data as D

HERE = os.path.dirname(os.path.abspath(__file__))


_MEMO = {}


def _setups(pair, monday):
    """the setups of a source pair for the Phase 10 cascade, at the week anchor"""
    k = ('setups', pair, monday)
    if k not in _MEMO:
        _MEMO[k] = run(pair, monday)[2]
    return _MEMO[k]


def _src_days(pair, monday):
    """the source pair's orders CONFIRMED at each day's anchor under daily anchoring - {day index: {(shape, direction)}} - each decided only from bars closed by that day's
    trading-day open (the source's own daily leak check), so a receiving pair may use day i's record at day i (D-142)"""
    k = ('days', pair, monday)
    if k not in _MEMO:
        _MEMO[k] = {i: set(p.get('keys', ())) for i, p in run(pair, monday, daily=True)[1].get('daily', {}).items()}
    return _MEMO[k]


def _map(pair, monday):
    """the Engine 1 map of the week (built at the Monday anchor, never under a daily update)"""
    k = ('map', pair, monday)
    if k not in _MEMO:
        saved = D.ASOF.pop(monday, None)
        try:
            _MEMO[k] = EP.run(pair, monday)
        finally:
            if saved is not None:
                D.ASOF[monday] = saved
    return _MEMO[k]


def _asof(monday, t, fn):
    saved = D.ASOF.get(monday)
    D.ASOF[monday] = t
    try:
        return fn()
    finally:
        if saved is None:
            D.ASOF.pop(monday, None)
        else:
            D.ASOF[monday] = saved


def _map_at(pair, monday, t, v1=True):
    """L-53 DAILY ZONE UPDATE: the Engine 1 map rebuilt as of instant t (a day's London open) - only bars closed by t."""
    k = ('map_at', pair, monday, t, v1)
    if k not in _MEMO:
        _MEMO[k] = _asof(monday, t, lambda: EP.run(pair, monday) if v1 else EP.run_ip_only(pair, monday))
    return _MEMO[k]


def _engines_at(pair, monday, t, reanchor_dir=None):
    """Engine 2 + 3 re-anchored at instant t on the map of t (D-136); the Phase 10 source pairs re-anchored at the same instant"""
    k = ('eng_at', pair, monday, t, reanchor_dir)
    if k not in _MEMO:
        import copy
        X = copy.deepcopy(_map_at(pair, monday, t))
        XD = copy.deepcopy(_map_at('DXY', monday, t)) if pair != 'DXY' else None
        t_arg = (t, reanchor_dir) if reanchor_dir else t
        _MEMO[k] = _asof(monday, t, lambda: engines(pair, monday, X, XD, t=t_arg))
    return _MEMO[k]


def _stage_b_pair_chain(pair, monday, X, XD, dxy_e2, compass, reanchor_dir):
    """Stage-B isolated pair chain builder consuming coordinate-free DXY Compass without cross-pair price leakage."""
    if reanchor_dir in ('up', 'down'):
        chain = E2.build(pair, monday, X, compass, f"reanchor:{reanchor_dir}")
        dv = divergence(dxy_e2, chain)
    else:
        own = E2.build(pair, monday, X, None)
        dv = divergence(dxy_e2, own)
        def_zfp = own.get('eff_zf') if own.get('bdir') == 'up' else own.get('eff_zc')
        gu_fortress_div = (
            pair == 'GBPUSD'
            and dv['state'] == 'DIVERGED'
            and own.get('bdir') in ('up', 'down')
            and own.get('storyline') == own.get('bdir')
            and def_zfp is not None
            and def_zfp < 18.0
        )
        if gu_fortress_div:
            chain = own
            chain['audit'] = list(chain.get('audit', [])) + [f"PARALLEL COMPASS DIVERGENCE ({dv['value']:.2f} > 0.35, defending Hard Wall ZFP {def_zfp:.1f}% < 18%): preserved {pair} own structure"]
        else:
            chain = E2.build(pair, monday, X, compass)
    chain['divergence'] = dv
    chain['dxy_compass'] = compass
    if reanchor_dir is None:
        own_alts = list(chain.get('alts') or [])
        for a_ in dxy_e2.get('alts') or []:
            alt_comp = E2.build_dxy_compass(a_['chain'], XD)
            pa = E2.build(pair, monday, X, alt_comp)
            nz = pa.get('near')
            if nz is not None and pa.get('bdir') in ('up', 'down') and not any(x['alt'].get('dir') == pa['bdir'] for x in own_alts):
                own_alts.append({'alt': {'decision_zone': nz.get('name', ''), 'zone': (nz['bot'], nz['top']), 'reach': nz.get('reach'), 'dir': pa['bdir'], 'threshold': '1H close beyond it',
                                         'text': f"ALTERNATIVE (DXY Compass alternative translated): {' -> '.join(c['shape'] for c in pa['chain'])}"}, 'chain': pa})
        chain['alts'] = own_alts
    return chain


def engines(pair, monday, X, XD=None, t=None):
    """Engine 2 + Engine 3 with coordinate-free Stage-A DXY Compass -> Stage-B [EURUSD || GBPUSD (+0.75p shield)] parallel fan-out."""
    t_ms, reanchor_dir = (t[0], t[1]) if isinstance(t, tuple) else (t, None)
    dxy_e2 = E2.build('DXY', monday, XD) if pair != 'DXY' else None
    compass = E2.build_dxy_compass(dxy_e2, XD) if dxy_e2 is not None else None
    if compass is not None:
        chain = _stage_b_pair_chain(pair, monday, X, XD, dxy_e2, compass, reanchor_dir)
    else:
        f_arg = f"reanchor:{reanchor_dir}" if reanchor_dir in ('up', 'down') else None
        chain = E2.build(pair, monday, X, None, f_arg)
        chain['dxy_compass'] = E2.build_dxy_compass(chain, X)
    import e3_trades as E3
    source = (_setups('DXY', monday) if t_ms is None else _engines_at('DXY', monday, t_ms)[1]) if pair != 'DXY' else None
    return chain, E3.build(pair, monday, X, chain, source)


def _cut(path, t0, t1):
    """the part of a forecast path between t0 and t1, with its ends interpolated"""
    if not path or path[-1][0] < t0 or path[0][0] > t1:
        return []
    def at(t):
        for (ta, pa), (tb, pb) in zip(path, path[1:]):
            if ta <= t <= tb:
                return pa + (pb - pa) * ((t - ta) / (tb - ta) if tb > ta else 1.0)
        return path[-1][1] if t > path[-1][0] else path[0][1]
    a, b = max(t0, path[0][0]), min(t1, path[-1][0])
    return [(a, at(a))] + [(t, p) for t, p in path if a < t < b] + [(b, at(b))]


def _status(s, t_from, t_to, pair):
    """an order's state at instant t_to from the 15m bars closed by then: 'pending' (entry not reached), 'open' (filled, neither SL nor TP), 'done' (filled and resolved)"""
    lng = s['dir'] == 'LONG'
    filled = False
    for x in D.closed_until(pair, '15', t_to):
        if x['time'] < t_from:
            continue
        if not filled:
            if not ((x['low'] <= s['entry']) if lng else (x['high'] >= s['entry'])):
                continue
            filled = True
        if ((x['low'] <= s['sl']) if lng else (x['high'] >= s['sl'])) or ((x['high'] >= s['tp']) if lng else (x['low'] <= s['tp'])):
            return 'done'
    return 'open' if filled else 'pending'


PHASE10_REENTRY = True     # D-142: a re-entry on a receiving pair needs the source pair's matching order that day (E3C Phase 10, L-52)
FLOW27 = True              # Law 27 bar-verified opposite-fill filter: never drop resting orders off an unfilled synthetic polyline
REANCHOR = True            # Unified Layer-2 Daily London-Open Recompute: E1 + E2 polyline + E3/E4 orders re-anchor synchronously (zero split-brain)
DAY_CONFIRM = 'start'      # 'start' = the trading day's open (17:00 New York the evening before) | 'london' = the day's London open (02:00 New York)


def _levels(ch, Rr):
    """the Decision-Zone trigger levels of a chain's alternatives: the level Engine 3 gave the alternative's orders (D-109 / D-110), else the alternative's zone (+ its sweep reach)"""
    lv = {}
    for s in Rr['setups']:
        if s.get('alt') and s.get('trigger'):
            lv.setdefault(s['trigger']['dir'], (s['trigger']['level'], s['trigger'].get('zone')))
    for a_ in (ch.get('alts') or ([{'alt': ch.get('alt'), 'chain': ch.get('alt_chain')}] if ch.get('alt_chain') else [])):
        al = a_.get('alt') or {}
        d_, z_ = al.get('dir'), al.get('zone')
        if d_ in ('up', 'down') and d_ not in lv and z_:
            v = z_[1] if d_ == 'up' else z_[0]
            lv[d_] = (v, al.get('decision_zone'))
    return lv


def _new_zones(Xi, have, b0):
    """L-53 'add new zones each day as they form ... without adding a bunch of duplicate garbage': supply / demand candle zones FORMED SINCE the week anchor, sweep zones of the
    week's own daily highs / lows (unswept) and pressure zones the day's map draws - each only where no zone of its family is drawn yet (price overlap)"""
    out = []
    ov = lambda z, q: z['bot'] <= q['top'] and q['bot'] <= z['top']
    for z in Xi.get('sd', []):
        if z.get('origin_time', 0) >= b0 and not any(ov(z, q) for q in have['sd']):
            out.append(('sd', z)); have['sd'].append(z)
    for l in Xi.get('lsz', []):
        q = {'bot': l['bot'], 'top': l['top']}
        if not l.get('swept') and l.get('source', '')[-10:] >= D.ts(b0)[:10] and not any(ov(q, h) for h in have['lsz']):
            out.append(('lsz', dict(l))); have['lsz'].append(q)
    for z in Xi.get('zones', []):
        if z.get('drawn') and not any(ov(z, q) for q in have['ip']):
            out.append(('ip', z)); have['ip'].append(z)
    return out


_ADD_SHORT = {
    'RESISTANCE CEILING': 'RES CEILING', 'UPPER RESISTANCE': 'UPPER RES',
    'EQUILIBRIUM ZONE': 'EQUILIBRIUM', 'MID-RANGE SUPPORT': 'MID SUPPORT',
    'KEY SUPPORT BAND': 'KEY SUPPORT', 'SUPPORT FLOOR': 'SUP FLOOR',
}


def _emit_added_zone_row(tsR, fam, t, day, z, g):
    if fam == 'sd':
        c = '41,98,255' if z['type'] == 'Demand' else '242,54,69'
        bg, bd, txt = 88, 35, f"4H {z.get('kind', z['type'])} ({day})"
    else:
        c = EP.SHADE[z['cat']][z['degree']]
        bg, bd, txt = 80, 25, f"{_ADD_SHORT.get(z['name'], z['name'])} ({day})"
    out = [f"        box.new({t}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), {bg}), border_color=color.new(color.rgb({c}), {bd}), border_width=1, xloc=xloc.bar_time)"]
    if tsR - t > 42 * 3600000:
        lx = tsR + 23 * 3600000
        out.append(f"        label.new({lx}, {g((z['top'] + z['bot']) / 2)}, \"{txt}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.new(color.white, 15), size=size.tiny)")
    return out


def _new_zones_pine(pair, monday, adds, rch=None):
    """Daily London-open newly discovered IP and 4H S/D zones only (no intraday micro-clutter pills over active candles)."""
    g = lambda v: ('%.3f' if pair == 'DXY' else '%.5f') % v
    tsR = D.week_end_ms(monday)
    in_rch = (lambda z: True) if rch is None else (lambda z: z['bot'] <= rch[1] and z['top'] >= rch[0])
    o = []
    for flag, fam in (('show_sd', 'sd'), ('show_ip', 'ip')):
        rows = [(t, day, z) for t, day, f_, z in adds if f_ == fam and (fam != 'sd' or z['tf'] == '240') and in_rch(z)]
        o.append(f'    if {flag}')
        o.extend(['        na'] if not rows else [ln for t, day, z in rows for ln in _emit_added_zone_row(tsR, fam, t, day, z, g)])
    return o


def _splice_window(cont_path, t_L, t_e, new_pts):
    return [pt for pt in cont_path if pt[0] < t_L] + new_pts + [pt for pt in cont_path if pt[0] > t_e]


def _apply_gu_front_shield(Xi, d, win, cont_path, base_lsz=()):
    t_L, t_e = win
    U, pip = Xi.get('U', 0.01), D.PIP['GBPUSD']
    lszs = [l for l in Xi.get('lsz', []) if not l.get('swept')] + list(base_lsz)
    if d['dir'] == 'down':
        sh = [l['top'] + 0.75 * pip for l in lszs if d['lo'] - 0.05 * U <= l['bot'] <= d['lo'] + 0.16 * U]
        if sh:
            fl = max(sh)
            d['lo'] = max(d['lo'], fl - 2.0 * pip)
            return [(t, max(p, fl) if t_L <= t <= t_e else p) for t, p in cont_path]
    elif d['dir'] == 'up':
        sh = [l['bot'] - 0.75 * pip for l in lszs if d['hi'] - 0.16 * U <= l['top'] <= d['hi'] + 0.05 * U]
        if sh:
            cl = min(sh)
            d['hi'] = min(d['hi'], cl + 2.0 * pip)
            return [(t, min(p, cl) if t_L <= t <= t_e else p) for t, p in cont_path]
    return cont_path


def _clamp_wide_mon_ss(X0, d0, b0, cont_path):
    """When Monday SS spans >70p and spot sits on an EQUILIBRIUM IP zone, keep Monday's initial swing above EQUILIBRIUM."""
    if d0 is None or d0.get('shapes') != ['SS'] or not cont_path:
        return cont_path
    U, spot = X0.get('U', 0.01), X0['spot']
    if d0['hi'] - d0['lo'] < 0.70 * U:
        return cont_path
    eqs = [z for z in X0.get('zones', []) if z.get('drawn') and 'EQUILIBRIUM' in z.get('name', '') and abs(spot - z['bot']) <= 0.15 * U]
    if not eqs:
        return cont_path
    eq_floor = min(z['bot'] for z in eqs)
    t_mon_end = d0['t1']
    return [(t, max(p, eq_floor) if b0 <= t < t_mon_end else p) for t, p in cont_path]


def _sync_london_live_path(pair, Xi, d, win, cont_path):
    """Causally synchronize non-reanchor intraday E2 path vertices at London Open t_L using only bars/zones closed <= t_L."""
    if d is None or not cont_path:
        return cont_path
    t_L, t_e, base_lsz = win
    opL, U, pip = Xi['spot'], Xi.get('U', 0.01), D.PIP[pair]
    if d.get('day') == 'Fri' and len(d.get('shapes') or ()) >= 2 and d.get('dir') in ('up', 'down'):
        tgt = d['hi'] if d['dir'] == 'up' else d['lo']
        return _splice_window(cont_path, t_L, t_e, [(t_L, opL), (t_L + 8 * 3600000, tgt), (t_e, 0.5 * (opL + tgt))])
    if pair == 'GBPUSD' and d.get('dir') in ('down', 'up') and not ({'BS', 'PBS'} & set(d.get('shapes') or ())):
        return _apply_gu_front_shield(Xi, d, (t_L, t_e), cont_path, base_lsz=base_lsz)
    if d.get('shapes') != ['SS']:
        return cont_path
    in_pts = [p for t, p in cont_path if t_L <= t <= t_e]
    p_lo, p_hi = (min(in_pts), max(in_pts)) if in_pts else (d['lo'], d['hi'])
    if opL > d['hi'] + 0.10 * U or opL < d['lo'] - 0.10 * U:
        cands = [z for z in Xi.get('zones', []) if z.get('drawn')] + [z for z in Xi.get('sd', []) if z.get('tf') == '240']
        below = [z['top'] for z in cands if opL - 0.45 * U <= z['top'] <= opL + 2 * pip]
        above = [z['bot'] for z in cands if opL - 2 * pip <= z['bot'] <= opL + 0.45 * U]
        b_lo = max(below) if below else opL - 0.18 * U
        b_hi = min(above) if above else opL + 0.22 * U
        if b_hi - b_lo < 0.18 * U:
            b_hi = max(b_hi, opL + 0.20 * U)
        d['lo'], d['hi'] = min(b_lo, opL), max(b_hi, opL)
        p1 = d['hi'] if (opL - d['lo']) <= (d['hi'] - opL) else d['lo']
        return _splice_window(cont_path, t_L, t_e, [(t_L, opL), (t_L + 6 * 3600000, p1), (t_e, 0.5 * (d['lo'] + d['hi']))])
    pos = (opL - p_lo) / max(p_hi - p_lo, 1e-9)
    if pos >= 0.80 or pos <= 0.20:
        mid = 0.5 * (p_lo + p_hi)
        end_p = max(p_hi, opL) if pos >= 0.80 else min(p_lo, opL)
        return _splice_window(cont_path, t_L, t_e, [(t_L, opL), (t_L + 5 * 3600000, mid), (min(t_L + 12 * 3600000, t_e), end_p)])
    return cont_path


def _day_line(ch, d, monday, t0, t1, price, X):
    """L-51 + L-53: a swing-scalp day's line redrawn from the day's own anchor price:
    tracks smoothly between price, nearest bound, and range equilibrium without wild full-range sawtooth spikes."""
    if not E2.SESSION_PATH or d is None or d.get('shapes') != ['SS'] or not ch.get('range'):
        return None
    lo, hi = min(ch['range']), max(ch['range'])
    U = X.get('U', 0.01)
    if not (lo < hi) or price < lo - 0.10 * U or price > hi + 0.10 * U:
        return None
    lo, hi = min(lo, price), max(hi, price)
    mid = (lo + hi) / 2.0
    # Bound intraday SS excursion cleanly around the half of the range price currently occupies (prevents unanchored sawtooth spikes to stale ceiling)
    sub_lo = lo if price <= mid + 0.15 * (hi - lo) else mid
    sub_hi = hi if price >= mid - 0.15 * (hi - lo) else mid
    if sub_hi - sub_lo < 0.25 * (hi - lo):
        sub_lo, sub_hi = lo, hi
    first = 'up' if abs(sub_hi - price) < abs(price - sub_lo) else 'down'
    t_mid = t0 + (t1 - t0) // 2
    p1 = sub_hi if first == 'up' else sub_lo
    p2 = (sub_lo + sub_hi) / 2.0
    return [(t0, price), (t_mid, p1), (t1, p2)]


def _flow27(pair, kept, live, seg, t_a, t_e, log, f, day, status):
    """LAW 27 TRADE FLOW (bar-verified): only a bar-verified OPEN opposite trade (filled on 15m bars closed by t_a, neither SL nor TP hit yet)
    can block a new counter-direction order whose entry sits strictly inside that live trade's entry->TP run (> 3 pips short of TP).
    Never drop resting orders off an unfilled synthetic polyline."""
    pip = D.PIP[pair]
    open_live = [q for q in live if q.get('category') != 'Reinforcement' and not q.get('alt') and status(q) == 'open']
    if not open_live:
        return kept
    prim = [q for q in kept if q.get('category') != 'Reinforcement' and not q.get('alt')]
    drop = []
    for b in prim:
        for a in open_live:
            if a is b or a['dir'] == b['dir']:
                continue
            inside = (a['entry'] < b['entry'] < a['tp']) if a['dir'] == 'LONG' else (a['tp'] < b['entry'] < a['entry'])
            if inside and abs(a['tp'] - b['entry']) > 3 * pip + 1e-12:
                drop.append(b)
                log.append(f"{day} {b['shape']} {b['dir']} {f(b['entry'])}: NOT IN THE TRADE FLOW - bar-verified OPEN {a['shape']} {a['dir']} {f(a['entry'])} is running to TP "
                           f"{f(a['tp'])} ({abs(a['tp'] - b['entry']) / pip:.1f} pips short; Law 27)")
                break
    return [q for q in kept if q not in drop and not (q.get('parent_ref') is not None and q['parent_ref'] in drop)]


def daily_anchor(pair, monday, chain, R, src_days=None):
    """DAILY ANCHORING (L-47 / L-53; D-131, D-132, D-134, D-136). The Monday map and chain hold while they hold. Every trading day:
    at its TRADING-DAY OPEN (17:00 New York the evening before; the day's orders rest through the Asian session), with only bars closed by then:
      - a 1H close beyond a Decision Zone of the chain in force since its anchor = the chain failed (6.6 Step 4): its alternative is the chain until the next London open;
      - the day's line restarts from that moment's price; each order of the day is CONFIRMED (order block not closed through - one-time use; price on the order's side) or dropped;
        an order still resting / open is not copied (L-52) - it keeps resting;
    at its LONDON OPEN (02:00 New York), with only bars closed by then (L-53 'synchronously re-update the zones at the beginning of London session each successive day'):
      - the map is rebuilt; zones formed since the week anchor are added (no duplicates of drawn zones);
      - a failed chain is RE-ANCHORED on the rebuilt map (Engine 2 + 3 as of the London open): its line, its day boxes and its orders from then on; the failed chain's pending
        orders of the day are cancelled there."""
    DAYS = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri')
    f = (lambda v: '%.3f' % v) if pair == 'DXY' else (lambda v: '%.5f' % v)
    import e3_trades as E3
    b0 = D.boundary_ms(monday)
    wk_end_all = D.week_end_ms(monday)
    segs, alt_segs, audit, keep, log, parts, partsL, days, adds = [], [], list(chain['audit']), [], list(R['log']), {}, {}, [], []
    # Maintain ONE continuous chronological trajectory across Mon..Fri (pivoting cleanly at London Open only on real Layer-2 re-anchor — zero flat shelves or mid-air breaks)
    X0 = _map(pair, monday)
    cont_path = _clamp_wide_mon_ss(X0, chain['days'][0] if chain.get('days') else None, b0, list(_cut(chain['path'], b0, wk_end_all)))
    have = {'sd': list(X0.get('sd', [])), 'lsz': [{'bot': l['bot'], 'top': l['top']} for l in X0.get('lsz', []) if not l.get('swept')],
            'ip': [z for z in X0.get('zones', []) if z.get('drawn')]}
    cur = {'chain': chain, 'R': R, 'anchor': b0, 'lvl': _levels(chain, R), 'active': None, 'X': X0}

    def alts_of(ch):
        return [a_ for a_ in (ch.get('alts') or ([{'alt': ch.get('alt'), 'chain': ch.get('alt_chain')}] if ch.get('alt_chain') else [])) if a_.get('alt') and a_.get('chain')]

    def confirm(s, i, t_a, op, since):
        """None = confirmed, else the reason it is not"""
        if s.get('alt') or i == 0:
            return None
        if s.get('category') == 'Reinforcement':
            # a rocket stands AHEAD of price in the move's direction (FA 8 trip-wire: 'trigger zone 2-4 zones ahead'; GS Law 6 'rockets at the next MoM zones'): a rung the move has
            # already passed by the day's anchor is not a new order of that day (D-141; M-61 GBPUSD: the Thursday ladder long stood 47 pips under Thursday's open)
            if (op >= s['entry']) if s['dir'] == 'LONG' else (op <= s['entry']):
                return f"the move already passed this rung (price {f(op)} beyond the rocket entry {f(s['entry'])}) - rockets stand ahead of price"
            return None
        z = s.get('anchor') or {}
        sd = 'bot' in z and 'top' in z and (z.get('src') == 'SD' or ('tf' in z and not z.get('liq')))     # an order block (supply / demand candle zone): one-time use
        brk = next((x for x in since if ((x['close'] < z['bot']) if s['dir'] == 'LONG' else (x['close'] > z['top']))), None) if sd else None
        if brk is not None:
            return f"anchor zone {f(z['bot'])}-{f(z['top'])} closed through {D.ts(brk['time'] + 3600000)} UTC (one-time use)"
        if (op <= s['entry']) if s['dir'] == 'LONG' else (op >= s['entry']):
            return f"the price at the anchor {f(op)} already on the far side of the entry {f(s['entry'])}"
        return None

    for i in range(5):
        t_a = b0 if i == 0 else (D.week_start_ms(monday) + i * 86400000 if DAY_CONFIRM == 'start' else D.day_anchor_ms(monday, i))
        t_L, t_e = D.day_anchor_ms(monday, i), D.week_start_ms(monday) + (i + 1) * 86400000
        b1 = D.closed_until(pair, '60', t_a)
        op = b1[-1]['close']
        since = [x for x in b1 if x['time'] >= b0]
        # ---- trading-day open: has the chain in force failed at a Decision Zone? (6.6 Step 4) -> its alternative is the chain
        if i > 0 and cur['active'] is None:
            for a_ in alts_of(cur['chain']):
                d_ = a_['alt']['dir']
                lv = cur['lvl'].get(d_)
                brk = next((x for x in b1 if x['time'] >= cur['anchor'] and ((x['close'] > lv[0]) if d_ == 'up' else (x['close'] < lv[0]))), None) if lv else None
                if brk is not None:
                    cur['active'] = dict(a_, level=lv[0], at=brk['time'] + 3600000)
                    audit.append(f"ALTERNATIVE CHAIN ACTIVE from the {DAYS[i]} trading-day open (6.6 Step 4): 1H close {'above' if d_ == 'up' else 'below'} {f(lv[0])} ({a_['alt'].get('decision_zone', '')}) "
                                 f"at {D.ts(cur['active']['at'])} UTC: " + ' -> '.join(c['shape'] for c in a_['chain'].get('chain', [])))
                    break
        view = cur['active']['chain'] if cur['active'] else cur['chain']
        d = next((x for x in view.get('days', []) if x['day'] == DAYS[i]), None) or next((x for x in chain['days'] if x['day'] == DAYS[i]), None)
        if d is not None:
            d = dict(d, shapes=list(d.get('shapes', [])))
            days.append(d)
        seg = _cut(view['path'], t_a, t_e)
        if i > 0 and len(seg) > 1:
            seg[0] = (t_a, op)
        if i > 0:
            dl = _day_line(view, d, monday, t_a, t_e, op, cur['X'])
            if dl:
                seg = dl
            elif E2.SESSION_PATH and len(seg) > 1:
                # P452 6.6 rules 1 / 6: the Asian session holds the day's open price ('extends or consolidates the Day N move'); the chain's own legs run from the London open
                rest = _cut(view['path'], t_L, t_e)
                seg = [(t_a, op), (t_L, op)] + rest[1:] if len(rest) > 1 else seg
        if cur['active'] is None and view.get('alt_chain'):
            q = _cut(view['alt_chain']['path'], t_a, t_e)
            if i > 0 and len(q) > 1:
                q[0] = (t_a, op)
            if len(q) > 1:
                alt_segs.append(q)
        if i > 0:
            audit.append(f"DAILY ANCHOR {DAYS[i]} trading-day open {D.ts(t_a)} UTC: price {f(op)}")
        kept, dropped = [], []
        wk_end = D.week_end_ms(monday)
        if i > 0 and cur['active'] is None and d is not None and d.get('shapes') == ['SS']:
            # L-52: a still-PENDING swing-scalp order keeps resting into the next day of an intact SS range (never mutate valid_to on already-filled trades)
            for q in keep:
                if q.get('shape') == 'SS' and not q.get('alt') and q.get('category') != 'Reinforcement' and q['valid_to'] >= t_a - 1 and q['valid_to'] < t_e \
                        and _status(q, max(q['valid_from'], q.get('day_anchor') or 0), t_a, pair) == 'pending' and confirm(q, i, t_a, op, since) is None:
                    q['valid_to'] = min(t_e, wk_end)
                    q['t1'] = max(q.get('t1') or 0, q['valid_to'])
        for s in [x for x in cur['R']['setups'] if (x.get('rest_from') or x['day']) == DAYS[i]]:
            why = None
            if cur['active'] is not None:
                if s.get('category') == 'Reinforcement':
                    p_ref = s.get('parent_ref')
                    parent_live = p_ref is not None and p_ref in keep and _status(p_ref, max(p_ref['valid_from'], p_ref.get('day_anchor') or 0), t_a, pair) == 'open'
                    if not parent_live:
                        why = f"invalidated-chain E4 rocket cancelled ({D.ts(cur['active']['at'])} UTC; parent not open)"
                elif s.get('alt') and s.get('trigger') and s['trigger']['dir'] == cur['active']['alt']['dir']:
                    s['alt'] = False
                    s['why'] = f"ALTERNATIVE chain ACTIVE since {D.ts(cur['active']['at'])} UTC: " + s['why'].split(': ', 1)[-1]
                    s.pop('trigger', None)
                elif s.get('alt'):
                    why = 'an alternative of another Decision Zone'
                else:
                    why = f"the chain failed at its Decision Zone ({D.ts(cur['active']['at'])} UTC) - its alternative is active"
            if why is None and s.get('clone'):
                live = next((q for q in reversed(keep) if q.get('dir') == s['dir'] and abs(q['entry'] - s['entry']) < 1e-9 and q.get('category') == s.get('category')), None)
                if live is not None:
                    live_st = _status(live, max(live['valid_from'], live.get('day_anchor') or 0), t_a, pair)
                    if live_st in ('pending', 'open'):
                        # Only extend valid_to while still PENDING (never drift valid_to on already-OPEN/FILLED trades!)
                        if live_st == 'pending' and cur['active'] is None:
                            live['valid_to'] = min(max(live['valid_to'], t_e), wk_end)
                            live['t1'] = max(live.get('t1') or 0, live['valid_to'])
                        dropped.append(s)
                        log.append(f"{DAYS[i]} {s['id']} {s['dir']} {f(s['entry'])}: NOT A NEW TRADE - {live['id']} still {live_st}: it keeps resting (L-52)")
                        continue
                if PHASE10_REENTRY and src_days is not None and pair != 'DXY':
                    # Parallel DXY -> [EURUSD || GBPUSD] Phase 10 mirror: both EU and GU invert DXY direction
                    want = {'LONG': 'SHORT', 'SHORT': 'LONG'}[s['dir']]
                    if (s['shape'], want) not in src_days.get(i, set()):
                        dropped.append(s)
                        log.append(f"{DAYS[i]} {s['id']} {s['dir']} {f(s['entry'])}: NOT A NEW TRADE - no {DAYS[i]} {s['shape']} {want} order on DXY source to mirror (Phase 10)")
                        continue
                s['clone'] = False
                s.pop('origin', None)
            why = why or confirm(s, i, t_a, op, since)
            if why is None and s.get('parent_ref') is not None and s['parent_ref'] not in kept and s['parent_ref'] not in keep:
                why = 'its parent was not confirmed'
            if why:
                dropped.append(s)
                log.append(f"{DAYS[i]} {s['id']} {s['dir']} {f(s['entry'])}: NOT CONFIRMED at {D.ts(t_a)} UTC - {why}")
            else:
                if i > 0:
                    s['day_anchor'] = t_a
                kept.append(s)
        if FLOW27 and len(seg) > 1:
            # Bar-verified Law-27 filter against actually OPEN live trades (never unfilled synthetic polyline)
            live_ = [q for q in keep if q.get('category') != 'Reinforcement' and not q.get('alt') and q['valid_to'] > t_a
                     and _status(q, max(q['valid_from'], q.get('day_anchor') or 0), t_a, pair) in ('pending', 'open')]
            kept = _flow27(pair, kept, live_, seg, t_a, t_e, log, f, DAYS[i], lambda q: _status(q, max(q['valid_from'], q.get('day_anchor') or 0), t_a, pair))
        keep += kept
        parts[i] = {'open': op, 'active': None if cur['active'] is None else (cur['active']['alt']['dir'], cur['active']['level'], cur['active']['at']),
                    'orders': [(s['dir'], s['entry'], s['sl'], s['tp']) for s in kept], 'dropped': len(dropped), 'seg0': seg[:1],
                    # D-142: the Phase 10 record of the day - (shape, direction) of the primary orders confirmed at this anchor; every DXY order, on EUR/USD its active mirrors (as e3_trades.build)
                    'keys': sorted({(s['shape'], s['dir']) for s in kept if not s.get('alt') and s.get('category') != 'Reinforcement' and (pair == 'DXY' or s.get('cascade'))})}
        # ---- London open (L-53): unified Layer-2 recompute — E1 zones + E2 chain/polyline + E3/E4 orders stay 100% synchronized
        if i > 0:
            Xi = _map_at(pair, monday, t_L, v1=False)
            new = _new_zones(Xi, have, b0)
            adds += [(t_L, DAYS[i], fam, z) for fam, z in new]
            if new:
                audit.append(f"DAILY ZONE UPDATE {DAYS[i]} London open {D.ts(t_L)} UTC (L-53): " + '; '.join(f"{fam} {f(z['bot'])}-{f(z['top'])}" for fam, z in new))
            # Also check Decision-Zone break through Asian session up to London open t_L
            if cur['active'] is None:
                bL = D.closed_until(pair, '60', t_L)
                for a_ in alts_of(cur['chain']):
                    d_ = a_['alt']['dir']
                    lv = cur['lvl'].get(d_)
                    brk = next((x for x in bL if x['time'] >= cur['anchor'] and ((x['close'] > lv[0]) if d_ == 'up' else (x['close'] < lv[0]))), None) if lv else None
                    if brk is not None:
                        cur['active'] = dict(a_, level=lv[0], at=brk['time'] + 3600000)
                        audit.append(f"DECISION ZONE BROKEN BY LONDON OPEN {DAYS[i]} {D.ts(t_L)} UTC: 1H close {'above' if d_ == 'up' else 'below'} {f(lv[0])} ({a_['alt'].get('decision_zone', '')})")
                        break
            reanch = None
            if cur['active'] is not None and REANCHOR:
                brk_dir = (cur['active'].get('alt') or {}).get('dir')
                Xi_full = _map_at(pair, monday, t_L)
                ch_i, R_i = _engines_at(pair, monday, t_L, reanchor_dir=brk_dir)
                opL = Xi_full['spot']
                # Cancel ALL pending orders (primary AND invalidated-chain E4 rockets) from the failed chain at t_L; NEVER cancel already-FILLED ('open'/'done') trades!
                for s in keep:
                    st_L = _status(s, max(s['valid_from'], s.get('day_anchor') or 0), t_L, pair)
                    if st_L != 'pending' or s['valid_to'] <= t_L:
                        continue
                    if s.get('category') == 'Reinforcement':
                        p_ref = s.get('parent_ref')
                        if p_ref is not None and _status(p_ref, max(p_ref['valid_from'], p_ref.get('day_anchor') or 0), t_L, pair) == 'open':
                            continue
                    s['valid_to'] = s['t1'] = max(t_L, s['valid_from'])
                    log.append(f"{DAYS[i]} {s['id']} {s['dir']} {f(s['entry'])}: CANCELLED (pending) at {DAYS[i]} London open - unified chain re-anchor")
                audit.append(f"UNIFIED CHAIN RE-ANCHORED at {DAYS[i]} London open {D.ts(t_L)} UTC on rebuilt map, price {f(opL)}: " + ' -> '.join(c['shape'] for c in ch_i.get('chain', [])))
                audit += ['  ' + a for a in ch_i['audit'] if not a.startswith('Primary Timeframe')]
                log += [f"{DAYS[i]} re-anchored run: {l}" for l in R_i['log']]
                cur = {'chain': ch_i, 'R': R_i, 'anchor': t_L, 'lvl': _levels(ch_i, R_i), 'active': None, 'X': Xi_full}
                d2 = next((x for x in ch_i.get('days', []) if x['day'] == DAYS[i]), None)
                if d2 is not None:
                    days[-1:] = [d2] if (days and days[-1]['day'] == DAYS[i]) else days[-1:] + [d2]
                seg = _cut(seg, t_a, t_L) if len(seg) > 1 else seg
                seg2 = _cut(ch_i['path'], t_L, t_e)
                if len(seg2) > 1 and seg2[0][0] == t_L:
                    seg2[0] = (t_L, opL)
                # Splice unified continuous polyline seamlessly through the exact London Open pivot (t_L, opL)
                pre_pts = [pt for pt in cont_path if pt[0] < t_L]
                post_pts = _cut(ch_i['path'], t_L, wk_end_all)
                if post_pts:
                    post_pts[0] = (t_L, opL)
                    cont_path = pre_pts + post_pts
                elif pre_pts:
                    cont_path = pre_pts + [(t_L, opL)]
                newk = []
                since_L = [x for x in D.closed_until(pair, '60', t_L) if x['time'] >= b0]
                for s in [x for x in R_i['setups'] if (x.get('rest_from') or x['day']) == DAYS[i] and not x.get('clone')]:
                    why = confirm(s, i, t_L, opL, since_L)
                    if why is None and s.get('parent_ref') is not None and s['parent_ref'] not in newk:
                        why = 'its parent was not confirmed'
                    if why:
                        log.append(f"{DAYS[i]} {s['id']} {s['dir']} {f(s['entry'])}: NOT CONFIRMED at re-anchor {D.ts(t_L)} UTC - {why}")
                    else:
                        s['day_anchor'] = t_L
                        s['valid_from'] = max(s['valid_from'], t_L)
                        newk.append(s)
                if FLOW27 and len(seg2) > 1:
                    live_L = [q for q in keep if q.get('category') != 'Reinforcement' and not q.get('alt') and q['valid_to'] > t_L
                              and _status(q, max(q['valid_from'], q.get('day_anchor') or 0), t_L, pair) == 'open']
                    newk = _flow27(pair, newk, live_L, seg2, t_L, t_e, log, f, DAYS[i], lambda q: _status(q, max(q['valid_from'], q.get('day_anchor') or 0), t_L, pair))
                keep += newk
                reanch = (t_L, [(s['dir'], s['entry'], s['sl'], s['tp']) for s in newk])
            else:
                cur['X'] = Xi
                cont_path = _sync_london_live_path(pair, Xi, d, (t_L, t_e, have['lsz']), cont_path)
            partsL[i] = {'adds': [(fam, round(z['bot'], 6), round(z['top'], 6)) for fam, z in new], 'reanchor': reanch}
        if len(seg) > 1:
            segs.append(seg)
    keep = [s for s in keep if s.get('parent_ref') is None or s['parent_ref'] in keep]
    trades = [q for q in keep if q.get('category') != 'Reinforcement' and not q.get('alt')]
    if E3.MAX_SETUPS is not None and len(trades) > E3.MAX_SETUPS:
        raw = lambda q: sum(v for _, v in (q.get('conf_parts') or []))
        for q in sorted(trades, key=lambda q: (-E3.DAY_IDX[q['day']], q.get('confidence', 0), raw(q)))[:len(trades) - E3.MAX_SETUPS]:
            keep = [x for x in keep if x is not q and x.get('parent_ref') is not q]
            log.append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: EMISSION_CAPPED - more than {E3.MAX_SETUPS} trades this week (L-04)")
    pfx = {'DXY': 'DX', 'EURUSD': 'EU', 'GBPUSD': 'GB'}[pair]     # one numbering for the week: every order a unique trade (L-52)
    keep.sort(key=lambda q: (E3.DAY_IDX[q['day']], q.get('day_anchor') or 0, 0 if q.get('parent_ref') is None else 1))
    n, na = 0, {}
    for q in keep:
        if q.get('alt'):
            tg = q['id'][2] if len(q['id']) > 2 and q['id'][2].isalpha() else 'A'
            na[tg] = na.get(tg, 0) + 1
            q['id'] = f"{pfx}{tg}{na[tg]}"
        else:
            n += 1
            q['id'] = f"{pfx}{n}"
    for q in keep:
        if q.get('parent_ref') is not None:
            q['parent'] = q['parent_ref']['id']
    # D-141: an alternative chain's order is a CONTINGENCY until its Decision Zone breaks (6.6 Step 4; 7S.2 'Map the SS->BS Transition Setup as a contingency') - once the alternative
    # is activated at a day's anchor its orders are drawn as live orders (D-132); a dormant contingency is not drawn as a position (it is not a trade - L-52 'one trade = one instance where
    # price hits the entry and then the take-profit'; M-61: the dormant alternative ladder long drawn on Thursday read as the week's Thursday trade) - it stays in the report
    cont = [q for q in keep if q.get('alt')]
    keep = [q for q in keep if not q.get('alt') and not (q.get('parent_ref') is not None and q['parent_ref'].get('alt'))]
    for q in cont:
        tr = q.get('trigger') or {}
        log.append(f"CONTINGENCY {q['id']} {q['day']} {q['shape']} {q['dir']} E {f(q['entry'])} SL {f(q['sl'])} TP {f(q['tp'])} - live only after a 1H close "
                   f"{'above' if tr.get('dir') == 'up' else 'below'} {f(tr['level']) if tr.get('level') is not None else '-'} ({tr.get('zone', '')}); not drawn unless activated")
    # Emit ONE continuous unbroken chronological polyline (zero disconnected floating stubs or flat horizontal Asian shelves)
    segs = [cont_path] if len(cont_path) > 1 else segs
    out = dict(chain)
    out.update(days=days, segments=segs, alt_segments=alt_segs, audit=audit, daily=parts, daily_L=partsL, n_real=len(days), zone_adds=adds)
    R2 = dict(R)
    R2.update(setups=keep, log=log, contingent=cont)
    return out, R2


def run(pair, monday, daily=False):
    X = _map(pair, monday)
    XD = _map('DXY', monday) if pair != 'DXY' else None
    chain, setups = engines(pair, monday, X, XD)
    if daily:
        src_days = _src_days('DXY', monday) if pair != 'DXY' else None
        chain, setups = daily_anchor(pair, monday, chain, setups, src_days)
    # the day tags of Engine 2 as label extents (same placement as e2_chain.pine: one row above the envelope, odd days one row higher when a tag is composite; two text lines each;
    # Pinebox draws the text from the label's point to the right, 1.65 one-hour bars per character) - Engine 3's labels keep clear of them
    import e3_trades as E3
    rch_ = EP.reach(X, chain)
    y_ceil_ = EP.e2_y_ceil(X, rch_)
    sky = EP.e2_sky_layout(monday, chain, y_ceil=y_ceil_, X=X, rch=rch_)
    if sky['avoid']:
        setups['avoid'] = sky['avoid']
    pts_p = [p for seg in (chain.get('segments') or [chain.get('path') or []]) for _, p in seg] + [s[k] for s in setups.get('setups', []) for k in ('sl', 'tp')]
    e2_env = (min(pts_p) - 0.01 * X['U'], max(pts_p) + 0.02 * X['U']) if pts_p else rch_
    extra = (_new_zones_pine(pair, monday, chain['zone_adds'], rch=e2_env) if chain.get('zone_adds') else []) + EP.pine_e2(pair, monday, chain, y_ceil=y_ceil_) + (E3.pine(pair, monday, setups) if E3 else []) + table(pair, monday, X, chain, setups)
    # the zones Engine 2 designates (bounds, pivot, targets, the from / to zone of every chain step): a V1 liquidity band among them is drawn by the tool even when it stands alone (D-107)
    des = [chain.get(k) for k in ('ceil', 'floor', 'pivot', 'target', 'target2', 'far_liq', 'near', 'far')] + [st.get(k) for st in chain['chain'] for k in ('frm', 'to')]
    X['e2_zones'] = [(z['bot'], z['top']) for z in des if isinstance(z, dict) and 'bot' in z]
    edges = [d[k] for d in chain['days'] for k in ('lo', 'hi')] + [q['entry'] for q in setups['setups']]      # ... and a band a day box ends on / a setup's entry stands on
    X['e2_zones'] += [(b['bot'], b['top']) for b in X['v1']['240']['liquidity'] if any(b['bot'] - 1e-9 <= e <= b['top'] + 1e-9 for e in edges)]
    src = EP.generate(pair, monday, X, extra, EP.reach(X, chain))
    return X, chain, setups, src + '\n' + '\n'.join('// ' + l for l in e2_report(pair, monday, chain) + [''] + report(pair, monday, X, chain, setups)) + '\n'


FAMILY = {'SS': 'SS', 'RWL': 'SS', 'PRWL': 'SS', 'STORM': 'SS', 'BS': 'BS', 'PBS': 'BS', 'R': 'R', 'RS': 'R', 'WL': 'WL', 'WLS': 'WL', 'PWL': 'WL'}
MASTER = ['SS', 'BS', 'R', 'WL']


def divergence(core, own):
    """E3C 10.7 'The 35% Divergence Rule (FLAG ONLY - never override)': per day, the DXY chain's shape family against the pair's OWN chain (the pair's bounds read without the DXY lead):
    'Shape-family alignment (SS~SS/RWL/STORM/PRWL; BS~BS/PBS; R; WL~WL/WLS/PWL) OR +-1 step on master SS->BS->R->WL; divergence = (5-aligned)/5; missing day = not-aligned;
    <= 0.35 -> VALIDATED else -> DIVERGED, flag only'. The DXY translation stays the pair's chain (P533 9.13 'Do NOT override the DXY direction')."""
    cd = {d['day']: d for d in core.get('days', [])}; od = {d['day']: d for d in own.get('days', [])}
    aligned, rows = 0, []
    for day in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri'):
        a, b = cd.get(day), od.get(day)
        ok = False
        if a and b:
            fa, fb = {FAMILY.get(x, x) for x in a['shapes']}, {FAMILY.get(x, x) for x in b['shapes']}
            ok = bool(fa & fb) or any(abs(MASTER.index(x) - MASTER.index(y)) <= 1 for x in fa for y in fb if x in MASTER and y in MASTER)
        aligned += ok
        rows.append(f"{day} {'+'.join(a['shapes']) if a else '-'} / {'+'.join(b['shapes']) if b else '-'}{'' if ok else ' (not aligned)'}")
    dv = (5 - aligned) / 5
    return {'value': dv, 'state': 'VALIDATED' if dv <= 0.35 else 'DIVERGED', 'rows': rows, 'own_dir': own.get('bdir')}


CASCADE = {'DXY': 'native', 'EURUSD': 'DXY->EU', 'GBPUSD': 'DXY->GU (+0.75p shield)'}
# Canon GS Part 10 session clock in America/New_York (ET) converted dynamically to UTC per week (EST/EDT safe)
_SES_ET = (
    ('London Open', (2, 0), (5, 0)),
    ('London/NY Overlap', (8, 0), (10, 0)),
    ('NY Open', (8, 30), (10, 0)),
    ('NY Mid', (10, 0), (14, 0)),
)


def session_utc_map(monday):
    import datetime as dt
    d = dt.date.fromisoformat(monday)
    out = {}
    for name, (sh, sm), (eh, em) in _SES_ET:
        t0 = dt.datetime(d.year, d.month, d.day, sh, sm, tzinfo=D.NY).astimezone(dt.timezone.utc)
        t1 = dt.datetime(d.year, d.month, d.day, eh, em, tzinfo=D.NY).astimezone(dt.timezone.utc)
        out[name] = f"{t0.strftime('%H:%M')}-{t1.strftime('%H:%M')}"
    return out


def e2_report(pair, monday, chain):
    """P533 6.9 'Engine 2 Output Format (Report Section 17) ... MUST include all of the following components': the audit trail of the chain as Engine 2 wrote it (current shape, bounds,
    4H validation, direction, timing, every extension with its trigger, alternative chains, consolidation phase), the day-by-day decomposition in the canon's line format ('the DIRECT INPUT
    to Engine 3's Day-Level Bridge') and the weekly chain line. Carried in the Pine as comments, in front of the Engine 3 report (6.7 RULE 2 'No Chain Without Audit Trail') (D-126)."""
    o = [f"ENGINE 2 - MACRO SHAPE CHAIN MAP | WEEK OF {monday} | {PNAME[pair]}"]
    o += [a for a in chain.get('audit', [])]
    P = E2.protocols(monday)
    if P is not None:                                     # P533 Part V item 14 'Volatility Trigger Summary' (Protocols D / E / F / G, P452:1443-1446), as of the anchor
        o.append('--- VOLATILITY TRIGGERS (as of the anchor) ---')
        for n in P['D']['latest_notes']:
            o.append(f"Protocol D {n['term']} note: " + (f"{n['close_et']} ET bid-to-cover {n['bid_to_cover']:.2f}" + (' >= 2.6x -> VOLATILITY TRIGGER' if n['trigger'] else '') if 'bid_to_cover' in n else n.get('status', 'NO DATA')))
        o.append('Protocol D auctions this week: ' + ('; '.join(f"{a['close_et']} ET {a['type']} {a.get('original_term') or a['term']}" for a in P['D']['week_auctions']) or 'none announced'))
        g = P['G']['latest']
        o.append('Protocol G EIA crude: ' + (f"week ending {g['week_ending']} change {g['change_mb']:+.3f}M vs previous {g['previous_change_mb']:+.3f}M, deviation {g['deviation_mb']:+.3f}M"
                                             + (' >= 5M -> VOLATILITY TRIGGER' if g['trigger'] else '') if isinstance(g, dict) else str(g)) + f" | this week's release {P['G']['week_release']['release_et']} ET")
        e_ = P['E']
        o.append('Protocol E ON RRP: ' + (f"{e_['current']['date']} accepted USD {e_['current']['accepted_bn']:.3f}bn vs {e_['previous']['date']} USD {e_['previous']['accepted_bn']:.3f}bn, change {e_['change_bn']:+.3f}bn"
                                           + (' - contraction >= USD 50bn -> VOLATILITY TRIGGER' if e_['trigger'] else '') if e_.get('status') == 'OK' else e_.get('status', 'NO DATA'))
                 + ' | Protocol F red folder: ' + P['F']['status'])
    o.append('--- DAY-BY-DAY DECOMPOSITION ---')
    for d in chain.get('days', []):
        o.append(f"{d['day']}: {' + '.join(d['shapes'])} {d['dir']} | Key Zone: {d['key']} | Triggers: {'; '.join(d['triggers'])} | Confidence: {int(round(d['conf'] * 100))}%")
    o.append('--- WEEKLY SHAPE CHAIN VISUALIZATION ---')
    o.append(f"{PNAME[pair]}: " + ' -> '.join(f"{d['day']}: {' + '.join(d['shapes'])} {d['dir']}" for d in chain.get('days', [])))
    return o


def report(pair, monday, X, chain, R):
    """E3C 8.13 'The E3 Output Format (FULL)' + Phase 8 label law (BE1-BE12): weekly execution calendar (every day covered or 'No qualifying setups - [reason]'), the setups by category with
    DAY / SESSION WINDOW / SHAPE TRIGGER / SETUP CATEGORY / ANCHOR HIT WINDOW (the E2-designated session bracket of the setup's day, R3 law), parent reference on reinforcements (BE9),
    daily session notes with the day's catalysts (BE8), the profit-taking law (BE11), every discard with its reason (Phase 12), weekly stats with the f(T) acceptance line (E3C:996).
    Carried at the end of the Pine as comments: one command -> one file."""
    f = (lambda v: '%.3f' % v) if pair == 'DXY' else (lambda v: '%.5f' % v)
    S = [s for s in R.get('setups', []) if not s.get('clone')]
    rep = {}
    for s in R.get('setups', []):
        if s.get('clone'):
            rep.setdefault(s['origin']['id'], []).append(s['day'])
    days = chain.get('days', [])
    name = lambda a: (a.get('label') or a.get('name') or 'liquidity rung')
    cls = lambda a: (a.get('kind') or (a.get('mech') or {}).get('bom') or ('LSZ' if (a.get('sweep') or a.get('lsz')) else 'LQZ' if (a.get('liq') or 'tf' not in a) else 'IP'))
    o = [f"ENGINE 3 - FULL-SPECTRUM TRADE MAP | WEEK OF {monday} | {PNAME[pair]}", '',
         '=== WEEKLY EXECUTION CALENDAR ===', 'Day | Pair | Dir | Setup Type | Entry | Shape | Session | Conf | Notes']
    for d in days:
        rows = [s for s in S if s['day'] == d['day']]
        for s in rows:
            note = (f"if {s['parent']}" if s.get('parent') else '') + (f" repeated {', '.join(rep[s['id']])}" if rep.get(s['id']) else '') + (f" rests from {s['rest_from']}" if s.get('rest_from') else '')
            o.append(f"{d['day']} | {PNAME[pair]} | {s['dir']} | {s['category']} | {f(s['entry'])} | {s['shape']} | {s['session']} | {s['confidence']} | {s['id']}{' ' + note.strip() if note.strip() else ''}")
        if not rows:
            # E3C 8.13 'every day covered or "No qualifying setups - [reason]"': a day that carries only per-day repeats lists them; a day whose orders fell to the 11-trade limit says so
            reps = [f"{s['origin']['id']} {s['dir']} {f(s['entry'])}" for s in R.get('setups', []) if s.get('clone') and s['day'] == d['day']]
            capped = any(l.startswith(d['day'] + ' ') and 'EMISSION_CAPPED' in l for l in R.get('log', []))
            if reps:
                o.append(f"{d['day']} | {PNAME[pair]} | - | Swing Scalp (repeat) | - | {'+'.join(d['shapes'])} | London Open | - | per-day repeats: {'; '.join(reps)}")
            else:
                why = 'the orders of this day fell to the 11-trade limit of the week (EMISSION_CAPPED, see DISCARDED)' if capped else "no anchor of this day's shape passed the gates (see DISCARDED)"
                o.append(f"{d['day']} | {PNAME[pair]} | - | - | - | {'+'.join(d['shapes'])} | - | - | No qualifying setups - {why}")
    for d_ in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri'):
        if not any(d['day'] == d_ for d in days):
            o.append(f"{d_} | {PNAME[pair]} | - | - | - | - | - | - | No qualifying setups - Engine 2 gives this day no shape (chain confidence under 25%)")
    for title, cats in (('HTF SWING SETUPS', ('HTF Swing', 'Reversal')), ('SWING SCALP SETUPS', ('Swing Scalp',)), ('REINFORCEMENT ENTRIES', ('Reinforcement',)), ('TRANSITION SETUPS', ('Transition',))):
        rows = [s for s in S if s['category'] in cats]
        o += ['', f"--- {title} ---"] + ([] if rows else ['none'])
        for s in rows:
            a = s['anchor']; dd = next((d for d in days if d['day'] == s['day']), None)
            o.append(f"{s['id']} | {PNAME[pair]} | {s['dir']} | {s['category']} | Day: {s['day']} | Session: {s['session']} | Shape: {s['shape']}")
            o.append(f"  Entry: {f(s['entry'])} | SL: {f(s['sl'])} | TP: {f(s['tp'])} | RRR: {s['rrr']:.2f}{(' / blended ' + format(s['rrr_blended'], '.2f')) if s.get('rrr_blended') else ''} | Quality: {s.get('quality', '-')} | Confidence: {s['confidence']}")
            o.append(f"  Anchor Zone: {name(a)} [{cls(a)}{', tested ' + str(a['mit']) + 'x' if a.get('mit') is not None else ''}] | Shape Trigger: {s['shape']} @ {s['day']} {s['session']} | Day Catalysts: {', '.join(dd['triggers']) if dd and dd.get('triggers') else 'none listed'}")
            o.append(f"  Audit Trail: {s['why']} | attempts {s.get('attempts', 1)}")
            ses_utc = session_utc_map(monday)
            o.append(f"  Cascade Source: {CASCADE[pair]} | Parent Trade Ref: {s.get('parent') or '-'} | Anchor Hit Window: {s['day']} {s['session']} {ses_utc.get(s['session'], '')} UTC" + (f" (order rests from {s['rest_from']})" if s.get('rest_from') else '') + (f" | repeated: {', '.join(rep[s['id']])}" if rep.get(s['id']) else ''))
            # E3C 12.2 floor invariants (checkMirrorFloorV45): 'Floor: RRR >= 2.5 | Session bracket valid | SL envelope (within GOLDEN_SL_MAX_PIPS = 9.5)' - reported per setup as flags
            # (his own golden GBP/USD stops are 10.6-14.1 pips, so the envelope is a flag here, not a discard); E3C 12.3 CS-1: the stop against the day's open of the E2 path
            slp = abs(s['entry'] - s['sl']) / EP.D.PIP[pair] if hasattr(EP, 'D') else s.get('sl_pips', 0)
            if s.get('six'):
                o.append(f"  Direction validation (E3C 8.18): {s['six'][0]} of 6 disagree - " + ', '.join(f"{k}={v or '-'}" for k, v in s['six'][1]))
            o.append(f"  Floor invariants (E3C 12.2): RRR {'>= 2.5 ok' if s['rrr'] >= 2.5 else '< 2.5'} | session bracket = the E2 step's days | SL envelope 9.5p: {'inside' if slp <= 9.5 + 1e-9 else f'OUTSIDE ({slp:.1f}p)'}"
                     + (f" | ALT trigger: 1H close {'above' if s['trigger']['dir'] == 'up' else 'below'} {f(s['trigger']['level'])} ({s['trigger']['zone']})" if s.get('trigger') else ''))
    o += ['', '--- DAILY SESSION NOTES ---']
    for d in days:
        o.append(f"{d['day']}: {'+'.join(d['shapes'])} {d['dir']} | key zone {d['key']} | range {f(d['lo'])}-{f(d['hi'])} | confidence {int(round(100 * d['conf']))}% | catalysts: {', '.join(d.get('triggers') or []) or 'none listed'}")
    o.append('Weekend: Close ALL positions by NY close Friday - per pair')
    dv = chain.get('divergence')
    if dv is not None:
        o += ['', f"--- CASCADE (E3C 10.7, flag only) --- divergence {dv['value']:.2f} -> {dv['state']} | DXY chain / pair's own chain per day: " + ' | '.join(dv['rows'])
              + f" | pair's own breakout direction: {dv['own_dir'] or 'none'}"]
    o += ['', '--- DISCARDED (reason on every discard) ---'] + ([l for l in R.get('log', [])] or ['none'])
    rr = sorted(s['rrr'] for s in S)
    med = (rr[len(rr) // 2] if len(rr) % 2 else (rr[len(rr) // 2 - 1] + rr[len(rr) // 2]) / 2) if rr else 0.0
    n = lambda c: sum(1 for s in S if s['category'] in c)
    o += ['', '--- WEEKLY STATS ---',
          f"Total Setups: {len(S)} | HTF: {n(('HTF Swing', 'Reversal'))} | Scalps: {n(('Swing Scalp',))} | Reinforcements: {n(('Reinforcement',))} | Transitions: {n(('Transition',))}",
          f"Average RRR: {(sum(rr) / len(rr)) if rr else 0.0:.2f} | Median RRR: {med:.2f}",
          f"f(T) Acceptance (E3C:996: 8 per pair minimum): {len(S)} setups on {PNAME[pair]} - {'met' if len(S) >= 8 else 'NOT met'}"]
    return o


ACCENT = {'DXY': ('20,20,40', '100,150,255'), 'EURUSD': ('10,30,60', '80,140,255'), 'GBPUSD': ('40,15,50', '180,100,220')}       # P533 10.10 pair accent colours
PNAME = {'DXY': 'DXY', 'EURUSD': 'EUR/USD', 'GBPUSD': 'GBP/USD'}


def table(pair, monday, X, chain, R):
    """P533 Part X 10.7 'TABLE: 2x17' (position.top_right; background color.new(color.black, 10); border RGB 40,40,45): row 0 header (TRIDENT v8 | pair + week), 1 chain + confidence,
    2 alternative chain + confidence, 3 day-by-day shape, 4 ZONES header, 5-9 IP zones (five rows, top to bottom: PG4), 10 TRADES header, 11-13 short trade (entry / SL | TP / day + RRR),
    14-16 long trade; price format 10.9 (DXY #.##, pairs #.####); PG5 exact row indexing"""
    import datetime as dt
    f = (lambda v: '%.2f' % v) if pair == 'DXY' else (lambda v: '%.4f' % v)
    m0 = dt.date.fromisoformat(monday); m1 = m0 + dt.timedelta(days=4)
    wk = f"{m0.strftime('%b')}{m0.day}-{(m1.strftime('%b') if m1.month != m0.month else '')}{m1.day}"
    ch = chain.get('chain') or []
    alt = chain.get('alt') or {}
    altc = chain.get('alt_chain') or {}
    rows = [('PLUTUS VISION V4', f"{PNAME[pair]} {wk}"),
            ('Chain', (' -> '.join(c['shape'] for c in ch) or '-') + (f" | {int(round(100 * ch[-1]['cum']))}%" if ch else '')),
            ('Alt chain', ((' -> '.join(c['shape'] for c in altc.get('chain', [])) + (f" | {int(round(100 * alt['conf']))}%" if alt.get('conf') is not None else '')) if altc.get('chain') else '-')),
            ('Days', ' | '.join(f"{d['day']} {'+'.join(d['shapes'])}" for d in chain.get('days', [])) or '-'),
            ('ZONES', '')]
    spot = X['spot']
    zs = sorted([z for z in X['zones'] if z.get('drawn')], key=lambda z: min(abs(z['bot'] - spot), abs(z['top'] - spot)))[:6]
    zs.sort(key=lambda z: -z['top'])
    for k in range(6):
        rows.append((zs[k]['name'], f"{f(zs[k]['bot'])}-{f(zs[k]['top'])} | {zs[k]['degree']} | {zs[k]['zfp']} ZFP") if k < len(zs) else ('-', '-'))
    rows.append(('TRADES', ''))
    S = [s for s in ((R or {}).get('setups', []) if isinstance(R, dict) else []) if not s.get('clone') and not s.get('alt')]
    if not S:
        rows.append(('Active Setups', 'None qualified (GOD_TIER/HIGH gate)'))
    else:
        for t in S[:8]:
            qtag = '[GOD] ' if t.get('quality') == 'GOD_TIER' else ''
            rows.append((f"{qtag}{t['id']} {t['dir']} {t['day']} {t['shape']}", f"E {f(t['entry'])} | SL {f(t['sl'])} | TP {f(t['tp'])} ({t['rrr']:.1f}R)"))
    n_rows = len(rows)
    hb, ht = ACCENT[pair]
    o = ['    if show_tbl', f'        var table tb = table.new(position.top_right, 2, {n_rows}, bgcolor=color.new(color.black, 12), border_color=color.rgb(40,40,45), border_width=1)']
    trades_hdr_idx = 5 + 6
    for i, (a, b) in enumerate(rows):
        head = i in (0, 4, trades_hdr_idx)
        bg = f"color.rgb({hb})" if head else 'color.new(color.black, 10)'
        tc = f"color.rgb({ht})" if head else 'color.white'
        for col_, txt in ((0, a), (1, b)):
            o.append(f'        table.cell(tb, {col_}, {i}, "{txt}", text_color={tc}, bgcolor={bg}, text_size=size.tiny, text_halign=text.align_left)')
    return o


if __name__ == '__main__':
    monday, pair = sys.argv[1], sys.argv[2]
    args_ = [a for a in sys.argv[1:] if not a.startswith('--')]
    out = args_[2] if len(args_) > 2 else os.path.join(HERE, 'out', f'PLUTUS_{pair}_{monday}.pine')
    daily = '--weekly' not in sys.argv              # daily anchoring is the default (D-131, L-47); --weekly = every order fixed at the Monday anchor
    X, chain, setups, src = run(pair, monday, daily=daily)
    with open(out, 'w') as fh:
        fh.write(src)
    print(out)
