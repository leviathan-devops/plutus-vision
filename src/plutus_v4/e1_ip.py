"""e1_ip.py - ENGINE 1, the prompt's side of the coin: the INSTITUTIONAL PRESSURE ZONE MAP (P533 Protocol B :922-1539; v4.5.2 text where 5.3.3 says unchanged, L-33).
Assembly, scoring, zone mechanics, Pillar 9 typing, naming and ranking follow the APPROVED-RENDER RECIPE (handover 02_SUPERSEDED_READ_ONLY/e1_run.py :522-575, :590-680, :742-874;
the operator's verdict on its render: "THESE 6 ARE CORRECT ... 3 4 AND 5 NEED REFINEMENT" = narrower), with the operator's later rulings:
L-37 / L-38 (4H supply/demand = the candle before the strong move, wick to wick, no minimum size -> e1_pillars.step0f), L-35 (ZFP shown as the type's range), tight band for "too wide" (canon TIGHT CONFLUENCE 0.10).
All thresholds are the canon's DXY-point numbers scaled to the pair (1.00 DXY point = 100 pips). No price literal."""
import datetime as dt, math
import e1_data as D, e1_pillars as P, e1_sd as SD

MA_WEIGHT = {200: 3.0, 100: 2.0, 50: 1.5, 20: 1.0, 10: 0.5, 9: 0.5}            # P533:1078-1084
DEGREES = ((12, 'EXTREME'), (10, 'HEAVY'), (8, 'MODERATE-HEAVY'), (6, 'MODERATE'), (4, 'LIGHT'), (0, 'MINIMAL'))    # P533:1487-1494
ZFP_RANGE = {'Hard Wall': '5-15%', 'Standard Wall': '15-30%', 'Soft Wall': '30-50%', 'One-Touch': '50-70%', 'Post-Expiry Ghost': '20-40%'}   # P452:964-972 (L-35)
MAX_DRAWN = 6                                                                  # operator: "six zones at most"
W_EUR = -0.576


def _ema(v, n):
    if len(v) < n:
        return None
    k, e = 2.0 / (n + 1), sum(v[:n]) / n
    out = [None] * (n - 1) + [e]
    for x in v[n:]:
        e += (x - e) * k
        out.append(e)
    return out


def levels(pair, monday, side):
    """every level of every pillar as {p, pillar, kind, ...} + the structures needed later"""
    U = D.PIP[pair] * 100.0
    b1, b4 = D.closed(pair, '60', monday), D.closed(pair, '240', monday)
    daily, weekly = D.daily(pair, monday), D.weekly(pair, monday)
    spot = b1[-1]['close']
    L = []
    # ── Pillar 1 (P533:967-1064; recipe :162-186): weekly + last 3 daily sets seed; historical weeks overlapping the current range are legacy support
    pw = weekly[-1]
    def add_piv(label, H, Lo, C, legacy=False):
        pv = P.pivots(H, Lo, C)
        for var in ('classic', 'fib', 'camarilla'):
            for k, v in pv[var].items():
                L.append({'p': v, 'pillar': 1, 'kind': f'pivot {label} {var} {k}', 'legacy': legacy, 'seed': not legacy})
    add_piv('weekly', pw['high'], pw['low'], pw['close'])
    for d in daily[-3:]:
        add_piv('daily ' + d['date'][5:], d['high'], d['low'], d['close'])
    for w in weekly[-18:-1]:
        if w['low'] <= pw['high'] and w['high'] >= pw['low']:
            add_piv('historical week ' + w['monday'], w['high'], w['low'], w['close'], legacy=True)
    # ── Pillar 2 (P533:1065-1091; recipe :190-230): EMA+SMA on 1H / 4H / D1 / W1, clustered within 0.15, one level per cluster
    mas = []
    for tf, vals in (('1H', [b['close'] for b in b1]), ('4H', [b['close'] for b in b4]), ('D1', [d['close'] for d in daily]), ('W1', [w['close'] for w in weekly])):
        for n in (9, 10, 20, 50, 100, 200):
            e = _ema(vals, n)
            if e is None:
                continue
            mas.append({'p': e[-1], 'n': n, 'kind': f'EMA{n} {tf}'}); mas.append({'p': sum(vals[-n:]) / n, 'n': n, 'kind': f'SMA{n} {tf}'})
    mas.sort(key=lambda m: m['p'])
    cl, cur = [], [mas[0]]
    for m in mas[1:]:
        if m['p'] - cur[0]['p'] <= 0.15 * U:
            cur.append(m)
        else:
            cl.append(cur); cur = [m]
    cl.append(cur)
    closes = [d['close'] for d in daily]
    recap = []
    for n in (50, 100, 200):
        e = _ema(closes, n)
        if e and any(e[i] is not None and e[i - 1] is not None and (closes[i - 1] - e[i - 1]) * (closes[i] - e[i]) < 0 for i in range(len(closes) - 3, len(closes))):
            recap.append(e[-1])
    for c in cl:
        ws = sum(MA_WEIGHT[m['n']] for m in c)
        p = sum(m['p'] * MA_WEIGHT[m['n']] for m in c) / ws
        L.append({'p': p, 'pillar': 2, 'kind': f"MA {'TRIPLE+' if len(c) >= 3 else 'DOUBLE' if len(c) == 2 else 'SINGLE'} [{', '.join(m['kind'] for m in c)}]",
                  'pts': 2 if len(c) >= 3 else 1 if len(c) == 2 else 0.5, 'recapture': any(abs(p - r) <= 0.10 * U for r in recap)})
    # ── Pillars 3 / 8 (P533:1092-1144, 1436-1454; recipe :234-280): K anchored on the boundary spots; tiers by USD notional
    eur = D.closed('EURUSD', '60', monday)[-1]['close']
    # K from the five other component rates (canon formula P533:928-952; the Apr 20 report's K 108.0806 is built this way and is NOT anchored on the index -
    # its own reverse check differs from spot). Rates = the latest Fed H.10 before the anchor (sidecar). The recipe's index-anchored K moved a golden-week wall 9 pips: rejected.
    K = P.k_factor(side['h10']['rates']) if pair == 'DXY' else None
    t3 = []
    for e in side['expiries'].get('EURUSD' if pair == 'DXY' else pair, []):
        fx = eur if e.get('ccy', 'EUR') == 'EUR' else D.closed('GBPUSD', '60', monday)[-1]['close'] if e.get('ccy') == 'GBP' else 1.0
        usd = e['notional_m'] / 1000.0 * fx
        t = 1 if e['notional_m'] >= 1500 else 2 if e['notional_m'] >= 850 else 3      # P533:1443-1447: thresholds are stated on the EUR/USD expiry notional (EUR), bands +-0.07 / 0.10 / 0.15
        p = K * e['strike'] ** W_EUR if pair == 'DXY' else e['strike']
        lv = {'p': p, 'pillar': 8, 'kind': f"{'EUR/USD ' if pair == 'DXY' else ''}{e['strike']:.4f} {e['notional_m']}M {e.get('cut_date', '')[5:]} (Tier {t})", 'tier': t, 'usd': usd,
              'band': {1: 0.07, 2: 0.10, 3: 0.15}[t] * U, 'expired': e.get('state') == 'ghost', 'strike': e['strike'], 'notional_m': e['notional_m'], 'cut': e.get('cut_date', '')}
        (L if t < 3 else t3).append(lv)
    # ── Pillar 4 (P533:1169-1202; L-32 optional input: used when the sidecar returned it): explicit analyst levels of this pair, published before the anchor (D-104)
    for a in (side.get('analyst_levels') or {}).get(pair, []):
        if isinstance(a, dict) and isinstance(a.get('price'), (int, float)):
            L.append({'p': float(a['price']), 'pillar': 4, 'kind': f"Analyst level ({a.get('role', 'level')}) {a.get('source_url', '').split('/')[2] if a.get('source_url', '').count('/') > 2 else ''}", 'src': a.get('source_url', '')})
    # ── Pillar 5 (P533:1205-1423; recipe :304-477)
    win = daily[-90:]
    sess = D.forming(pair, monday)                               # intraday forming session (high/low anchor only — NEVER promoted to D1 swings/LSZ!)
    lows, highs = [], []
    # Step 0b / 0c (P533:1217-1228): COMPLETED D1 bars only (exclude incomplete 9h forming() Sunday bar from D1 swings & LSZs)
    d1 = win
    for i in range(2, len(d1)):
        d = d1[i]; rng = d['high'] - d['low']
        if rng <= 0:
            continue
        cpos = (d['close'] - d['low']) / rng
        blo, bhi = min(d['open'], d['close']), max(d['open'], d['close'])
        nb = d1[i - 2:i] + d1[i + 1:i + 3]
        if d['low'] < min(x['low'] for x in nb) and blo - d['low'] >= 0.15 * U and cpos >= 0.5:
            lows.append({'p': d['low'], 'date': d['date'], 'wick': blo - d['low']})
        if d['high'] > max(x['high'] for x in nb) and d['high'] - bhi >= 0.15 * U and cpos <= 0.5:
            highs.append({'p': d['high'], 'date': d['date'], 'wick': d['high'] - bhi})
    # Step 0d: D1 order blocks — volatility-scaled impulse threshold (fixes DXY obs==[] starvation where ADR ~0.45 vs fixed 1.0*U)
    adr20 = sum(d['high'] - d['low'] for d in win[-20:]) / max(1, len(win[-20:]))
    ob_impulse = min(1.0 * U, max(0.45 * U, 1.45 * adr20))
    obs = []
    for i in range(3, len(win) - 6):
        for size in (3, 2, 1):
            base, after = win[i:i + size], win[i + size:i + size + 10]
            rngs = [d['high'] - d['low'] for d in base]
            if len(after) < 5 or min(rngs) <= 0:
                continue
            bull = all(d['close'] > d['open'] and (d['close'] - d['open']) / r >= 0.35 for d, r in zip(base, rngs))
            bear = all(d['close'] < d['open'] and (d['open'] - d['close']) / r >= 0.35 for d, r in zip(base, rngs))
            lo, hi = min(d['low'] for d in base), max(d['high'] for d in base)
            if bull and lo <= min(d['low'] for d in win[i - 3:i]) and max(d['high'] for d in after[:5]) >= hi + ob_impulse and min(d['low'] for d in after[:5]) >= lo - 0.05 * U:
                obs.append({'kind': 'Demand', 'top': hi, 'bottom': lo, 'date': base[0]['date']}); break
            if bear and hi >= max(d['high'] for d in win[i - 3:i]) and min(d['low'] for d in after[:5]) <= lo - ob_impulse and max(d['high'] for d in after[:5]) <= hi + 0.05 * U:
                obs.append({'kind': 'Supply', 'top': hi, 'bottom': lo, 'date': base[0]['date']}); break
    sd = SD.zone_map(pair, monday)['zones']
    z4 = [z for z in sd if z['tf'] == '240']
    z4_bom = [z for z in z4 if z['kind'] == 'BoM']
    for sd_side, arr in (('low', lows), ('high', highs)):
        want_kind = 'Demand' if sd_side == 'low' else 'Supply'
        for x in arr:
            conf_d1 = any(o['kind'] == want_kind and o['bottom'] - 0.05 * U <= x['p'] <= o['top'] + 0.05 * U for o in obs)
            conf_4h = any(q['type'] == want_kind and q['bot'] - 0.05 * U <= x['p'] <= q['top'] + 0.05 * U for q in z4_bom)
            conf = conf_d1 or conf_4h
            L.append({'p': x['p'], 'pillar': 5, 'kind': ('Liquidity Sweep Target' if sd_side == 'low' else 'Supply Ceiling Target') + f" (D1 swing {sd_side} {x['date'][5:]})" + (' CONFLUENT' if conf else ''),
                      'struct': 2, 'bonus': 2.0 if conf else 1.0, 'confluent': conf, 'extreme': True})
    lsz = [{'bot': x['p'], 'top': x['p'] + 0.10 * U, 'side': 'Demand-side', 'level': x['p'], 'source': 'D1 swing low ' + x['date']} for x in lows] + \
          [{'bot': x['p'] - 0.10 * U, 'top': x['p'], 'side': 'Supply-side', 'level': x['p'], 'source': 'D1 swing high ' + x['date']} for x in highs]
    # Step 0.45 "ALL prior swing lows / highs where stops would cluster": completed last 5 days only (exclude 9h forming() bar)
    for d in daily[-5:]:
        if not any(abs(z['level'] - d['low']) < 1e-9 for z in lsz):
            lsz.append({'bot': d['low'], 'top': d['low'] + 0.10 * U, 'side': 'Demand-side', 'level': d['low'], 'source': 'daily low ' + d['date']})
        if not any(abs(z['level'] - d['high']) < 1e-9 for z in lsz):
            lsz.append({'bot': d['high'] - 0.10 * U, 'top': d['high'], 'side': 'Supply-side', 'level': d['high'], 'source': 'daily high ' + d['date']})
    z4_ = z4_bom
    for z in lsz:
        # Step 0.45d (P533): a sweep zone overlapping a 4H BoM demand / supply zone = 'CONFLUENT LIQUIDITY SWEEP + BoM ZONE - this is the HIGHEST PRIORITY zone for trade construction'
        zb_, zt_ = (z['level'], z['level'] + 0.05 * U) if z['side'] == 'Demand-side' else (z['level'] - 0.05 * U, z['level'])
        z['confluent_bom'] = any(q['bot'] <= zt_ and q['top'] >= zb_ and q['type'] == ('Demand' if z['side'] == 'Demand-side' else 'Supply') for q in z4_)
        later = [x for x in daily if x['date'] > z['source'][-10:]]      # completed sessions only: the map is the weekend map (the operator's bands are drawn before Monday's first hours)
        z['swept'] = any((x['low'] < z['level']) if z['side'] == 'Demand-side' else (x['high'] > z['level']) for x in later)
        # the reference report (Apr 20-24, section 5) lists the low / high of EVERY recent day of the prior week as a sweep zone, also those a later day of that week traded
        # through (the week before 2026-04-20: memory/08) - the operator's long of that week stands on the top edge of such a zone: the last five days' extremes stay on the map
        if RECENT_LSZ and z['source'][-10:] >= daily[-5]['date']:
            z['swept_recent'] = z['swept']; z['swept'] = False
        z['priority'] = 'ACTIVE SL TRIGGER' if abs(z['level'] - spot) <= 0.30 * U else 'STANDARD'
    magnets = []
    for m_side, arr in (('low', lows), ('high', highs)):
        used = set()
        for a in range(len(arr)):
            if a in used:
                continue
            grp = [b for b in range(a, len(arr)) if b not in used and abs(arr[b]['p'] - arr[a]['p']) <= 0.05 * U]
            if len(grp) >= 2:
                used.update(grp); ws = sum(arr[b]['wick'] for b in grp)
                magnets.append({'p': sum(arr[b]['p'] * arr[b]['wick'] for b in grp) / ws, 'n': len(grp), 'role': m_side, 'kind': 'Repeated ' + ('Low' if m_side == 'low' else 'High') + ' Magnet'})
    for lo in lows:
        for hi in highs:
            if abs(lo['p'] - hi['p']) <= 0.05 * U:
                magnets.append({'p': lo['p'], 'n': 2, 'role': 'reversal', 'kind': 'Role Reversal Magnet'})
    for m in magnets:
        inst = any(o['bottom'] <= m['p'] <= o['top'] for o in obs)
        L.append({'p': m['p'], 'pillar': 5, 'kind': m['kind'] + f" ({m['n']}x)" + (' INSTITUTIONAL MAGNET' if inst else ''), 'struct': 2,
                  'bonus': 2.0 if (m['n'] >= 3 or m['role'] == 'reversal' or inst) else 1.5, 'extreme': True})
    # Step 0f 4H supply/demand (reuse precomputed sd/z4 from above): edges are structural levels (weight 1)
    b0 = D.boundary_ms(monday)
    for z in z4:
        lab = f"{z['kind']} {z['mit']}X 4H {z['type']} Zone"
        L.append({'p': z['top'], 'pillar': 5, 'kind': lab + ' (top edge)', 'struct': 1, 'z4': z}); L.append({'p': z['bot'], 'pillar': 5, 'kind': lab + ' (bottom edge)', 'struct': 1, 'z4': z})
    for tf, arr in (('D1', win), ('4H', [x for x in b4 if x['time'] >= b0 - 60 * 86400000])):     # Step 0h minor swings
        for i in range(2, len(arr) - 2):
            d = arr[i]; rng = d['high'] - d['low']
            if rng <= 0:
                continue
            cpos = (d['close'] - d['low']) / rng; nb = arr[i - 2:i] + arr[i + 1:i + 3]
            if d['low'] < min(x['low'] for x in nb) and min(d['open'], d['close']) - d['low'] >= 0.08 * U and cpos >= 0.4 and not any(abs(l['p'] - d['low']) < 1e-9 for l in lows):
                L.append({'p': d['low'], 'pillar': 5, 'kind': f'Minor Swing Level ({tf} low)', 'struct': 0.5})
            if d['high'] > max(x['high'] for x in nb) and d['high'] - max(d['open'], d['close']) >= 0.08 * U and cpos <= 0.6 and not any(abs(h['p'] - d['high']) < 1e-9 for h in highs):
                L.append({'p': d['high'], 'pillar': 5, 'kind': f'Minor Swing Level ({tf} high)', 'struct': 0.5})
    for d in daily[-5:]:                                         # Steps 1-5 anchors (P452:785-833)
        for k in ('close', 'high', 'low'):
            L.append({'p': d[k], 'pillar': 5, 'kind': f"Prior daily {k} {d['date'][5:]}", 'struct': 2, 'anchor': True})
    for k in ('close', 'high', 'low'):
        L.append({'p': pw[k], 'pillar': 5, 'kind': f'Prior weekly {k}', 'struct': 2, 'anchor': True})
    if sess:                                                     # "daily high / low" of the D1 bar in progress at the anchor (D-25); its close is spot, not a close
        for k in ('high', 'low'):
            L.append({'p': sess[k], 'pillar': 5, 'kind': f"Session {k} {sess['date'][5:]} (to the anchor)", 'struct': 2, 'anchor': True})
    # ── Pillar 6 (P452:835-862; recipe :485-510)
    for rr in (0.236, 0.382, 0.5, 0.618):
        L.append({'p': pw['high'] - rr * (pw['high'] - pw['low']), 'pillar': 6, 'kind': f'Fib {rr * 100:.1f}% of prior week'})
    d63 = daily[-63:]
    hi, lo = max(d63, key=lambda d: d['high']), min(d63, key=lambda d: d['low'])
    if lo['date'] < hi['date']:
        sh, sl = hi['high'], min(d['low'] for d in d63 if d['date'] <= hi['date'])
    else:
        sh, sl = max(d['high'] for d in d63 if d['date'] <= lo['date']), lo['low']
    for rr in (0.236, 0.382, 0.5, 0.618):
        L.append({'p': sh - rr * (sh - sl), 'pillar': 6, 'kind': f'Fib {rr * 100:.1f}% of major swing'})
    p5 = [l['p'] for l in L if l['pillar'] == 5]
    q, x = 0.25 * U, math.floor((min(p5) - 0.5 * U) / (0.25 * U))
    while x * q <= max(p5) + 0.5 * U:
        L.append({'p': round(x * q, 6), 'pillar': 6, 'kind': 'Round number ' + ('big figure' if x % 4 == 0 else 'half figure' if x % 2 == 0 else 'quarter figure'), 'round': True}); x += 1
    return {'L': L, 't3': t3, 'spot': spot, 'K': K, 'U': U, 'daily': daily, 'weekly': weekly, 'b4': b4, 'lsz': lsz, 'z4': z4, 'sd': sd, 'obs': obs, 'magnets': magnets, 'lows': lows, 'highs': highs}


GAP_SCAN = True
CORE_SPIKE = True
RECENT_LSZ = True


def discovery(X, mapped, by, U):
    """DYNAMIC DISCOVERY PROTOCOL (P452:1220-1228), the part run BEFORE the week: 'This protocol identifies high-probability discovery zones BEFORE the week begins:
    1. Identify gaps > 0.15 DXY points between predicted levels - these are "discovery zones." 2. Flag zones near major round numbers (.00, .50) where price is likely to test.
    3. Flag zones near prior HWC/LWC where price has not yet traded. 4. Flag EMA convergence zones where price action is likely to create new anchors.
    5. Flag zones near structural extremes from Pillar 5's memory database.' (HWC / LWC = 'the highest / lowest weekly close in a given period', P452:794-795: the 90-day scan.)
    A flag stands where the map is empty: in a gap > 0.15 between adjacent mapped zones, or beyond the outermost mapped zone (the open side after a trend, where no cluster reaches
    MODERATE). The promotion step ('validated by intra-week price action ... promote that level') reads candles after the anchor and is not run. P533:3448: a discovery zone is a
    'level to watch ... NEUTRAL - reduced confidence': Engines 2 and 3 do not read it."""
    EX = 0.03 * U
    zs = sorted(mapped, key=lambda z: z['bot'])
    spans = [(z['bot'] - EX, z['top'] + EX) for z in zs]
    empty = []
    if zs:
        empty.append((float('-inf'), zs[0]['bot']))
        for a, b in zip(zs, zs[1:]):
            if b['bot'] - a['top'] > 0.15 * U:
                empty.append((a['top'], b['bot']))
        empty.append((zs[-1]['top'], float('inf')))
    else:
        empty.append((float('-inf'), float('inf')))
    flags = [(l['p'], 'round number ' + ('.00' if 'big' in l['kind'] else '.50')) for l in by.get(6, []) if l.get('round') and ('big figure' in l['kind'] or 'half figure' in l['kind'])]
    wk = X['weekly'][-13:]                                   # the 90-day scan (P533:1213)
    for w in (max(wk, key=lambda w: w['close']), min(wk, key=lambda w: w['close'])):
        since = [d for d in X['daily'] if d['date'] > w['monday'] and d['date'] >= (X['weekly'][X['weekly'].index(w) + 1]['monday'] if X['weekly'].index(w) + 1 < len(X['weekly']) else '9999')]
        if not any(d['low'] <= w['close'] <= d['high'] for d in since):
            flags.append((w['close'], ('HWC' if w is max(wk, key=lambda q: q['close']) else 'LWC') + ' ' + w['monday'][5:] + ' (not traded since)'))
    flags += [(l['p'], 'MA convergence') for l in by.get(2, []) if 'DOUBLE' in l['kind'] or 'TRIPLE' in l['kind']]
    flags += [(l['p'], l['kind'].split(' 20')[0].split(' (')[0]) for l in by.get(5, []) if l.get('extreme') or l['kind'].startswith(('Liquidity Sweep Target', 'Supply Ceiling Target'))]
    out = []
    for p, why in sorted(flags):
        if abs(p - X['spot']) > 2.0 * U or any(lo <= p <= hi for lo, hi in spans) or not any(lo < p < hi for lo, hi in empty):
            continue
        if out and p - out[-1]['p'] <= 0.05 * U + 1e-12:      # flags within the repeated-level distance (Step 0.5a) are one discovery zone
            if why not in out[-1]['flags']:
                out[-1]['flags'].append(why)
            out[-1]['top'] = p
            continue
        out.append({'p': p, 'bot': p, 'top': p, 'flags': [why]})
    return out


def gap_scan(X, final, by, U):
    """STEP 9.5 POST-ZONE-MAP GAP SCAN (MANDATORY) (P452:1159-1184; P533:769): 9.5a gaps >= 0.20 between adjacent mapped zones; 9.5b candidates in the gap: a 4H demand / supply zone,
    a 1H zone (Condition B: filling the gap), a round number, a sub-threshold EUR/USD strike conversion (Tier 3 / 4), a daily pivot, a minor swing level, an extended daily close of 6-10 days ago;
    9.5c 'If any gap-region level has 2+ supporting signals: flag as "GAP IN-FILL LEVEL" with Confidence: MODERATE; include in the zone map with Structural dimension score = 1'.
    The mapped zones = the ones drawn (the six ranked first). An in-fill level splits its gap; what remains is scanned again while it is still >= 0.20."""
    EX = 0.03 * U
    drawn = sorted(sorted(final, key=lambda z: (-z['score'], -z['npill'], abs((z['top'] + z['bot']) / 2 - X['spot'])))[:MAX_DRAWN], key=lambda z: z['bot'])
    sig = []
    for z in X['z4']:
        sig += [(z['top'], '4H zone'), (z['bot'], '4H zone')]
    for z in X['sd']:
        if z['tf'] == '60':
            sig += [(z['top'], '1H zone'), (z['bot'], '1H zone')]
    sig += [(l['p'], 'round number') for l in by.get(6, []) if l.get('round')]
    sig += [(l['p'], 'option strike (Tier 3 / 4)') for l in X['t3']]
    # 9.5b 'Daily pivot level from Pillar 1 (any of the 5 daily sets)': each daily set is its own candidate - pivots of two different days meeting at one price are two supporting signals (D-114)
    sig += [(l['p'], 'daily pivot ' + l['kind'].split()[2]) for l in by.get(1, []) if l['kind'].startswith('pivot daily')]
    sig += [(l['p'], 'minor swing') for l in by.get(5, []) if l['kind'].startswith('Minor Swing Level')]
    sig += [(d['close'], 'extended daily close') for d in X['daily'][-10:-5]]
    out = []

    def fill(lo, hi):
        if hi - lo < 0.20 * U - 1e-12:
            return
        best = None
        for p, k in sig:
            if not (lo + EX < p < hi - EX):
                continue
            kinds = {}
            for q, kq in sig:
                if abs(q - p) <= EX + 1e-12 and lo < q < hi:
                    kinds.setdefault(kq, q)
            if len(kinds) >= 2:
                key = (-len(kinds), abs(p - (lo + hi) / 2))
                if best is None or key < best[0]:
                    best = (key, p, kinds)
        if best is None:
            return
        _, p, kinds = best
        sc = score(p, by, U)
        dims = {k: sc[k] for k in ('tech', 'opt', 'anal', 'struct', 'psych', 'bonus')}
        dims['struct'] = 1.0                                 # 9.5c 'Structural dimension score = 1'
        seed = {'p': p, 'base': round(sum(dims.values()), 1), 'dims': dims, 'tally': sc['tally'], 'pillars': sorted(sc['pillars'] | {5}), 'members': sc['members']}
        lv = [l for l in X['L'] if abs(l['p'] - p) <= 0.05 * U + 1e-12]
        z = {'bot': min(min(kinds.values()), p - EX), 'top': max(max(kinds.values()), p + EX), 'seed': seed, 'n': len(kinds), 'members_lv': lv,
             'signals': sorted(kinds), 'gap': (lo, hi)}
        ov = next((f for f in final if f not in drawn and f['bot'] <= z['top'] and f['top'] >= z['bot']), None)
        if ov is not None:                                   # the in-fill falls on a MODERATE+ band the six-zone ranking left off the chart: that band itself fills the gap
            ov['promoted'] = True; drawn.append(ov)
            fill(lo, ov['bot']); fill(ov['top'], hi)
            return
        out.append(z)
        fill(lo, z['bot']); fill(z['top'], hi)
    for a, b in list(zip(drawn, drawn[1:])):
        fill(a['top'], b['bot'])
    # 9.5a 'gaps >= 0.20 DXY points between adjacent mapped zones': beyond the outermost pressure zone the map continues with its unswept liquidity sweep zones - 'LIQUIDITY SWEEP
    # ZONE' is a zone of the map (zone naming list, P533:1503 / P452:1153) - so a gap between the outermost pressure zone and a sweep zone, or between two sweep zones out there,
    # is a gap of the map too (the side where no pressure zone stands after a trend) (D-114)
    if drawn:
        top_, bot_ = max(z['top'] for z in drawn), min(z['bot'] for z in drawn)
        lz = sorted([((l['level'] - 0.05 * U, l['level']) if l['side'] == 'Supply-side' else (l['level'], l['level'] + 0.05 * U)) for l in X['lsz'] if not l['swept']])
        up = [(top_, top_)] + [m for m in lz if m[0] > top_]
        dn = [m for m in lz if m[1] < bot_] + [(bot_, bot_)]
        for seq in (up, dn):
            for a, b in zip(seq, seq[1:]):
                if b[0] > a[1]:
                    fill(a[1], b[0])
    return out


def round_psych(p, U):
    f = (p / U) - math.floor(p / U)
    for target, pts in ((0.0, 2), (0.5, 2), (0.25, 1), (0.75, 1)):
        if min(abs(f - target), abs(f - target + 1.0), abs(f - target - 1.0)) <= 0.03 + 1e-9:
            return pts
    return 0


def score(p, by, U):
    """recipe :522-575 = the confluence table P533:1467-1485 applied to a candidate price"""
    EX, ZN = 0.03 * U, 0.10 * U
    near = lambda l, tol: abs(l['p'] - p) <= tol + 1e-12
    tech = opt = anal = struct = bonus = tally = 0.0
    pillars, members, legacy = set(), [], False
    for l in by.get(1, []):
        if near(l, ZN):
            if l.get('legacy'):
                legacy = legacy or near(l, EX); continue
            pillars.add(1); tech = max(tech, 2.0 if near(l, EX) else 1.0); members.append(l)
    if legacy:
        tech = min(2.0, tech + 0.5); pillars.add(1)
    for l in by.get(2, []):
        if near(l, ZN):
            pillars.add(2); tech = max(tech, l['pts']); tally += 2.0 if l.get('recapture') else 0.0; members.append(l)
    # Options-Derived (P533:1470): 2 = the level is a Critical Option Wall (>= 1.5B), 1 = a Significant Magnet; "is" = inside the strike's own confidence band (+-0.07 / +-0.10, P533:1443-1447)
    for l in by.get(8, []):
        if near(l, l['band']):
            pillars.add(8); opt = max(opt, 2 if l['tier'] == 1 else 1); tally = max(tally, {1: 3.0, 2: 2.0, 3: 1.0}[l['tier']]); members.append(l)
    # Analyst Consensus (P533:1471; P533:1200 'Scoring: 2+ Tier-1 sources agree = 2 pts; 1 source = 1 pt; no coverage = 0 pts'): the harvest holds no Tier-1 source (ING / forex.com), so a
    # level an analyst article names scores 1 (D-104)
    for l in by.get(4, []):
        if near(l, ZN):
            pillars.add(4); anal = max(anal, 1.0); members.append(l)
    # Structural (P533:1472): 2 = exact price anchor + structural extreme (both within 3 pips); 1 = proximity (10 pips) to an anchor or a structural extreme; 4H zone edge 1, minor swing 0.5 (U-10)
    anc_ex = ext_ex = False
    for l in by.get(5, []):
        if near(l, ZN):
            pillars.add(5); members.append(l)
            anc_ex = anc_ex or (l.get('anchor') and near(l, EX)); ext_ex = ext_ex or (l.get('extreme') and near(l, EX))
            struct = max(struct, 1.0 if (l.get('anchor') or l.get('extreme')) else l['struct'])
            if l.get('extreme') and near(l, EX):
                bonus = max(bonus, l.get('bonus', 0.0))          # the bonus belongs to levels WITH verified structural-extreme status (P533:1476-1484)
    if anc_ex and ext_ex:
        struct = 2.0
    ps = round_psych(p, U)
    for l in by.get(6, []):
        if near(l, ZN):
            pillars.add(6)
            if not l.get('round'):
                tech = max(tech, 1.0)
            members.append(l)
    if ps:
        pillars.add(6)
    return {'tech': min(tech, 2.0), 'opt': opt, 'anal': anal, 'struct': min(struct, 2.0), 'psych': ps, 'bonus': min(bonus, 2.0), 'tally': tally, 'pillars': pillars, 'members': members}


def mechanics(z, b4, trend, extremes, zones, spot, U):
    """recipe :590-656 = P533:1145-1161 (BoM/MoM, reaction counter), Engine 3 status, ladder step; measured on the 4H bars of the last 90 days"""
    b, t = z['bot'], z['top']
    support = (t + b) / 2.0 < spot
    visits, i, n = [], 0, len(b4)
    while i < n:
        if b4[i]['low'] <= t and b4[i]['high'] >= b:
            j = i
            while j + 1 < n and b4[j + 1]['low'] <= t and b4[j + 1]['high'] >= b:
                j += 1
            visits.append((i, j)); i = j + 1
        else:
            i += 1
    kinds = [m['kind'] for m in z['members_lv']]
    bom_4h = any(k.startswith('BoM') and '4H' in k for k in kinds)
    mom_4h = any(k.startswith('MoM') and '4H' in k for k in kinds) and not bom_4h
    origin = bom_4h or any(k.startswith('Liquidity Sweep Target') or k.startswith('Supply Ceiling Target') for k in kinds)
    m = {'role': 'support' if support else 'resistance', 'visits': len(visits), 'mom_4h': mom_4h}
    if not visits:
        m.update(reactions=0, counter='Virgin', bom='BoM' if origin else 'MoM', sweep='Unswept', broken=False, last_excursion=0.0, post_consolidation=False)
    else:
        after = b4[visits[0][1] + 1:]
        # Scope close-through break check strictly AFTER the zone's structural origin (4H OB origin or recent 14d regime) —
        # price trading through a level 2 months before a new option wall / 4H BoM formed does NOT break today's zone!
        z4_times = [l['z4']['origin_time'] for l in z['members_lv'] if l.get('z4') and l['z4'].get('origin_time')]
        recent_cutoff = max(z4_times) if z4_times else (b4[-1]['time'] - 14 * 86400000 if b4 else 0)
        # SWEEP != BROKEN: wick beyond far edge that closes back on defending side is a sweep; only a 4H close strictly
        # beyond the far edge AFTER origin that is NOT subsequently reclaimed breaks the zone.
        broken_idx = None
        for idx in range(visits[0][0], n):
            if b4[idx]['time'] < recent_cutoff:
                continue
            closed_past = (b4[idx]['close'] < b) if support else (b4[idx]['close'] > t)
            if closed_past:
                # If a later bar reclaimed the defending side (role reversal / recapture), it is NOT currently broken
                reclaimed = any(((x['close'] > t) if support else (x['close'] < b)) for x in b4[idx + 1:])
                if not reclaimed:
                    broken_idx = idx
                    break
        sweep = ('Swept' if any(x['low'] < b for x in after) else 'Partial' if any(x['low'] <= t for x in after) else 'Unswept') if support else \
                ('Swept' if any(x['high'] > t for x in after) else 'Partial' if any(x['high'] >= b for x in after) else 'Unswept')
        reactions, last_out = 0, 0.0
        for k, (s, e) in enumerate(visits):
            if broken_idx is not None and s >= broken_idx:
                break                                        # stop counting reactions after un-reclaimed break
            end_seg = visits[k + 1][0] if k + 1 < len(visits) else n
            if broken_idx is not None:
                end_seg = min(end_seg, broken_idx)
            seg = b4[e + 1:end_seg]
            if not seg:
                continue
            up, dn = max(x['high'] for x in seg) - t, b - min(x['low'] for x in seg)
            reactions += 1 if ((support and up >= 0.5 * U) or (not support and dn >= 0.5 * U)) else 0
            last_out = up if support else dn
        o = visits[0][0]
        pre = (max(x['high'] for x in b4[o - 12:o]) - min(x['low'] for x in b4[o - 12:o])) if o >= 12 else None
        is_bom = origin or last_out >= 1.0 * U               # preserve structural BoM (stop overwriting BoM -> MoM on subsequent visits)
        if broken_idx is not None:
            counter = 'Broken'
        elif reactions >= 4 and is_bom:
            counter = '4+ FORTRESS'
        elif reactions >= 3:
            counter = 'Depleted'
        elif reactions >= 1:
            counter = 'Active'
        else:
            counter = 'Virgin'
        m.update(reactions=reactions, counter=counter, bom='BoM' if is_bom else 'MoM',
                 sweep=sweep, broken=(broken_idx is not None), last_excursion=last_out, post_consolidation=pre is not None and pre <= 0.50 * U)
    aligned = (trend == 'up' and support) or (trend == 'down' and not support)
    far_lo, far_hi = (b - 0.25 * U, b) if support else (t, t + 0.25 * U)
    opposing = any(far_lo <= x <= far_hi for x in extremes) or any(q is not z and q['bot'] <= far_hi and q['top'] >= far_lo for q in zones)
    sr = any(l['pillar'] in (1, 4, 6) for l in z['members_lv'])
    ex = {'a': m['reactions'] >= 1, 'b': aligned, 'c': sr, 'd': not opposing}
    if m.get('broken'):
        status = 'REJECT'
    elif m['bom'] == 'BoM':
        status = 'ENTRY-PRIMARY' if (m['counter'] == '4+ FORTRESS' or m['reactions'] < 3) else 'TP-TARGET'
    elif m['reactions'] == 0 or m['reactions'] >= 3:
        status = 'REJECT'
    else:
        status = 'ENTRY-CONDITIONAL' if all(ex.values()) else 'TP-TARGET'
    if mom_4h and status != 'REJECT':
        status = 'ENTRY-SCALP-ONLY'
    m.update(e3_status=status, mom_exceptions=ex, ladder_step=(m['bom'] == 'MoM' and aligned and 1 <= m['reactions'] <= 2 and status != 'REJECT'))
    return m


def intra_zone(z, X, U):
    """Step 0.6 (P533:1312-1340): micro-levels inside a MODERATE+ zone - 1H supply/demand zones of the prior weeks inside it, fib 0.382 / 0.618 of the zone's own range,
    prior daily closes inside, round numbers inside; tagged Precision Floor (bottom 40%) / Precision Ceiling (top 40%) / Mid-Anchor (middle 20%); Structural 0.5"""
    b, t = z['bot'], z['top']
    out = []
    for q in X['sd']:
        if q['tf'] == '60' and b <= q['bot'] and q['top'] <= t:
            out.append({'p': q['bot'], 'source': f"1H {q['type']} zone (bottom)"}); out.append({'p': q['top'], 'source': f"1H {q['type']} zone (top)"})
    for rr in (0.382, 0.618):
        out.append({'p': b + rr * (t - b), 'source': f'Fib {rr} of the zone'})
    for d in X['daily'][-10:]:
        if b <= d['close'] <= t:
            out.append({'p': d['close'], 'source': 'Prior close ' + d['date'][5:]})
    q, x = 0.25 * U, math.ceil(b / (0.25 * U) - 1e-9)
    while x * q <= t + 1e-9:
        out.append({'p': round(x * q, 6), 'source': 'Round number'}); x += 1
    for l in out:
        f = (l['p'] - b) / (t - b) if t > b else 0.5
        l['tag'] = 'Intra-Zone Precision Floor' if f <= 0.4 else 'Intra-Zone Precision Ceiling' if f >= 0.6 else 'Intra-Zone Mid-Anchor'
    return sorted(out, key=lambda l: -l['p'])


R1_PAIRS = ('EURUSD', 'GBPUSD', 'AUDUSD')                    # P533:1520 'from an R1-qualified pair (EU/GU/AU)'


def reverify(X, final, by, U, src_pair, typify_fn=None):
    """P533:1516-1527 STEP 9.8 ZONE SYNTHESIS RE-VERIFICATION (runs BEFORE final score>=6 filter so downgraded zones recompute score/degree/type/zfp and get pruned cleanly)."""
    corrected, audit = [], []
    for z in final:
        opts = [l for l in z.get('members_lv', []) if l['pillar'] == 8]
        bad = []
        for l in opts:
            if src_pair not in R1_PAIRS:
                bad.append(l); continue
            if l['tier'] < 3:
                continue
            p5 = [x for x in by.get(5, []) if 'bonus' in x and abs(x['p'] - l['p']) <= 0.10 * U]
            if len(z['seed']['pillars']) >= 3 and p5:
                audit.append(f"{l['strike']:.4f} {l['notional_m']}M included via structural override: {p5[0]['kind'].split(' (')[0]} + {len(z['seed']['pillars'])} pillar confluence")
            else:
                bad.append(l)
        if bad:
            keep = {k: [x for x in v if not any(x is b for b in bad)] for k, v in by.items()}
            s2 = score(z['seed']['p'], keep, U)
            old = z['score']
            z['seed']['dims'].update({k: s2[k] for k in ('tech', 'opt', 'anal', 'struct', 'psych', 'bonus')})
            z['seed']['base'] = round(s2['tech'] + s2['opt'] + s2['anal'] + s2['struct'] + s2['psych'] + s2['bonus'], 1)
            z['seed']['pillars'] = sorted(s2['pillars'])
            z['members_lv'] = [l for l in z['members_lv'] if not any(l is b for b in bad)]
            if typify_fn is not None:
                typify_fn(z)
            else:
                z['score'] = round(z['seed']['base'] + z['regime'] + (1 if z['mech']['post_consolidation'] else 0), 1)
            corrected.append(f"{z.get('name', 'zone')} {z['bot']:.5g}-{z['top']:.5g}: {len(bad)} unverified strike(s) removed, score {old} -> {z['score']}")
    n = len(final)
    return (f"Zone Synthesis Re-verification: {n} zones verified | {len(corrected)} zones corrected | {n - len(corrected)} zones unchanged | Corrections: {'; '.join(corrected) if corrected else 'none'}", audit)


def core_spike(z, b4):
    """P533:1411-1423 STEP 5.5 KEY SUPPORT BAND TIGHTENING: 'Zone Core: The range of candle BODIES within the zone (the range where most trading occurred). This is the primary support level.
    Zone Spike: Wicks that extend beyond the core (the range of brief price excursions) ... liquidity sweep targets, not institutional defense levels.' 4H candles of the last 90 days (the bars
    the zone mechanics are read on). Returns (core (lo, hi) or None when no candle body lies in the zone, spike (lo, hi) or None)."""
    touch = [c for c in b4 if c['low'] <= z['top'] and c['high'] >= z['bot']]
    body = lambda c: (min(c['open'], c['close']), max(c['open'], c['close']))
    ins = [(max(z['bot'], body(c)[0]), min(z['top'], body(c)[1])) for c in touch if body(c)[0] <= z['top'] and body(c)[1] >= z['bot']]
    core = (min(a for a, _ in ins), max(b for _, b in ins)) if ins else None
    floor = core[0] if core else z['top']
    wicks = [c['low'] for c in touch if c['low'] < floor and body(c)[0] >= floor - 1e-12]      # a wick under the core of a candle whose body stayed at / above it
    spike = (min(wicks), floor) if wicks else None
    return core, spike


def build(pair, monday, side):
    X = levels(pair, monday, side)
    L, U, spot, daily = X['L'], X['U'], X['spot'], X['daily']
    f_ = lambda v: ('%.3f' if pair == 'DXY' else '%.5f') % v
    by = {}
    for l in L:
        by.setdefault(l['pillar'], []).append(l)
    seeds = sorted({l['p'] for l in L if l.get('seed', True)})
    for l in X['t3']:                                            # Step 9.8: a sub-threshold strike counts only with the structural override
        s0 = score(l['p'], {k: v for k, v in by.items() if k != 8}, U)
        if len(s0['pillars'] | {8}) >= 3 and any(abs(x['p'] - l['p']) <= 0.10 * U for x in by.get(5, []) if 'bonus' in x):
            by.setdefault(8, []).append(l); seeds.append(l['p'])
    scored = {}
    for p in sorted(set(seeds)):
        s = score(p, by, U)
        scored[p] = {'p': p, 'base': round(s['tech'] + s['opt'] + s['anal'] + s['struct'] + s['psych'] + s['bonus'], 1), 'dims': {k: s[k] for k in ('tech', 'opt', 'anal', 'struct', 'psych', 'bonus')},
                     'tally': s['tally'], 'pillars': sorted(s['pillars']), 'members': s['members']}
    # ASSEMBLY (recipe :760-773; P533:1496-1501): best level first, centres at least 0.15 apart; the zone = the TIGHT confluence around its best level (0.10; operator: narrower)
    SEP, HALF = 0.15 * U, 0.05 * U
    zones = []
    for c in sorted(scored.values(), key=lambda c: (-c['base'], -len(c['pillars']), -c['tally'], abs(c['p'] - spot))):
        if c['base'] < 4:
            break
        if any(abs(c['p'] - z['seed']['p']) < SEP - 1e-12 for z in zones):
            continue
        mem = [m for m in scored.values() if abs(m['p'] - c['p']) <= HALF + 1e-12]
        lv = [l for l in L if abs(l['p'] - c['p']) <= HALF + 1e-12]
        zones.append({'bot': min(min(m['p'] for m in mem), c['p'] - 0.03 * U), 'top': max(max(m['p'] for m in mem), c['p'] + 0.03 * U), 'seed': c, 'n': len(mem), 'members_lv': lv})
    closes = [d['close'] for d in daily]
    e50, e200 = _ema(closes, 50), _ema(closes, 200)
    trend = 'range' if not (e50 and e200) else 'up' if closes[-1] > e50[-1] > e200[-1] else 'down' if closes[-1] < e50[-1] < e200[-1] else 'range'
    b0 = D.boundary_ms(monday)
    b4 = [x for x in X['b4'] if x['time'] >= b0 - 90 * 86400000]
    extremes = [l['p'] for l in by.get(5, []) if 'bonus' in l]
    mom3 = closes[-1] - closes[-4]
    reach = (max(d['high'] for d in daily[-5:]) - min(d['low'] for d in daily[-5:])) / 2
    cross200 = bool(e200) and any(e200[i] is not None and e200[i - 1] is not None and (closes[i - 1] - e200[i - 1]) * (closes[i] - e200[i]) < 0 for i in range(len(closes) - 5, len(closes)))
    cross_up = cross200 and closes[-1] > e200[-1]                # the side the regime changed to
    mags = [m['p'] for m in X['magnets']]
    def _zfp_band(val):
        if val <= 15.0:
            return 'Hard Wall', '5-15%'
        if val <= 30.0:
            return 'Standard Wall', '15-30%'
        if val <= 50.0:
            return 'Soft Wall', '30-50%'
        return 'One-Touch', '50-70%+'

    def typify(z):
        z['mech'] = mechanics(z, b4, trend, extremes, zones, spot, U)
        seed, npill = z['seed'], len(z['seed']['pillars'])
        base_score = float(seed.get('base', 0.0))
        opts = [l for l in z['members_lv'] if l['pillar'] == 8]
        # Canon EUR notional thresholds (P533:1443-1447): >=1500M Tier-1 Critical Wall, >=850M Tier-2 Significant Magnet
        wall_m = max([float(l.get('notional_m', 0.0)) for l in opts] + [0.0])
        wall_usd = max([float(l.get('usd', 0.0)) for l in opts] + [0.0])
        live = any(not l.get('expired') for l in opts)
        has_bom = z['mech']['bom'] == 'BoM'
        confluent = any(l.get('confluent') or (l.get('z4') and l['z4'].get('kind') == 'BoM') for l in z['members_lv'])
        is_ghost = (wall_m >= 850.0 and not live)
        # Strength-based continuous base ZFP (Appendix B.1; ZERO width penalty per R-17; Standard Wall midpoint = 22.5)
        if live and wall_m >= 1500.0 and npill >= 3:
            base_z = 11.5 - min(4.5, (wall_m - 1500.0) / 500.0 * 2.0 + max(0, npill - 3) * 1.5)
        elif npill >= 4 and (has_bom or confluent) and base_score >= 6.0:
            base_z = 14.5 - min(5.5, (base_score - 6.0) * 1.5 + max(0, npill - 4) * 1.5)
        elif live and wall_m >= 850.0 and npill >= 2:
            base_z = 22.5 - min(5.5, (wall_m - 850.0) / 650.0 * 4.0 + max(0, npill - 2) * 1.0)
        elif npill >= 3 and base_score >= 5.5:
            base_z = 27.5 - min(8.5, (base_score - 5.5) * 2.0 + max(0, npill - 3) * 2.0)
        elif is_ghost:
            base_z = 34.0 - min(10.0, max(0, npill - 2) * 3.5 + max(0.0, base_score - 5.0) * 1.5)
        elif npill >= 2 or wall_m > 0:
            base_z = 44.0 - min(12.0, max(0.0, base_score - 4.0) * 2.2 + max(0, npill - 2) * 2.0)
        else:
            base_z = 60.0 - min(8.0, max(0.0, base_score - 4.0) * 2.0)
        near_spot = (z['bot'] <= spot <= z['top']) or min(abs(z['top'] - spot), abs(z['bot'] - spot)) <= reach
        above = z['bot'] > spot
        support = (z['top'] + z['bot']) / 2.0 < spot
        aligned = (trend == 'up' and support) or (trend == 'down' and not support)
        reactions = int(z['mech'].get('reactions', 0))
        mods = []
        # P9 Mod 1: Momentum approach toward zone
        if near_spot and ((above and mom3 >= 0.3 * U) or (z['top'] < spot and mom3 <= -0.3 * U)):
            mods.append(('price approaching with momentum', 15))
        # P9 Mod 2: Regime change (EMA200 cross threatening opposing zones)
        if cross200 and ((above and cross_up) or (z['top'] < spot and not cross_up)):
            mods.append(('regime change, EMA200 cross', 15))
        # P9 Mod 3: Structural extreme magnet within 0.20*U
        if any(min(abs(m - z['top']), abs(m - z['bot'])) <= 0.20 * U for m in mags):
            mods.append(('structural extreme magnet within 0.20', 10))
        # P9 Mod 4: Battle depletion / 4+ FORTRESS resilience (monotonic on touches; SWEEP != BROKEN)
        if z['mech'].get('broken'):
            mods.append(('zone closed through (broken)', 25))
        elif z['mech'].get('counter') == '4+ FORTRESS':
            mods.append(('4+ FORTRESS unbroken BoM defense', -5))
        elif reactions >= 4:
            mods.append(('4+ reactions exhausted', 22))
        elif reactions == 3:
            mods.append(('3rd battle test depletion', 16))
        elif reactions == 2:
            mods.append(('2nd battle test depletion', 9))
        elif reactions == 1:
            mods.append(('1st battle test depletion', 4))
        # P9 Mod 5: Freshness / Virgin BoM structural origin vs MoM continuation base
        if has_bom and reactions == 0 and not z['mech'].get('broken'):
            mods.append(('virgin BoM structural origin', -5))
        elif not has_bom:
            mods.append(('MoM continuation base', 6))
        # P9 Mod 6: Post-consolidation tight base defense
        if z['mech'].get('post_consolidation'):
            mods.append(('post-consolidation tight base', -4))
        # P9 Mod 7: D1 Trend alignment vs counter-trend
        if trend in ('up', 'down'):
            if aligned:
                mods.append(('D1 trend-aligned defense', -4))
            else:
                mods.append(('counter-trend zone', 7))
        # P9 Mod 8: Option wall shield / ghost decay
        if live and wall_m >= 1500.0:
            mods.append(('live >=1500M EUR option shield', -5))
        elif live and wall_m >= 850.0:
            mods.append(('live >=850M EUR option magnet', -2))
        elif is_ghost:
            mods.append(('post-expiry option ghost decay', 8))
        zfp_num = round(max(5.0, min(95.0, base_z + sum(v for _, v in mods))), 1)
        derived_type, band_str = _zfp_band(zfp_num)
        ztype = 'Post-Expiry Ghost' if is_ghost else derived_type
        zfp_display = f"{zfp_num:.0f}% ({'20-40%' if is_ghost else band_str})"
        reg = 0 if zfp_num > 50 else 1 if zfp_num >= 20 else 2
        z.update(type=ztype, zfp_num=zfp_num, zfp=zfp_display, regime=reg, npill=npill, wall=wall_usd, wall_m=wall_m, mods=mods,
                 score=round(seed['base'] + reg + (1 if z['mech']['post_consolidation'] else 0), 1))
    for z in zones:
        typify(z)
    # STEP 9.8: Run reverify() BEFORE final score>=6 filter so downgraded zones recompute score/degree/type/zfp and get pruned cleanly
    X['reverify'], X['overrides'] = reverify(X, zones, by, U, 'EURUSD' if pair == 'DXY' else pair, typify_fn=typify)
    final = [z for z in zones if z['score'] >= 6]
    gaps = gap_scan(X, final, by, U) if GAP_SCAN else []
    for z in gaps:
        typify(z)
        z['score'] = min(7.0, max(6.0, z['score']))          # 9.5c 'flag as "GAP IN-FILL LEVEL" with Confidence: MODERATE' (degree table: MODERATE = 6-7)
        z['gap_infill'] = True
    final += gaps
    for z in final:
        z['degree'] = next(nm for th, nm in DEGREES if z['score'] >= th)
        z['tier'] = 'Tier 1' if any(q['kind'] == 'BoM' and q['mit'] <= 1 and q['bot'] <= z['top'] and q['top'] >= z['bot'] for q in X['z4']) else 'Tier 2'
        z['intra'] = intra_zone(z, X, U)
    ab = [z for z in final if z['bot'] > spot and not z.get('gap_infill')]; be = sorted([z for z in final if z['top'] < spot and not z.get('gap_infill')], key=lambda z: -z['top'])
    for z in final:
        if z.get('gap_infill'):
            z['name'], z['cat'] = 'GAP IN-FILL LEVEL', ('RES' if z['bot'] > spot else 'SUP' if z['top'] < spot else 'MID')
        elif z['bot'] <= spot <= z['top']:
            z['name'], z['cat'] = 'EQUILIBRIUM ZONE', 'MID'
        elif z['bot'] > spot:
            z['name'], z['cat'] = ('RESISTANCE CEILING' if z is max(ab, key=lambda x: x['top']) else 'UPPER RESISTANCE'), 'RES'
        else:
            z['name'], z['cat'] = ('MID-RANGE SUPPORT' if be[0] is z else 'KEY SUPPORT BAND'), 'SUP'
    # STEP 5.5 (P533:1411-1423): a KEY SUPPORT BAND is tightened to its core; the spike below it is an LSZ extension; 'Zone Core receives full Structural dimension score. Zone Spike receives
    # half score and is tagged as "LSZ extension"' - a band no candle body ever traded in is spike only
    for z in list(final):
        if z.get('name') != 'KEY SUPPORT BAND' or not CORE_SPIKE:
            continue
        core, spike = core_spike(z, b4)
        z['band'] = (z['bot'], z['top'])
        if core is None:
            if spike is None:
                continue                                     # never traded: nothing to tighten
            z['lsz_ext'] = True
            z['score'] = round(z['score'] - z['seed']['dims']['struct'] / 2.0, 1)
            z['degree'] = next((nm for th, nm in DEGREES if z['score'] >= th), z['degree'])
            z['core_line'] = f"KEY SUPPORT BAND: - (core) | {f_(z['bot'])}-{f_(z['top'])} (spike extends to {f_(spike[0])}) | Core = primary support, Spike = LSZ target"
            if z['score'] < 6:
                final.remove(z)
            continue
        if not (core[0] - 1e-12 <= z['seed']['p'] <= core[1] + 1e-12):
            # the band's best level lies in the spike, outside every candle body: scored as spike ('half score ... tagged as "LSZ extension"'), box unchanged
            z['lsz_ext'] = True
            z['score'] = round(z['score'] - z['seed']['dims']['struct'] / 2.0, 1)
            z['degree'] = next((nm for th, nm in DEGREES if z['score'] >= th), z['degree'])
            z['core_line'] = (f"KEY SUPPORT BAND: {f_(core[0])}-{f_(core[1])} (core) | {f_(z['bot'])}-{f_(core[0])} (spike extends to {f_(spike[0] if spike else z['bot'])}) | "
                              'Core = primary support, Spike = LSZ target [best level in the spike: LSZ extension, half structural score]')
            if z['score'] < 6:
                final.remove(z)
            continue
        z['bot'], z['top'] = core
        z['core'] = core
        z['spike'] = spike
        z['core_line'] = (f"KEY SUPPORT BAND: {f_(core[0])}-{f_(core[1])} (core) | " + (f"{f_(spike[0])}-{f_(spike[1])} (spike extends to {f_(spike[0])})" if spike else '- (no spike)')
                          + ' | Core = primary support, Spike = LSZ target')
    # P452:1453-1458 (P533 4.2 [unchanged]) 'Recommended Stop Loss Zone': for every CRITICAL ENTRY SHIELD (EUR 1500M+ Tier-1 wall) a hazard boundary 3-5 pips outward from the shield
    X['sl_zones'] = []
    for l in by.get(8, []):
        if l.get('tier') == 1 and not l.get('expired'):
            sgn = -1 if l['p'] < spot else 1
            a_, b_ = l['p'] + sgn * 3 * D.PIP[pair], l['p'] + sgn * 5 * D.PIP[pair]
            lo_z, hi_z = min(a_, b_), max(a_, b_)
            X['sl_zones'].append({
                'p': l['p'], 'strike': l['p'], 'lo': lo_z, 'hi': hi_z,
                'sl_above': hi_z if sgn > 0 else None, 'sl_below': lo_z if sgn < 0 else None,
                'side': 'Demand' if sgn < 0 else 'Supply', 'notional_m': l.get('notional_m', 0),
                'kind': l['kind'], 'line': f"Recommended Stop Loss Zone: {f_(lo_z)} - {f_(hi_z)} ({l['kind']})"
            })
    # Enforce R3 MAX_DRAWN = 6 strictly across named zones, promoted zones, and gap in-fill levels
    named_sorted = sorted([z for z in final if not z.get('gap_infill')], key=lambda z: (-z['score'], -z['npill'], abs((z['top'] + z['bot']) / 2 - spot)))
    for i, z in enumerate(named_sorted):
        z['rank'] = i + 1
        z['drawn'] = False
    for z in gaps:
        z['rank'] = 99
        z['drawn'] = False
    drawn_slots = 0
    for z in named_sorted:
        if drawn_slots < MAX_DRAWN:
            z['drawn'] = True
            drawn_slots += 1
    for z in sorted(gaps, key=lambda z: (-z['score'], abs((z['top'] + z['bot']) / 2 - spot))):
        if drawn_slots < MAX_DRAWN:
            z['drawn'] = True
            drawn_slots += 1
    # the in-fill levels are part of the Engine 1 map (drawn, listed); Engines 2 and 3 still read the named zones only - their rules for an in-fill level (bound? target? anchor?) are not built yet
    X.update(zones=sorted([z for z in final if not z.get('gap_infill')], key=lambda z: -z['top']), infill=sorted(gaps, key=lambda z: -z['top']), all_bands=zones, trend=trend, scored=scored)
    X['discovery'] = discovery(X, [z for z in final if z.get('drawn')], by, U)
    return X


if __name__ == '__main__':
    import sys, json, os
    monday, pair = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'DXY'
    side = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sidecar', 'out', f'{monday}.json')))
    X = build(pair, monday, side)
    f = '%.3f' if pair == 'DXY' else '%.5f'
    print(f"{pair} {monday} anchor {D.ts(D.boundary_ms(monday))} spot {f % X['spot']} trend {X['trend']} K {X['K']} | levels {len(X['L'])} seeds {len(X['scored'])} bands {len(X['all_bands'])} | MODERATE+ {len(X['zones'])}")
    for z in X['zones']:
        d, m = z['seed']['dims'], z['mech']
        print(f"  {'*' if z['drawn'] else ' '}#{z['rank']} {z['name']:<18} {f % z['bot']}-{f % z['top']} {z['degree']:<14} {z['score']:>4}/14 (T{d['tech']:g} O{d['opt']:g} S{d['struct']:g} P{d['psych']} B{d['bonus']:g} R{z['regime']}) {z['type']} {z['zfp']} {z['tier']} | "
              f"{m['bom']} {m['counter']} {m['reactions']}R/{m['visits']}V {m['e3_status']} | {'; '.join(sorted({l['kind'].split(' (')[0][:34] for l in z['members_lv'] if l['pillar'] in (5, 8)}))[:150]}")
