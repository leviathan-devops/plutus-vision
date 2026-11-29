"""e1_pine.py - the tool's output: ONE Pine v6 script holding the week's map as data, in the form of trident_v8.pine (P533 Part X; e1_tool/reference/trident_v8.pine :40-66, :346-387):
IP Resistance red / Equilibrium orange / IP Support teal by pressure tier (label = name | degree | ZFP range | tier), LSZ green boxes, option-strike targets amber lines.
On top of that the operator's own chart grammar (golden-week screenshots): supply / demand candle zones as red / blue boxes labelled "<TF> (Unmitigated) | BoM", the liquidity ladder as thin green rungs.
L-39: inside an IP zone the computed levels (pivots, moving averages, fibs, strikes, anchors) are drawn as thin lines so the data levels stay visible next to the candle structure.
R-36: window = the active week + one week left. Engine 2 / Engine 3 layers are appended by their modules through generate(..., extra=[...]).
usage: python3 e1_pine.py MONDAY PAIR > out.pine"""
import sys, json, os
import e1_data as D, e1_ip as IP, e1_v1 as V1

# trident_v8.pine :44-66 pressure-ladder colours
SHADE = {'RES': {'EXTREME': '180,40,30', 'HEAVY': '200,60,35', 'MODERATE-HEAVY': '210,80,40', 'MODERATE': '220,100,50', 'LIGHT': '230,130,60', 'MINIMAL': '240,160,90'},
         'MID': {'EXTREME': '255,152,0', 'HEAVY': '245,145,10', 'MODERATE-HEAVY': '235,138,20', 'MODERATE': '225,131,30', 'LIGHT': '215,124,40', 'MINIMAL': '205,117,50'},
         'SUP': {'EXTREME': '0,150,150', 'HEAVY': '0,170,160', 'MODERATE-HEAVY': '20,180,170', 'MODERATE': '40,190,180', 'LIGHT': '60,200,190', 'MINIMAL': '80,210,200'}}
LEVEL_COL = {1: '230,230,230', 2: '250,220,90', 5: '120,220,255', 6: '200,150,255', 8: '255,200,60'}      # pivots / moving averages / structural anchors / fib + round / strikes


def _load_sidecar_r8(monday):
    side_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sidecar', 'out')
    side_path = os.path.join(side_dir, f'{monday}.json')
    if os.path.exists(side_path):
        with open(side_path, encoding='utf-8') as fh:
            return json.load(fh)
    priors = sorted(f for f in os.listdir(side_dir) if f.endswith('.json') and f[:-5] < monday) if os.path.isdir(side_dir) else []
    rates = {}
    if priors:
        with open(os.path.join(side_dir, priors[-1]), encoding='utf-8') as fh:
            rates = (json.load(fh).get('h10') or {}).get('rates') or {}
    return {'h10': {'rates': rates}, 'expiries': {}, 'analyst_levels': {}, 'calendar': [], 'normalized_mode': True}


def run_ip_only(pair, monday):
    return IP.build(pair, monday, _load_sidecar_r8(monday))


def run(pair, monday):
    X = run_ip_only(pair, monday)
    X['v1'] = V1.harvest_all(pair, monday)
    return X


REACH_MM = True         # W2: enable measured-move reach with exact structural projection (no 0.25*U round snap)
JOIN_D = 0.05            # D-105: an Engine 1 object within 0.05 of a higher-ranking zone is a PART of it (P533 Step 0.5a 'within 0.05 DXY points of each other, they are a "repeated level"'; zone assembly step 4 groups levels within 0.10-0.15; L-39 joined zone)
LSZ_BOX = 0.05           # D-105: the sweep zone BOX as the operator's reference script draws it (trident_v8.pine: every LSZ 0.05 tall; P533 0.45 [low, low + 0.05]); the 0.10 scan of Step 0.45a stays Engine 2's bound and the dotted reach


def reach(X, E2):
    """GS Law 2 / Law 7 ('for each day's predicted shape, determine the expected price travel range ... a zone 100 pips away is INVALID if the shape chain predicts consolidation near spot'),
    L-28 (no far floating zones): the week's reach = the envelope of the Engine 2 day map, extended to the first mapped zone beyond each end (what would stop the path next).
    Zones outside it stay in the script behind the toggle 'show_far' (nothing is deleted, R-37)."""
    days = [d for i, d in enumerate(E2['days']) if i < E2.get('n_real', 5)] or E2['days']
    lo, hi = min(d['lo'] for d in days), max(d['hi'] for d in days)
    zs = [z for z in X['zones'] if z['drawn']] + [z for z in X['sd'] if z['tf'] in ('240', '60')]
    # ... the first zone beyond each end, when it stands within the swing-scalp reach of that end (GS Law 2: 30 pips): a zone further out is not 'what would stop the path next'
    # this week - it floated 34-67 pips beyond the week on five maps of outside count 10 (D-113)
    R30 = 0.30 * X['U']
    lo0, hi0 = lo, hi
    below = [z for z in zs if z['top'] < lo and lo - z['top'] <= R30]; above = [z for z in zs if z['bot'] > hi and z['bot'] - hi <= R30]
    if below:
        lo = max(below, key=lambda z: z['top'])['bot']
    if above:
        hi = min(above, key=lambda z: z['bot'])['top']
    # the alternative reading of every bound (6.6 Step 4: the chain that activates if the bound fails) has a target too: where a breakout through the ceiling / the floor would stop
    # (e2_chain.target) belongs to the week's reach, so the zone the week ends up trading at is on the chart when the primary chain is wrong (D-58)
    import e2_chain as E2M
    for side, bound, other in (('up', E2.get('ceil'), E2.get('floor')), ('down', E2.get('floor'), E2.get('ceil'))):
        t = E2M.target(X, side, bound) if bound is not None else None
        if t is not None:                                    # the alternative chain's target is where its conditional orders end (D-109 / D-110): it stays on the chart at any distance
            lo, hi = min(lo, t['bot']), max(hi, t['top'])
        # ... and its magnitude: 6.5 'BS | Failing zone triggers BS; target zone determines magnitude | Target: Measured Move' (P452 Pillar 9 Step 4: the range height projected from the
        # failing bound): the week's reach runs to the measured-move target of each bound and to the mapped zone standing at / first beyond it (D-87)
        m = E2M.measured_move(X, bound, other, side) if (bound is not None and other is not None and REACH_MM) else None
        if m is not None:
            if side == 'up':
                hi = max(hi, m['top'])
                at = [z for z in zs if z['bot'] <= hi <= z['top']] or sorted([z for z in zs if z['bot'] > hi], key=lambda z: z['bot'])[:1]
                hi = max([hi] + [z['top'] for z in at if z['bot'] - hi <= 0.30 * X['U']])
            else:
                lo = min(lo, m['bot'])
                at = [z for z in zs if z['bot'] <= lo <= z['top']] or sorted([z for z in zs if z['top'] < lo], key=lambda z: -z['top'])[:1]
                lo = min([lo] + [z['bot'] for z in at if lo - z['top'] <= 0.30 * X['U']])
    # an end of the reach with no mapped zone beyond it (the open side after a trend): the first discovery flag beyond that end is what the map offers there (P452:1220-1228) (D-103)
    dz = X.get('discovery', [])
    if not [z for z in zs if z['top'] < lo]:
        b_ = [z for z in dz if z['top'] < lo and lo - z['top'] <= R30]
        if b_:
            lo = max(b_, key=lambda z: z['top'])['bot']
    if not [z for z in zs if z['bot'] > hi]:
        a_ = [z for z in dz if z['bot'] > hi and z['bot'] - hi <= R30]
        if a_:
            hi = min(a_, key=lambda z: z['bot'])['top']
    return lo, hi


def e2_band(X, z):
    """a V1 4H liquidity band that Engine 2 designates (a range bound, the pivot, a target): the day box rests on it, so it is drawn (D-107)"""
    return any(abs(z['bot'] - b) < 1e-9 and abs(z['top'] - t) < 1e-9 for b, t in X.get('e2_zones', []))


def discovery_drawn(X, near, sweeps):
    """the discovery flags shown: inside the chart window and not on a drawn supply / demand zone, sweep zone or 4H liquidity band (the flag marks EMPTY map, P452:1224)"""
    solid = [z for z in X['sd'] if z['tf'] in ('240', '60')] + list(sweeps) + [z for z in X['zones'] if z['drawn']] + list(X.get('infill', []))
    joined, _ = join_zones(X, near, sweeps)
    solid += [b for b in X['v1']['240']['liquidity'] if id(b) in joined or e2_band(X, b)]      # a flag inside a drawn part is not 'empty map' (outside count 10)
    EX = 0.03 * X['U']
    return [z for z in X.get('discovery', []) if near(z['bot'], z['top']) and not any(q['bot'] - EX <= z['top'] and q['top'] + EX >= z['bot'] for q in solid)]


def sweep_boxes(X):
    """sweep zones as drawn: those of one side within 0.05 of each other are ONE cluster of stops (P533 Step 0.5a 'within 0.05 DXY points of each other, they are a "repeated level"')"""
    U = X['U']
    merged = []
    for z in sorted([z for z in X['lsz'] if not z['swept']], key=lambda z: (z['side'], z['level'])):
        if merged and merged[-1]['side'] == z['side'] and z['level'] - merged[-1]['hi'] <= 0.05 * U + 1e-12:
            merged[-1]['hi'] = z['level']; merged[-1]['n'] += 1
            merged[-1]['priority'] = 'ACTIVE' if (merged[-1]['priority'].startswith('ACTIVE') or z['priority'].startswith('ACTIVE')) else z['priority']
            merged[-1]['confluent_bom'] = merged[-1].get('confluent_bom') or z.get('confluent_bom')
        else:
            merged.append(dict(z, lo=z['level'], hi=z['level'], n=1))
    for z in merged:
        z['bot'], z['top'] = (z['lo'], z['hi'] + LSZ_BOX * U) if z['side'] == 'Demand-side' else (z['lo'] - LSZ_BOX * U, z['hi'])
    return merged


def join_zones(X, near, sweeps):
    """L-39 (operator): 'a pressure zone = candle structure + level cluster JOINED ... inside it the two parts stay visibly distinct'. Every Engine 1 object that overlaps a higher-ranking
    one is drawn as a PART of it (light, dotted, unlabelled) and named in that zone's label; rank: pressure zone > 4H supply/demand > 1H supply/demand > gap in-fill > sweep zone > 4H liquidity
    band. A part joins the leader it overlaps directly (no chains: a joined zone never grows beyond its leader and its own parts). Returns {id(obj): leader} and {id(leader): [part names]}"""
    objs = [(0, z, 'IP') for z in X['zones'] if z['drawn'] and near(z['bot'], z['top'])]
    objs += [(1 if z['tf'] == '240' else 2, z, ('4H ' if z['tf'] == '240' else '1H ') + z['type'].lower()) for z in X['sd'] if z['tf'] in ('240', '60') and near(z['bot'], z['top'])]
    objs += [(3, z, 'in-fill') for z in X.get('infill', []) if near(z['bot'], z['top'])]
    objs += [(4, z, 'sweep zone') for z in sweeps if near(z['bot'], z['top'])]
    objs += [(5, z, '4H liquidity') for z in X['v1']['240']['liquidity'] if near(z['bot'], z['top'])]
    leaders, joined, parts = [], {}, {}
    for rank, z, nm in sorted(objs, key=lambda o: (o[0], o[1]['bot'])):
        JD = JOIN_D * X['U']
        # ... also a zone of the SAME rank (two 1H candle zones or two sweep clusters a pip apart are one zone on the chart: L-28 'three supports bunched'; outside count 10)
        cl = [l for r, l in leaders if r <= rank and l is not z and l['bot'] - JD <= z['top'] and l['top'] + JD >= z['bot']]
        L = min(cl, key=lambda l: max(l['bot'] - z['top'], z['bot'] - l['top'], 0.0)) if cl else None      # the nearest higher-ranking zone within the join distance
        if L is not None:
            joined[id(z)] = L
            if nm not in parts.setdefault(id(L), []):
                parts[id(L)].append(nm)
        else:
            leaders.append((rank, z))
    return joined, parts


def generate(pair, monday, X, extra=(), rch=None):
    g = lambda v: ('%.3f' if pair == 'DXY' else '%.5f') % v
    near = (lambda b, t: True) if rch is None else (lambda b, t: b <= rch[1] and t >= rch[0])
    import datetime as dt
    b0, tsR, wk0 = D.boundary_ms(monday), D.week_end_ms(monday), D.week_start_ms(monday)
    prev_mon = (dt.date.fromisoformat(monday) - dt.timedelta(days=7)).isoformat()
    tsL, H = D.week_start_ms(prev_mon), 3600000
    # a zone label (label.style_none) is drawn by Pinebox with its text STARTING at the label's point (evidence/chk97, chk99; ledger 99b): the point stands the text's width - counted in
    # 1H BARS, the weekend holds none - before the week start, so the text ENDS before the forecast week's candles (A13 'labels over candles'; outside counts 9 / 10). Width of a
    # size.small character on the two-week 1H frame = about 1.65 bars (measured on evidence/chk100). A right-anchored style is not used - Pinebox draws label.style_label_right to the
    # right of its point too (evidence/chk98)
    _hb = [x_['time'] for x_ in D.closed(pair, '60', monday) if x_['time'] < wk0 - 2 * H]
    lab_x = lambda t: (_hb[max(0, len(_hb) - 2 - int(1.65 * max(len(q_) for q_ in t.split('\\n'))))] if _hb else tsL + 2 * H)
    def lab2(t):
        # a label too long to stand inside the prior week on one line is written on two (split at the ' | ' nearest its middle): its name stays readable instead of being cut by the
        # window's left edge (ledger 103b)
        if len(t) <= 56 or ' | ' not in t:
            return t
        cuts = [i for i in range(len(t)) if t.startswith(' | ', i)]
        c = min(cuts, key=lambda i: abs(i - len(t) / 2))
        return t[:c] + '\\n' + t[c + 3:]
    U = X['U']; pw = X['weekly'][-1]
    sweeps = sweep_boxes(X)
    joined, parts = join_zones(X, near, sweeps)
    # the parts are named in short form (the legend: S = supply zone, D = demand zone, LSZ = sweep zone, LQ = V1 4H liquidity band, IF = gap in-fill) so that a zone's label stays inside the
    # history half of the chart (A13 'labels over candles'; outside counts 8 / 9)
    SHORT = {'4H supply': '4H S', '4H demand': '4H D', '1H supply': '1H S', '1H demand': '1H D', 'sweep zone': 'LSZ', '4H liquidity': 'LQ', 'in-fill': 'IF'}
    plus = lambda z: (' + ' + ', '.join(SHORT.get(n, n) for n in parts[id(z)])) if parts.get(id(z)) else ''
    adr = sum(d['high'] - d['low'] for d in X['daily'][-10:]) / 10
    lo_v, hi_v = pw['low'] - adr, pw['high'] + adr
    SHORT_NAME = {
        'RESISTANCE CEILING': 'RES CEILING', 'UPPER RESISTANCE': 'UPPER RES',
        'EQUILIBRIUM ZONE': 'EQUILIBRIUM', 'MID-RANGE SUPPORT': 'MID SUPPORT',
        'KEY SUPPORT BAND': 'KEY SUPPORT', 'SUPPORT FLOOR': 'SUP FLOOR',
    }
    o = ['//@version=6', f'indicator("PLUTUS VISION {pair} {monday}", overlay=true, max_boxes_count=500, max_labels_count=500, max_lines_count=500)',      # PG6 (P533:3909)
         f'// week of {monday} ({pair}); every number computed by e1_tool from data closed before the anchor {D.ts(b0)} UTC (Monday London open)',
         'show_ip = input.bool(true, "E1 IP Zones")', 'show_disc = input.bool(false, "E1 Discovery Zones (levels to watch)")', 'show_lv = input.bool(false, "E1 levels inside IP zones")', 'show_lsz = input.bool(true, "E1 LSZ")',
         'show_lsz_reach = input.bool(false, "E1 LSZ 10p Sweep Reach")',
         'show_opt = input.bool(true, "E1 Option Strikes")', 'show_sd = input.bool(true, "E1 Supply / Demand 4H")', 'show_ltf = input.bool(false, "E1 Supply / Demand 1H + 30m + 15m")',
         'show_lq = input.bool(false, "E1 Liquidity ladder 1H (V1 data)")', 'show_lq4 = input.bool(false, "E1 Liquidity bands 4H (V1 data)")', 'show_ob = input.bool(false, "V1 order blocks (data)")',
         'show_far = input.bool(false, "E1 zones beyond this week\'s reach")', 'show_v1s = input.bool(false, "V1 4H liquidity bands standing alone (the sealed V1 draws them)")',
         'show_e2 = input.bool(true, "E2 Shape chain")', 'show_e2_boxes = input.bool(false, "E2 Daily Regime Boxes")', 'show_alt_e2 = input.bool(false, "E2 Alternative Chain")',
         'show_e3 = input.bool(true, "E3 Trade setups")', 'show_e4 = input.bool(false, "E4 Rockets")', 'show_tbl = input.bool(true, "Info Table")',
         'vis_hi_150 = ta.highest(high, 150)',
         f'isPair = str.contains(syminfo.ticker, "{D.SYM[pair].split("_")[-1]}")', 'if barstate.islast and isPair']
    # liquidity ladder: subtle 1H V1 bands (default OFF to keep dark breathing room cleanly visible)
    o.append('    if show_lq')
    n0 = len(o)
    for z in X['v1']['60']['liquidity']:
        if lo_v <= z['bot'] and z['top'] <= hi_v:
            o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb(46,139,87), 92), border_color=color.new(color.rgb(63,164,106), 76), border_width=1, xloc=xloc.bar_time)")
    if len(o) == n0:
        o.append('        na')
    # 4H V1 liquidity bands: ultra-clean translucent backdrop under IP zones
    for flag, alone in (('show_lq4', False), ('show_lq4 and show_v1s', True)):
        o.append('    if ' + flag)
        n0 = len(o)
        for z in X['v1']['240']['liquidity']:
            if lo_v <= z['bot'] and z['top'] <= hi_v and near(z['bot'], z['top']) and (id(z) not in joined and not e2_band(X, z)) == alone:
                if id(z) in joined:
                    o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb(46,139,87), 96), border_color=color.new(color.rgb(63,164,106), 82), border_width=1, xloc=xloc.bar_time)")
                else:
                    o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb(46,139,87), 88), border_color=color.new(color.rgb(63,164,106), 58), border_width=1, xloc=xloc.bar_time)")
        if len(o) == n0:
            o.append('        na')
    o.append('    if show_ob')
    n0 = len(o)
    for tf in ('240', '60', '30', '15'):
        for z in X['v1'][tf]['order_blocks']:
            if lo_v <= z['bot'] and z['top'] <= hi_v:
                c = '49,121,245' if z['side'] == 'Demand' else '247,124,128'
                o.append(f"        box.new({max(z['time'], tsL)}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), 88), border_color=color.new(color.rgb({c}), 62), border_width=1, xloc=xloc.bar_time)")
    if len(o) == n0:
        o.append('        na')
    # supply / demand candle zones (e1_sd): crisp unmitigated 4H boxes only by default (1H/30m/15m under show_ltf; never double-draw boxes already joined into an IP zone)
    n_sd = n_lz = 0
    lx_w1_left = tsL + int((wk0 - tsL) * 0.34)
    w1_lbl_ys = []
    w1_gap = 0.042 * (rch[1] - rch[0]) if rch else (0.06 if pair == 'DXY' else 0.0006)
    for flag, tfs, far in (('show_sd', ('240',), False), ('show_sd and show_far', ('240',), True), ('show_ltf', ('60', '30', '15'), False), ('show_ltf and show_far', ('60', '30', '15'), True)):
        o.append(f'    if {flag}')
        n0 = len(o)
        for z in X['sd']:
            if z['tf'] not in tfs or near(z['bot'], z['top']) == far or id(z) in joined:
                continue
            c = '41,98,255' if z['type'] == 'Demand' else '242,54,69'
            x0 = max(z['origin_time'], tsL)
            o.append(f"        box.new({x0}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), {86 if z['tf'] == '240' else 92}), border_color=color.new(color.rgb({c}), {25 if z['tf'] == '240' else 55}), border_width={2 if z['tf'] == '240' else 1}, xloc=xloc.bar_time)")
            n_sd += 1
            ymid_sd = (z['top'] + z['bot']) / 2
            if z['tf'] == '240' and x0 <= wk0 - 30 * H and all(abs(ymid_sd - py) >= w1_gap for py in w1_lbl_ys):
                w1_lbl_ys.append(ymid_sd)
                sd_txt = f"4H {z.get('kind', z['type'])}"
                lx_sd = max(x0 + 2 * H, lx_w1_left)
                o.append(f"        label.new({lx_sd}, {g(ymid_sd)}, \"{sd_txt}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.new(color.white, 15), size=size.tiny)")
        if len(o) == n0:
            o.append('        na')
    # liquidity sweep zones: standalone ACTIVE sweeps only (never double-draw joined strips; 10p outer reach optional via show_lsz_reach)
    for flag, far in (('show_lsz', False), ('show_lsz and show_far', True)):
      o.append(f'    if {flag}')
      n0 = len(o)
      for z in sweeps:
        act = z['priority'].startswith('ACTIVE')
        if not act or id(z) in joined:
            continue
        c = '80,230,100'
        zb, zt = (z['lo'], z['hi'] + 0.05 * U) if z['side'] == 'Demand-side' else (z['lo'] - 0.05 * U, z['hi'])
        if near(zb, zt) == far:
            continue
        o.append(f"        box.new({tsL}, {g(zt)}, {tsR}, {g(zb)}, bgcolor=color.new(color.rgb({c}), 88), border_color=color.new(color.rgb({c}), 35), border_width=1, xloc=xloc.bar_time)")
        xb, xt = (z['lo'] - 0.10 * U, z['lo']) if z['side'] == 'Demand-side' else (z['hi'], z['hi'] + 0.10 * U)
        o.append(f"        if show_lsz_reach")
        o.append(f"            box.new({tsL}, {g(xt)}, {tsR}, {g(xb)}, bgcolor=color.new(color.rgb({c}), 98), border_color=color.new(color.rgb({c}), 75), border_width=1, xloc=xloc.bar_time)")
        n_lz += 1
        ymid_lz = (zt + zb) / 2
        if all(abs(ymid_lz - py) >= w1_gap for py in w1_lbl_ys):
            w1_lbl_ys.append(ymid_lz)
            txt_ = f"LSZ {'sup' if z['side'] == 'Supply-side' else 'dem'} {g(xt if z['side'] == 'Supply-side' else xb)}"
            o.append(f"        label.new({lx_w1_left}, {g(ymid_lz)}, \"{txt_}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.rgb({c}), size=size.tiny)")
      if len(o) == n0:
        o.append('        na')
    # IP zones (the six ranked first), trident_v8 form — crisp transparent style_none labels left-anchored strictly inside W-1 prior-week lane (ZERO W0 overlap, ZERO semantic inversion)
    o.append(f"    // {X.get('reverify', '')}")
    for a_ in X.get('overrides', []):
        o.append(f"    // {a_}")
    for z in X['zones']:
        if z.get('core_line'):
            o.append(f"    // {z['core_line']}")
    for q_ in X.get('sl_zones', []):
        o.append(f"    // {q_['line']}")
    lx_mid_prev = lx_w1_left
    for flag, far in (('show_ip', False), ('show_ip and show_far', True)):
      o.append(f'    if {flag}')
      n0 = len(o)
      for z in X['zones']:
        if not z['drawn'] or near(z['bot'], z['top']) == far:
            continue
        c = SHADE[z['cat']][z['degree']]
        o.append(f"        // #{z['rank']} {z['name']} {g(z['bot'])}-{g(z['top'])} {z['degree']} {z['score']}/14 {z['type']} {z['tier']} | {z['mech']['bom']} {z['mech']['counter']} {z['mech']['reactions']} reactions | {z['mech']['e3_status']}")
        o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), 78), border_color=color.new(color.rgb({c}), 18), border_width=2, xloc=xloc.bar_time)")
        ymid_ip = (z['top'] + z['bot']) / 2
        if far or all(abs(ymid_ip - py) >= w1_gap for py in w1_lbl_ys):
            if not far:
                w1_lbl_ys.append(ymid_ip)
            snm = SHORT_NAME.get(z['name'], z['name'])
            txt_ = f"{snm} | {z['zfp']} ZFP | {z['mech']['bom']}"
            o.append(f"        label.new({lx_mid_prev}, {g(ymid_ip)}, \"{txt_}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.white, size=size.tiny)")
      if len(o) == n0:
        o.append('        na')
    # Step 9.5 gap in-fill levels (enforcing MAX_DRAWN=6 via z.get('drawn') + ZERO dashed/dotted per R4)
    o.append('    if show_ip')
    n0 = len(o)
    for z in X.get('infill', []):
        if not z.get('drawn') or not near(z['bot'], z['top']):
            continue
        c = SHADE[z['cat']]['MODERATE']
        if id(z) in joined:
            o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), 94), border_color=color.new(color.rgb({c}), 72), border_width=1, xloc=xloc.bar_time)")
            continue
        o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb({c}), 86), border_color=color.new(color.rgb({c}), 50), border_width=1, xloc=xloc.bar_time)")
        txt_ = f"GAP IN-FILL | {z['zfp']} ZFP"
        o.append(f"        label.new({lx_mid_prev}, {g((z['top'] + z['bot']) / 2)}, \"{txt_}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.new(color.white, 10), size=size.tiny)")
    if len(o) == n0:
        o.append('        na')
    # DYNAMIC DISCOVERY PROTOCOL: subtle neutral line (default OFF; toggleable ON cleanly without pills)
    o.append('    if show_disc')
    n0 = len(o)
    for z in discovery_drawn(X, near, sweeps):
        if z['top'] - z['bot'] > 1e-9:
            o.append(f"        box.new({tsL}, {g(z['top'])}, {tsR}, {g(z['bot'])}, bgcolor=color.new(color.rgb(200,200,200), 94), border_color=color.new(color.rgb(200,200,200), 68), border_width=1, xloc=xloc.bar_time)")
        else:
            o.append(f"        line.new({tsL}, {g(z['p'])}, {tsR}, {g(z['p'])}, xloc=xloc.bar_time, color=color.new(color.rgb(200,200,200), 62), width=1)")
        d_txt = 'DISC | ' + ' + '.join(z['flags'])
        o.append(f"        label.new({lx_mid_prev}, {g(z['top'])}, \"{d_txt}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.new(color.rgb(210,215,225), 15), size=size.tiny)")
    if len(o) == n0:
        o.append('        na')
    # Interior zone levels: default OFF to avoid vertical seam clutter; when toggled ON spans full [tsL, tsR] cleanly
    o.append('    if show_ip and show_lv')
    n0 = len(o)
    for z in X['zones']:
        if not z['drawn'] or not near(z['bot'], z['top']):
            continue
        seen = set()
        for l in z['members_lv']:
            if l['pillar'] == 8 or l.get('legacy') or g(l['p']) in seen:
                continue
            seen.add(g(l['p']))
            o.append(f"        line.new({tsL}, {g(l['p'])}, {tsR}, {g(l['p'])}, xloc=xloc.bar_time, color=color.new(color.rgb({LEVEL_COL.get(l['pillar'], '200,200,200')}), 68), width=1)   // {l['kind'][:60]}")
    if len(o) == n0:
        o.append('        na')
    # Live option-strike targets: clean amber horizontal line + de-overlapped floating amber text anchored cleanly inside right edge
    o.append('    if show_opt')
    n0 = len(o)
    seen, opt_ys = set(), []
    opt_gap = 0.055 * (rch[1] - rch[0]) if rch else (0.08 if pair == 'DXY' else 0.0008)
    for l in sorted(X['L'], key=lambda l: -l.get('notional_m', 0)):
        if l['pillar'] == 8 and not l.get('expired') and g(l['p']) not in seen and near(l['p'], l['p']):
            seen.add(g(l['p']))
            amt = ('%.1fbn' % (l['notional_m'] / 1000)) if l['notional_m'] >= 1000 else '%dM' % l['notional_m']
            o.append(f"        line.new({tsL}, {g(l['p'])}, {tsR}, {g(l['p'])}, xloc=xloc.bar_time, color=color.new(color.rgb(255,205,65), 22), width={2 if l['tier'] == 1 else 1})")
            if all(abs(l['p'] - py) >= opt_gap for py in opt_ys):
                opt_ys.append(l['p'])
                o.append(f"        label.new({tsR + 7 * H}, {g(l['p'])}, \"{amt} Opt\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.rgb(255,212,82), size=size.tiny)")
    if len(o) == n0:
        o.append('        na')
    o += list(extra)
    return '\n'.join(o) + '\n'


def _clean_swing_path(pts, pair):
    """Collapse consecutive flat equal-price plateau shelves into crisp point-to-point swing pivots (eliminates horizontal staircase shelves)."""
    if len(pts) <= 2:
        return list(pts)
    eps = 0.025 if pair == 'DXY' else 0.00025
    cleaned = [pts[0]]
    i = 1
    while i < len(pts) - 1:
        t_cur, p_cur = pts[i]
        # Collapse any run of flat equal-price points into ONE centered swing vertex
        j = i
        while j + 1 < len(pts) - 1 and abs(pts[j + 1][1] - p_cur) <= eps:
            j += 1
        t_mid = (pts[i][0] + pts[j][0]) // 2
        # Skip collinear/redundant points whose price equals previous AND next (never shift cleaned[0] anchor timestamp)
        if abs(p_cur - cleaned[-1][1]) <= eps:
            if j == len(pts) - 2 and abs(pts[-1][1] - p_cur) <= eps:
                pass
            elif len(cleaned) > 1:
                cleaned[-1] = (t_mid, p_cur)
        else:
            cleaned.append((t_mid, p_cur))
        i = j + 1
    # Final point: if flat against previous, keep chronological end time without creating a flat shelf unless entire path is flat
    if len(cleaned) >= 2 and abs(pts[-1][1] - cleaned[-1][1]) <= eps:
        cleaned[-1] = pts[-1]
    else:
        cleaned.append(pts[-1])
    return cleaned


E2_COL = {'SS': '186,204,218', 'BS': '255,183,77', 'PBS': '255,138,101', 'WL': '206,147,216', 'PWL': '206,147,216', 'RWL': '206,147,216', 'PRWL': '206,147,216', 'R': '129,199,132', 'RS': '129,199,132', 'WLS': '255,138,101'}
E2_ARROW = {'up': 'up', 'down': 'down', 'range': ''}


def e2_y_ceil(X, rch):
    if not X or not rch:
        return None
    z_tops = [z['top'] for z in X.get('zones', []) if z.get('drawn') and z['bot'] <= rch[1]]
    sd_tops = [z['top'] for z in X.get('sd', []) if z.get('tf') == '240' and rch[0] <= z['top'] and z['bot'] <= rch[1]]
    adr_tops = []
    if X.get('weekly') and X.get('daily'):
        adr_ = sum(d['high'] - d['low'] for d in X['daily'][-10:]) / max(1, len(X['daily'][-10:]))
        adr_tops.append(X['weekly'][-1]['high'] + 0.32 * adr_)
    return max(z_tops + sd_tops + adr_tops, default=None)


def e2_sky_layout(monday, E2, y_ceil=None, X=None, rch=None):
    """Compute non-overlapping 2-tier sky-lane day header positions + setup collision boxes (strict own-day x-columns)."""
    days = E2.get('days') or []
    if not days:
        return {'span': 1e-6, 'y_pad_top': 0.0, 'headers': [], 'avoid': []}
    hi_all = max(d['hi'] for d in days)
    lo_all = min(d['lo'] for d in days)
    top_ref = max(hi_all, y_ceil) if y_ceil is not None else hi_all
    span = max(top_ref - lo_all, 1e-6)
    y_sky = top_ref + 0.165 * span
    wk1 = D.week_end_ms(monday)
    headers, avoid = [], []
    for idx_d, d in enumerate(days):
        hdr1 = f"{d['day']} {'/'.join(d['shapes'])}"
        arr = E2_ARROW.get(d['dir'], '')
        hdr2 = f"{arr} {int(d['conf'] * 100)}%".strip()
        w_d = int(2.2 * max(len(hdr1), len(hdr2)) * 3600000)
        pad_h = 10 if idx_d == 0 else 9
        lx_d = d['t0'] + pad_h * 3600000
        yd = y_sky + (0.145 * span if idx_d % 2 == 1 else 0.0)
        headers.append((d, lx_d, yd, f"{hdr1}\\n{hdr2}", E2_COL.get(d['shapes'][-1], '210,220,230')))
        avoid += [(lx_d, w_d, yd), (lx_d, w_d, yd - 0.055 * span)]
    if X and rch:
        b0_av = D.boundary_ms(monday)
        for z_sd in X.get('sd', []):
            if z_sd.get('tf') == '240' and rch[0] <= z_sd['top'] and z_sd['bot'] <= rch[1]:
                avoid += [(b0_av, wk1 - b0_av, z_sd['bot']), (b0_av, wk1 - b0_av, z_sd['top'])]
    return {'span': span, 'y_pad_top': top_ref + 0.48 * span, 'headers': headers, 'avoid': avoid}


def _emit_poly_segments(segs, pair, g, alpha=0, width=2, indent='        '):
    out = []
    for p_raw in segs:
        p = _clean_swing_path(p_raw, pair)
        for (t0, p0), (t1, p1) in zip(p, p[1:]):
            out.append(f"{indent}line.new({t0}, {g(p0)}, {t1}, {g(p1)}, xloc=xloc.bar_time, color=color.new(#E85D04, {alpha}), width={width})")
    return out


def pine_e2(pair, monday, E2, y_ceil=None):
    """Pure Pine v6 E2 composer: continuous sharp point-to-point Blacksmith Orange #E85D04 2px polyline (zero flat shelves), sky-lane day headers strictly above all drawn zones, optional daily regime boxes & alt chain."""
    g = lambda v: ('%.3f' if pair == 'DXY' else '%.5f') % v
    o = ['    if show_e2']
    sky = e2_sky_layout(monday, E2, y_ceil=y_ceil)
    y_sky_base = sky['headers'][0][2] if sky['headers'] else sky['y_pad_top']
    span_s = sky['span']
    if E2.get('days'):
        t_pad = E2['days'][0]['t0']
        o.append(f"        y_sky_rt = math.max({g(y_sky_base)}, nz(vis_hi_150, {g(y_sky_base)}) + {g(0.14 * span_s)})")
        o.append(f"        y_pad_rt = y_sky_rt + {g(0.30 * span_s)}")
        o.append(f"        line.new({t_pad}, y_pad_rt, {t_pad + 3600000}, y_pad_rt, xloc=xloc.bar_time, color=color.new(#131722, 88), width=1)")
    for d, lx_d, yd, htxt, c in sky['headers']:
        dy_h = yd - y_sky_base
        o.append("        if show_e2_boxes")
        o.append(f"            box.new({d['t0']}, {g(d['hi'])}, {d['t1']}, {g(d['lo'])}, bgcolor=color.new(color.rgb({c}), 94), border_color=color.new(color.rgb({c}), 62), border_width=1, xloc=xloc.bar_time)")
        o.append(f"        label.new({lx_d}, y_sky_rt + {g(dy_h)}, \"{htxt}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.rgb({c}), size=size.tiny)")
    o += _emit_poly_segments(E2.get('segments') or [E2['path']], pair, g, alpha=0, width=2, indent='        ')
    o.append('        if show_alt_e2')
    alt_raw = E2['alt_segments'] if 'alt_segments' in E2 else ([E2['alt_chain']['path']] if E2.get('alt_chain') else [])
    alt_lines = _emit_poly_segments(alt_raw, pair, g, alpha=65, width=1, indent='            ')
    o += alt_lines or ['            na']
    return o

DAY_IDX = {'Mon': 0, 'Tue': 1, 'Wed': 2, 'Thu': 3, 'Fri': 4}


def pine_orders(pair, monday, setups, toggle='show_e3', avoid=None):
    """Pure Pine v6 order box composer (moved out of e3_setups.py): ZERO dashed/dotted lines — solid thin lines + transparency."""
    g = lambda v: ('%.3f' if pair == 'DXY' else '%.5f') % v
    b0, wk1 = D.boundary_ms(monday), D.week_end_ms(monday)
    o = [f'    if {toggle}']
    if not setups:
        o.append('        na')
    seen_day, starts, placed = set(), {}, list(avoid or [])
    span = (max([max(s['entry'], s['sl'], s['tp']) for s in setups]) - min([min(s['entry'], s['sl'], s['tp']) for s in setups])) if setups else 0.0
    txt_h = 0.035 * span
    for s in setups:
        day0 = D.week_start_ms(monday) + DAY_IDX[s['day']] * 86400000
        first = s['day'] not in seen_day; seen_day.add(s['day'])
        x0 = max(day0 if first or s.get('t0') is None else s['t0'], b0)
        cond = s['category'] == 'Reinforcement'
        if cond or s.get('rest_from'):
            x0 = max(s.get('valid_from') or x0, b0)
        if s.get('day_anchor'):
            x0 = max(x0, s['day_anchor'])
        x1 = min(max(s['t1'] if s.get('t1') is not None else s['valid_to'], x0 + 6 * 3600000), wk1)
        b_trans = 55 if (s.get('alt') or cond) else 10
        o.append(f"        // {s['id']} {s['day']} {s['shape']} {s['dir']} E {g(s['entry'])} SL {g(s['sl'])} TP {g(s['tp'])} RRR {s['rrr']} | {s.get('quality', '')} {s['category']} / {s['session']} | {s['why']}")
        o.append(f"        box.new({x0}, {g(max(s['entry'], s['sl']))}, {x1}, {g(min(s['entry'], s['sl']))}, bgcolor=color.new(color.rgb(242,54,69), {92 if (s.get('alt') or cond) else 84}), border_color=color.new(color.rgb(242,54,69), {b_trans}), border_width=1, xloc=xloc.bar_time)")
        if s.get('front') is not None:
            o.append(f"        box.new({x0}, {g(max(s['entry'], s['front']))}, {x1}, {g(min(s['entry'], s['front']))}, bgcolor=color.new(color.rgb(8,153,129), 76), border_color=color.new(color.rgb(8,153,129), 50), border_width=1, xloc=xloc.bar_time)")
        o.append(f"        box.new({x0}, {g(max(s['entry'], s['tp']))}, {x1}, {g(min(s['entry'], s['tp']))}, bgcolor=color.new(color.rgb(8,153,129), {94 if (s.get('alt') or cond) else 88}), border_color=color.new(color.rgb(8,153,129), {b_trans}), border_width=1, xloc=xloc.bar_time)")
        k = starts.get(x0, 0); starts[x0] = k + 1
        row = k % 3
        # Dock cleanly just outside the SL boundary directly aligned with its own setup box
        ly = s['sl'] - (0.09 + 0.09 * row) * (s['tp'] - s['entry'])
        qtag = '[GOD] ' if s.get('quality') == 'GOD_TIER' else ''
        side_rr = ('S' if s['dir'] == 'SHORT' else 'L') + ' ' + format(s['rrr'], '.1f') + 'R'
        extra_if = ((' if ' + str(s.get('parent'))) if cond else '') + ((' if 1H ' + ('>' if s['trigger']['dir'] == 'up' else '<') + ' ' + g(s['trigger']['level'])) if s.get('trigger') else '')
        if s['day'] == 'Fri' and not extra_if:
            txt = f"{qtag}{s['id']} {('ALT ' if s.get('alt') else '')}{s['shape']}\\n{side_rr}"
            max_ch = max(len(q_) for q_ in txt.split('\\n'))
            wx = int(2.55 * max_ch * 3600000)
            lx = max(x0, min(x0 + 2 * 3600000, wk1 + 14 * 3600000 - wx))
        else:
            txt = f"{qtag}{s['id']} {('ALT ' if s.get('alt') else '')}{s['shape']} {side_rr}{extra_if}"
            wx = int(2.55 * len(txt) * 3600000)
            lx = max(b0 + 4 * 3600000, min(x0 + 5 * 3600000, wk1 - wx - 2 * 3600000))
        for _try in range(12):
            if not any(lx < px + pw + 2 * 3600000 and px < lx + wx + 2 * 3600000 and abs(ly - py) < txt_h for px, pw, py in placed):
                break
            ly += 1.15 * txt_h * (-1 if s['tp'] > s['entry'] else 1)
        placed.append((lx, wx, ly))
        o.append(f"        label.new({lx}, {g(ly)}, \"{txt}\", xloc=xloc.bar_time, style=label.style_none, textcolor=color.{'gray' if s.get('alt') else 'white'}, size=size.tiny)")
        pad_y = ly + (0.04 * span if s['tp'] < s['entry'] else -0.04 * span)
        o.append(f"        line.new({b0}, {g(pad_y)}, {b0 + 3600000}, {g(pad_y)}, xloc=xloc.bar_time, color=color.new(#131722, 98), width=1)")
    return o


def pine_setups(pair, monday, R):
    """Emit Pine v6 drawing block for Engine 3 standard setups ONLY (show_e3)."""
    e3_only = [s for s in R.get('setups', []) if s.get('category') != 'Reinforcement']
    return pine_orders(pair, monday, e3_only, toggle='show_e3', avoid=R.get('avoid'))


def pine_rockets(pair, monday, R):
    """Emit Pine v6 drawing block for Engine 4 rockets ONLY (show_e4)."""
    e4_only = [s for s in R.get('setups', []) if s.get('category') == 'Reinforcement']
    return pine_orders(pair, monday, e4_only, toggle='show_e4', avoid=R.get('avoid'))


if __name__ == '__main__':
    monday, pair = sys.argv[1], sys.argv[2]
    sys.stdout.write(generate(pair, monday, run(pair, monday)))
