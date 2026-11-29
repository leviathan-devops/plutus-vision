"""e4_rockets.py — ENGINE 4: Rockets / Trip-Wire Stop-Limit Continuation Framework.

Cleanly separated from Engine 3 (`e3_setups.py`) so rocket placement, Fib-spiderweb
banding, SL rules, and outside-week win-rate/expectancy can be audited, fixed,
toggled (`show_e4`), and evaluated completely independently of standard E3 trades.
"""
import e3_setups as E3S


CANON_ROCKET_SIZES = (50, 30, 20)
CANON_TRIPWIRE_FIBS = (1.382, 1.618, 1.786)


def build_rockets_for_parent(s, X, E2, env, pair, log):
    """Canon Engine 4 Rockets (1.382-1.786 displacement trip-wires + (50, 30, 20) sizing + parent-BE cascade on R1 trigger).
    Only fires on GOD_TIER primary setups once price proves genuine 1.382-1.786x displacement past parent entry."""
    if s.get('quality') != 'GOD_TIER' or s.get('alt'):
        return []
    pip, rungs, blocks, sd = env
    real = [r for r in rungs if 'fib' not in r]
    dn = s['dir'] == 'SHORT'
    entry = float(s['entry'])
    tp_lvl = float(s.get('tp_level', s['tp']))
    risk = abs(entry - float(s['sl']))
    if risk <= 1e-12:
        return []
    # Displacement basis = parent risk; canon 1.382 & 1.786 trip-wires fire ONLY after proven displacement past parent entry
    disp = risk
    cands = []
    for fib in (1.382, 1.786):
        lvl = entry - fib * disp if dn else entry + fib * disp
        # Snap to nearest real LQZ rung inside +-4p of the displacement trip-wire if present
        near_r = sorted(
            [r for r in real if abs(((r['bot'] + r['top']) / 2.0) - lvl) <= 4 * pip],
            key=lambda r: abs(((r['bot'] + r['top']) / 2.0) - lvl),
        )
        e_tw = ((near_r[0]['bot'] + near_r[0]['top']) / 2.0) if near_r else lvl
        anc_r = near_r[0] if near_r else {'bot': e_tw - pip, 'top': e_tw + pip, 'tripwire_fib': fib}
        rem = (e_tw - tp_lvl) if dn else (tp_lvl - e_tw)
        if rem >= 1.6 * disp:
            cands.append((e_tw, fib, anc_r, f'{fib:.3f} displacement trip-wire' + (' (LQZ)' if near_r else '')))
    out, last = [], None
    for idx_c, (e2, fib, anc_r, how_tw) in enumerate(cands):
        if len(out) >= 3:
            break
        if last is not None and abs(e2 - last) < max(8 * pip, 0.30 * disp):
            continue
        # Rocket's own SL sits 1.0x displacement behind the trip-wire (inside the proven impulse, leaving parent at BE!)
        sl2 = (e2 + disp) if dn else (e2 - disp)
        d2 = abs(sl2 - e2) / pip
        rr = abs(tp_lvl - e2) / abs(e2 - sl2) if abs(e2 - sl2) > 1e-12 else 0.0
        if not (E3S.GOLD_MIN <= d2 <= 18.0 and 1.6 <= rr <= E3S.MAX_RRR):
            log.append(f"reinforcement at {e2:.5f}: REJECT RRR {rr:.2f} / SL {d2:.1f}p")
            continue
        if sum(1 for q in out if (min(q['entry'], q['sl']) <= max(entry, float(s['sl'])) and max(q['entry'], q['sl']) >= min(entry, float(s['sl'])))) >= 2:
            log.append(f"reinforcement at {e2:.5f}: REJECT overlapping risk (8R.3)")
            continue
        di = min(len(s['days']) - 1, len(out))
        out.append({
            'dir': s['dir'], 'entry': e2, 'sl': sl2, 'tp': s['tp'], 'tp_level': tp_lvl, 'rrr': round(rr, 2),
            'day': s['days'][di], 'days': s['days'][di:], 't0': s.get('t0'), 't1': s.get('t1'), 'rest_from': s.get('rest_from'),
            'shape': 'Ladder', 'category': 'Reinforcement', 'session': E3S.SESSION_WINDOW['Reinforcement'],
            'sl_pips': round(d2, 1), 'parent': None, 'parent_ref': s, 'tp_zone': s['tp_zone'], 'anchor': anc_r,
            'size': CANON_ROCKET_SIZES[len(out)], 'tripwire_fib': fib, 'parent_be_on_r1': True,
            'confidence': s['confidence'], 'quality': s['quality'],
            'why': f"R{len(out) + 1} ({CANON_ROCKET_SIZES[len(out)]}% size, {how_tw}, parent->BE on R1 trigger; own SL {d2:.1f}p; parent TP)",
        })
        last = e2
    return out



def build_rockets(pair, monday, X, E2, e3_result):
    """Standalone Engine 4 builder over already-resolved Engine 3 setups."""
    env = E3S._env(X, pair)
    rockets, log = [], []
    for s in e3_result.get('setups', []):
        if s.get('category') == 'Reinforcement':
            continue
        if s.get('shape') in ('BS', 'PBS') and s.get('role') != 'transition':
            children = build_rockets_for_parent(s, X, E2, env, pair, log)
            for idx, r in enumerate(children, 1):
                r['parent'] = s.get('id')
                r['id'] = f"{s.get('id', pair[:2])}-R{idx}"
                if s.get('alt'):
                    r['alt'] = True
                    if s.get('trigger'):
                        r['trigger'] = dict(s['trigger'])
                rockets.append(r)
    return {'rockets': rockets, 'log': log}


def pine_rockets(pair, monday, R):
    """Emit Pine v6 drawing block for Engine 4 rockets ONLY (show_e4) via pure e1_pine composer."""
    import e1_pine as EP
    return EP.pine_rockets(pair, monday, R)
