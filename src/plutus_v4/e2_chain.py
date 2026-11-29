"""e2_chain.py - ENGINE 2: the macro shape chain, forward-mapped at the Monday anchor from the Engine 1 map (P533 Part VI :1725-2057 = E2X; FA 8-9; P533 2.2 / 2.2.1).
Rebuilt 2026-11-26 after the G2 audit (audit/G2_audit_engines.md B-08: the previous version planned a fixed week template). The chain is EXTENDED shape by shape from the canon tables:
  Step 1  current_shape()   matrix 6.2, rows in order with their ZFP conditions, on the 1H bars of the last pre-anchor sessions (E2X:7 'MUST be performed on the 1H timeframe';
                            E2X:165 'identify the current macro shape ... Determine which shape best describes the current price-zone relationship'); FA 9 conservation of energy
  Step 2  bounds(), branch() 6.5 anchoring; 6.4 / 6.4.1 ZFP-conditioned transitions; 6.4.2 MoM decision tree chosen by the Zone Reaction Counter (P533:1154-1161 + E3C:157-162 lifecycle);
                            BoM zones always react (E2X:149); priority rule (P533:1161); key rule 'swing scalp valley' (E2X:235); durations 6.8 / 6.4.2 / FA 9; trading speed 6.10
  Step 3  extend            shape by shape: trigger zone, ZFP, next shape, confidence per extension; max 5 shapes; stop under 25% cumulative confidence (E2X:169); later days stay undesignated
  Step 4  alternative       the Decision Zone, its threshold, the alternative chain and its confidence (E2X:171)
  Step 5  days              shape(s), direction, key zone, triggers (the expiry cuts of the day: P533 2.2 Spring Release), confidence; raw + adjusted timing (E2X:173, :301-302);
                            pairs: same shapes, inverted direction, own zones (E2X:178-196)
Direction when bias is unclear: pressure reading (E2X:253-258), then the 4H storyline tiebreaker, validated by the 6-check (E2X:149 -> E3C:1082-1095).
No price literal; every level is an Engine 1 zone edge, a liquidity band of the sealed V1 or a sweep zone."""
import datetime as dt
import e1_data as D, e1_pillars as P, e1_sd as SD

NY = D.NY
CONF = {'VERY HIGH': 0.90, 'HIGH': 0.80, 'MODERATE-HIGH': 0.65, 'MODERATE': 0.50, 'LOW-MOD': 0.35}    # word tiers of 6.2 / 6.4 / 6.4.1 as the numbers 6.6 Step 3 needs (D-35)
DAYS = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri')
TF_RANK = {'15': 0, '30': 1, '60': 2, '240': 3}
SS_SWING = 2                                     # sessions per swing of a consolidation (E2X:21 'Each swing typically spans 1-3 trading sessions')
PIERCING = ('BS', 'PBS', 'WL', 'PWL', 'RWL', 'PRWL')
MICRO_STATES = ('WICK_RWL', 'BODY_WL', 'BODY_CONSOL_R', 'PIERCE_R', 'CLEAN_BREAK_PBS')
TIMING_MODES = ('CLOCK_ANCHORED', 'UNSCHEDULED', 'PRICE_TRIGGERED_LIVE_5M_LOCK')
# P533:1967-1971 Timeframe Element Matching: '4H source -> 4H target (1H acceptable as similar element - they react interchangeably with 4H being dominant)'; '1H source -> 1H target
# (30m acceptable)' and P533:2276 '1H/4H can be used interchangeably'; '30m source -> 30m target (15m acceptable)'; '15m source -> 30m or 1H target (up to 2 TF dimensions higher)' (N-11)
TF_MATCH = {'240': ('240', '60'), '60': ('60', '240', '30'), '30': ('30', '15'), '15': ('30', '60')}
PIERCE_ORDER = {'FAIL': 0, 'PIERCED': 1, 'BREAK-RETURN': 2, 'SLOW': 3}      # how soon the bound goes (6.4.1 / 6.4.2 branch texts)
SS_MIN_SESSIONS = 2          # 6.8 'SS ... 2-5 sessions'
SPEED_4H_HOURS = False       # W7 Dual Timing: eliminate +12h/+30h post-peak lag bloat; anchor peaks to real institutional clocks
BS_SESSIONS = 2              # W7 Dual Timing: London -> NY Option Cut / London Fix (1-2 active sessions without artificial multi-day lag)
SLOW_DAYS = 2                # 6.4.2 / 6.10.5 'slow consolidation ... 2-4 days'
FA9_DAYS = 1                 # FA 9 'EXPECT 1-2 FULL DAYS OF HTF CONSOLIDATION'


def _ms(d, h, mi=0):
    return int(dt.datetime(d.year, d.month, d.day, h, mi, tzinfo=NY).timestamp() * 1000)


def _skey(t):
    """P533 2.2.1 sessions, New York time: London 02:00-12:00, NY 12:00-17:00; Tokyo 17:00-02:00 belongs to the next trading day"""
    x = dt.datetime.fromtimestamp(t / 1000, NY)
    if 2 <= x.hour < 12:
        return (x.date(), 1, 'LON')
    if 12 <= x.hour < 17:
        return (x.date(), 2, 'NY')
    d = x.date() + dt.timedelta(days=1) if x.hour >= 17 else x.date()
    while d.weekday() >= 5:
        d += dt.timedelta(days=1)
    return (d, 0, 'TKY')


def week_sessions(monday):
    """the sessions after the anchor (Monday London open) to Friday 17:00 NY"""
    m = dt.date.fromisoformat(monday)
    out = []
    for i in range(5):
        d = m + dt.timedelta(days=i)
        if i > 0:
            out.append({'s': 'TKY', 'i': i, 't0': _ms(d - dt.timedelta(days=1), 17), 't1': _ms(d, 2)})
        out.append({'s': 'LON', 'i': i, 't0': _ms(d, 2), 't1': _ms(d, 12)})
        out.append({'s': 'NY', 'i': i, 't0': _ms(d, 12), 't1': _ms(d, 17)})
    b0 = D.boundary_ms(monday)
    return [s for s in out if s['t1'] > b0]                  # a chain re-anchored at a later London open (D-136): the sessions before it are past


def _sidx(S, day, name):
    return next(k for k, s in enumerate(S) if s['i'] == day and s['s'] == name)


def past_sessions(pair, monday, n=6):
    g = {}
    for b in D.closed(pair, '60', monday)[-24 * 8:]:
        g.setdefault(_skey(b['time']), []).append(b)
    return [{'key': k, 'name': f"{k[0].isoformat()[5:]} {k[2]}", 'bars': g[k]} for k in sorted(g)[-n:]]


def session_events(ses, zones):
    """the 6.2 signatures inside one session, on its 1H bars: BS = a 1H CLOSE through a zone from the other side, still beyond at the session close
    (E2X:26 'Breakout confirmed by sustained move beyond the zone (15+ minutes)'); WL = a 1H wick through the zone's far edge with every 1H close back (E2X:35 'spike-and-reject')"""
    b = ses['bars']
    o, c = b[0]['open'], b[-1]['close']
    cl = [x['close'] for x in b]
    lo, hi = min(x['low'] for x in b), max(x['high'] for x in b)
    bs, wl = [], []
    for z in zones:
        if o > z['top'] and c < z['bot'] and any(x < z['bot'] for x in cl):
            bs.append((z, 'down'))
        elif o < z['bot'] and c > z['top'] and any(x > z['top'] for x in cl):
            bs.append((z, 'up'))
        elif o >= z['bot'] and lo < z['bot'] and min(cl) >= z['bot']:
            wl.append((z, 'down'))
        elif o <= z['top'] and hi > z['top'] and max(cl) <= z['top']:
            wl.append((z, 'up'))
    return {'name': ses['name'], 'key': ses['key'], 't0': b[0]['time'], 'o': o, 'c': c, 'lo': lo, 'hi': hi, 'bs': bs, 'wl': wl}


def counter(rx, strong=True):
    """P533:1154-1160 Zone Reaction Counter (strong reactions): 0 Virgin, 1-2 Active, 3+ Depleted; E3C:157-162 lifecycle: 'the fourth+ strong battle -> FORTRESS ... 95% direction flip -
    the immovable liquidity structure' (only where strong reactions are what is counted: IP zones; S/D zones count taps)"""
    if strong and rx >= 4:
        return 'Fortress'
    return 'Virgin' if rx == 0 else 'Active' if rx <= 2 else 'Depleted'


def _nearest_ip_meta(z, X):
    """Attach overlapping/nearest E1 IP zone ZFP & score so S/D or LSZ bounds still obey E1 Institutional Pressure."""
    if z is None or X is None or not X.get('zones'):
        return None, None
    U = X['U']
    mid = (z['bot'] + z['top']) / 2.0
    ov = [q for q in X['zones'] if q['bot'] - 0.15 * U <= z['top'] and q['top'] + 0.15 * U >= z['bot']]
    if not ov:
        ov = sorted(X['zones'], key=lambda q: abs((q['bot'] + q['top']) / 2.0 - mid))[:1]
    if not ov:
        return None, None
    best = min(ov, key=lambda q: abs((q['bot'] + q['top']) / 2.0 - mid))
    return best.get('zfp_num'), best.get('score', 6.0)


def info(z, X=None):
    """the class of an Engine 1 zone as Engine 2 reads it: IP zone (ZFP, score, BoM/MoM, strong reactions), supply/demand zone (with inherited E1 IP ZFP), sweep zone"""
    if z is None:
        return None
    if z.get('sweep'):
        iz, isc = _nearest_ip_meta(z, X)
        return {'src': 'LSZ', 'cls': 'LSZ', 'rx': 0, 'counter': 'Virgin', 'zfp': z.get('zfp_num', iz), 'score': z.get('score', isc or 6.0), 'tf': None}
    if 'kind' in z and 'tf' in z:
        iz, isc = _nearest_ip_meta(z, X)
        return {'src': 'SD', 'cls': z['kind'], 'rx': z['mit'], 'counter': counter(z['mit'], strong=False), 'zfp': z.get('zfp_num', iz), 'score': z.get('score', isc or 6.0), 'tf': z['tf']}
    m = z.get('mech', {})
    return {'src': 'IP', 'cls': m.get('bom', 'MoM'), 'rx': m.get('reactions', 0), 'counter': counter(m.get('reactions', 0)), 'zfp': z.get('zfp_num'), 'score': z.get('score', 6.0), 'tf': None}


def _sweep_bound(X, up, pair=None):
    """a side with no qualifying zone is bounded by its nearest unswept sweep zone wholly beyond spot; GBPUSD gets +0.75p Front Liquidity Shield (FA 10)."""
    U, spot = X['U'], X['spot']
    shield = (0.75 * D.PIP['GBPUSD']) if pair == 'GBPUSD' else 0.0
    side = 'Supply-side' if up else 'Demand-side'
    lv = sorted([z['level'] for z in X['lsz'] if z['side'] == side and not z['swept'] and not z.get('swept_recent')
                 and ((z['level'] - 0.05 * U > spot) if up else (z['level'] + 0.05 * U < spot))], reverse=not up)
    if not lv:
        return None
    cl = [lv[0]]
    for p in lv[1:]:
        if abs(p - cl[-1]) <= 0.05 * U + 1e-12:
            cl.append(p)
    ext = (max(cl) + shield) if up else (min(cl) - shield)
    return {'bot': lv[0] - 0.10 * U if up else lv[0] - shield, 'top': lv[0] + shield if up else lv[0] + 0.10 * U, 'ext': ext, 'reach': ext + 0.10 * U if up else ext - 0.10 * U, 'sweep': True, 'gu_shield': shield > 0, 'name': 'Liquidity Sweep Zone'}


def bounds(X, pair=None):
    """6.5 bounding zones: prioritize E1 IP zones (carrying live continuous ZFP & score) within 0.40*U so E1 ZFP governs E2 causally; fall back to 4H/1H S/D (inheriting nearest IP ZFP) or unswept LSZ. Applies GBPUSD +0.75p Front Liquidity Shield."""
    spot, U = X['spot'], X['U']
    shield = (0.75 * D.PIP['GBPUSD']) if pair == 'GBPUSD' else 0.0
    above = sorted([z for z in X['zones'] if z['bot'] > spot], key=lambda z: z['bot'])
    below = sorted([z for z in X['zones'] if z['top'] < spot], key=lambda z: -z['top'])
    pivot = next((z for z in X['zones'] if z['bot'] <= spot <= z['top']), None)
    if pivot is None and 'v1' in X:
        lq = sorted(X['v1']['240']['liquidity'], key=lambda b: 0.0 if b['bot'] <= spot <= b['top'] else min(abs(b['bot'] - spot), abs(b['top'] - spot)))
        if lq and (0.0 if lq[0]['bot'] <= spot <= lq[0]['top'] else min(abs(lq[0]['bot'] - spot), abs(lq[0]['top'] - spot))) <= 0.30 * U:
            pivot = {'bot': lq[0]['bot'], 'top': lq[0]['top'], 'name': '4H liquidity (pivot)', 'liq': True}
    sd = [q for q in X['sd'] if q['tf'] in ('240', '60')]
    grade = lambda q: q.get('excursion', 0.0) >= (0.50 if q['tf'] == '240' else 0.30) * U
    pool = [q for q in sd if grade(q)] or sd

    def _attach_ip(z):
        if z is None or ('zfp_num' in z and z['zfp_num'] is not None):
            return z
        iz, isc = _nearest_ip_meta(z, X)
        out = dict(z)
        if iz is not None:
            out['zfp_num'] = iz
            out['score'] = isc
        return out

    def pick(ips, up):
        # Prioritize E1 IP zones within 0.45*U (any ZFP — weak >45% IP zones MUST be visible to branch() so ZFP drives breakouts!)
        z_ip = next((q for q in ips if q['score'] >= 6 and min(abs(q['bot'] - spot), abs(q['top'] - spot)) <= 0.45 * U), None)
        if z_ip is not None:
            return z_ip
        cands = sorted([q for q in pool if q['type'] == ('Supply' if up else 'Demand') and ((q['bot'] > spot) if up else (q['top'] < spot))], key=lambda q: q['bot'] if up else -q['top'])
        if cands:
            c0 = dict(cands[0], name=cands[0]['label'])
            if shield > 0:
                c0['top'] = c0['top'] + shield if up else c0['top']
                c0['bot'] = c0['bot'] - shield if not up else c0['bot']
                c0['gu_shield'] = True
            return _attach_ip(c0)
        return _attach_ip(_sweep_bound(X, up, pair=pair) or (ips[0] if ips else None))

    def edge(z, up):
        if z is None or z.get('reach') is not None or (info(z, X) or {}).get('counter') == 'Depleted':
            return z
        lv = [l['level'] for l in X['lsz'] if not l['swept'] and l['side'] == ('Supply-side' if up else 'Demand-side') and z['bot'] - 1e-9 <= l['level'] <= z['top'] + 1e-9]
        return dict(z, reach=(max(lv) + 0.10 * U + shield) if up else (min(lv) - 0.10 * U - shield), edge_sweep=True) if lv else z
    return {'ceil': edge(pick(above, True), True), 'floor': edge(pick(below, False), False), 'pivot': pivot, 'above': above, 'below': below}


def liquidity_beyond(X, z, up, lim=0.15):
    """the opposing liquidity a consolidation retests (6.4.2 'Consolidation ends in price retesting opposing liquidity'): the first liquidity band of the sealed V1 (1H rung or 4H band,
    R-30 / GS Law 4 '1H / 4H LSZ') or unswept sweep zone lying wholly beyond the bound's own entry rung, within the canon cluster distance 0.15 of its far edge"""
    if z is None or 'v1' not in X:
        return None
    U = X['U']
    r1 = [r for r in X['v1']['60']['liquidity'] if r['bot'] <= z['top'] and r['top'] >= z['bot']]
    ref = (min(r1, key=lambda r: r['bot'])['top'] if up else max(r1, key=lambda r: r['top'])['bot']) if r1 else (z['bot'] if up else z['top'])
    bands = [dict(b, tf=tf) for tf in ('60', '240') for b in X['v1'][tf]['liquidity']]
    bands += [{'bot': l['level'] - 0.05 * U, 'top': l['level'], 'tf': None, 'lsz': True, 'reach': l['level'] + 0.10 * U} if l['side'] == 'Supply-side' else
              {'bot': l['level'], 'top': l['level'] + 0.05 * U, 'tf': None, 'lsz': True, 'reach': l['level'] - 0.10 * U}
              for l in X['lsz'] if not l['swept']]
    beyond = [b for b in bands if ((b['bot'] > ref and (lim is None or b['bot'] <= z['top'] + lim * U)) if up else (b['top'] < ref and (lim is None or b['top'] >= z['bot'] - lim * U)))]
    if not beyond:
        return None
    b = min(beyond, key=lambda b: b['bot']) if up else max(beyond, key=lambda b: b['top'])
    nm = 'sweep zone' if b.get('lsz') else f"{SD.TFNAME[b['tf']]} liquidity"
    return dict({'bot': b['bot'], 'top': b['top'], 'tf': b['tf'], 'liq': True, 'name': f'{nm} (opposing)'}, **({'lsz': True, 'reach': b['reach']} if b.get('lsz') else {}))


def branch(z, other, X, up, cage_lift=0.0):
    """ZFP-causal bound branch evaluation (6.4.1 / 6.4.2): consumes continuous E1 zfp_num (0..95), score>=8 Hard-Wall check, and real NY Cut Cage +25% ZFP lift."""
    i = info(z, X)
    if i is None:
        return None, None, 'no bound'
    raw_zfp = i.get('zfp')
    eff_zfp = min(95.0, float(raw_zfp) + float(cage_lift)) if raw_zfp is not None else None
    sc = float(i.get('score') or 6.0)
    cage_tag = f" (+{cage_lift:.0f}% NY Cut Spring Release)" if cage_lift > 0 else ""
    if eff_zfp is not None:
        if eff_zfp > 45.0:
            return 'FAIL', ('HIGH' if eff_zfp > 60 else 'MODERATE-HIGH'), f"ZFP {eff_zfp:.1f}%{cage_tag} > 45: bounding zone fails (6.4.1)"
        if eff_zfp > 30.0:
            tier_p = 'MODERATE-HIGH' if (i['cls'] != 'BoM' or i['counter'] == 'Depleted') else 'MODERATE'
            return 'PIERCED', tier_p, f"ZFP {eff_zfp:.1f}%{cage_tag} (30-45% Soft Wall): likely pierced under pressure (6.4.1)"
        if eff_zfp <= 15.0 and sc >= 8.0 and i['counter'] != 'Broken':
            return 'HOLD', 'HIGH', f"Hard Wall ZFP {eff_zfp:.1f}% <= 15 & score {sc:.1f} >= 8: institutional fortress defends (6.4.1)"
        if eff_zfp <= 22.5 and i['cls'] == 'BoM' and i['counter'] not in ('Depleted', 'Broken'):
            return 'HOLD', 'MODERATE-HIGH', f"Standard Wall BoM ZFP {eff_zfp:.1f}% <= 22.5: defends initial test (6.4.1)"
    if i['cls'] == 'LSZ':
        return 'HOLD', 'HIGH', 'sweep zone: brief breach then reversal (P452 Pillar 9)'
    if i['counter'] == 'Fortress':
        return 'HOLD', 'HIGH', f"{i['rx']} strong reactions = FORTRESS (E3C lifecycle: 95% direction flip)"
    if i['cls'] == 'BoM':
        if i['counter'] in ('Depleted', 'Broken'):
            return 'PIERCED', 'MODERATE', f"BoM with {i['rx']} reactions: depleted/broken, likely to fail on next test (P533:1159)"
        return 'HOLD', 'HIGH', 'BoM zone: always reacts if unmitigated (E2X:149)'
    if i['counter'] in ('Depleted', 'Broken'):
        return 'PIERCED', 'MODERATE-HIGH', f"MoM with {i['rx']} reactions: depleted -> PIERCED branch (6.4.2; P533:1159)"
    if i['counter'] == 'Virgin':
        return 'HOLD-LONG', 'MODERATE-HIGH', 'virgin MoM: minor reaction branch - zone holds, long consolidation (6.4.2)'
    liq = liquidity_beyond(X, other, not up) if other is not None else None
    if liq is not None:
        return 'SLOW', 'MODERATE', f"active MoM ({i['rx']} reactions), opposing liquidity {liq['name']} beyond the other bound: slow consolidation ends retesting it, then pierce (6.4.2)"
    return 'BREAK-RETURN', 'MODERATE', f"active MoM ({i['rx']} reactions), no opposing liquidity to retest: zone breaks but price returns, short consolidation (6.4.2)"


def _ema(v, n):
    if len(v) < n:
        return None
    k, e = 2.0 / (n + 1), sum(v[:n]) / n
    for x in v[n:]:
        e += (x - e) * k
    return e


def structure_4h(pair, monday):
    """P533:2649 'Check 1: 4H Trend Direction. Determine the 4H trend: higher highs + higher lows = bullish (favors LONG), lower highs + lower lows = bearish (favors SHORT). The 4H trend is the
    structural truth - it takes days/weeks to complete, not hours' (P533:476 'Market structure determines direction'): the last two 4H swing highs and swing lows (a swing = the extreme of five
    4H bars, two each side) - both higher = up, both lower = down, mixed = ranging (None)"""
    b = D.closed(pair, '240', monday)[-90:]
    hs = [i for i in range(2, len(b) - 2) if b[i]['high'] == max(x['high'] for x in b[i - 2:i + 3])]
    ls = [i for i in range(2, len(b) - 2) if b[i]['low'] == min(x['low'] for x in b[i - 2:i + 3])]
    if len(hs) >= 2 and len(ls) >= 2:
        hh, hl = b[hs[-1]]['high'] > b[hs[-2]]['high'], b[ls[-1]]['low'] > b[ls[-2]]['low']
        return 'up' if (hh and hl) else 'down' if (not hh and not hl) else None
    return None


def trend_4h(pair, monday):
    """E3C:1086 '4H Trend: Bullish/Bearish/Ranging' = P533:2649 higher highs + higher lows / lower highs + lower lows (structure_4h)"""
    return structure_4h(pair, monday)


def storyline(pair, monday, spot, U):
    """4H structural storyline (71.4% 40-wk edge) + standing 4H BoM origin."""
    st = structure_4h(pair, monday)
    if st:
        return st, ('4H higher highs + higher lows' if st == 'up' else '4H lower highs + lower lows')
    b0 = D.week_start_ms(monday)
    zs = [z for z in SD.scan(pair, monday, '240') if z['kind'] == 'BoM' and SD.valid(z, spot, b0, U)]
    if zs:
        z = max(zs, key=lambda z: z['origin_time'])
        return ('down' if z['type'] == 'Supply' else 'up'), f"4H structure mixed; standing 4H BoM {z['type']} {z['bot']:.5g}-{z['top']:.5g}"
    return None, 'no 4H storyline'


def pressure_bias(pair, monday, since):
    """Deadband-free continuous pressure reading on 1H bars (candle body pressure, wick absorption, triangle flat-side slope, and net close-location flow)."""
    b = [x for x in D.closed(pair, '60', monday) if x['time'] >= since][-48:]
    votes = []
    if len(b) < 6:
        return None, votes
    bull = [x['close'] - x['open'] for x in b if x['close'] > x['open']]
    bear = [x['open'] - x['close'] for x in b if x['close'] < x['open']]
    mb, ms = (sum(bull) / len(bull) if bull else 0.0), (sum(bear) / len(bear) if bear else 0.0)
    votes.append(('candle size', 'up' if mb > 0 and mb >= 1.12 * ms else 'down' if ms > 0 and ms >= 1.12 * mb else None))
    uw = sum(x['high'] - max(x['open'], x['close']) for x in b)
    lw = sum(min(x['open'], x['close']) - x['low'] for x in b)
    votes.append(('wick direction', 'up' if uw >= 1.12 * lw else 'down' if lw >= 1.12 * uw else None))
    n = len(b)
    mx = (n - 1) / 2.0
    den = sum((i - mx) ** 2 for i in range(n)) or 1.0
    slope = lambda ys: sum((i - mx) * (y - sum(ys) / n) for i, y in enumerate(ys)) / den
    sh, sl = slope([x['high'] for x in b]), slope([x['low'] for x in b])
    tri = 'up' if (sl > 0 and abs(sh) <= abs(sl) * 0.55) else 'down' if (sh < 0 and abs(sl) <= abs(sh) * 0.55) else None
    votes.append(('triangle', tri))
    net_move = b[-1]['close'] - b[0]['open']
    rng_tot = max(x['high'] for x in b) - min(x['low'] for x in b)
    flow = 'up' if (rng_tot > 0 and net_move / rng_tot >= 0.15) else 'down' if (rng_tot > 0 and net_move / rng_tot <= -0.15) else None
    votes.append(('net flow', flow))
    v = [d for _, d in votes if d]
    return ('up' if v.count('up') > v.count('down') else 'down' if v.count('down') > v.count('up') else None), votes


def six_check(X, pair, monday, proposed, B, fails, macro):
    """E3C:1084-1093 Trade Direction Validation (E2X:149): 1 4H trend, 2 BoM alignment (nearest BoM above -> short / below -> long), 3 liquidity sweep (nearest LSZ above / below -> initial sweep up / down:
    the big swing follows the other way, NOTES 'Liquidity is ALWAYS swept BEFORE a big swing', D-38), 4 zone failure, 5 macro shape, 6 counter-trend (a hard wall / standing BoM in the way);
    'if 4+ of 6 disagree with the proposed direction -> REVERSE'"""
    spot, U = X['spot'], X['U']
    inv = {'up': 'down', 'down': 'up'}
    v = [('4H trend', trend_4h(pair, monday))]
    boms = [q for q in X['sd'] if q['tf'] in ('240', '60') and q['kind'] == 'BoM' and q['mit'] <= 1]
    ab = [q['bot'] - spot for q in boms if q['type'] == 'Supply' and q['bot'] > spot]
    be = [spot - q['top'] for q in boms if q['type'] == 'Demand' and q['top'] < spot]
    v.append(('BoM alignment', None if not (ab or be) else 'down' if (ab and (not be or min(ab) < min(be))) else 'up'))
    la = [l['level'] - spot for l in X['lsz'] if not l['swept'] and l['level'] > spot]
    lb = [spot - l['level'] for l in X['lsz'] if not l['swept'] and l['level'] < spot]
    v.append(('liquidity sweep', None if not (la or lb) else 'down' if (la and (not lb or min(la) < min(lb))) else 'up'))
    v.append(('zone failure', fails))
    # E3C:1090 '5. Macro Shape: chain description -> expected direction': the shape in progress at the anchor (a breakout / whiplash names a direction, a range names none) -
    # not the 4H storyline, which may already have chosen the proposed direction (N-16)
    ms = macro.get('dir') if isinstance(macro, dict) and macro.get('shape') in ('BS', 'PBS', 'WL', 'RWL', 'PWL') and macro.get('dir') in ('up', 'down') else None
    v.append(('macro shape', ms))
    # E3C:1091 '6. Counter-Trend: hard wall level -> counter-trend risk HIGH/MODERATE/NONE'; E3C:1095 the risk sets the position size: it is recorded, it casts no direction vote
    wall = [z for z in X['zones'] if z['zfp_num'] < 20 and ((z['bot'] > spot) if proposed == 'up' else (z['top'] < spot))]
    v.append(('counter-trend risk ' + ('HIGH' if any(z['zfp_num'] < 15 for z in wall) else 'MODERATE' if wall else 'NONE'), None))
    dis = sum(1 for _, d in v if d is not None and d != proposed)
    return (inv[proposed] if dis >= 4 else proposed), v, dis


def target(X, side, bound, src_tf=None):
    """6.1.2 'surges directionally toward the next IP zone or Structural Extreme Magnet'; 6.8 'Next Support / Resistance or Structural Extreme'; 6.4.2 'pierce through zone until reaching BoM Liquidity':
    the first Engine 1 object beyond the failing bound - an IP zone of ANY ZFP (B-13), a standing 1H / 4H supply-demand zone of the opposing type, an unswept sweep zone;
    TF element matching (E2X:244-250): a supply-demand target at most two timeframes above the source (never 4H from 15m) (A-07)"""
    if bound is None:
        return None
    dn = side == 'down'
    U = X['U']
    cands = []
    for z in X['zones']:
        if (z['top'] < bound['bot']) if dn else (z['bot'] > bound['top']):
            m = z.get('mech', {})
            if z['zfp_num'] >= 30 and m.get('bom') != 'BoM':
                continue                                     # 6.4.2 'Then pierce through zone until reaching BoM Liquidity -> Next shape: SS -> BS (breakout to BoM target)' (P533:1864-1865): a weak (30%+) zone of class MoM is passed on the way to the BoM target (D-49; oracle: his GBPUSD golden breakout TP stands at the 4H BoM supply beyond the MoM pressure zone - numbers in memory/03)
            cands.append((z['top'] if dn else z['bot'], 2, {'bot': z['bot'], 'top': z['top'], 'name': z['name'], 'src': 'IP', 'zfp': z['zfp_num'], 'cls': m.get('bom'), 'rx': m.get('reactions', 0), 'ip': z}))
    for z in X['sd']:
        if z['tf'] in ('240', '60') and z['type'] == ('Demand' if dn else 'Supply') and ((z['top'] <= bound['top'] and z['bot'] < bound['bot']) if dn else (z['bot'] >= bound['bot'] and z['top'] > bound['top'])):
            if z['kind'] == 'MoM' and not any(q['bot'] <= z['top'] and q['top'] >= z['bot'] and q['zfp_num'] < 30 for q in X['zones']):
                continue                                     # 6.4.2 'pierce through zone until reaching BoM Liquidity ... (breakout to BoM target)'; P533:491 'MoM zones tend to get PIERCED': a standalone MoM candle zone is passed (D-49)
            if z['kind'] == 'MoM' and (((bound['bot'] - z['top']) < 0.15 * U) if dn else ((z['bot'] - bound['top']) < 0.15 * U)):
                continue                                     # a MoM zone lying against / within the cluster distance (P533 zone assembly 'cluster within 0.10-0.15') of the failing bound is pierced WITH it (6.4.2 'pierce through zone until reaching BoM Liquidity'): not where the surge ends (D-121)
            if src_tf is None or z['tf'] in TF_MATCH.get(src_tf, ('240', '60')):
                cands.append((z['top'] if dn else z['bot'], 1, {'bot': z['bot'], 'top': z['top'], 'name': z['label'], 'src': 'SD', 'cls': z['kind'], 'rx': z['mit'], 'tf': z['tf'], 'sd': z}))
    for l in X['lsz']:
        if not l['swept'] and l['side'] == ('Demand-side' if dn else 'Supply-side') and ((l['level'] < bound['bot']) if dn else (l['level'] > bound['top'])):
            cands.append((l['level'] + 0.05 * U if dn else l['level'] - 0.05 * U, 0, {'bot': l['level'] if dn else l['level'] - 0.05 * U, 'top': l['level'] + 0.05 * U if dn else l['level'],
                                                                                     'name': 'Liquidity Sweep Zone', 'src': 'LSZ', 'sweep': True, 'ext': l['level']}))
    if not cands:
        return None
    return sorted(cands, key=lambda c: (-c[0] if dn else c[0], c[1]))[0][2]


def measured_move(X, bound, other, side):
    """P452 Pillar 9 Step 4 (MANDATORY when ZFP > 45%): Range = the failing zone to the opposite IL level; Raw = High + Height (down: Low - Height); cross-referenced with the nearest Structural
    Extreme within +-0.20 (anchored; +-0.05 VERY HIGH), else a round number at the target (semi-anchored), else unanchored"""
    U = X['U']
    if bound is None or other is None:
        return None
    if side == 'up':
        h = bound['top'] - other['bot']; raw = bound['top'] + h
        ext = [l['p'] for l in X['L'] if l['pillar'] == 5 and l.get('extreme') and ('High' in l['kind'] or 'Ceiling' in l['kind'] or 'Reversal' in l['kind'])]
    else:
        h = other['top'] - bound['bot']; raw = bound['bot'] - h
        ext = [l['p'] for l in X['L'] if l['pillar'] == 5 and l.get('extreme') and ('Low' in l['kind'] or 'Sweep' in l['kind'] or 'Reversal' in l['kind'])]
    near = sorted(ext, key=lambda p: abs(p - raw))
    if near and abs(near[0] - raw) <= 0.20 * U:
        p, tier = near[0], ('VERY HIGH' if abs(near[0] - raw) <= 0.05 * U else 'HIGH')
        mark = 'Anchored Projection - structural extreme ' + ('at' if tier == 'VERY HIGH' else 'near') + ' target'
    else:
        # Remove artificial 0.25*U round-number snapping distortion; keep exact measured move projection
        p, tier, mark = raw, 'MODERATE', 'Exact Measured Move Projection'
    return {'bot': p - 0.05 * U if side == 'up' else p, 'top': p if side == 'up' else p + 0.05 * U, 'name': f'BREAKOUT EXTENSION TARGET ({mark})', 'src': 'MM', 'tier': tier}


def _zone_id(z):
    if z is None:
        return 'UNBOUND'
    return str(z.get('name') or z.get('label') or f"Z_{round(float(z.get('bot', 0.0)), 5)}")


def build_dxy_compass(dxy_e2, dxy_X=None):
    """Pillar G: Coordinate-free Stage-A DXY Master Compass (zero DXY/EURUSD/GBPUSD price coordinates)."""
    if dxy_e2 is None:
        return None
    dist_hw = None
    if dxy_X is not None and dxy_X.get('zones'):
        spot_d = float(dxy_X['spot'])
        pip_d = D.PIP['DXY']
        bdir_d = dxy_e2.get('bdir')
        hws = [
            (z['bot'] - spot_d) / pip_d if z['bot'] > spot_d else ((spot_d - z['top']) / pip_d if z['top'] < spot_d else 0.0)
            for z in dxy_X['zones']
            if float(z.get('zfp_num', 50.0)) < 20.0
            and (bdir_d not in ('up', 'down') or ((z['bot'] >= spot_d) if bdir_d == 'up' else (z['top'] <= spot_d)))
        ]
        if hws:
            dist_hw = round(min(max(0.0, d) for d in hws), 1)
    cp = dxy_e2.get('cphase') or {}
    r3 = dxy_e2.get('rolling_3wk') or {}
    return {
        'schema': 'pv-dxy-compass/1',
        'week_monday': dxy_e2.get('monday'),
        'macro_bias': dxy_e2.get('bdir') or 'range',
        'mode': dxy_e2.get('mode', 'ss'),
        'kind': dxy_e2.get('kind'),
        'raw_day': dxy_e2.get('raw_day'),
        'adj_day': dxy_e2.get('adj_day'),
        'energy_recovery_lock': bool(r3.get('energy_recovery_lock')),
        'cphase': {'phase': cp.get('phase'), 'trend': cp.get('trend'), 'valid': cp.get('valid')} if cp else None,
        'chain_spec': [
            {
                'shape': st['shape'], 'dir': st['dir'], 's0': st['s0'], 's1': st['s1'],
                'tier': st['tier'], 'cum': st['cum'], 'role': st.get('role'), 'trigger': st.get('trigger', ''),
            }
            for st in dxy_e2.get('chain', [])
        ],
        'day_shapes': [
            {'day': d['day'], 'date': d.get('date'), 'shapes': list(d['shapes']), 'dir': d['dir'], 'clock_anchors_ms': list(d.get('clock_anchors_ms', []))}
            for d in dxy_e2.get('days', [])
        ],
        'dist_to_opposing_hard_wall_pips': dist_hw,
        'pair_polarity': {'EURUSD': -1, 'GBPUSD': -1},
    }


def _structural_intersections(z, X, pair, snap, approach_dir):
    """Collect real E1 structural intersections inside/around `z` (LQZ defendedEdge, OB/SD, Option strikes, P10 VPOC/HVN, MA)."""
    pip = D.PIP[pair]
    bot, top = float(z['bot']), float(z['top'])
    v1_60 = ((X.get('v1') or {}).get('60') or {}).get('liquidity', [])
    v1_240 = ((X.get('v1') or {}).get('240') or {}).get('liquidity', [])
    lqz = [r['bot'] if approach_dir == 'up' else r['top'] for r in v1_60 + v1_240 if r['bot'] - 2 * pip <= top and r['top'] + 2 * pip >= bot]
    obs = [(q['bot'] + q['top']) / 2.0 for q in X.get('sd', []) if q['bot'] <= top + pip and q['top'] >= bot - pip]
    opts = [l['p'] for l in X.get('L', []) if l.get('pillar') == 8 and not l.get('expired') and bot - 3 * pip <= l['p'] <= top + 3 * pip]
    mas = [l['p'] for l in X.get('L', []) if l.get('pillar') == 2 and l.get('pts', 0) >= 1.0 and bot - 2 * pip <= l['p'] <= top + 2 * pip]
    p10 = (snap or {}).get('p10') or {}
    hvns = [h['price'] for h in p10.get('hvns', []) if bot - 1.5 * pip <= h['price'] <= top + 1.5 * pip]
    if p10.get('vpoc') is not None and bot - 1.5 * pip <= p10['vpoc'] <= top + 1.5 * pip:
        hvns.insert(0, float(p10['vpoc']))
    return {'lqz': lqz, 'obs': obs, 'opts': opts, 'mas': mas, 'hvns': hvns}


def quantize_zone_price(z, X, pair, snap, approach_dir, transition_type):
    """Pillar E: Quantize E2 boundary vertex strictly onto real structural intersections (+-1-3p, zero synthetic midpoints)."""
    if z is None:
        return float(X['spot'])
    pip = D.PIP[pair]
    bot, top = float(z['bot']), float(z['top'])
    span = max(top - bot, pip)
    ix = _structural_intersections(z, X, pair, snap, approach_dir)
    rim = bot if approach_dir == 'up' else top
    far = top if approach_dir == 'up' else bot
    if transition_type == 'WICK_RWL':
        cands = [p for p in ix['lqz'] + ix['opts'] if abs(p - rim) <= 3.0 * pip]
        return round(min(cands, key=lambda p: abs(p - rim)) if cands else rim, 6)
    if transition_type == 'BODY_WL':
        ref = bot + 0.45 * span if approach_dir == 'up' else top - 0.45 * span
        cands = [p for p in ix['obs'] + ix['mas'] + ix['lqz'] if bot <= p <= top]
        return round(min(cands, key=lambda p: abs(p - ref)) if cands else ref, 6)
    if transition_type == 'BODY_CONSOL_R':
        ref = bot + 0.40 * span if approach_dir == 'up' else top - 0.40 * span
        cands = ix['hvns'] + [p for p in ix['obs'] + ix['lqz'] if bot <= p <= top]
        return round(min(cands, key=lambda p: abs(p - ref)) if cands else ref, 6)
    if transition_type == 'PIERCE_R':
        outer = z.get('reach') if z.get('reach') is not None else z.get('ext')
        if outer is not None and ((outer >= top) if approach_dir == 'up' else (outer <= bot)):
            return round(float(outer), 6)
        return round(far + (2.0 * pip if approach_dir == 'up' else -2.0 * pip), 6)
    # CLEAN_BREAK_PBS: clean candle close beyond far edge
    return round(far + (1.5 * pip if approach_dir == 'up' else -1.5 * pip), 6)


def classify_micro_transition(z, X, pair, snap=None, approach_dir='up', dxy_compass=None, cage_lift=0.0):
    """Pillar B: 5-State Exhaustive Micro-Transition FSM at every zone boundary (`0` unclassified fallthroughs)."""
    if z is None:
        return {
            'transition_type': 'BODY_CONSOL_R', 'quantized_price': float(X['spot']), 'anchor_zone_id': 'UNBOUND',
            'price_tol_pips': 3.0, 'transition_evidence': {'reason': 'no_target_zone'},
        }
    U = X['U']
    iz = info(z, X) or {'src': 'IP', 'cls': 'MoM', 'rx': 0, 'counter': 'Active', 'zfp': 30.0, 'score': 6.0}
    raw_zfp = float(iz['zfp']) if iz.get('zfp') is not None else (18.0 if iz.get('cls') == 'BoM' else 32.0)
    eff_zfp = min(95.0, raw_zfp + float(cage_lift))
    p10 = (snap or {}).get('p10') or {}
    sig = P.zone_p10_signature(p10, float(z['bot']), float(z['top']), pair, approach_dir=approach_dir)
    opt_wall_m = max(
        [float(l.get('notional_m', 0.0)) for l in X.get('L', []) if l.get('pillar') == 8 and not l.get('expired') and z['bot'] - l.get('band', 0.0) <= l['p'] <= z['top'] + l.get('band', 0.0)]
        or [0.0]
    )
    v1_lqz = (((X.get('v1') or {}).get('60') or {}).get('liquidity', [])) + (((X.get('v1') or {}).get('240') or {}).get('liquidity', []))
    has_lqz = any(r['bot'] <= z['top'] and r['top'] >= z['bot'] for r in v1_lqz)
    stop_side = 'Supply-side' if approach_dir == 'up' else 'Demand-side'
    has_stop_pool = bool(
        z.get('sweep') or z.get('edge_sweep')
        or any((not l.get('swept')) and l.get('side') == stop_side and z['bot'] - 0.10 * U <= l['level'] <= z['top'] + 0.10 * U for l in X.get('lsz', []))
    )
    has_bom = iz.get('cls') == 'BoM' or any(q.get('kind') == 'BoM' and q.get('mit', 0) <= 1 and q['bot'] <= z['top'] and q['top'] >= z['bot'] for q in X.get('sd', []))
    has_ma = any(l.get('pillar') == 2 and l.get('pts', 0) >= 1.0 and z['bot'] - 0.08 * U <= l['p'] <= z['top'] + 0.08 * U for l in X.get('L', []))
    dxy_bias = (dxy_compass or {}).get('macro_bias')
    dxy_rev_ok = pair == 'DXY' or dxy_bias in (None, 'range', approach_dir)
    exhausted = iz.get('counter') in ('Depleted', 'Broken')

    if eff_zfp > 52.0 or (eff_zfp > 42.0 and (sig['breakout_cvd_aligned'] or cage_lift > 0 or exhausted) and (sig['rim_lvn'] or not has_bom)):
        state = 'CLEAN_BREAK_PBS'
    elif (sig['rim_lvn'] and has_stop_pool and eff_zfp >= 18.0) or (z.get('sweep') and eff_zfp >= 20.0) or (pair == 'GBPUSD' and has_stop_pool and not z.get('gu_shield') and eff_zfp >= 22.0):
        state = 'PIERCE_R'
    elif eff_zfp < 20.0 and (opt_wall_m >= 850.0 or has_lqz or iz.get('counter') == 'Fortress') and (sig['counter_delta_absorption'] or eff_zfp <= 15.0):
        state = 'WICK_RWL'
    elif eff_zfp <= 32.0 and (has_bom or opt_wall_m >= 850.0) and (has_ma or dxy_rev_ok or eff_zfp <= 24.0):
        state = 'BODY_WL'
    else:
        state = 'BODY_CONSOL_R'

    q_price = quantize_zone_price(z, X, pair, snap, approach_dir, state)
    tol_p = 1.5 if state == 'WICK_RWL' else (2.0 if state in ('BODY_WL', 'CLEAN_BREAK_PBS') else 3.0)
    return {
        'transition_type': state,
        'quantized_price': q_price,
        'anchor_zone_id': _zone_id(z),
        'price_tol_pips': tol_p,
        'transition_evidence': {
            'eff_zfp': round(eff_zfp, 1), 'opt_wall_m': opt_wall_m, 'has_lqz': has_lqz,
            'has_stop_pool': has_stop_pool, 'has_bom': has_bom, 'has_ma': has_ma,
            'in_hvn': sig['in_hvn'], 'rim_lvn': sig['rim_lvn'],
            'counter_delta': sig['counter_delta_absorption'], 'breakout_cvd': sig['breakout_cvd_aligned'],
        },
    }


def resolve_node_timing(t_target, z, pair, monday, snap, is_clock_event=False):
    """Pillar E Dual Timing: CLOCK_ANCHORED (+-5m), UNSCHEDULED (+-30m), or PRICE_TRIGGERED_LIVE_5M_LOCK (+-5m)."""
    wk_end = D.week_end_ms(monday)
    cut = int((snap or {}).get('cutoff_ms') or D.boundary_ms(monday))
    if z is not None and t_target <= cut + 3600000:
        b15 = D.closed_until(pair, '15', cut)[-24:]
        hits = [b for b in b15 if b['low'] <= float(z['top']) and b['high'] >= float(z['bot'])]
        if hits:
            t_lock = min(wk_end, int(hits[-1]['time'] + 900000))
            t_lock -= t_lock % 300000
            return t_lock, 'PRICE_TRIGGERED_LIVE_5M_LOCK', 5
    events = ((snap or {}).get('p11') or {}).get('events', [])
    near_ev = [ev for ev in events if abs(int(ev['ms']) - int(t_target)) <= (900000 if is_clock_event else 1200000)]
    if near_ev:
        best = min(near_ev, key=lambda ev: abs(int(ev['ms']) - int(t_target)))
        t_clk = min(wk_end, int(best['ms']) - (int(best['ms']) % 300000))
        return t_clk, 'CLOCK_ANCHORED', 5
    t_30m = min(wk_end, int(t_target) - (int(t_target) % 1800000))
    return t_30m, 'UNSCHEDULED', 30


def after_bs(t):
    """6.4.1 (E2X:97-111): the TARGET zone decides what follows the Breakout Surge."""
    if t is None:
        return 'R', 'MODERATE', 'no mapped zone beyond: stabilisation (6.4.1 has no row; D-39)'
    if t['src'] == 'LSZ':
        return 'WL+RWL', 'MODERATE-HIGH', 'sweep zone: brief breach then reversal (P452 Pillar 9) -> WL -> RWL (6.4)'
    if t['src'] == 'MM':
        return 'R', 'HIGH' if t['tier'] in ('VERY HIGH', 'HIGH') else 'MODERATE', 'measured-move target reached (6.4 BS -> R)'
    if t['src'] == 'SD':
        c = counter(t['rx'], strong=False)
        if t['cls'] == 'BoM' and c in ('Virgin', 'Active'):
            return 'RWL', 'HIGH', f"{t['name']}: a BoM zone always reacts (E2X:149) = Hard-Wall class -> RWL (6.4.1)"
        if c == 'Depleted':
            return 'PBS', 'MODERATE', f"{t['name']}: depleted ({t['rx']} taps) -> pierced, cascade (6.4.2; P533:1159)"
        if t['tf'] == '240' and c == 'Virgin':
            return 'WL+PBS', 'MODERATE', f"{t['name']}: 4H MoM one-and-done - 'a minor WL followed by BS/PBS through the zone' (P533:1963)"
        return 'R', 'MODERATE', f"{t['name']}: MoM - minor reaction (6.4.2)"
    z = t['zfp']
    if z < 20:
        return 'RWL', 'HIGH', f"{t['name']} ZFP {z}% < 20 (Hard Wall): rejection, NOT R / PBS (6.4.1)"
    if z <= 40:
        return 'R', 'HIGH', f"{t['name']} ZFP {z}% (20-40): stabilisation (6.4.1)"
    if z > 80:
        return 'PBS', 'HIGH', f"{t['name']} ZFP {z}% > 80: strong cascade (6.4.1)"
    if z > 60:
        return 'PBS', 'MODERATE', f"{t['name']} ZFP {z}% > 60: cascade continues (6.4.1)"
    return 'R', 'MODERATE', f"{t['name']} ZFP {z}% (40-60): 6.4.1 has no row; stabilisation (D-39)"


def _after_bs_micro(t, ctx):
    """Pillar B micro_transition post-breakout state resolver (`0` unclassified fallthroughs)."""
    if t is None or 'bot' not in t or 'top' not in t or t.get('src') == 'MM':
        return after_bs(t)
    z_obj = t.get('ip') or t.get('sd') or t
    mt = classify_micro_transition(z_obj, ctx['X'], ctx['pair'], snap=ctx['snap'], approach_dir=ctx['dir'], dxy_compass=ctx['compass'])
    st_m, ev = mt['transition_type'], mt['transition_evidence']
    tag = f"[{st_m} ZFP={ev['eff_zfp']}% opt={ev['opt_wall_m']:.0f}M hvn={ev['in_hvn']} lvn={ev['rim_lvn']}]"
    if st_m == 'WICK_RWL':
        return 'RWL', 'HIGH', f"{t['name']} {tag}: defendedEdge wick rejection -> RWL"
    if st_m == 'BODY_WL':
        return 'WL+RWL', 'HIGH', f"{t['name']} {tag}: OB/MA mid-zone body absorption -> WL -> RWL"
    if st_m == 'PIERCE_R':
        return 'WL+RWL', 'MODERATE-HIGH', f"{t['name']} {tag}: outer stop-pool pierce & reclaim -> WL -> RWL"
    if st_m == 'CLEAN_BREAK_PBS':
        return 'PBS', 'HIGH', f"{t['name']} {tag}: clean breakout surge -> PBS"
    return 'R', 'HIGH', f"{t['name']} {tag}: HVN mid-zone consolidation -> R"


LOWER = {'VERY HIGH': 'HIGH', 'HIGH': 'MODERATE-HIGH', 'MODERATE-HIGH': 'MODERATE', 'MODERATE': 'LOW-MOD', 'LOW-MOD': 'LOW-MOD'}


def current_shape(X, pair, monday, B):
    """6.6 Step 1 (E2X:165): the Shape Classification Decision Matrix 6.2 (E2X:50-57) applied IN ORDER to the 1H bars of the last six pre-anchor sessions; a row whose price-action condition holds
    but whose ZFP condition does not is the best description one tier lower (E2X:165 'which shape best describes', D-40); FA 9 after two piercing sessions -> 1-2 days of consolidation"""
    zones, U, spot = X['zones'], X['U'], X['spot']
    ps = [session_events(s, zones) for s in past_sessions(pair, monday, 6)]
    # E2X:35 a whiplash is ONE 'spike-and-reject' move: a session that crosses back through the zones the previous session pierced is that whiplash's rejection, not a new breakout
    for a, b in zip(ps, ps[1:]):
        pierced = [(z, d) for z, d in a['bs'] + a['wl']]
        back = [(z, d) for z, d in b['bs'] if any(z is q and d != e for q, e in pierced)]
        if back:
            b['bs'] = [x for x in b['bs'] if x not in back]
            if a['bs']:                                      # the earlier breakout + its full return = a whiplash spread over two sessions
                a['wl'] = a['wl'] + a['bs']; a['bs'] = []
            b['rejection'] = True
    rows = []
    for s in reversed(ps[-3:]):                                  # row 1: BS / PBS
        if s['bs']:
            dn = [z for z, d in s['bs'] if d == 'down']
            up = [z for z, d in s['bs'] if d == 'up']
            zs, d = (dn, 'down') if len(dn) >= len(up) else (up, 'up')
            if all((spot < z['bot']) if d == 'down' else (spot > z['top']) for z in zs):
                rows.append({'row': 1, 'shape': 'PBS' if len(zs) >= 2 else 'BS', 'dir': d, 'zone': zs[0], 'full': any(z['zfp_num'] > 45 for z in zs), 'tier': 'HIGH',
                             'why': f"{s['name']}: 1H close through {', '.join(z['name'] for z in zs)} (ZFP {'/'.join(str(z['zfp_num']) for z in zs)}), price still beyond"})
            break
    for s in reversed(ps[-3:]):                                  # row 2: WL / PWL
        if s['wl']:
            z, d = s['wl'][0]
            sweep = any(z['bot'] - 0.10 * U <= l['level'] <= z['top'] + 0.10 * U for l in X['lsz'])
            rows.append({'row': 2, 'shape': 'PWL' if len(s['wl']) >= 2 else 'WL', 'dir': d, 'zone': z, 'full': z['zfp_num'] < 20 and sweep, 'tier': 'HIGH',
                         'why': f"{s['name']}: spike {d} through {z['name']} (ZFP {z['zfp_num']}), every 1H close back{' at a sweep target' if sweep else ''}"})
            break
    if len(ps) > 1 and (ps[-2]['bs'] or ps[-2]['wl']) and not ps[-1]['bs']:      # row 3: R right after a BS / WL ('duration < 1 session')
        hold = [z for z in zones if z['bot'] - 0.05 * U <= spot <= z['top'] + 0.05 * U]
        if hold:
            z = hold[0]
            rows.append({'row': 3, 'shape': 'R', 'dir': 'range', 'zone': z, 'full': 20 <= z['zfp_num'] <= 40, 'tier': 'MODERATE', 'why': f"after {ps[-2]['name']} price stabilises at {z['name']} (ZFP {z['zfp_num']})"})
    near = [z for z in zones if abs((z['bot'] + z['top']) / 2 - spot) <= 0.30 * U]              # row 4: WLS
    if len(near) >= 3:
        span = max(z['top'] for z in near) - min(z['bot'] for z in near)
        ev = [s for s in ps[-5:] if s['bs'] or s['wl']]
        dirs = {d for s in ev for _, d in s['bs'] + s['wl']}
        if span <= 0.50 * U and len(ev) >= 3 and dirs == {'up', 'down'}:
            rows.append({'row': 4, 'shape': 'WLS', 'dir': 'range', 'zone': near[0], 'full': span >= 0.30 * U and all(15 <= z['zfp_num'] <= 40 for z in near), 'tier': 'HIGH',
                         'why': f"{len(near)} IP zones within {span / U:.2f}, {len(ev)} piercing sessions both ways"})
    c, f = B['ceil'], B['floor']
    if c is not None and f is not None and f['top'] < spot < c['bot'] and not ps[-1]['bs'] and not (len(ps) > 1 and ps[-2]['bs']):    # row 5: SS
        ic, if_ = info(c), info(f)
        full = ic['src'] == 'IP' and if_['src'] == 'IP' and ic['zfp'] < 30 and if_['zfp'] < 30
        rows.append({'row': 5, 'shape': 'SS', 'dir': 'range', 'zone': c, 'full': full, 'tier': 'HIGH', 'why': f"price between {f['name']} and {c['name']}, no breakout in the last two sessions"})
    bsp = [s for s in ps[-4:-1] if s['bs']]                                                      # row 6: RWL
    if bsp:
        z, d = bsp[-1]['bs'][0]
        if (spot > z['top']) if d == 'down' else (spot < z['bot']):
            sh_rwl = 'PRWL' if len(bsp[-1]['bs']) >= 2 else 'RWL'
            rows.append({'row': 6, 'shape': sh_rwl, 'dir': 'up' if d == 'down' else 'down', 'zone': z, 'full': z['zfp_num'] < 20, 'tier': 'MODERATE-HIGH',
                         'why': f"after {bsp[-1]['name']}'s breakout price is back through {z['name']}"})
    rows.sort(key=lambda r: r['row'])
    full = [r for r in rows if r['full']]
    if full:
        s0 = dict(full[0])
    elif rows:
        s0 = dict(rows[0])
        s0['tier'] = LOWER[s0['tier']]
        s0['why'] += ' [the row\'s ZFP condition is not met: best description, one tier lower]'
    else:
        s0 = {'row': 0, 'shape': 'SS', 'dir': 'range', 'zone': B['pivot'] or c, 'full': False, 'tier': 'MODERATE', 'why': 'no matrix row matched: consolidation (D-40)'}
    mv = []                                                  # FA 9 counts piercing MOVES: consecutive sessions piercing in the same direction are one move
    for k, s in enumerate(ps):
        ds = {d for _, d in s['bs'] + s['wl']}
        if ds:
            d = ds.pop() if len(ds) == 1 else 'both'
            if mv and mv[-1][0] == k - 1 and mv[-1][1] == d:
                mv[-1] = (k, d)
            else:
                mv.append((k, d))
    n_pierce = len(mv)
    if n_pierce >= 2:
        s0.update(shape='SS', dir='range', phase='post-energy', why=s0['why'] + f" | FA 9: {n_pierce} piercing sessions -> 'EXPECT 1-2 FULL DAYS OF HTF CONSOLIDATION'")
    ib = [k for k, s in enumerate(ps) if s['bs']]
    el = (len(ps) - 1 - ib[-1]) if ib else len(ps) + 3
    s0.setdefault('phase', 'Early' if el < 1 else 'Mid' if el <= 3 else 'Late')
    last_bs = ps[ib[-1]]['bs'][0][1] if ib else None
    s0.update(history=ps, elapsed=el, n_pierce=n_pierce, last_bs=last_bs)
    return s0


SESSION_PATH = True     # L-51 (operator M-59): the line shows the price action candle by candle - session by session inside a swing-scalp range (P452 6.6 SESSION-LEVEL SHAPE MAPPING RULES)


def _ss_day_slots(monday, t0, t1):
    """Build deterministic London (08:30 London) and NY Option Cut (10:00 NY) turn slots inside `[t0, t1]`."""
    m0 = dt.date.fromisoformat(monday)
    slots = []
    for k in range(5):
        d = m0 + dt.timedelta(days=k)
        clk = D.institutional_clocks_ms(d.isoformat())
        t_lon = clk['london_open'] + 1800000
        if clk['london_open'] >= t0 and t_lon <= t1:
            slots.append((t_lon, 'LON', d, clk, False))
        if clk['ny_open'] < t1 and _ms(d, 17) > t0:
            t_ny = clk['ny_option_cut'] if clk['ny_option_cut'] > t0 else clk['london_fix']
            if t_ny > t0 and t_ny <= t1:
                slots.append((t_ny, 'NY', d, clk, True))
    return slots


def _session_path(X, monday, t0, t1, pos, lo, hi, last_dir, ctx=None):
    """Pillar E Dual Timing swing-scalp trajectory: anchors alternating turns to 08:30 London (+-30m) and 10:00 NY Cut (CLOCK_ANCHORED +-5m)."""
    ctx = ctx or {}
    end_at = ctx.get('end_at')
    pair, snap, ceil, floor, compass = ctx.get('pair', 'EURUSD'), ctx.get('snap'), ctx.get('ceil'), ctx.get('floor'), ctx.get('compass')
    q_hi = classify_micro_transition(ceil, X, pair, snap=snap, approach_dir='up', dxy_compass=compass)['quantized_price'] if ceil else hi
    q_lo = classify_micro_transition(floor, X, pair, snap=snap, approach_dir='down', dxy_compass=compass)['quantized_price'] if floor else lo
    slots = _ss_day_slots(monday, t0, t1)
    if not slots:
        return [(t1, end_at if end_at is not None else pos, None, last_dir or 'up', False)]
    dirs = [(last_dir if (len(slots) - 1 - j) % 2 == 0 else ('down' if last_dir == 'up' else 'up')) for j in range(len(slots))]
    out = []
    for j, ((t_turn, _, _, _, is_clk), dj) in enumerate(zip(slots, dirs)):
        z_ref = ceil if dj == 'up' else floor
        tgt = end_at if (j == len(slots) - 1 and end_at is not None) else (q_hi if dj == 'up' else q_lo)
        out.append((t_turn, tgt, z_ref, dj, is_clk))
    return [q for q in out if q[0] > t0] or [(t1, end_at if end_at is not None else pos, None, last_dir or 'up', False)]


def _impulse_peak_ms(S_seg, monday, t0, t1, is_terminal_reversal=False):
    """Resolve institutional clock timestamp for a breakout/whiplash impulse inside session `S_seg` (16:00 London Fix / 10:00 NY Cut)."""
    d = dt.date.fromisoformat(monday) + dt.timedelta(days=S_seg['i'])
    clk = D.institutional_clocks_ms(d.isoformat())
    if S_seg['s'] == 'LON':
        cand = clk['ny_open'] if clk['ny_open'] <= t1 else clk['london_open'] + 1800000
        return max(t0 + 1800000, min(cand, t1)), True
    if S_seg['s'] == 'NY':
        cand = clk['london_fix'] if is_terminal_reversal else clk['ny_option_cut']
        if cand <= t0:
            cand = min(t1, t0 + 2 * 3600000)
        return max(t0 + 1800000, min(cand, t1)), True
    return t1, False


def _ladder_path(X, S, a, b, t0, t1, pos, nxt, ctx):
    """Pillar E Dual Timing breakout ladder: steps across mapped intermediate levels at institutional session clocks."""
    d, monday, tgt_zone, has_post_rev = ctx['dir'], ctx['monday'], ctx.get('tgt_zone'), bool(ctx.get('has_post_rev'))
    act = [k for k in range(a, b) if S[k]['s'] in ('LON', 'NY') and S[k]['t1'] > t0]
    if len(act) <= 1:
        tpk, is_clk = _impulse_peak_ms(S[min(b - 1, len(S) - 1)], monday, t0, t1, is_terminal_reversal=has_post_rev)
        return [(tpk, nxt, tgt_zone, d, is_clk)]
    lv = []
    for z in [z for z in X.get('zones', []) if z.get('drawn')] + [z for z in X.get('sd', []) if z.get('tf') in ('60', '240')] + list((X.get('v1') or {}).get('240', {}).get('liquidity', [])):
        e = z['top'] if d == 'down' else z['bot']
        if (nxt < e < pos) if d == 'down' else (pos < e < nxt):
            lv.append((e, z))
    out, cur, span = [], pos, nxt - pos
    for j, k in enumerate(act, 1):
        is_last = (j == len(act))
        te, is_clk = _impulse_peak_ms(S[k], monday, max(t0, out[-1][0] if out else t0), min(S[k]['t1'], t1), is_terminal_reversal=(is_last and has_post_rev))
        z_step = tgt_zone
        if is_last:
            cur = nxt
        else:
            want = pos + span * j / len(act)
            ahead = [(e, z_) for e, z_ in lv if ((e < cur) if d == 'down' else (e > cur))]
            near = min(ahead, key=lambda q: abs(q[0] - want)) if ahead else None
            if near is not None and abs(near[0] - want) <= 0.30 * abs(span):
                cur, z_step = near[0], near[1]
            else:
                cur = want
        out.append((te, cur, z_step, d, is_clk))
    return [q for q in out if q[0] > t0] or [(t1, nxt, tgt_zone, d, False)]


def _strong_4h_near(X):
    """E2X:235 key rule 'If not right near a strong 4H pressure zone right now - BS is most likely days away': a 4H BoM zone (0-1X) or a Tier-1 IP zone within the swing-scalp reach (GS Law 2: 30 pips)"""
    spot, U = X['spot'], X['U']
    dist = lambda z: 0.0 if z['bot'] <= spot <= z['top'] else min(abs(z['bot'] - spot), abs(z['top'] - spot))
    return any(dist(q) <= 0.30 * U for q in X['sd'] if q['tf'] == '240' and q['kind'] == 'BoM' and q['mit'] <= 1) or any(dist(z) <= 0.30 * U for z in X['zones'] if z.get('tier') == 'Tier 1')


def protocols(monday):
    """the week's Protocol D / E / F / G harvest (sidecar/protocols.py; P452:1278-1376), as it stood at the anchor; None if not harvested"""
    import json, os
    p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'sidecar', 'out', 'protocols', monday + '.json')
    if not os.path.exists(p):
        return None
    with open(p, encoding='utf-8') as fh:
        return json.load(fh)


def _triggers(X, date):
    """6.6 Step 5 (d) 'note any volatility triggers (auctions, expiries, economic events)': the option cuts of the day (P533 2.2 'Spring Release' at 10:01 NY); the coupon auctions
    announced before the anchor that close that day and the EIA petroleum release of that day (P533:693 'High-demand US Treasury auctions ... EIA petroleum supply shocks ... act as the
    fundamental fuel'; Protocols D / G, P452:1278 / 1366); red-folder calendar (Protocol F) and ON RRP (Protocol E): NO DATA (optional inputs, L-32)"""
    cut = sorted({(l['strike'], l['notional_m']) for l in X['L'] if l['pillar'] == 8 and l.get('cut') == date}, key=lambda x: -x[1])
    t = [f"10:00 NY cut {s:.4f} {n / 1000:.1f}bn" if n >= 1000 else f"10:00 NY cut {s:.4f} {n}M" for s, n in cut[:3]]
    d0 = dt.date.fromisoformat(date)
    P = protocols((d0 - dt.timedelta(days=d0.weekday())).isoformat())
    if P is None:
        return t + ['red folder: NO DATA', 'auctions: NO DATA']
    for a in P['D']['week_auctions']:
        if a['close_et'][:10] == date:
            t.append(f"{a['close_et'][11:]} NY {a['type']} {a.get('original_term') or a['term']} auction")
    w = P['G']['week_release']
    if w['release_et'][:10] == date:
        t.append(f"{w['release_et'][11:]} NY EIA crude stocks")
    return t + ['red folder: NO DATA'] + ([] if (P.get('E') or {}).get('status') == 'OK' else ['ON RRP: NO DATA'])      # ON RRP is a pre-week reading (report block), not an event of the day


def _resolve_hybrid_direction(ctx):
    """Pillar A + C + F: High-conviction hybrid direction solver (4H structure + 1H pressure + decisive ZFP wall asymmetry)."""
    ic_z, if_z, eff_zc, eff_zf = ctx['ic_z'], ctx['if_z'], ctx['eff_zc'], ctx['eff_zf']
    st4, pb, votes, story = ctx['st4'], ctx['pb'], ctx['votes'], ctx['story']
    crit_c = ic_z is not None and ic_z >= 52.0 and not (st4 == 'down' and pb == 'down')
    crit_f = if_z is not None and if_z >= 52.0 and not (st4 == 'up' and pb == 'up')
    if crit_c and not crit_f:
        return 'up', f"critical ceiling failure (raw ZFP {ic_z:.1f}% >= 52%)"
    if crit_f and not crit_c:
        return 'down', f"critical floor failure (raw ZFP {if_z:.1f}% >= 52%)"
    if crit_c and crit_f and abs(ic_z - if_z) >= 3.0:
        d_ = 'up' if ic_z > if_z else 'down'
        return d_, f"both bounds critical (>=52%); weaker {'ceiling' if d_ == 'up' else 'floor'} ({ic_z:.1f}% vs {if_z:.1f}%) breaks first"
    if st4 in ('up', 'down') and pb == st4:
        return st4, f"4H structure={st4} + 1H pressure={pb} ({[(n, d) for n, d in votes]}) | ZFP c={eff_zc} f={eff_zf}"
    if st4 in ('up', 'down') and pb is None and story == st4:
        return st4, f"4H structure+BoM={st4} with neutral 1H consolidation | ZFP c={eff_zc} f={eff_zf}"
    if eff_zc is not None and eff_zf is not None and abs(eff_zc - eff_zf) >= 18.0 and max(eff_zc, eff_zf) >= 38.0:
        cand = 'up' if eff_zc > eff_zf else 'down'
        if pb in (None, cand) and st4 in (None, cand):
            return cand, f"decisive ZFP wall asymmetry (c={eff_zc:.1f}% vs f={eff_zf:.1f}%) + 1H pressure={pb}"
    if eff_zc is not None and eff_zc >= 55.0 and (eff_zf is None or eff_zc > eff_zf + 8.0):
        return 'up', f"neutral flow resolved by failing ceiling ({eff_zc:.1f}%)"
    if eff_zf is not None and eff_zf >= 55.0 and (eff_zc is None or eff_zf > eff_zc + 8.0):
        return 'down', f"neutral flow resolved by failing floor ({eff_zf:.1f}%)"
    return None, f"range equilibrium holds (4H={st4}, 1H={pb}, ZFP c={eff_zc} f={eff_zf}) -> SS range until Decision Zone break"


def build(pair, monday, X, lead=None, force_dir=None):
    """6.6 Steps 1-5 + Wave W7 7-Pillar Micro-Infrastructure: 5-State micro_transition FSM, Dual Timing, and coordinate-free DXY compass."""
    U, spot = X['U'], X['spot']
    S = week_sessions(monday)
    t_anchor = D.boundary_ms(monday)
    snap = P.microstructure_snapshot(pair, monday, X, cutoff_ms=t_anchor)
    reanchor_dir = None
    if isinstance(force_dir, str) and force_dir.startswith('reanchor:'):
        reanchor_dir = force_dir.split(':', 1)[1]
        force_dir = None
    compass = lead if (isinstance(lead, dict) and lead.get('schema') == 'pv-dxy-compass/1') else (build_dxy_compass(lead) if lead is not None else None)
    inv = {'up': 'down', 'down': 'up', 'range': 'range', None: None}
    B = bounds(X, pair=pair)
    ceil, floor, pivot = B['ceil'], B['floor'], B['pivot']
    s0 = current_shape(X, pair, monday, B)
    if snap['rolling_3wk'].get('energy_recovery_lock') and s0.get('phase') != 'post-energy' and reanchor_dir is None:
        s0.update(shape='SS', dir='range', phase='post-energy', why=s0['why'] + ' | Pillar C energyRecoveryLock (W-1 piercing streak >= 2)')
    if reanchor_dir in ('up', 'down'):
        s0 = dict(s0, shape='BS', dir=reanchor_dir, full=True, why=f"intraday Decision-Zone break confirmed ({reanchor_dir}) by {D.ts(t_anchor)} UTC")
    story, story_why = storyline(pair, monday, spot, U)
    az = s0.get('zone')
    audit = ['Primary Timeframe: 1H | Structural Validation: 4H',
             f"Current Shape: {s0['shape']} {s0['dir']} ({s0['tier']}) | Anchoring Zone: {az['name'] if az else '-'} | ZFP: {az.get('zfp', az.get('zfp_num', '-')) if az else '-'} | {s0['why']}"]
    m0 = dt.date.fromisoformat(monday)
    today = dt.datetime.fromtimestamp(t_anchor / 1000, NY).date().isoformat()
    lo_c, hi_c = (floor['bot'] if floor else spot), (ceil['top'] if ceil else spot)
    cage = [l for l in X['L'] if l.get('cut') and l.get('notional_m', 0.0) >= 1500.0 and not l.get('expired') and l['cut'] >= today and lo_c - l.get('band', 0.0) <= l['p'] <= hi_c + l.get('band', 0.0)]
    cage_n = len(cage)
    pb_pre, votes_pre = pressure_bias(pair, monday, t_anchor - 2 * 86400000)
    st4_pre = structure_4h(pair, monday)
    prop_pre = st4_pre if (st4_pre and (not pb_pre or pb_pre == st4_pre)) else (pb_pre if (pb_pre and not st4_pre) else None)
    cage_lift_c = 25.0 if (cage_n and (prop_pre in ('up', None)) and ceil is not None and any(abs(l['p'] - (ceil['bot'] + ceil['top']) / 2.0) <= 0.25 * U for l in cage)) else 0.0
    cage_lift_f = 25.0 if (cage_n and (prop_pre in ('down', None)) and floor is not None and any(abs(l['p'] - (floor['bot'] + floor['top']) / 2.0) <= 0.25 * U for l in cage)) else 0.0
    bc = branch(ceil, floor, X, True, cage_lift=cage_lift_c)
    bf = branch(floor, ceil, X, False, cage_lift=cage_lift_f)
    ic_z, if_z = (info(ceil, X) or {}).get('zfp'), (info(floor, X) or {}).get('zfp')
    eff_zc = min(95.0, ic_z + cage_lift_c) if ic_z is not None else None
    eff_zf = min(95.0, if_z + cage_lift_f) if if_z is not None else None
    for nm, z, b in (('Ceiling', ceil, bc), ('Floor', floor, bf)):
        i = info(z, X)
        audit.append(f"{nm}: {z['name'] if z else '-'} [{i['src'] + ' ' + str(i['cls']) + ' ' + i['counter'] + (' ZFP ' + str(i['zfp']) if i['zfp'] is not None else '') if i else '-'}] -> {b[0]} ({b[2]})")
    b4 = D.closed(pair, '240', monday)[-6:]
    val = [nm for nm, z in (('ceiling', ceil), ('floor', floor)) if z is not None and any((x['close'] > z['top']) if nm == 'ceiling' else (x['close'] < z['bot']) for x in b4)]
    audit.append('4H Structural Validation: ' + ('rejects - 4H close beyond the ' + ', '.join(val) if val else 'confirms - no 4H close beyond either bound in the last day'))

    has_compass = compass is not None and reanchor_dir is None and force_dir is None
    mode = compass['mode'] if has_compass else ('bs0' if (reanchor_dir in ('up', 'down') or (force_dir is None and s0['shape'] in ('BS', 'PBS') and s0.get('full'))) else 'ss')
    bdir = kind = near = far = tgt = tgt2 = far_liq = None
    why = ''
    if has_compass:
        cbias = compass.get('macro_bias')
        bdir = inv[cbias] if cbias in ('up', 'down') else None
        why = f"Stage-B parallel translation of coordinate-free DXY Compass ({cbias} inverted)" if bdir else 'Stage-B DXY Compass in range equilibrium: pair ranges until Decision Zone break'
    elif mode == 'bs0':
        bdir, why = (reanchor_dir or s0['dir']), ('Decision-Zone breakout continuation from London Open' if reanchor_dir else 'full ZFP-confirmed breakout in progress at the anchor')
    elif force_dir is not None:
        bdir, why = force_dir, 'ALTERNATIVE chain (6.6 Step 4): the other bound fails'
    else:
        bdir, why = _resolve_hybrid_direction({'ic_z': ic_z, 'if_z': if_z, 'eff_zc': eff_zc, 'eff_zf': eff_zf, 'st4': st4_pre, 'pb': pb_pre, 'votes': votes_pre, 'story': story})
    if bdir in ('up', 'down') and not has_compass and mode == 'ss' and force_dir is None:
        fails = 'up' if (bc[0] in ('FAIL', 'PIERCED') or (eff_zc is not None and eff_zf is not None and eff_zc > eff_zf + 8.0)) else \
                'down' if (bf[0] in ('FAIL', 'PIERCED') or (eff_zc is not None and eff_zf is not None and eff_zf > eff_zc + 8.0)) else None
        chk, votes, dis = six_check(X, pair, monday, bdir, B, fails, s0)
        audit.append(f"Direction Validation 6-check for {bdir}: " + ', '.join(f"{n}={d}" for n, d in votes) + f" -> {dis} disagree" + (f" -> REVERSED to {chk}" if chk != bdir else ''))
        bdir = chk
    if bdir is not None:
        near, far = (ceil, floor) if bdir == 'up' else (floor, ceil)
        if reanchor_dir in ('up', 'down') and near is None:
            near = target(X, bdir, {'bot': spot, 'top': spot}) or measured_move(X, {'bot': spot, 'top': spot}, far or {'bot': spot - 0.3 * U, 'top': spot + 0.3 * U}, bdir)
        kind = (bc if bdir == 'up' else bf)[0] if mode == 'ss' else None
        if kind not in PIERCE_ORDER and mode == 'ss':
            kind = 'PIERCED' if ((eff_zc if bdir == 'up' else eff_zf) or 0) > 30.0 else 'BREAK-RETURN'
        if has_compass:
            kind = compass.get('kind')
    audit.append(f"Breakout direction: {bdir or ('none' if has_compass else 'none - both bounds hold')} | {why}")
    # ---------------------------------------------------------------- Step 3: chain extension
    chain, cum = [], 1.0

    def add(shape, d, a, b, frm, to, tier, trig, same=False, role=None, fixed=None):
        nonlocal cum
        f = 1.0 if same else CONF[tier]
        if fixed is None and (len(chain) >= 5 or cum * f < 0.25) or a >= len(S):
            return False
        cum = fixed if fixed is not None else cum * f
        chain.append({'shape': shape, 'dir': d, 's0': a, 's1': min(b, len(S)), 'frm': frm, 'to': to, 'tier': tier, 'cum': round(cum, 2), 'trigger': trig, 'role': role or shape})
        audit.append(f"  -> {shape} {d} sessions {S[a]['s']} {DAYS[S[a]['i']]} .. {S[min(b, len(S)) - 1]['s']} {DAYS[S[min(b, len(S)) - 1]['i']]} | Trigger: {trig} | {tier} -> cumulative {round(cum, 2)}")
        return True
    raw_day = adj_day = None
    if has_compass:
        near, far = ((ceil, floor) if bdir == 'up' else (floor, ceil)) if bdir else (None, None)
        roles = {st.get('role') for st in compass['chain_spec']}
        far_liq = liquidity_beyond(X, far, bdir == 'down') if ('retest' in roles and far is not None) else None
        tgt = (measured_move(X, near, far, bdir) if compass.get('kind') == 'FAIL' else (target(X, bdir, near, (far_liq or {}).get('tf')) or measured_move(X, near, far, bdir))) if near is not None else None
        tgt2 = target(X, bdir, tgt) if (tgt is not None and roles & {'pbs', 'bs2'}) else None
        where = {'consol': (floor, ceil), 'ss_all': (floor, ceil), 'retest': (far, far_liq), 'bs': (far_liq or near, tgt), 'wl': (tgt, tgt), 'rwl': (tgt, near), 'ss_after': (tgt, near),
                 'r': (tgt, tgt), 'pbs': (tgt, tgt2), 'bs2': (tgt or near, tgt2), 'bs0': (None, near), 'rwl0': (near, far), 'wl0': (near, near), 'ss0': (near, far)}
        for st in compass['chain_spec']:
            d = inv.get(st['dir'], st['dir'])
            frm, to = where.get(st.get('role'), (None, None))
            add(st['shape'], d, st['s0'], st['s1'], frm, to, st['tier'], 'DXY Compass: ' + st['trigger'], role=st.get('role'), fixed=st['cum'])
        raw_day, adj_day = compass.get('raw_day'), compass.get('adj_day')
    elif mode == 'bs0':
        tgt = near
        bs0_frm = s0.get('zone') or (floor if bdir == 'up' else ceil) or pivot
        dur = min(len(S), BS_SESSIONS if reanchor_dir else max(1, BS_SESSIONS - 1))
        add(s0['shape'], bdir, 0, dur, bs0_frm, near, 'HIGH', f"breakout in progress toward {near['name'] if near else '-'} (Dual Timing {dur} sessions)", role='bs0')
        ti = info(near, X)
        t_dict = {'src': ti['src'], 'zfp': ti['zfp'], 'cls': ti['cls'], 'rx': ti['rx'], 'tf': ti['tf'], 'name': near['name'], 'tier': 'HIGH', 'bot': near['bot'], 'top': near['top'], 'ip': near if ti['src'] == 'IP' else None} if (ti and near) else None
        nx, tier, txt = _after_bs_micro(t_dict, {'X': X, 'pair': pair, 'snap': snap, 'dir': bdir, 'compass': compass})
        if nx in ('RWL', 'WL+RWL'):
            ok = (add('WL', bdir, dur, dur + 1, near, near, tier, txt, role='wl0') and add('RWL', inv[bdir], dur, dur + 1, near, far, tier, txt, same=True, role='rwl0')) if nx == 'WL+RWL' else add('RWL', inv[bdir], dur, dur + 1, near, far, tier, txt, role='rwl0')
            if ok and add('SS', 'range', dur + 1, dur + 1 + 3 * FA9_DAYS + 2, near, far, 'HIGH', 'RWL -> SS: reversal exhausts, new range (6.4)', role='ss0'):
                tgt2 = target(X, bdir, near)
                add('BS', bdir, dur + 3 * FA9_DAYS + 3, len(S), near, tgt2, 'HIGH', "6.3 'BS -> RWL -> SS -> BS: complete false breakout cycle. Second BS often succeeds'", role='bs2')
        elif nx == 'R':
            if add('R', 'range', dur, dur + 1, near, near, tier, txt, role='r'):
                add('RWL', inv[bdir], dur + 1, dur + 2, near, far, 'HIGH', "6.3 'BS -> R -> RWL: ... Signals false breakout'", role='rwl0')
                add('SS', 'range', dur + 2, len(S), near, far, 'HIGH', 'RWL -> SS (6.4)', role='ss0')
        else:
            tgt2 = target(X, bdir, near)
            add('PBS', bdir, dur, dur + 2, near, tgt2, tier, txt, role='pbs')
            add('SS', 'range', dur + 2, len(S), tgt2, near, 'MODERATE', "6.3 'PBS -> R/SS'", role='ss_after')
    elif bdir is None:
        add('SS', 'range', 0, len(S), floor, ceil, 'HIGH', "6.4.1 'SS | All < 30% (both sides hold) | SS continues' - every bound holds", role='ss_all')
    else:
        el = s0['elapsed']
        need = 3 * SLOW_DAYS if kind == 'SLOW' else SS_MIN_SESSIONS
        if not _strong_4h_near(X):
            need = max(need, 3 * SLOW_DAYS)
            audit.append("Key rule (E2X:235): no strong 4H pressure zone within reach -> 'BS is most likely days away. This is swing scalp valley'")
        rem = max(0, need - el)
        raw_day = S[min(rem, len(S) - 1)]['i'] if rem < len(S) else 5
        if s0.get('phase') == 'post-energy':
            lp = max((s['key'][0] for s in s0['history'] if s['bs'] or s['wl']), default=None)
            first_free = next((k for k in range(5) if m0 + dt.timedelta(days=k) > lp), 0) if lp else 0
            raw_day = max(raw_day, first_free + FA9_DAYS)
        near_eff_zfp = eff_zc if bdir == 'up' else eff_zf
        bs_tier = (bc if bdir == 'up' else bf)[1] or 'MODERATE'
        near_name = near['name'] if near else 'open boundary'
        immediate_fail = (kind == 'FAIL' and near_eff_zfp is not None and near_eff_zfp >= 48.0 and s0.get('phase') != 'post-energy')
        if immediate_fail:
            adj_day = S[0]['i'] if S else 0
            audit.append(f"Immediate ZFP Failure (6.4.1): {near_name} ZFP {near_eff_zfp:.1f}% >= 48% -> immediate BS from {DAYS[adj_day]}")
        else:
            adj_day = raw_day + 1
            audit.append(f"Trading Speed (6.10): raw timing = {DAYS[raw_day] if raw_day < 5 else 'next week'} -> adjusted = {DAYS[adj_day] if adj_day < 5 else 'next week'}")
        if cage and not immediate_fail:
            k_c = (dt.date.fromisoformat(max(l['cut'] for l in cage)) - m0).days
            if 0 <= k_c <= 4:
                fa9 = raw_day if s0.get('phase') == 'post-energy' else 0
                adj_day = max(k_c + 1, fa9)
                audit.append(f"NY Cut Cage (P533:690-691): {len(cage)} wall(s) >=1500M EUR, 10:00 NY cut {DAYS[k_c]} -> Spring Release (+25% ZFP lift) -> transition on {DAYS[adj_day] if adj_day < 5 else 'next week'}")
        if S and adj_day < S[0]['i']:
            adj_day = S[0]['i']
        if adj_day > 4 and S and S[0]['i'] > 0 and near_eff_zfp is not None and near_eff_zfp >= 36.0:
            adj_day = S[0]['i']
        if adj_day > 4:
            add('SS', 'range', 0, len(S), floor, ceil, 'HIGH', f"the {'ceiling' if bdir == 'up' else 'floor'} goes, but after this week (6.10): SS continues", role='ss_all')
            bdir = None
        else:
            i_lon, i_ny = _sidx(S, adj_day, 'LON'), _sidx(S, adj_day, 'NY')
            if i_lon > 0:
                add('SS', 'range', 0, i_lon, floor, ceil, s0['tier'] if s0['shape'] == 'SS' else 'MODERATE-HIGH', f"consolidation ({s0.get('phase')}) between {floor['name'] if floor else '-'} and {ceil['name'] if ceil else '-'}", role='consol')
            far_liq = liquidity_beyond(X, far, bdir == 'down') if (kind in ('SLOW', 'BREAK-RETURN') and not immediate_fail) else None
            src_tf = (far_liq or {}).get('tf') or (info(near, X) or {}).get('tf')
            bs_start = i_ny if far_liq is not None else i_lon
            if far_liq is not None:
                rs = 'RWL' if (s0.get('last_bs') == bdir) else 'SS'
                add(rs, inv[bdir], i_lon, i_ny, far, far_liq, bs_tier, f"6.4.2 'Consolidation ends in price retesting opposing liquidity' ({far_liq['name']})"
                    + (" - a whiplash against the preceding BS = RWL (6.1.4)" if rs == 'RWL' else ''), role='retest')
                cum /= CONF[bs_tier]
            tgt = measured_move(X, near, far, bdir) if kind == 'FAIL' else (target(X, bdir, near, src_tf) or measured_move(X, near, far, bdir))
            # If BS starts at London Open (i_lon), run LON+NY of adj_day (2 sessions -> peaks at 16:00 London Fix of adj_day); if starting at NY (i_ny), span NY+TKY+LON (3 slots)
            dur = 3 if bs_start == i_ny else BS_SESSIONS
            ok = add('BS', bdir, bs_start, bs_start + dur, far_liq or near, tgt, bs_tier,
                     f"{near_name} goes ({kind}) -> BS toward {tgt['name'] if tgt else '-'} ({dur} Dual-Timing sessions)", role='bs')
            e = bs_start + dur
            nx, tier, txt = _after_bs_micro(tgt, {'X': X, 'pair': pair, 'snap': snap, 'dir': bdir, 'compass': compass})
            if nx in ('RWL', 'WL+RWL') and tgt is not None and tgt.get('src') == 'SD' and tgt.get('cls') == 'BoM':
                chk2, v2, dis2 = six_check(X, pair, monday, inv[bdir], B, None, s0)
                audit.append(f"Direction Validation 6-check for the reaction at {tgt['name']} ({inv[bdir]}): " + ', '.join(f"{n}={d}" for n, d in v2) + f" -> {dis2} disagree")
                if chk2 != inv[bdir]:
                    nx, tier, txt = 'PBS', 'MODERATE', txt + ' - 6-check: 4+ against the reversal, the move continues (P533:1873)'
            if ok and nx in ('RWL', 'WL+RWL'):
                wl = nx == 'WL+RWL' and add('WL', bdir, e, e + 1, tgt, tgt, tier, txt, role='wl')
                if add('RWL', inv[bdir], e, e + 1, tgt, near, tier, txt, same=bool(wl), role='rwl'):
                    add('SS', 'range', e + 1, len(S), tgt, near, 'HIGH', 'RWL -> SS: reversal exhausts, new range (6.4)', role='ss_after')
            elif ok and nx == 'R':
                if add('R', 'range', e, e + 1, tgt, tgt, tier, txt, role='r'):
                    tz = tgt.get('ip') if tgt else None
                    if tz is not None and tz['zfp_num'] > 45:
                        tgt2 = target(X, bdir, tgt)
                        add('BS', bdir, e + 1, e + 1 + BS_SESSIONS, tgt, tgt2, 'MODERATE', "6.4 'R -> BS (2nd leg): Recovery at mid-range zone that also fails'", role='bs2')
                    else:
                        add('RS', 'range', e + 1, len(S), tgt, near, 'MODERATE-HIGH', "6.4.1 'R -> RS (Range Shift): new equilibrium established at target'", role='ss_after')
            elif ok and nx in ('PBS', 'WL+PBS'):
                tgt2 = target(X, bdir, tgt)
                if nx == 'WL+PBS' and add('WL', bdir, e, e + 1, tgt, tgt, tier, txt, role='wl'):
                    e += 1
                if add('PBS', bdir, e, e + 2, tgt, tgt2, tier, txt, same=(nx == 'WL+PBS'), role='pbs'):
                    add('SS', 'range', e + 2, len(S), tgt2, tgt, 'MODERATE', "6.3 'PBS -> R/SS'", role='ss_after')
    if not has_compass and mode == 'ss' and bdir is not None:
        near, far = (ceil, floor) if bdir == 'up' else (floor, ceil)
    while chain and not has_compass and chain[-1]['s1'] < len(S) and chain[-1]['cum'] < 0.65 and chain[-1]['shape'] != 'SS':
        d_last = S[chain[-1]['s1'] - 1]['i']
        nxt_day = [k for k in range(len(S)) if S[k]['i'] == d_last + 1]
        if not nxt_day:
            break
        chain[-1]['s1'] = nxt_day[-1] + 1
        chain[-1]['spill'] = True
        audit.append(f"  spill-over (E3C:123): {chain[-1]['shape']} {chain[-1]['dir']} runs into {DAYS[d_last + 1]} (confidence {chain[-1]['cum']} < 0.65)")
    cphase = None
    if has_compass:
        cphase = compass.get('cphase')
    elif mode == 'ss' and any(c['shape'] == 'SS' for c in chain):
        el_ = s0.get('elapsed', 0)
        z_max = max([z for z in (eff_zc, eff_zf) if z is not None] or [0.0])
        rising = [z['name'] for z in (ceil, floor) if z is not None and (info(z, X) or {}).get('zfp') is not None and (
            (info(z, X)['zfp'] >= 32.0) or any(v > 0 for _, v in (z.get('mods') or (z.get('ip') or {}).get('mods') or []))
        )]
        trend = 'rising' if (rising or cage_n or z_max >= 35.0) else 'stable'
        ph = 'Late' if trend == 'rising' else ('Early' if el_ < 1 else 'Mid')
        valid = {'Early': 'Swing Scalps (both directions)', 'Mid': 'Swing Scalps + Double Whiplash Inverse', 'Late': 'Swing Scalps + BS Transition Entry'}[ph]
        zf = lambda z: '-' if z is None else f"{z.get('name', '-')}, ZFP {(info(z, X) or {}).get('zfp') if (info(z, X) or {}).get('zfp') is not None else '-'}%"
        cphase = {'phase': ph, 'trend': trend, 'valid': valid, 'zfp_max': z_max, 'eff_zc': eff_zc, 'eff_zf': eff_zf}
        audit.append(f"CONSOLIDATION PHASE DETECTION: Phase: {ph} | Bounding Zones: Ceiling=[{zf(ceil)}], Floor=[{zf(floor)}] | Valid Setup Types: {valid} | ZFP Trend on Bounding Zone: {trend} - "
                     + ('breakout imminent' if trend == 'rising' else 'consolidation continues')
                     + (f" ({cage_n} option wall(s) of EUR 1.5bn+ caging the range reach their cut)" if cage_n else '') + (f" (pre-conditions on {', '.join(rising)})" if rising else ''))
    audit.append('chain: ' + ' -> '.join(f"{c['shape']} [{c['tier']}, cum {c['cum']}]" for c in chain))
    # ---------------------------------------------------------------- Step 5: Dual-Timing path + PathNode[] + day decomposition
    f_edge = floor['top'] if floor else spot - 0.30 * U
    c_edge = ceil['bot'] if ceil else spot + 0.30 * U
    mid = (pivot['bot'] + pivot['top']) / 2 if pivot else (f_edge + c_edge) / 2
    raw_waypoints = [(t_anchor, spot, pivot or floor or ceil, bdir or 'up', True)]
    legs = []

    def edge_in(z, d):
        return None if z is None else (z['top'] if d == 'down' else z['bot'])

    def edge_out(z, d):
        return None if z is None else (z['bot'] if d == 'down' else z['top'])
    pos, last_dir = spot, None
    for idx_st, st in enumerate(chain):
        a, b = st['s0'], st['s1']
        t0, t1 = max(S[a]['t0'], t_anchor), S[b - 1]['t1']
        nx_st = chain[idx_st + 1] if idx_st + 1 < len(chain) else None
        if st['shape'] in ('SS', 'R', 'RS'):
            lo, hi = (min(f_edge, c_edge), max(f_edge, c_edge)) if st['shape'] == 'SS' and st['frm'] in (floor, ceil, None) else \
                     (min(edge_in(st['frm'], 'down') or pos, edge_in(st['to'], 'up') or pos), max(edge_in(st['frm'], 'down') or pos, edge_in(st['to'], 'up') or pos))
            days_in = sorted({S[k]['i'] for k in range(a, b)})
            if not days_in:
                continue
            if st['shape'] == 'SS':
                ses = list(range(a, b))
                swings = [ses[k:k + SS_SWING] for k in range(0, len(ses), SS_SWING)]
                if nx_st is not None and bdir in ('up', 'down') and nx_st['shape'] in ('RWL', 'BS', 'PBS', 'WL'):
                    swings = [ses[max(0, k - SS_SWING):k] for k in range(len(ses), 0, -SS_SWING)][::-1]
                    dirs = [(bdir if (len(swings) - 1 - j) % 2 == 0 else inv[bdir]) for j in range(len(swings))]
                    end_piv = nx_st.get('role') == 'retest' and pivot is not None
                else:
                    lp = past_sessions(pair, monday, 1)
                    lb = lp[-1]['bars'] if lp else []
                    up0 = (lb[-1]['close'] >= (max(x['high'] for x in lb) + min(x['low'] for x in lb)) / 2) if lb else (abs(hi - pos) < abs(pos - lo))
                    dirs = [('up' if (j % 2 == 0) == up0 else 'down') for j in range(len(swings))]
                    end_piv = False
                pos0, t_start = pos, raw_waypoints[-1][0]
                for j, (sw, dj) in enumerate(zip(swings, dirs)):
                    d_end = min(t1, S[sw[-1]]['t1'])
                    z_to = ceil if dj == 'up' else floor
                    mt_sw = classify_micro_transition(z_to, X, pair, snap=snap, approach_dir=dj, dxy_compass=compass)
                    nxt = mt_sw['quantized_price'] if z_to is not None else (hi if dj == 'up' else lo)
                    if end_piv and j == len(swings) - 1:
                        nxt = pivot['bot'] if dj == 'down' else pivot['top']
                    legs.append({
                        'day': DAYS[S[sw[0]]['i']], 'shape': 'SS', 'dir': dj, 'from': pos, 'to': nxt,
                        'from_zone': None, 'to_zone': z_to,
                        't0': raw_waypoints[-1][0] if not legs else max(legs[-1]['t1'], t_start), 't1': d_end, 'pad': False,
                        'transition_type': mt_sw['transition_type'], 'anchor_zone_id': mt_sw['anchor_zone_id'],
                        'transition_evidence': mt_sw['transition_evidence'],
                    })
                    pos, last_dir = nxt, dj
                if SESSION_PATH and dirs:
                    sp_pts = _session_path(
                        X, monday, t_start, t1, pos0, lo, hi, dirs[-1],
                        ctx={'end_at': (pivot['bot'] if dirs[-1] == 'down' else pivot['top']) if end_piv else None,
                             'pair': pair, 'snap': snap, 'ceil': ceil, 'floor': floor, 'compass': compass},
                    )
                    raw_waypoints += sp_pts
                    pos = raw_waypoints[-1][1]
                else:
                    raw_waypoints += [(l_['t1'], l_['to'], l_['to_zone'], l_['dir'], False) for l_ in legs if l_['t1'] > t_start]
                continue
            for di in days_in:
                s_end = S[max(k for k in range(a, b) if S[k]['i'] == di)]
                d_end, is_clk = _impulse_peak_ms(s_end, monday, max(t0, raw_waypoints[-1][0]), min(t1, s_end['t1']), is_terminal_reversal=False)
                go_up = (abs(hi - pos) < abs(pos - lo)) if last_dir is None else (last_dir == 'down')
                dj = 'up' if go_up else 'down'
                z_to = (ceil if go_up else floor) if st['shape'] == 'SS' else st['to']
                mt_r = classify_micro_transition(z_to, X, pair, snap=snap, approach_dir=dj, dxy_compass=compass)
                nxt = mt_r['quantized_price'] if z_to is not None else (hi if go_up else lo)
                legs.append({
                    'day': DAYS[di], 'shape': st['shape'], 'dir': dj, 'from': pos, 'to': nxt,
                    'from_zone': None, 'to_zone': z_to, 't0': raw_waypoints[-1][0], 't1': d_end, 'pad': False,
                    'transition_type': mt_r['transition_type'], 'anchor_zone_id': mt_r['anchor_zone_id'],
                    'transition_evidence': mt_r['transition_evidence'],
                })
                pos, last_dir = nxt, dj
                raw_waypoints.append((d_end, pos, z_to, dj, is_clk))
        else:
            d = st['dir']
            has_post_rev = nx_st is not None and nx_st['shape'] in ('WL', 'RWL', 'R')
            mt_imp = classify_micro_transition(st['to'], X, pair, snap=snap, approach_dir=d, dxy_compass=compass)
            if st['shape'] in ('WL', 'PWL') and nx_st is not None and nx_st['s0'] == a:
                t1 = max(t0 + 1800000, t0 + (t1 - t0) // 3)
            if st['shape'] == 'RWL' and st['to'] is not None and st['to'] is near and st['frm'] is not far:
                nxt = edge_out(st['to'], d)
            elif st['shape'] == 'WL':
                nxt = st['to'].get('ext', mt_imp['quantized_price']) if st['to'] else pos
            elif st['to'] is not None:
                nxt = edge_out(st['to'], d) if st['to'].get('liq') else mt_imp['quantized_price']
            else:
                nxt = pos
            if nxt is None:
                nxt = pos
            t_start_leg = max(t0, raw_waypoints[-1][0])
            legs.append({
                'day': DAYS[S[a]['i']], 'shape': st['shape'], 'dir': d, 'from': pos, 'to': nxt,
                'from_zone': st['frm'], 'to_zone': st['to'], 't0': t_start_leg, 't1': t1, 'pad': False,
                'transition_type': mt_imp['transition_type'], 'anchor_zone_id': mt_imp['anchor_zone_id'],
                'transition_evidence': mt_imp['transition_evidence'],
            })
            if SESSION_PATH and st['shape'] in ('BS', 'PBS') and b - a > 1:
                raw_waypoints += _ladder_path(X, S, a, b, t_start_leg, t1, pos, nxt, {'dir': d, 'monday': monday, 'tgt_zone': st['to'], 'has_post_rev': has_post_rev})
            else:
                tpk, is_clk = _impulse_peak_ms(S[min(b - 1, len(S) - 1)], monday, t_start_leg, t1, is_terminal_reversal=has_post_rev)
                raw_waypoints.append((tpk if st['shape'] in ('BS', 'PBS') else t1, nxt, st['to'], d, is_clk))
            pos, last_dir = nxt, d

    # Resolve Dual Timing (CLOCK_ANCHORED +-5m / UNSCHEDULED +-30m / PRICE_TRIGGERED_LIVE_5M_LOCK) & build PathNode[]
    wk_end_ms = D.week_end_ms(monday)
    if raw_waypoints[-1][0] < wk_end_ms:
        raw_waypoints.append((wk_end_ms, raw_waypoints[-1][1], raw_waypoints[-1][2], raw_waypoints[-1][3], True))
    snapped_pts = []
    path_nodes = []
    for idx_w, (t_raw, p_raw, z_w, d_w, is_clk) in enumerate(raw_waypoints):
        if idx_w == 0:
            t_res, t_mode, w_tol = int(t_raw) - (int(t_raw) % 300000), 'CLOCK_ANCHORED', 5
        else:
            t_res, t_mode, w_tol = resolve_node_timing(t_raw, z_w, pair, monday, snap, is_clock_event=is_clk)
        mt_w = classify_micro_transition(z_w, X, pair, snap=snap, approach_dir=d_w or 'up', dxy_compass=compass)
        node = {
            'time': t_res,
            'price': round(float(p_raw), 6),
            'anchor_zone_id': mt_w['anchor_zone_id'],
            'transition_type': mt_w['transition_type'],
            'timing_mode': t_mode,
            'window_tol_min': w_tol,
            'price_tol_pips': mt_w['price_tol_pips'],
            'transition_evidence': mt_w['transition_evidence'],
        }
        if snapped_pts and t_res <= snapped_pts[-1][0]:
            if len(snapped_pts) == 1:
                t_step = snapped_pts[0][0] + 900000
                snapped_pts.append((t_step, float(p_raw)))
                path_nodes.append(dict(node, time=t_step))
            elif abs(p_raw - snapped_pts[-1][1]) > 1e-9:
                snapped_pts[-1] = (snapped_pts[-1][0], float(p_raw))
                path_nodes[-1] = dict(node, time=snapped_pts[-1][0])
        else:
            snapped_pts.append((t_res, float(p_raw)))
            path_nodes.append(node)
    pts = snapped_pts or [(t_anchor, spot)]

    # Annotate legs with resolved timing_mode & window_tol_min
    for leg_ in legs:
        _, tm_l, wt_l = resolve_node_timing(leg_['t1'], leg_.get('to_zone'), pair, monday, snap, is_clock_event=leg_['shape'] in ('BS', 'PBS'))
        leg_['timing_mode'] = tm_l
        leg_['window_tol_min'] = wt_l

    last_t = chain[-1]['s1'] if chain else 0
    n_real = (S[last_t - 1]['i'] + 1) if chain else 0
    days = []
    for i in range(5):
        di = [st for st in chain if any(S[k]['i'] == i for k in range(st['s0'], st['s1']))]
        if not di:
            continue
        shapes = []
        for st in di:
            if not shapes or shapes[-1] != st['shape']:
                shapes.append(st['shape'])
        day_iso = (dt.date.fromisoformat(monday) + dt.timedelta(days=i)).isoformat()
        clk_i = D.institutional_clocks_ms(day_iso)
        dt0 = max(_ms(dt.date.fromisoformat(monday) + dt.timedelta(days=i - 1), 17) if i else t_anchor, t_anchor)
        dt1 = _ms(dt.date.fromisoformat(monday) + dt.timedelta(days=i), 17)
        def at(t):
            for (ta, pa), (tb, pb) in zip(pts, pts[1:]):
                if ta <= t <= tb:
                    return pa + (pb - pa) * ((t - ta) / (tb - ta) if tb > ta else 1.0)
            return pts[-1][1] if t > pts[-1][0] else pts[0][1]
        pp = [p for t, p in pts if dt0 <= t <= dt1] + [at(dt0), at(min(dt1, pts[-1][0]))]
        lo, hi = (min(pp), max(pp)) if pp else (f_edge, c_edge)
        if shapes == ['SS']:
            def far_of(z, up):
                if z.get('reach') is not None:
                    return z['reach']
                gu = pair == 'GBPUSD' and 'tf' in z and not z.get('liq') and not z.get('sweep')
                lb = liquidity_beyond(X, z, up, lim=None) if ((info(z) or {}).get('counter') == 'Depleted' or gu) else None
                if lb is not None:
                    return lb['top'] if up else lb['bot']
                return z['top'] if up else z['bot']
            f_far = far_of(floor, False) if floor else f_edge; c_far = far_of(ceil, True) if ceil else c_edge
            lo, hi = min(lo, f_edge, f_far), max(hi, c_edge, c_far)
        dirs = [st['dir'] for st in di if st['shape'] in ('BS', 'PBS')] or [st['dir'] for st in di if st['shape'] in ('RWL', 'WL')]
        key = next((z['name'] for st in reversed(di) for z in (st['to'], st['frm']) if z is not None and z.get('name')), '-')
        days.append({
            'day': DAYS[i], 'date': day_iso, 'shapes': shapes, 'dir': dirs[-1] if dirs else 'range',
            'lo': lo, 'hi': hi, 'key': key, 'conf': di[-1]['cum'],
            'triggers': _triggers(X, day_iso), 't0': dt0, 't1': dt1,
            'clock_anchors_ms': [clk_i['london_open'], clk_i['ny_open'], clk_i['ny_option_cut'], clk_i['london_fix']],
        })
    alt = alt_chain = None
    alts = []
    if force_dir is None and not has_compass and reanchor_dir is None and mode == 'ss':
        if bdir is not None and far is not None:
            ib = info(far)
            thr = f"ZFP {ib['zfp']}% > 45 or a 1H close beyond it" if ib and ib['zfp'] is not None else '1H close beyond it'
            alt_chain = build(pair, monday, X, None, force_dir=inv[bdir])
            alt = {'decision_zone': far['name'], 'zone': (far['bot'], far['top']), 'reach': far.get('reach'), 'dir': inv[bdir], 'threshold': thr, 'conf': alt_chain['chain'][-1]['cum'] if alt_chain['chain'] else None,
                   'text': f"PRIMARY: {' -> '.join(c['shape'] for c in chain)} | DECISION ZONE: {far['name']} {thr} -> ALTERNATIVE: {' -> '.join(c['shape'] for c in alt_chain['chain'])} "
                           f"[confidence {alt_chain['chain'][-1]['cum'] if alt_chain['chain'] else '-'}]"}
        elif bdir is None and ceil is not None and floor is not None:
            cand = sorted([(PIERCE_ORDER.get(b[0], 9), side, z) for side, z, b in (('up', ceil, bc), ('down', floor, bf))], key=lambda x: x[0])[0]
            alt_chain = build(pair, monday, X, None, force_dir=cand[1])
            alt = {'decision_zone': cand[2]['name'], 'zone': (cand[2]['bot'], cand[2]['top']), 'reach': cand[2].get('reach'), 'dir': cand[1], 'threshold': '1H close beyond it', 'conf': alt_chain['chain'][-1]['cum'] if alt_chain['chain'] else None,
                   'text': f"PRIMARY: SS | DECISION ZONE: {cand[2]['name']} 1H close beyond it -> ALTERNATIVE: {' -> '.join(c['shape'] for c in alt_chain['chain'])}"}
        alts = [{'alt': alt, 'chain': alt_chain}] if alt else []
        if bdir is None and ceil is not None and floor is not None and alt:
            side2, z2 = next((sd, z) for sd, z in (('up', ceil), ('down', floor)) if sd != alt['dir'])
            ac2 = build(pair, monday, X, None, force_dir=side2)
            a2 = {'decision_zone': z2['name'], 'zone': (z2['bot'], z2['top']), 'reach': z2.get('reach'), 'dir': side2, 'threshold': '1H close beyond it', 'conf': ac2['chain'][-1]['cum'] if ac2['chain'] else None,
                  'text': f"SECOND DECISION ZONE: {z2['name']} 1H close beyond it -> ALTERNATIVE: {' -> '.join(c['shape'] for c in ac2['chain'])}"}
            alts.append({'alt': a2, 'chain': ac2})
        for a_ in alts:
            audit.append(a_['alt']['text'])
    context_3wk = [
        dict({'window': 'W-2', 'realized_shape': snap['rolling_3wk']['W-2']['shape']}, **snap['rolling_3wk']['W-2']),
        dict({'window': 'W-1', 'realized_shape': snap['rolling_3wk']['W-1']['shape']}, **snap['rolling_3wk']['W-1']),
    ]
    return {
        'cphase': cphase, 'pair': pair, 'monday': monday, 's0': s0, 'storyline': story, 'bdir': bdir, 'kind': kind, 'mode': mode,
        'chain': chain, 'days': days, 'path': pts, 'path_nodes': path_nodes, 'legs': legs,
        'alt': alt, 'alt_chain': alt_chain, 'alts': alts, 'audit': audit, 'ceil': ceil, 'floor': floor, 'pivot': pivot,
        'target': tgt, 'target2': tgt2, 'far_liq': far_liq, 'near': near, 'far': far, 'mid': mid, 'range': (f_edge, c_edge),
        'n_real': n_real, 'raw_day': raw_day, 'adj_day': adj_day, 'eff_zc': eff_zc, 'eff_zf': eff_zf,
        'context_3wk': context_3wk, 'rolling_3wk': snap['rolling_3wk'], 'microstructure': {'p12': snap['p12'], 'p10_source': snap['p10'].get('source')},
    }


if __name__ == '__main__':
    import sys, plutus as PL
    monday, pair = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'DXY'
    b0_ = D.boundary_ms(monday)
    lead = build('DXY', monday, PL._map_at('DXY', monday, b0_)) if pair != 'DXY' else None
    E2 = build(pair, monday, PL._map_at(pair, monday, b0_), lead)
    f = '%.3f' if pair == 'DXY' else '%.5f'
    for a in E2['audit']:
        print(a)
    for d in E2['days']:
        print(f"  {d['day']} {d['date']}: {' + '.join(d['shapes']):<16} {d['dir']:<5} | Key Zone: {d['key'][:30]:<30} | {f % d['lo']}-{f % d['hi']} | Confidence: {int(d['conf'] * 100)}% | {'; '.join(d['triggers'])}")
    print('path:', ' -> '.join(f % p for _, p in E2['path']))
    for l in E2['legs']:
        print(f"  leg {l['day']} {l['shape']:<4} {l['dir']:<5} {f % l['from']} -> {f % l['to']}")
