"""e3_setups.py — ENGINE 3: Standard Trade Setups (Primary & ALT) ONLY.

Separated cleanly from Engine 4 (Rockets / Trip-Wire Reinforcements in `e4_rockets.py`)
during the Fable V3 -> Plutus V4 architectural takeover so Engine 3 and Engine 4 can be
audited, calibrated, toggled (`show_e3` vs `show_e4`), and scored independently.
"""
import e1_data as D

RRR_FLOOR, GOLD_MIN, GOLD_MAX, SL_CEIL, MAX_SETUPS = 3.2, 6.5, 12.0, 18.0, None
ALT_SETUPS = True        # D-109: the alternative chain's breakout family is emitted as CONDITIONAL orders, live only after the Decision Zone trigger (P533 6.6 Step 4: a 1H close beyond the zone)
FWD = {'DXY': 0.02, 'EURUSD': 0.0001, 'GBPUSD': 0.0002}     # E3C 8.19 pair table, column 'Forward Spread'
TF_RANK = {'15': 0, '30': 1, '60': 2, '240': 3}
DAY_IDX = {'Mon': 0, 'Tue': 1, 'Wed': 2, 'Thu': 3, 'Fri': 4}
DAYS = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri')
SD_TF = {'240': '4H', '60': '1H', '30': '30m', '15': '15m'}
CAT = {'SS': 'Swing Scalp', 'RWL': 'Reversal', 'WL': 'HTF Swing', 'BS': 'HTF Swing', 'PBS': 'HTF Swing', 'R': 'Swing Scalp'}
SESSION = {'Swing Scalp': 'London', 'Reversal': 'NY', 'HTF Swing': 'NY', 'Reinforcement': 'NY Open'}      # E3C:147-152


def _env(X, pair):
    pip = D.PIP[pair]
    rungs = sorted(X['v1']['60']['liquidity'], key=lambda z: z['bot'])                   # LQZ = the sealed V1's liquidity bands at the anchor (R-30)
    blocks = [{'bot': z['bot'], 'top': z['top'], 'tf': tf, 'type': z['side'], 'src': 'V1 order block'} for tf in ('240', '60', '30', '15') for z in X['v1'][tf]['order_blocks']]
    sd = [dict(z) for z in X['sd']]
    # GS Law 5 / P533:1312-1340 (Step 0.6): a supply / demand zone holding no liquidity band carries its own Fibonacci levels (0.382 / 0.5 / 0.618 / 0.786 of the zone's range)
    # as its internal steps - the operator's GBPUSD rungs inside the 1H demand zone sit on them
    for z in sd:
        if z['tf'] in ('240', '60') and not any(r['bot'] >= z['bot'] and r['top'] <= z['top'] for r in rungs):
            for f in (0.382, 0.5, 0.618, 0.786):
                p = z['bot'] + f * (z['top'] - z['bot'])
                rungs.append({'bot': p, 'top': p, 'fib': f})
    rungs.sort(key=lambda z: z['bot'])
    return pip, rungs, blocks, sd


def _overlap(a, b):
    return a['bot'] <= b['top'] and a['top'] >= b['bot']


def _inside(a, b):
    return b['bot'] <= a['bot'] and a['top'] <= b['top']


def _entries(anchor, direction, shape, env, pair):
    """E3C:177-203 entry candidates inside the anchor zone, in refinement order (E3C:372-386 '3 attempts on each anchor'):
    TS-1 the zone edge closest to approaching price -> F1-C the internal LQZ rung near edge -> F1-A (SHORT only) a nested lower-timeframe order block, 1 pip above its bottom.
    (the spec's own measured example: E3C:186-188)"""
    pip, rungs, blocks, sd = env
    typ = 'Supply' if direction == 'down' else 'Demand'
    inset = 0.2 * pip if shape == 'RWL' else 0.0             # F1-D 'RWL_BOUNCE_INSET_PIPS' (E3C:196)
    if anchor.get('sweep'):
        mid = ((anchor['bot'] + anchor['top']) / 2, anchor, 'sweep zone mid')
        if shape in ('WL', 'RWL'):                           # whiplash into a sweep zone: the middle of the zone the stops rest in (operator's golden Friday long; GS Law 3 'Whiplash: post-spike entry')
            return [mid]
        # every other shape meets the sweep zone as a bound: TS-1 'zone edge CLOSEST to approaching price' (E3C:177-181), then the middle
        out = [(anchor['bot'] if direction == 'down' else anchor['top'], anchor, 'sweep zone near edge (TS-1)'), mid]
        if anchor.get('reach') is not None and SWEEP_EXT:    # third attempt (E3C:386): the exact swing extreme the stops rest at (P533 0.45a / 0.45b 'The exact swing low price is where ... stop-loss orders are placed')
            out.append((anchor['top'] if direction == 'down' else anchor['bot'], anchor, 'sweep zone: the exact swing extreme (P533 0.45a/b)'))
        return _micro_entry_adjust(out, anchor, direction, pip, pair)
    out = []
    real = [r for r in rungs if 'fib' not in r]
    if anchor.get('ip'):                                     # an IP zone is never an entry source: the ORDER_BLOCK / LQZ at it are (E3C:139-143 STRUCTURAL_ENTRY_SOURCES)
        inner = [r for r in real if _overlap(r, anchor)]
        for r in inner:
            out.append((r['bot'] if direction == 'down' else r['top'] - inset, r, 'LQZ rung at the zone'))
        # the candle structure of the pressure zone (L-39: zone = A candle structure + B levels joined): an order block of the trade's side lying mostly inside it (D-46)
        half = lambda b: (min(b['top'], anchor['top']) - max(b['bot'], anchor['bot'])) >= 0.5 * (b['top'] - b['bot'])
        obs = [b for b in blocks if b['type'] == typ and TF_RANK.get(b['tf'], 3) <= TF_RANK['60'] and half(b)] + \
              [dict(q, src='E1 S/D') for q in sd if q['type'] == typ and q['tf'] in ('60', '30', '15') and q.get('mit', 0) < 3 and half(q)]
        for b in obs:
            out.append(((b['bot'] + pip) if direction == 'down' else b['top'], b, f"{SD_TF.get(b['tf'], b['tf'])} order block at the zone, {'bottom + 1 pip (F1-A)' if direction == 'down' else 'top (TS-1)'}"))
        out.sort(key=lambda e: e[0] if direction == 'down' else -e[0])          # TS-1 'SNIPER ENTRY = zone edge CLOSEST to approaching price' (E3C:177-181)
        return out[:3]                                       # nothing at the IP zone -> no entry (SOURCE_INVALID, E3C:136)
    # priority = the spec's measured fixes first: F1-A (order-block SHORT) -> F1-C (internal LQZ rung, "NOT the zone's defendedEdge") -> TS-1 zone edge; the next one is tried when RRR fails
    if direction == 'down':
        rank = TF_RANK.get(anchor.get('tf', '240'), 3)
        nested = [b for b in blocks if b['type'] == typ and TF_RANK[b['tf']] < max(rank, 1) and anchor['bot'] <= b['bot'] <= anchor['top']]
        for b in sorted(nested, key=lambda b: (-TF_RANK[b['tf']], b['bot']))[:1]:
            out.append((b['bot'] + 1 * pip, b, f"{SD_TF[b['tf']]} order block bottom + 1 pip (F1-A)"))
    inner = [r for r in real if _inside(r, anchor)]
    inner.sort(key=lambda r: r['bot'] if direction == 'down' else -r['top'])
    # Canon 50%-midpoint institutional mitigation on wide 4H BoM zones (>= 8p) prevents front-lip stop-hunts while preserving crisp 1H entries
    if anchor.get('kind') == 'BoM' and anchor.get('tf') == '240' and 'bot' in anchor and (anchor['top'] - anchor['bot']) >= 8 * pip:
        mid_p = (anchor['bot'] + anchor['top']) / 2.0
        out.append((mid_p, anchor, '4H BoM 50% institutional midpoint (mitigation entry)'))
    for r in inner[:1]:
        out.append((r['bot'] if direction == 'down' else r['top'] - inset, r, 'internal LQZ rung'))
    if direction == 'down' and anchor.get('type') == 'Supply' and 'tf' in anchor:
        out.append((anchor['bot'] + 1 * pip, anchor, 'zone edge + 1 pip (TS-1; F1-A, E3C:186)'))       # 'For OB SHORT only, lift the entry 1 pip above the supply zone's bottom edge' (N-20)
    else:
        out.append((anchor['bot'] if direction == 'down' else anchor['top'], anchor, 'zone edge (TS-1)'))
    return _micro_entry_adjust(out, anchor, direction, pip, pair)


def _micro_entry_adjust(out, anchor, direction, pip, pair):
    """PV-ENG-09: Couple E3 entry depth directly to E2 boundary micro_transition state (+0.75p GBPUSD Front Shield on WICK_RWL)."""
    if not out:
        return out
    tt = anchor.get('transition_type')
    qp = anchor.get('quantized_price')
    if tt == 'WICK_RWL' and pair == 'GBPUSD' and not anchor.get('sweep'):
        e0, st0, how0 = out[0]
        sh_p = (e0 - 0.75 * pip) if direction == 'down' else (e0 + 0.75 * pip)
        out = [(sh_p, st0, how0 + ' + GBPUSD 0.75p Front Shield (WICK_RWL)')] + out
    elif tt in ('BODY_WL', 'BODY_CONSOL_R') and 'bot' in anchor and 'top' in anchor:
        span = anchor['top'] - anchor['bot']
        if span >= 4.0 * pip:
            frac = 0.45 if tt == 'BODY_WL' else 0.40
            ref = float(qp) if (qp is not None and anchor['bot'] <= float(qp) <= anchor['top']) else (
                anchor['bot'] + frac * span if direction == 'down' else anchor['top'] - frac * span
            )
            lbl = 'BODY_WL OB/MA midpoint entry' if tt == 'BODY_WL' else 'BODY_CONSOL_R post-3-bar HVN build entry'
            out = [(ref, anchor, lbl)] + out
    elif tt == 'PIERCE_R' and 'bot' in anchor and 'top' in anchor:
        # Avoid blind front-rim stop-out on LVN vacuum pierce: prefer deeper internal rung / reclaim edge backed by Tier-2 SL
        out = sorted(out, key=lambda e: -e[0] if direction == 'down' else e[0])
    return out


def _target(leg, entry, direction, E2, X, env, used, pair):
    """E3C:298-352: the opposing pressure, the E2-projected zone first. Returns candidates (price, zone, why) in walk order (the refinement loop takes the next one)"""
    pip, rungs, blocks, sd = env
    U = X['U']
    opp = 'Demand' if direction == 'down' else 'Supply'
    end, tz = leg['to'], leg['to_zone']
    if leg['shape'] in ('BS', 'PBS') and tz is None:
        import e2_chain as _E2T
        b_near = leg.get('from_zone') or E2.get('near')
        b_far = E2.get('far') or E2.get('pivot')
        if b_near is not None and b_far is not None and b_near is not b_far:
            tz = _E2T.measured_move(X, b_near, b_far, direction)
    out = []
    ahead = lambda p: (p < entry) if direction == 'down' else (p > entry)
    if leg['shape'] in ('BS', 'PBS') and tz is not None:
        boms = sorted([z for z in sd if z['tf'] in ('240', '60') and z['type'] == opp and _overlap(z, tz)], key=lambda z: -z['top'] if direction == 'down' else z['bot'])      # the first zone the move reaches
        for z in boms:
            ins = [r for r in rungs if _inside(r, z)]
            if z['tf'] == '240' and z['kind'] == 'BoM':      # GS:477-481 a 4H zone reacts at once; E3C:320-327 STRONG zone (BoM) -> close edge + 1-2 pip spread "so you dont miss the exit"
                out.append((z['top'] + pip if direction == 'down' else z['bot'] - pip, z, '4H target zone near edge + 1 pip (strong zone)'))
            elif z['tf'] == '240' and ins:                   # E3C:306-309 rule 4: S/D + LQZ overlap (Earth + Fire convergence) -> TP at the zone MIDPOINT
                out.append(((z['bot'] + z['top']) / 2, z, '4H target zone midpoint (LQZ inside the zone, rule 4)'))
            for r in sorted(ins, key=lambda r: -r['top'] if direction == 'down' else r['bot']):
                out.append(((r['bot'] + r['top']) / 2, z, 'LQZ inside the target zone: midpoint'))
            out.append((z['top'] + pip if direction == 'down' else z['bot'] - pip, z, 'target zone near edge + 1 pip'))
        out.append((tz['top'] + pip if direction == 'down' else tz['bot'] - pip, tz, 'E2 target near edge + 1 pip'))
        return out
    if leg['shape'] == 'RWL' and tz is not None:
        if tz.get('liq'):                                    # the retest ends at the opposing liquidity (6.4.2): STRONG -> its near edge + 1 pip spread (E3C:320-327)
            out.append((tz['bot'] - pip if direction == 'up' else tz['top'] + pip, tz, 'opposing liquidity near edge + 1 pip (6.4.2 retest)'))
        out.append(((tz['bot'] + tz['top']) / 2, tz, 'opposing zone midpoint (pierce)'))
        out.append((tz['bot'] - pip if direction == 'up' else tz['top'] + pip, tz, 'opposing zone near edge + 1 pip'))
        return out
    if leg['shape'] == 'WL':
        if leg.get('role') in ('rwl', 'rwl0'):
            # the reversal after a breakout is a partial recovery of 30-100 pips (GS Law 2 'RWL | 30-100 pips (partial recovery)'): its TP is the first liquidity rung at least 30 pips
            # along the way, at the rung's midpoint (E3C:306-309 rule 4)
            real = [r for r in rungs if 'fib' not in r]
            far = sorted([r for r in real if 30 * pip <= ((entry - (r['bot'] + r['top']) / 2) if direction == 'down' else ((r['bot'] + r['top']) / 2 - entry)) <= 100 * pip],
                         key=lambda r: -r['top'] if direction == 'down' else r['bot'])
            for r in far[:1]:
                out.append(((r['bot'] + r['top']) / 2, dict(r, rung=True), 'first LQZ rung 30+ pips along the reversal: midpoint (GS Law 2; rule 4)'))
        side = 'Supply-side' if direction == 'up' else 'Demand-side'
        lz = [z for z in X['lsz'] if z['side'] == side and not z['swept'] and ahead(z['level'])
              and ((z['level'] <= end + 0.10 * U) if direction == 'up' else (z['level'] >= end - 0.10 * U))]
        lz.sort(key=lambda z: z['level'] if direction == 'up' else -z['level'])
        for z in lz:
            near = z['level'] - 0.05 * U if direction == 'up' else z['level'] + 0.05 * U
            box = {'bot': min(near, z['level']), 'top': max(near, z['level'])}
            rr = [r for r in rungs if r['bot'] <= near <= r['top'] or abs(((r['bot'] + r['top']) / 2) - near) <= 2 * pip]
            if rr:
                out.append(((rr[0]['bot'] + rr[0]['top']) / 2, box, 'LQZ at the opposing sweep zone: midpoint'))
            out.append((near - pip if direction == 'up' else near + pip, box, 'opposing sweep zone near edge + 1 pip'))
        if tz is not None:
            out.append((tz['bot'] - pip if direction == 'up' else tz['top'] + pip, tz, 'pivot near edge + 1 pip'))
        return out
    # SS / R: the E2-projected opposing zone FIRST (E3C:333), then the walk over the opposing 1H / 4H zones on the way (LQZ inside -> midpoint, else near edge)
    def near(z):
        # the near edge of the JOINED zone (L-39 'a pressure zone = candle structure + level cluster joined'): the pressure zone under 30% and the standing 1H / 4H candle zone of the
        # opposing side that overlap the target are one zone - price meets its first edge. Not on EUR/USD: 'DIRECT_ZONE_TEST' (E3C 8.19; FA 10 'PA often directly touches the overlap
        # point') - his golden EURUSD #3 TP lies in the overlap of the 1H demand and the pressure zone, his DXY #2 / GBPUSD #2 TPs on the candle zone's near edge (D-91; numbers in memory/03)
        e = z['top'] if direction == 'down' else z['bot']
        if pair in NO_SHIELD or not JOIN_TP:
            return e
        parts = [q for q in X['zones'] if q['zfp_num'] < 30 and _overlap(q, z)] + [q for q in sd if q['tf'] in ('240', '60') and q['type'] == opp and q.get('mit', 0) < 3 and _overlap(q, z)]
        for q in parts:
            e = max(e, q['top']) if direction == 'down' else min(e, q['bot'])
        return e if ahead(e) else (z['top'] if direction == 'down' else z['bot'])
    if tz is not None and tz.get('zfp_num', 40) < 30 and not (tz['bot'] <= X['spot'] <= tz['top']):
        out.append((near(tz) + pip if direction == 'down' else near(tz) - pip, tz, 'E2 bounding zone near edge + 1 pip (strong zone, E3C:320-327)'))
    if tz is not None and 'tf' in tz and 'zfp_num' not in tz and not (tz['bot'] <= X['spot'] <= tz['top']):
        # the E2 zone is a supply / demand candle zone (no ZFP of its own, G2 C-01): E3C:333 'E2-shapeDay projected opposing zone ... FIRST'; rule 5 'no LQZ overlap -> TP at zone NEAR EDGE',
        # BoM = STRONG -> 'closest zone edge ... add a 1-2 pip spread' (E3C:320-327)
        sp = pip if (tz.get('kind') == 'BoM' or near(tz) != (tz['top'] if direction == 'down' else tz['bot'])) else 0.0
        out.append((near(tz) + sp if direction == 'down' else near(tz) - sp, tz, f"E2 bounding supply / demand zone near edge{' + 1 pip (strong)' if sp else ''} (E3C:333, rule 5)"))
    if tz is not None and tz.get('liq'):                     # a thick liquidity band (V1 4H) = strong pressure: 'exit on the closest zone edge' (E3C:320-327)
        out.append((tz['top'] if direction == 'down' else tz['bot'], tz, 'liquidity band near edge (strong, E3C:320-327)'))
    zs = [z for z in sd if z['tf'] in ('240', '60') and z['type'] == opp and id(z) not in used and z.get('key') not in used
          and ahead(z['top'] if direction == 'down' else z['bot'])
          and (((z['top'] >= end) if direction == 'down' else (z['bot'] <= end)) or (tz is not None and _overlap(z, tz)))]       # on the way to the E2 leg end, or lying against the E2 zone
    zs.sort(key=lambda z: -z['top'] if direction == 'down' else z['bot'])
    # Canon Law-14: pierce standalone unmitigated virgin MoMs; cap TP ONLY at BoM or <30% IP-backed walls (with -1.75p front-run)
    def _law14_holds(z):
        if z.get('kind') == 'BoM':
            return True
        return any(q['zfp_num'] < 30.0 and _overlap(q, z) for q in X['zones'])
    virgin = [z for z in zs if z.get('mit', 1) == 0 and _law14_holds(z) and (tz is None or not _overlap(z, tz)) and ((z['top'] > end) if direction == 'down' else (z['bot'] < end))]
    if virgin and LAW14:
        z0 = virgin[0]
        out = []
        zs = [z for z in zs if ((z['top'] >= z0['top']) if direction == 'down' else (z['bot'] <= z0['bot']))]
        tz = None
    for z in zs:
        if not _law14_holds(z) and z.get('kind') == 'MoM':
            continue
        ov = [r for r in rungs if _overlap(r, z)]
        for r in sorted(ov, key=lambda r: -r['top'] if direction == 'down' else r['bot']):
            out.append(((r['bot'] + r['top']) / 2, z, 'LQZ inside the opposing zone: midpoint'))
        out.append((z['top'] if direction == 'down' else z['bot'], z, 'opposing strong zone near edge'))
    if E2.get('pivot') is not None:
        pv = E2['pivot']
        pv_e = pv['top'] if direction == 'down' else pv['bot']
        if ahead(pv_e) and 24.0 * pip <= abs(pv_e - entry) <= 75.0 * pip:
            out.insert(0, (pv_e + pip if direction == 'down' else pv_e - pip, pv, 'E2 equilibrium pivot near edge + 1 pip'))
    if tz is not None:
        if tz.get('zfp_num', 40) < 30 and not (tz['bot'] <= X['spot'] <= tz['top']):
            out.append((tz['top'] + pip if direction == 'down' else tz['bot'] - pip, tz, 'bounding zone near edge + 1 pip (strong zone)'))
        elif tz.get('sweep') and SWEEP_TP:
            # a sweep zone bounding the range: E3C:313-315 rule 5 'no LQZ overlap -> TP at zone NEAR EDGE (quick exit)', rule 6 'NEVER target FAR edge of distant zone';
            # P533 7.1 Rule 3 SS 'nearest MAJOR opposing zone edge OR nearest LSZ edge' (D-86)
            out.append((tz['top'] if direction == 'down' else tz['bot'], tz, 'bounding sweep zone near edge (rule 5; P533 7.1 Rule 3 LSZ edge)'))
        else:                                                # weak zone / pivot: far edge, the LQZ band lying on it
            fe = tz['bot'] if direction == 'down' else tz['top']
            rr = sorted([r for r in rungs if r['bot'] - 2 * pip <= fe <= r['top'] + 2 * pip], key=lambda r: abs((r['bot'] + r['top']) / 2 - fe))
            if rr:
                out.append(((rr[0]['bot'] + rr[0]['top']) / 2, dict(rr[0], rung=True), 'LQZ on the far edge of the pivot: midpoint'))
            out.append((fe, tz, 'weak zone far edge'))
    return out


LAW7 = {'DXY': 5, 'EURUSD': 2, 'GBPUSD': 3}       # E3C:299-304 per-pair SL buffers (pips; DXY in index points of 0.01)
LAW14 = True
TP_BUF = 1.75                                    # Canon -1.75p front-run buffer in front of take-profit level
MAX_RRR = 5.8                                    # Canon achievable target ceiling (6R+ went 0/18 outside weeks)
INCLUDE = 70                                     # R-07: GOD_TIER (>=85) + HIGH (70..84) ONLY (zero STANDARD <70 emission)
NO_SHIELD = ('EURUSD',)                          # E3C 8.19 pair table: EUR/USD direct zone test; Two-Tier Shield SL uses S/D & option shields on high bleed risk
SESSION_WINDOW = {'Swing Scalp': 'London Open', 'HTF Swing': 'NY Mid', 'Reversal': 'NY Open', 'Reinforcement': 'NY Open', 'Transition': 'London/NY Overlap'}    # E3C:563-571


def _steps(X):
    """the liquidity steps of the ladder: the sealed V1's 1H rungs (thin) and 4H bands (thick) (R-30; FA 2.1 'Thin liquidity zones ... If thin zones sit inside a 4H liquidity pool - each thin zone counts as 2')"""
    return [dict(r, thick=False) for r in X['v1']['60']['liquidity']], [dict(b, thick=True) for b in X['v1']['240']['liquidity']]


ZR6B = True
REVERSAL_B = True                                 # P533:506 reversal / correction entries: stop inside next shielding zone
REVERSAL_SHAPES = ('SS', 'RWL', 'R', 'WL')
TWO_TIER_SHIELD_SL = True                         # Canon Two-Tier Shield SL: bleedRisk <= 1 Tier 1 (<=12p) / >= 2 Tier 2 (<=18p), wired to E1 sl_zones
SHIELD_TIER1_MAX = 12.0
SHIELD_TIER2_MAX = 18.0
SWEEP_EXT = True
GOLD_FALLBACK = True       # D-102: golden stop fallback when no ladder step gives a stop (E3C:262, :289-294)
MID_KEY = True
LAW14_PRE = 1.2            # E3C:343 'Law-14 precondition: TP >= 1.2 x SL'
ANCHOR_CAP = True
TRANSITION_LATE = True
BLEND_GATE = True          # D-100: the emission floor is met by the blended RRR of a 3-entry staggered position (E3C:357)
JOIN_TP = True
SWEEP_TP = True
DEPLETED_BOUND = True


def _mirror_conf(c, a, direction, E2):
    """mirrorConfidenceScore (E3C:274-282): base 0.5; +0.2 if shapeConf >= 0.65; +0.15 VIRGIN or ACTIVE_1; -0.2 DEPLETED; +0.15 fuel INTACT; -0.2 ABSORBED; +0.1 shapeDay.direction === direction.
    Pressure state: strong reactions of a pressure zone / taps of a candle zone (E3C:152-165). Fuel (ZR-1 operative defense; handover DESIGN_BLUEPRINT 16.7 'shielding liquidity has been consumed'):
    ABSORBED when the anchor has been visited three times or more (E3C 8.25 '3+ ... Zone depleted'), else INTACT"""
    dday = next((d for d in E2['days'] if d['day'] == c['days'][0]), None)
    sc = 0.5 + (0.2 if (dday is not None and dday['conf'] >= 0.65) else 0.0)
    m = a.get('mech') or {}
    rx = m.get('reactions', a.get('mit', 0)) if ('mech' in a or 'mit' in a) else 0
    visits = m.get('visits', a.get('mit', 0)) if ('mech' in a or 'mit' in a) else 0
    sc += 0.15 if rx <= 1 else (-0.2 if rx >= 3 else 0.0)
    sc += -0.2 if visits >= 3 else 0.15
    if dday is not None and dday['dir'] in ('up', 'down') and dday['dir'] == direction:
        sc += 0.1
    return round(sc, 2)


def _clear_liq(sl, entry, dn, steps, pip):
    """Trading Laws (operator, WINNING_TRADE_LIBARARY/Original_Training_Data/Trading Laws.pdf, London Session Scalping Rules): 'If you stop loss ends up sitting inside a liquidity zone -
    you MUST move it 2 pips outside the back edge of this zone. No exceptions.'; GS Law 4.2 'SL is placed OUTSIDE the nearest liquidity shield zone'. A stop strictly inside a liquidity step
    of the ladder (1H rung or 4H band) on the stop side moves 2 pips beyond that step's back edge (again if it lands inside the next one). Returns (sl, moved)."""
    moved = False
    for _ in range(8):
        z = next((z for z in steps if z['bot'] + 1e-12 < sl < z['top'] - 1e-12 and ((z['top'] > entry) if dn else (z['bot'] < entry))), None)
        if z is None:
            break
        sl, moved = ((z['top'] + 2 * pip) if dn else (z['bot'] - 2 * pip)), True
    return sl, moved


def _micro_bleed_adjust(risk, anchor, zone, X, direction):
    ip_obj = _unwrap_ip(zone or anchor, X)
    zfp = float(ip_obj.get('zfp_num', 25.0)) if ip_obj else 25.0
    vis = int((ip_obj.get('mech') or {}).get('visits', 0)) if ip_obj else int((anchor or {}).get('mit', 0))
    if (anchor or {}).get('kind') == 'MoM' or zfp >= 28.0 or vis >= 2:
        risk += 1
    meta = zone if (isinstance(zone, dict) and zone.get('transition_type')) else (anchor if isinstance(anchor, dict) else {})
    tt = meta.get('transition_type')
    dxy_hw = meta.get('dxy_dist_hw')
    if dxy_hw is not None and 2.0 <= float(dxy_hw) <= 6.0:
        risk += 1
    if tt == 'PIERCE_R' or meta.get('role') == 'ss0':
        return max(risk, 2)
    if tt == 'WICK_RWL' and zfp < 20.0:
        return min(risk, 1)
    return risk


def _shield_bleed_risk(entry, direction, anchor, zone, X, pair, storyline=None):
    """Compute shieldBleedRisk (0..5) for Canon Two-Tier Shield SL (PV-ENG-12 + PV-ENG-09)."""
    pip = D.PIP[pair]
    dn = direction == 'down'
    risk = 1 if (storyline in ('up', 'down') and storyline != direction) else 0
    if any((entry < r['bot'] <= entry + 4 * pip) if dn else (entry - 4 * pip <= r['top'] < entry) for r in X['v1']['60']['liquidity']):
        risk += 1
    return _micro_bleed_adjust(risk, anchor, zone, X, direction)


def _stop(entry, direction, anchor, X, pair, dmin=None, zone=None, every=False, conf=None, envelope=True, reversal=False, storyline=None):
    """Canon Two-Tier Shield SL wired to E1 sl_zones + V1 thick 4H shields + S/D zones:
    - shieldBleedRisk <= 1 -> Tier 1 (tight shield 4..12p, clearing trapped LQZ up to 18p)
    - shieldBleedRisk >= 2 -> Tier 2 (protective shield 7..18p behind 4H band / S/D / >=1500M option sl_zone)"""
    pip = D.PIP[pair]
    dn = direction == 'down'
    thin, thick = _steps(X)
    bleed = _shield_bleed_risk(entry, direction, anchor, zone, X, pair, storyline=storyline)
    tier_cap = SHIELD_TIER1_MAX if (bleed <= 1 and pair != 'GBPUSD') else SHIELD_TIER2_MAX
    cont = [s for s in thin + thick if s['bot'] - 1e-12 <= entry <= s['top'] + 1e-12]
    cur = min(cont, key=lambda s: s['top'] - s['bot']) if cont else None
    if anchor is not None and anchor.get('sweep') and cur is None:
        cur = anchor
    ref = (cur['top'] if dn else cur['bot']) if cur else entry
    beyond = lambda s: (s['bot'] > ref + 1e-12) if dn else (s['top'] < ref - 1e-12)
    th = sorted([s for s in thin if beyond(s)], key=lambda s: s['bot'] if dn else -s['top'])
    tk = sorted([s for s in thick if beyond(s)], key=lambda s: s['bot'] if dn else -s['top'])
    cands = []
    step_a = cur if cur is not None else anchor
    zr = anchor if (anchor is not None and anchor.get('reach') is not None) else zone
    ext = zr.get('reach') if (zr is not None and (zr.get('sweep') or zr.get('lsz') or zr.get('edge_sweep')) and SWEEP_EXT) else None
    if ext is not None and not ((ext > entry) if dn else (ext < entry)):
        ext = None
    if ext is not None:
        cands.append(((ext + 3 * pip) if dn else (ext - 3 * pip), "(a) 3 pips outside extended sweep range (P533 7.1 Rule 2.5)"))
        th = [s_ for s_ in th if ((s_['bot'] > ext) if dn else (s_['top'] < ext))]
        tk = [s_ for s_ in tk if ((s_['bot'] > ext) if dn else (s_['top'] < ext))]
        step_a = None
    # Wire W1 E1 sl_zones (3-5p outside >=1500M option shields) directly into _stop()
    for sz in X.get('sl_zones', []):
        sl_hi = sz.get('sl_above') if sz.get('sl_above') is not None else (sz.get('hi') if sz.get('side') == 'Supply' else None)
        sl_lo = sz.get('sl_below') if sz.get('sl_below') is not None else (sz.get('lo') if sz.get('side') == 'Demand' else None)
        sl_p = sl_hi if dn else sl_lo
        if sl_p is not None and ((sl_p > entry) if dn else (sl_p < entry)):
            d_sz = abs(sl_p - entry) / pip
            if (dmin or GOLD_MIN) <= d_sz <= SHIELD_TIER2_MAX:
                strike_p = sz.get('strike', sz.get('p', 0))
                cands.append((sl_p, f"(s) E1 option-shield sl_zone ({sz.get('notional_m', 1500):.0f}M @ {strike_p:.5g})"))
    if step_a is not None:
        cands.append(((step_a['top'] + 3 * pip) if dn else (step_a['bot'] - 3 * pip), "(a) 3 pips outside the far edge of the current step"))
    for z_, nm in ((anchor, 'entry structure'), (zone, 'entry zone')):
        if ext is not None:
            break
        if z_ is not None and z_ is not step_a and z_.get('top', 0) > z_.get('bot', 0) and not z_.get('ip'):
            cands.append(((z_['top'] + 3 * pip) if dn else (z_['bot'] - 3 * pip), f"(a) 3 pips outside the back edge of the {nm}"))
    if pair not in NO_SHIELD:
        sh = sorted(th[1:] + tk, key=lambda s: s['bot'] if dn else -s['top'])
        for k, s in enumerate(sh):
            cands.insert(k, ((s['bot'] + pip) if dn else (s['top'] - pip), f"(b) 1 pip inside the close edge of the shield ({'4H band' if s['thick'] else '1H rung beyond the first'})"))
    elif reversal and REVERSAL_B and bleed >= 2:
        # EURUSD Two-Tier Shield SL: on elevated bleedRisk (>=2), allow inside-next-S/D-zone shield within <= 18p
        sdz = sorted([z for z in X.get('sd', []) if ((z['bot'] > ref + 1e-12) if dn else (z['top'] < ref - 1e-12))], key=lambda z: z['bot'] if dn else -z['top'])
        for k, z in enumerate(sdz[:3]):
            sl_sd = (z['bot'] + pip) if dn else (z['top'] - pip)
            if abs(sl_sd - entry) / pip <= SHIELD_TIER2_MAX:
                cands.insert(k, (sl_sd, f"(b) EURUSD Tier-2 shield inside next S/D ({z.get('tf', '')} {z.get('kind', '')})"))
    # Bounded LQZ clearance (never let a rule-(a) stop sit trapped inside an LQZ, bounded strictly <= SHIELD_TIER2_MAX)
    if TWO_TIER_SHIELD_SL:
        moved_ = []
        for sl, why in cands:
            if why.startswith('(a)'):
                sl2, mv = _clear_liq(sl, entry, dn, thin + thick, pip)
                if mv and abs(sl2 - entry) / pip <= SHIELD_TIER2_MAX:
                    sl, why = sl2, why + ' -> cleared LQZ (+2p outside back edge, <=18p)'
            moved_.append((sl, why))
        cands = moved_
    ok = []
    max_cap = SL_CEIL if (not envelope or ext is not None) else SHIELD_TIER2_MAX
    for sl, why in cands:
        d = abs(sl - entry) / pip
        if (dmin or GOLD_MIN) <= d <= max_cap and ((sl > entry) if dn else (sl < entry)) and not any(abs(sl - q[0]) < 0.5 * pip for q in ok):
            ok.append((sl, why))
    if every:
        return ok
    # Prefer E1 option sl_zones when within active tier_cap AND (elevated bleed, no tighter structural shield, or within 1.5p of structural stop)
    opt_ok = [q for q in ok if q[1].startswith('(s)') and abs(q[0] - entry) / pip <= tier_cap + 1e-9]
    struct_ok = [q for q in ok if not q[1].startswith('(s)') and abs(q[0] - entry) / pip <= tier_cap + 1e-9]
    if opt_ok and (not struct_ok or abs(opt_ok[0][0] - entry) <= abs(struct_ok[0][0] - entry) + 1.5 * pip):
        return opt_ok[0][0], opt_ok[0][1] + f' [Two-Tier Shield T{1 if bleed <= 1 else 2}, bleed={bleed}]'
    # Tier-2 elevated bleed risk: avoid tight stop-hunt traps when a clean <=18p shield exists (10p floor on PIERCE_R LVN pierce)
    if bleed >= 2:
        meta_sl = zone if (isinstance(zone, dict) and zone.get('transition_type')) else (anchor if isinstance(anchor, dict) else {})
        t2_min = 10.0 if meta_sl.get('transition_type') == 'PIERCE_R' else 7.0
        t2_ok = [q for q in ok if t2_min <= abs(q[0] - entry) / pip <= SHIELD_TIER2_MAX]
        if t2_ok:
            nb = [q for q in t2_ok if q[1].startswith('(b)')]
            pick = nb[0] if (nb and reversal) else t2_ok[0]
            return pick[0], pick[1] + f' [Two-Tier Shield T2, bleed={bleed}]'
    env_ok = [q for q in ok if abs(q[0] - entry) / pip <= tier_cap + 1e-9]
    if env_ok and envelope and not (reversal and REVERSAL_B and bleed >= 2):
        ok = env_ok
    if ok and reversal and REVERSAL_B:
        nb = [q for q in ok if q[1].startswith('(b)')]
        if nb:
            return nb[0][0], nb[0][1] + f' [Two-Tier Shield T{1 if bleed <= 1 else 2} reversal, bleed={bleed}]'
    if ok and conf is not None and conf >= 0.6 and ZR6B and pair not in NO_SHIELD:
        tight = [q for q in ok if q[1].startswith('(b)')][:1] + [q for q in ok if q[1].startswith('(a)') and (cur is None or 'current step' not in q[1])]
        if tight:
            sl, why = min(tight, key=lambda q: abs(q[0] - entry))
            return sl, why + f' [Two-Tier Shield T{1 if bleed <= 1 else 2} RR-tight, conf={conf:.2f}]'
    if ok:
        return ok[0][0], ok[0][1] + f' [Two-Tier Shield T{1 if bleed <= 1 else 2}, bleed={bleed}]'
    if GOLD_FALLBACK and ext is None:
        nxt = sorted([s_ for s_ in thin + thick if ((s_['top'] > entry) if dn else (s_['bot'] < entry))], key=lambda s_: s_['top'] if dn else -s_['bot'])
        for s_ in nxt:
            sl = (s_['top'] + LAW7[pair] * pip) if dn else (s_['bot'] - LAW7[pair] * pip)
            sl_c, mv = _clear_liq(sl, entry, dn, thin + thick, pip)
            if mv and abs(sl_c - entry) / pip <= SHIELD_TIER2_MAX:
                sl = sl_c
            if (dmin or GOLD_MIN) <= abs(sl - entry) / pip <= max_cap:
                return sl, f"golden fallback + Law-7 buffer {LAW7[pair]} [T{1 if bleed <= 1 else 2}]"
    return None, f'SL_INVALID: no Two-Tier Shield stop between {dmin or GOLD_MIN:.0f} and {max_cap:.0f} pips'


def _ip_at(z, X):
    """the IP zone at an anchor (overlap), for the confluence / narrative layers"""
    return next((q for q in X['zones'] if q['bot'] <= z['top'] and q['top'] >= z['bot']), None) if z is not None else None


def _unwrap_ip(a, X):
    """Uniformly unwrap nested E2 candidate {'ip': <IP dict>} or direct IP zone dict, else overlapping IP zone."""
    if not isinstance(a, dict):
        return None
    if isinstance(a.get('ip'), dict):
        return a['ip']
    if 'zfp_num' in a and 'tf' not in a:
        return a
    return _ip_at(a, X)


def _confidence(s, X, E2, pair):
    """Canon 7-term confidence sum (anchored on continuous zfp_num, structure/confluence, direction alignment,
    E2+4H storyline alignment, session mechanics, RRR+Shield-SL quality, and DXY parallel cascade). Returns (score, parts)."""
    a = s['anchor']
    ipz = _unwrap_ip(a, X)
    # 1. Base hold probability from real continuous zfp_num (zero hardcoded ZFP_RANGE table)
    if ipz is not None and ipz.get('zfp_num') is not None:
        base = max(50.0, min(90.0, 95.0 - float(ipz['zfp_num'])))
    else:
        base = 76.0 if (a.get('kind') == 'BoM' or a.get('sweep')) else 64.0
    parts = [('1.base_hold_prob', round(base, 1))]
    # 2. Structure & confluence (BoM/MoM + IP confluence + Option Wall tier)
    cls = a.get('kind') or (ipz or {}).get('mech', {}).get('bom')
    sc_term = (8.0 if cls == 'BoM' else -10.0 if cls == 'MoM' else 0.0)
    if ipz is not None:
        ip_sc = float(ipz.get('score', 0))
        sc_term += 8.0 if ip_sc >= 8 else (4.0 if ip_sc >= 7 else -4.0)
    opt = [l for l in X.get('L', []) if l.get('cut') and l.get('tier') in (1, 2) and a.get('bot', 9e9) - l.get('band', 0.0) <= l['p'] <= a.get('top', -9e9) + l.get('band', 0.0)]
    if opt:
        sc_term += 4.0 if any(l['tier'] == 1 for l in opt) else 2.0
    tt_c = a.get('transition_type')
    if tt_c == 'WICK_RWL' or (tt_c == 'CLEAN_BREAK_PBS' and s.get('shape') in ('BS', 'PBS')):
        sc_term += 4.0
    elif tt_c == 'BODY_WL':
        sc_term += 3.0
    elif tt_c in ('BODY_CONSOL_R', 'PIERCE_R'):
        sc_term += 1.5
    parts.append(('2.structure_confluence', sc_term))
    # 3. Zone-direction alignment
    side = a.get('type') if a.get('type') in ('Supply', 'Demand') else {'RES': 'Supply', 'SUP': 'Demand'}.get((ipz or a).get('cat'))
    z_align = 6.0 if ((side == 'Supply' and s['dir'] == 'SHORT') or (side == 'Demand' and s['dir'] == 'LONG')) else (4.0 if s.get('role') in ('transition', 'breakout_retest', 'bs0') else 0.0)
    parts.append(('3.zone_dir_align', z_align))
    # 4. E2 day-shape & 4H storyline alignment
    dd = next((d for d in E2.get('days', []) if d['day'] == s.get('day')), None)
    want = 'up' if s['dir'] == 'LONG' else 'down'
    story = E2.get('storyline')
    al_term = 0.0
    if dd is not None:
        if dd['dir'] == want:
            al_term += 6.0
        elif dd['dir'] == 'range' and s.get('shape') in ('SS', 'R'):
            al_term += 5.0 if s.get('anchored_leg') else 2.0
        elif dd['dir'] in ('up', 'down'):
            al_term -= 6.0
    if story in ('up', 'down'):
        al_term += 6.0 if story == want else -8.0
    parts.append(('4.e2_storyline_align', al_term))
    # 5. Session mechanics
    ses_term = 3.0 if 'London' in s.get('session', '') else (2.0 if 'NY' in s.get('session', '') else 0.0)
    parts.append(('5.session_mechanics', ses_term))
    # 6. RRR & Shield-SL discipline
    slp = s['sl_pips']
    rr_sl = (5.0 if s['rrr'] >= 3.5 else 3.0 if s['rrr'] >= 3.0 else 0.0) + (4.0 if slp <= SHIELD_TIER2_MAX else -6.0)
    parts.append(('6.rrr_shield_sl', rr_sl))
    # 7. Parallel DXY cascade mirror
    parts.append(('7.dxy_cascade', 8.0 if s.get('cascade') else 0.0))
    return max(0.0, min(100.0, round(sum(v for _, v in parts), 1))), parts


def _cands(E2, monday, X):
    """Phase 2 candidates (E3C:129 'For each (WorkingDay, zone) pair ... generate a trade candidate'; R3 law: E2 designates the zones): SS steps -> swing scalps in BOTH directions at their two bounds
    (E3C:96 'SS | Swing Scalps (both directions)'); every other E2 move -> one candidate anchored at the zone E2 starts it from; the WL spike is the end of the BS (GS Law 3 'Whiplash: post-spike entry'
    = the RWL after it); R -> no candidate yet (logged)"""
    import e2_chain as E2M
    S = E2M.week_sessions(monday)
    out, log = [], []
    legs = [l for l in E2['legs'] if l['shape'] not in ('SS',)]
    used_leg_ids = set()
    for st in E2['chain']:
        days = sorted({S[k]['i'] for k in range(st['s0'], st['s1'])})
        dn = [DAYS[i] for i in days]
        if st['shape'] == 'SS':
            if st['frm'] is None and st['to'] is None:
                log.append(f"SS {dn}: SOURCE_INVALID - no bound"); continue
            spot_ss = X['spot']
            u_ss = X['U']
            b_a = st['frm'] if st['frm'] is not None else (E2.get('pivot') or {'bot': spot_ss - 0.45 * u_ss, 'top': spot_ss - 0.40 * u_ss, '_synthetic_bound': True})
            b_b = st['to'] if st['to'] is not None else (E2.get('pivot') or {'bot': spot_ss + 0.40 * u_ss, 'top': spot_ss + 0.45 * u_ss, '_synthetic_bound': True})
            lo, hi = sorted([b_a, b_b], key=lambda z: z['bot'])
            for d, a, t in (('down', hi, lo), ('up', lo, hi)):
                if t.get('_synthetic_bound') and E2.get('target') is not None:
                    t = E2['target']
                if t.get('_synthetic_bound'):
                    continue
                lim = 0.45 * X['U']
                inner = [q for q in X['sd'] if q['tf'] in ('240', '60') and q['type'] == ('Supply' if d == 'down' else 'Demand')
                         and ((lo['top'] <= q['bot'] < hi['bot']) if d == 'down' else (lo['top'] < q['top'] <= hi['bot']))
                         and ((hi['bot'] - q['bot'] <= lim) if d == 'down' else (q['top'] - lo['top'] <= lim))]
                tr = next((x for x in E2['chain'] if x.get('role') == 'retest'), None)
                if not a.get('_synthetic_bound') and tr is not None and E2.get('pivot') is not None and d == E2.get('bdir') and S[tr['s0']]['i'] in days:
                    out.append({'shape': 'SS', 'dir': d, 'from_zone': dict(a), 'to_zone': E2['pivot'], 'from': a['bot'] if d == 'down' else a['top'], 'days': [DAYS[S[tr['s0']]['i']]],
                                'to': E2['pivot']['bot'] if d == 'down' else E2['pivot']['top'], 't0': S[tr['s0']]['t0'] - 86400000, 't1': S[tr['s0']]['t1'], 'role': 'last-swing'})
                bound = [] if a.get('_synthetic_bound') else [a]
                if DEPLETED_BOUND and (E2M.info(a) or {}).get('counter') == 'Depleted':
                    # P533:1159 '3+ reactions (Depleted): Zone is likely to fail on next test. Use for TP targeting only - NOT for entries ... price will likely pierce through it';
                    # E3C:1052 ZONE_DEPLETED 'reactionCount >= 3 (TP-only)'; 6.4.2 'pierce through zone until reaching BoM Liquidity': the swing from this side starts at the liquidity
                    # beyond the depleted bound, and no structure standing on the depleted zone is an entry (D-85)
                    lb = E2M.liquidity_beyond(X, a, d == 'down', lim=None)
                    inner = [q for q in inner if not _overlap(q, a)]
                    bound = [lb] if lb is not None else []
                    log.append(f"SS {d}: ZONE_DEPLETED - {a.get('name', '')} has 3+ reactions (TP only, P533:1159) -> " + (f"entry at {lb['name']} beyond it (6.4.2)" if lb is not None else 'no liquidity beyond it: no entry on this side'))
                for anc in sorted(inner, key=lambda q: -q['top'] if d == 'down' else q['bot']) + bound:      # GS Law 3: the LTF zone first, the HTF bound after (Phase 6.3 keeps the first)
                    out.append({'shape': 'SS', 'dir': d, 'from_zone': dict(anc, name=anc.get('name', anc.get('label'))), 'to_zone': t, 'from': anc['bot'] if d == 'down' else anc['top'],
                                'to': t['top'] if d == 'down' else t['bot'], 'days': dn, 't0': max(S[st['s0']]['t0'], D.boundary_ms(monday)), 't1': S[st['s1'] - 1]['t1'], 'role': st.get('role')})
        elif st['shape'] in ('WL', 'PWL'):
            continue
        elif st['shape'] == 'R':
            log.append(f"R {dn}: recovery - no designated swing (6.1.3 transitional)"); continue
        else:
            l = next((x for x in legs if x['shape'] == st['shape'] and x['dir'] == st['dir'] and id(x) not in used_leg_ids), None)
            if l is None:
                continue
            used_leg_ids.add(id(l))
            c = dict(l, days=dn, role=st.get('role'))
            if st.get('role') == 'retest':                   # 6.4.2 the retest runs from inside the range to the opposing liquidity: its entry is the pivot (else the other bound) (R3 law)
                c['from_zone'] = E2.get('pivot') or E2.get('near')
            if st.get('role') in ('rwl', 'rwl0'):            # the reversal after the spike: entry where the stops rest (an unswept sweep zone against the target, P533 0.45d), TP back to the origin (E2X:215)
                tz = st['frm'] or {}
                sw = [z for z in X['lsz'] if not z['swept'] and tz and z['side'] == ('Demand-side' if st['dir'] == 'up' else 'Supply-side')
                      and ((tz['bot'] - 0.10 * X['U'] <= z['level'] <= tz['top']) if st['dir'] == 'up' else (tz['bot'] <= z['level'] <= tz['top'] + 0.10 * X['U']))]
                if sw:
                    z = max(sw, key=lambda z: z['level']) if st['dir'] == 'up' else min(sw, key=lambda z: z['level'])
                    U = X['U']
                    c['from_zone'] = {'bot': z['level'], 'top': z['level'] + 0.05 * U, 'ext': min(q['level'] for q in sw), 'sweep': True, 'name': 'sweep zone'} if st['dir'] == 'up' else \
                                     {'bot': z['level'] - 0.05 * U, 'top': z['level'], 'ext': max(q['level'] for q in sw), 'sweep': True, 'name': 'sweep zone'}
                c['shape_tp'] = 'WL'
                c['to_zone'] = E2.get('pivot') or st['to']
                c['to'] = (c['to_zone']['bot'] if st['dir'] == 'up' else c['to_zone']['top']) if c['to_zone'] else c['to']
            out.append(c)
            # On directional BS/PBS weeks, include unmitigated virgin 4H BoM pullback zones behind spot (8..55p)
            if st['shape'] in ('BS', 'PBS') and st.get('role') in ('bs', 'bs0', 'pbs') and st['dir'] in ('up', 'down') and E2.get('storyline') in (None, st['dir']):
                pip_c = D.PIP.get(X.get('pair', 'EURUSD'), X['U'] / 100.0)
                sd_typ = 'Demand' if st['dir'] == 'up' else 'Supply'
                spot_ = X['spot']
                max_pb = 25 if dn == ['Fri'] else 55
                pb = [
                    q for q in X['sd']
                    if q['tf'] == '240' and q.get('kind') == 'BoM' and q.get('mit', 1) == 0 and q['type'] == sd_typ
                    and ((spot_ - max_pb * pip_c <= q['top'] <= spot_ - 8 * pip_c) if st['dir'] == 'up' else (spot_ + 8 * pip_c <= q['bot'] <= spot_ + max_pb * pip_c))
                ]
                pb.sort(key=lambda q: abs((q['top'] if st['dir'] == 'up' else q['bot']) - spot_))
                for z_pb in pb[:1]:
                    out.append(dict(c, role='bs_pullback', days=dn or list(DAYS), from_zone=dict(z_pb, name=z_pb.get('label', 'Virgin 4H BoM pullback')),
                                    **{'from': (z_pb['bot'] + z_pb['top']) / 2.0}))
    return out, log


MIRROR_OF = None          # set by build(): the source pair's setup keys (shape, role, day, direction)


def _check_micro_and_e2_gate(c, a, ip_obj, E2, ctx):
    """Wave W8 Phase 2 micro-transition + E2 zero-conflict gate (fixes EN-011 starvation while enforcing 0 E2-leg conflicts & high OOS expectancy)."""
    E2M_, X, pair, snap = ctx['E2M'], ctx['X'], ctx['pair'], ctx['snap']
    direction = c['dir']
    is_brk = c['shape'] in ('BS', 'PBS') and c.get('role') not in ('bs_pullback', 'retest')
    app_dir = direction if (is_brk and c.get('role') in ('transition', 'breakout_retest')) else ('up' if direction == 'down' else 'down')
    mt = E2M_.classify_micro_transition(a, X, pair, snap=snap, approach_dir=app_dir, dxy_compass=E2.get('dxy_compass'))
    tt = mt['transition_type']
    a['transition_type'] = tt
    a['quantized_price'] = mt['quantized_price']
    a['transition_evidence'] = mt['transition_evidence']
    a['dxy_dist_hw'] = (E2.get('dxy_compass') or {}).get('dist_to_opposing_hard_wall_pips')
    a['role'] = c.get('role')

    if not is_brk and tt == 'CLEAN_BREAK_PBS':
        return None, f"MOM_REVERSAL_FORBIDDEN - {a.get('name', '')} classified CLEAN_BREAK_PBS (ZFP {mt['transition_evidence']['eff_zfp']}%)"
    if not is_brk and a.get('kind') == 'MoM':
        return None, f"MOM_REVERSAL_FORBIDDEN - standalone MoM candle zone {a.get('label', '')} rejected for reversal/pullback"

    cls_anc = a.get('kind') or (ip_obj or {}).get('mech', {}).get('bom')
    zfp_v = float(ip_obj['zfp_num']) if (ip_obj is not None and ip_obj.get('zfp_num') is not None) else None
    sc_v = float(ip_obj.get('score', 0.0)) if ip_obj is not None else 0.0
    is_hw = zfp_v is not None and zfp_v < 20.0 and sc_v >= 8.0
    is_bom = cls_anc == 'BoM' and (zfp_v is None or zfp_v <= 28.0)
    is_sweep = bool(a.get('sweep'))

    if c['shape'] in ('BS', 'PBS'):
        brk_mt = E2M_.classify_micro_transition(a, X, pair, snap=snap, approach_dir=direction, dxy_compass=E2.get('dxy_compass'))['transition_type']
        if not (is_bom or is_hw or c.get('role') == 'transition' or (brk_mt == 'CLEAN_BREAK_PBS' and (is_bom or sc_v >= 7.5))):
            return None, f"NON_BOM_BREAKOUT - BS/PBS requires BoM, <20% Hard Wall, or CLEAN_BREAK_PBS (got cls={cls_anc}, mt={brk_mt})"
    else:
        ok_anc = (
            (tt in ('WICK_RWL', 'BODY_WL', 'BODY_CONSOL_R') and (is_hw or is_bom or is_sweep))
            or (tt == 'PIERCE_R' and (is_sweep or is_hw or (is_bom and (zfp_v is None or zfp_v <= 24.0))))
        )
        if not ok_anc:
            return None, f"WEAK_ANCHOR - {tt} requires BoM (ZFP<=28%), <20% Hard Wall score>=8, or Sweep (cls={cls_anc}, zfp={zfp_v})"

    bdir_e2, st4_e2 = E2.get('bdir'), E2.get('storyline')
    if bdir_e2 not in ('up', 'down'):
        return None, "NO_E2_COMPASS - equilibrium ss_all week (await intraday Decision-Zone break)"
    counter_4h = st4_e2 in ('up', 'down') and direction != st4_e2
    if direction != bdir_e2 and counter_4h:
        return None, f"COUNTER_E2_AND_4H - fights both E2 ({bdir_e2}) and 4H ({st4_e2})"

    day_map = {d['day']: d for d in E2.get('days', [])}
    if c['shape'] == 'SS':
        valid_days = [dn for dn in c['days'] if day_map.get(dn, {}).get('dir') in ('range', None, direction)]
        if not valid_days:
            return None, f"COUNTER_E2_DAY_LEG - SS {direction} conflicts with directional E2 day(s) {c['days']}"
        c['days'] = valid_days
        leg_match = next((l for l in E2.get('legs', []) if l['shape'] == 'SS' and l['dir'] == direction and l['day'] in valid_days), None) \
            or next((l for l in E2.get('legs', []) if l['shape'] == 'SS' and l['dir'] == direction), None)
        if leg_match is None:
            return None, f"NO_MATCHING_E2_LEG - no SS {direction} leg in E2 trajectory"
        if direction != bdir_e2 and not (tt in ('WICK_RWL', 'BODY_WL') and (is_hw or (is_bom and st4_e2 == direction))):
            return None, f"COUNTER_E2_BDIR - SS {direction} fights E2 ({bdir_e2})"
        anc_leg = {'day': leg_match['day'], 'shape': leg_match['shape'], 'dir': leg_match['dir']}
    else:
        if direction != bdir_e2 and not (c['shape'] == 'RWL' and (is_hw or is_sweep or (is_bom and st4_e2 in (None, direction)))):
            return None, f"COUNTER_E2_BDIR - {c['shape']} {direction} fights E2 ({bdir_e2}) without 4H-aligned Hard Wall/BoM/Sweep"
        leg_match = next((l for l in E2.get('legs', []) if l['shape'] == c['shape'] and l['dir'] == direction), None)
        anc_leg = {'day': (leg_match or c)['day'] if 'day' in (leg_match or {}) else c['days'][0], 'shape': c['shape'], 'dir': direction}

    if counter_4h and not (is_hw or is_sweep or (c['shape'] in ('BS', 'PBS') and (bdir_e2 == direction or E2.get('mode') == 'bs0'))):
        return None, f"COUNTER_4H_STRUCTURE - fights 4H storyline ({st4_e2}) without <20% Hard Wall/Sweep or E2 BS"
    return (anc_leg, counter_4h), None


def _build(pair, monday, X, E2, tag, rocket_builder=None):
    import e1_pillars as PM_
    import e2_chain as E2M_
    env = _env(X, pair)
    pip, rungs, blocks, sd = env
    U = X['U']
    for z in sd:
        z['key'] = (z['tf'], round(z['bot'], 6), round(z['top'], 6))
    cands, log = _cands(E2, monday, dict(X, pair=pair))
    S_ = E2M_.week_sessions(monday)
    snap = PM_.microstructure_snapshot(pair, monday, X, cutoff_ms=D.boundary_ms(monday))
    gate_ctx = {'E2M': E2M_, 'X': X, 'pair': pair, 'snap': snap}
    setups = []
    floor_rrr = 2.5 if E2['chain'] and all(x['shape'] == 'SS' for x in E2['chain']) else RRR_FLOOR      # E3C:1106-1115 'Consolidation week (relaxed) | 2.5' (a week whose chain is SS throughout)
    for c in cands:
        direction = c['dir']
        a = c['from_zone']
        if a is None:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: SOURCE_INVALID - E2 gives no zone"); continue
        a = dict(a)
        if 'zfp_num' in a and 'tf' not in a:
            a['ip'] = True                                   # IP zones are never entry sources: the LQZ rung at them is (E3C:136)
        ip_obj = _unwrap_ip(a, X)
        cat = CAT.get(c['shape'], 'Swing Scalp')
        # Phase 2 gates (uniformly unwrapped nested a['ip'] -> real score>=7, ZONE_DEPLETED, micro_transition coupling & E2 zero-conflict leg alignment)
        if 'tf' in a and a.get('mit', 0) >= 3:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: FRESHNESS - {a.get('label', '')} tested {a['mit']}x"); continue
        if a.get('ip') and ip_obj is not None and ip_obj.get('score', 0) < 7:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: SOURCE_INVALID - {ip_obj.get('name', a.get('name', ''))} confluence {ip_obj.get('score')} < 7 (E3C:1022)"); continue
        is_true_brk = c['shape'] in ('BS', 'PBS') and c.get('role') not in ('bs_pullback', 'retest')
        if not is_true_brk and a.get('ip') and ip_obj is not None and (ip_obj.get('mech') or {}).get('reactions', 0) >= 3:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: ZONE_DEPLETED - {ip_obj.get('name', a.get('name', ''))} has 3+ reactions (TP only for reversals, E3C:1052)"); continue
        g_ok, g_err = _check_micro_and_e2_gate(c, a, ip_obj, E2, gate_ctx)
        if g_err is not None:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: {g_err}"); continue
        anc_leg, counter_4h = g_ok
        eff_rrr_floor = 3.8 if (counter_4h and c['shape'] == 'SS') else floor_rrr
        ecands = _entries(a, direction, c['shape'], env, pair)
        if c.get('role') == 'retest':                        # Law 27 (E3C:438-449): the retest starts where the last swing's TP put price
            ls = next((q for q in reversed(setups) if q.get('role') == 'last-swing' and a['bot'] - 3 * pip <= q.get('tp_level', q['tp']) <= a['top'] + 3 * pip), None)
            if ls is not None:
                ecands = [(ls.get('tp_level', ls['tp']), {'bot': ls.get('tp_level', ls['tp']), 'top': ls.get('tp_level', ls['tp'])}, 'the last swing\'s TP level (Law 27: TP of N = entry of N+1)')]
        prev = next((q for q in reversed(setups) if q['shape'] == 'RWL' and q['days'][-1] == c['days'][0]), None)
        law27 = False
        if c['shape'] in ('BS', 'PBS') and prev is not None and c.get('role') != 'transition':
            lvl, pz = prev.get('tp_level', prev['tp']), prev['tp_zone']           # Law 27 (E3C:438-449): TP of the RWL = entry of the BS
            ecands = [(lvl, pz if pz.get('liq') else {'bot': lvl, 'top': lvl}, 'the reverse-whiplash TP level (Law 27: TP of N = entry of N+1)')]
            law27 = True
        pbs = next((q for q in reversed(setups) if q['shape'] in ('BS', 'PBS') and q.get('parent_ref') is None), None)
        if c.get('role') in ('rwl', 'rwl0') and not a.get('sweep') and pbs is not None and a['bot'] - 3 * pip <= pbs.get('tp_level', pbs['tp']) <= a['top'] + 3 * pip:
            # Law 27 (E3C:443-449 'BS -> RWL: TP of BS becomes RWL entry zone'): the reversal rests at the breakout's TP from the moment the breakout starts
            ecands = [(pbs.get('tp_level', pbs['tp']), a, "the breakout's TP level (Law 27: TP of N = entry of N+1)")]
            c = dict(c, rest_from=pbs['day'])
        if c.get('role') == 'bs' and E2.get('far_liq') is not None and c.get('from_zone') is not None and c['from_zone'].get('liq') and c.get('role') != 'transition':
            # the breakout's entry stands at the opposing liquidity beyond the range (6.4.2) - during the consolidation that zone is the day's DEEP zone on that side (E3C:115 WorkingDayMap
            # 'deepDemandZoneId'; F1-C 'the deep-demand / deep-supply rule', E3C:190-193): the same order rests there from the first day of the consolidation (D-76)
            ss0 = next((x for x in E2['chain'] if x['shape'] == 'SS'), None)
            if law27:
                c = dict(c, rest_from=prev['day'], t0=prev.get('t0') if prev.get('t0') is not None else c.get('t0'))
        if c.get('role') == 'transition':                    # the break of the range boundary itself: a stop order at the failing bound's far edge (GS Law 3 'Breakout: at zone edge (break confirmation)')
            lvl = a['top'] if direction == 'up' else a['bot']
            ecands = [(lvl, {'bot': a['bot'], 'top': a['top']}, 'range boundary break (E3C:457): stop order at the far edge of the failing bound')]
            cat = 'Transition'
        if not ecands and a.get('ip'):
            # a pressure zone with no order block / liquidity rung on it: the liquidity resting directly in front of it is its entry source (E3C:258 'LQZ SHIELD_FUEL (the LQZ acting as shield
            # in front of the S/D)'; E3C:80 'the entry at the anchor's internal-LQZ near/deep edge'): an unswept sweep zone of the trade's side within the canon cluster distance 0.15 of the
            # zone's near edge (P533 zone assembly 'cluster within 0.10-0.15'), TS-1 nearest to approaching price first (D-69)
            side = 'Supply-side' if direction == 'down' else 'Demand-side'
            fr = []
            for l in X['lsz']:
                if l['swept'] or l['side'] != side:
                    continue
                q = {'bot': l['level'] - 0.05 * U, 'top': l['level'], 'sweep': True, 'name': 'Liquidity Sweep Zone'} if direction == 'down' else \
                    {'bot': l['level'], 'top': l['level'] + 0.05 * U, 'sweep': True, 'name': 'Liquidity Sweep Zone'}
                gap = (a['bot'] - q['top']) if direction == 'down' else (q['bot'] - a['top'])
                if -1e-12 <= gap <= 0.15 * U:
                    fr.append(q)
            fr.sort(key=lambda q: q['bot'] if direction == 'down' else -q['top'])
            for q in fr[:1]:
                ecands = [(q['bot'] if direction == 'down' else q['top'], q, 'sweep zone in front of the pressure zone, near edge (TS-1)')]
        if not ecands:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: SOURCE_INVALID - no ORDER_BLOCK / LQZ entry at {a.get('name', '')} (E3C:135)"); continue
        s, why_fail = None, 'TP_NULL'
        e_first = None
        for entry, step, how in ecands[:3]:                  # E3C:386 '3 attempts on each anchor (3 E, 3 SL, 3 TP)'
            # Reject Monday SS limit orders already on the wrong side of anchor spot (BS/Tue-Fri orders are verified at their own day open)
            starts_now = c['days'][0] == DAYS[0] and c['shape'] == 'SS'
            if starts_now and c.get('role') != 'transition' and ((direction == 'up' and entry >= X['spot']) or (direction == 'down' and entry <= X['spot'])):
                why_fail = f"ENTRY_WRONG_SIDE_OF_SPOT (entry {entry:.5f} vs spot {X['spot']:.5f})"
                continue
            if e_first is None:
                e_first = entry
            elif REVERSAL_B and c['shape'] in REVERSAL_SHAPES and ((entry < e_first) if direction == 'down' else (entry > e_first)):
                continue                                     # L-50 'take the wider stop and potentially even set a BETTER entry': a later attempt is deeper, never shallower
            stop, why_sl = _stop(entry, direction, step if 'bot' in step else a, X, pair, dmin=12.0 if c.get('role') == 'transition' else None, zone=a,
                                 conf=_mirror_conf(c, a, direction, E2), reversal=c['shape'] in REVERSAL_SHAPES and c.get('role') != 'transition', storyline=E2.get('storyline'))
            if stop is None:
                why_fail = why_sl; continue
            tps = [t for t in _target(dict(c, shape=c.get('shape_tp', c['shape'])), entry, direction, E2, X, env, set(), pair) if ((t[0] < entry) if direction == 'down' else (t[0] > entry))]
            if not tps:
                why_fail = 'TP_NULL: no opposing zone on the way (E3C:1016 honest absence)'; continue
            for tries, (tp, tz, why_tp) in enumerate(tps[:3], 1):
                rrr = abs(tp - entry) / abs(entry - stop)
                if c['shape'] == 'RWL' and floor_rrr - 0.1 <= rrr < floor_rrr:
                    # E3C:196-197 'RWL_HAIR_MISS_RRR_DELTA = 0.1 - setups with RRR in [floor - 0.1, floor) get one repair attempt': the entry pulled 0.2 pips inside (RWL_BOUNCE_INSET_PIPS)
                    e2 = entry + 0.2 * pip if direction == 'down' else entry - 0.2 * pip
                    r2 = abs(tp - e2) / abs(e2 - stop)
                    if r2 >= floor_rrr:
                        entry, rrr, how = e2, r2, how + ' (hair-miss repair: 0.2 pip inside, E3C:196-197)'
                if rrr > MAX_RRR:
                    # E3C:365 'MAX_CHAIN_RRR ceiling: 15.0 (Law-13) - chains beyond 15R fill-and-stop': a stop that tight is the dumb anchor (E3C:369-383 'refineSetup on SAME anchors
                    # (entry FIXED - re-anchor SL/TP only): sl = next-rung's ...'): the next ladder stop outward that brings the RRR under the ceiling (D-75)
                    wider = sorted([q for q in _stop(entry, direction, step if 'bot' in step else a, X, pair, zone=a, every=True) if abs(q[0] - entry) > abs(stop - entry) + 1e-12],
                                   key=lambda q: abs(q[0] - entry))
                    for sl2, why2 in wider:
                        r2 = abs(tp - entry) / abs(entry - sl2)
                        if floor_rrr <= r2 <= MAX_RRR:
                            stop, why_sl, rrr = sl2, why2 + ' (re-anchored outward: RRR over the 15R ceiling, E3C:365)', r2
                            break
                # Fibonacci Spiderwebs (operator): 'Make sure there is a 1.5-2 pip buffer in front of the TP or you will miss it. MANDATORY ... If you skip this you will miss 60% of TPs';
                # E3C:324 'add a 1-2 pip spread so you dont miss the exit'. The order's TP stands TP_BUF pips in front of the target level (a level that already carries the 1-pip
                # spread gets the rest); the level itself stays the Law-27 link to the next trade (D-82). E3C:362 'Emission floor: RRR >= 3.0 ... the gate': the floor is tested on the
                # RRR of the order AS EMITTED, i.e. with the buffered TP (G2 round 2 N-03)
                # the PDF states the buffer for 'SS/Rcvry SCALP moves' (item 4); a swing's strong-zone TP carries its own 1-2 pip spread (E3C:324) and nothing more (G2 round 2 N-21, D-98)
                extra = max(((TP_BUF if c['shape'] in ('SS', 'R') else 0.0) - (1.0 if '+ 1 pip' in why_tp else 0.0)) * pip, 0.0)
                tp_o = tp + extra if direction == 'down' else tp - extra
                rrr_o = abs(tp_o - entry) / abs(entry - stop)
                # E3C:355-357 'Primary RRR ... Blended RRR (3-entry staggered): (rrr1 x 0.33) + (rrr2 x 0.33) + (rrr3 x 0.34)'; E3C:313 'Blended RRR is across the 3 staggered entries';
                # E3C:939 'RRR: [primary/blended]'; E3C:366 'Never distort zone structure to hit a target RR'; E3C:373 'entry FIXED - re-anchor SL/TP only': an entry resolved on a zone
                # (Mechanism A, E3C:1060-1066: front = edge nearest spot + forward spread, middle = the resolved entry, back = edge farthest from spot + forward spread, one SL, one TP)
                # is a 3-entry staggered position, and the RRR of that position is the blended one - it meets the floor before the entry is moved deeper into the zone (D-100)
                bl = None
                if BLEND_GATE and c.get('role') != 'transition' and 'bot' in step and step['top'] > step['bot']:       # also a Law-27 level standing on the edge of a real zone (the reversal at the breakout's target zone) (D-106)
                    edge_ = step['bot'] if direction == 'down' else step['top']
                    fr_ = edge_ - FWD[pair] if direction == 'down' else edge_ + FWD[pair]
                    bk_ = (step['top'] - FWD[pair]) if direction == 'down' else (step['bot'] + FWD[pair])
                    if (((stop - step['top']) >= pip - 1e-9) if direction == 'down' else ((step['bot'] - stop) >= pip - 1e-9)) and ((fr_ - 1.5 * pip <= entry <= bk_) if direction == 'down' else (bk_ <= entry <= fr_ + 1.5 * pip)):     # the stop stands at least one full pip outside the back edge of the zone (E3C:306 'ALWAYS 1 FULL PIP OUTSIDE BACK EDGE OF ZONE') - else the stop belongs to another step and there is no 3-entry position (D-119)
                        mid_ = entry
                        if MID_KEY and abs(entry - edge_) <= 1.5 * pip:
                            # E3C:1065 'Middle | Leftward-facing candle key level from LQZ pattern | Specific candle body/wick defining LQZ edge': the resolved entry stands on the
                            # first-contact edge, so the middle is the near edge of the first liquidity rung lying inside the zone beyond it
                            ins_ = sorted([(r['bot'] if direction == 'down' else r['top']) for r in env[1] if 'fib' not in r
                                           and ((entry + pip < r['bot'] < bk_ - pip) if direction == 'down' else (bk_ + pip < r['top'] < entry - pip))], key=lambda v: abs(v - entry))
                            if ins_:
                                mid_ = ins_[0]
                        rr_ = [abs(tp_o - e) / abs(e - stop) for e in (fr_, mid_, bk_)]
                        bl = 0.33 * rr_[0] + 0.33 * rr_[1] + 0.34 * rr_[2]
                # E3C:343 (computeLmvTP) 'Law-14 precondition: TP >= 1.2 x SL': the order as emitted (its own entry, SL, TP) keeps a reward of at least 1.2 x its risk - the blend of the three
                # staggered entries (a back entry standing almost on the stop carries a very large RRR) never lifts an order below that over the floor (D-118)
                by_blend = rrr_o < eff_rrr_floor and bl is not None and bl >= eff_rrr_floor and rrr_o >= LAW14_PRE
                if (eff_rrr_floor <= rrr_o or by_blend) and rrr <= MAX_RRR:
                    lvl_tp = tp
                    tp, rrr = tp_o, (bl if by_blend else rrr_o)
                    if by_blend:
                        how += f' - staggered front / middle / back, RRR blended (primary {rrr_o:.2f}; E3C:357)'
                    s = {'dir': 'SHORT' if direction == 'down' else 'LONG', 'entry': entry, 'sl': stop, 'tp': tp, 'tp_level': lvl_tp, 'rrr': round(rrr, 2), 'tp_zone': tz, 'attempts': tries,
                         'why': f"entry {how}; SL {why_sl}; TP {why_tp}", 'src': (round(step['bot'], 6), round(step['top'], 6)) if 'bot' in step else None}
                    break
                why_fail = f"RRR {min(rrr, rrr_o) if rrr <= MAX_RRR else rrr:.2f} outside [{floor_rrr}, {MAX_RRR}] (SL {stop:.5f} = {abs(entry - stop) / pip:.1f}p, TP {tp_o:.5f} = {abs(tp_o - entry) / pip:.1f}p: {why_tp[:60]})"
            if s is not None:
                break
        if s is None:
            log.append(f"{c['days'][0]} {c['shape']} {direction}: REJECT {why_fail} (entry {entry:.5f})"); continue
        if c.get('role') != 'transition' and 'Law 27' not in how:
            # E3C:1060-1066 Mechanism A (intra-zone staggered): 'Front | Zone edge nearest spot + forward spread | 33% | First contact'; 'Middle | ... key level from LQZ pattern'; 'Back | Zone edge
            # farthest from spot + forward spread'. The position is met at the FRONT: when price comes within the pair's forward spread (E3C 8.19) of the entry zone's near edge; the setup's
            # entry (the edge itself, or the key level inside the zone: F1-A / F1-C) / SL / TP / RRR stay as resolved. The entry zone = the supply / demand or sweep zone; at a pressure zone
            # (never an entry source, E3C:136) the order block / LQZ rung the entry stands on. Stop orders (transition, reinforcements) and Law-27 level entries have no zone to stagger in (D-62)
            zm = step if ('bot' in step and step['top'] > step['bot']) else a      # the structure the entry is resolved on (rung / order block / the zone itself for a TS-1 edge)
            edge = zm['bot'] if direction == 'down' else zm['top']
            if zm.get('sweep') and abs(edge - s['entry']) > 1e-9:
                edge = s['entry']                             # an entry resolved INSIDE a sweep zone (its middle / its extreme, after the edge failed the RRR floor) is met at that level, not at the edge (D-92)
            front = edge - FWD[pair] if direction == 'down' else edge + FWD[pair]
            back = (zm['top'] - FWD[pair]) if direction == 'down' else (zm['bot'] + FWD[pair])
            if (front <= s['entry']) if direction == 'down' else (front >= s['entry']):
                s['front'] = front
                if ((s['sl'] - zm['top']) >= pip - 1e-9) if direction == 'down' else ((zm['bot'] - s['sl']) >= pip - 1e-9):
                    s['back'] = back
                    rr = [abs(s['tp'] - e) / abs(e - s['sl']) for e in (front, s['entry'], back)]
                    s['rrr_blended'] = round(0.33 * rr[0] + 0.33 * rr[1] + 0.34 * rr[2], 2)        # E3C:357 'Blended RRR (3-entry staggered)'
        s.update(day=c['days'][0], days=c['days'], shape=c['shape'], category=cat, session=SESSION_WINDOW[cat], sl_pips=round(abs(s['entry'] - s['sl']) / pip, 1),
                 t0=c.get('t0'), t1=c.get('t1'), anchor=a, role=c.get('role'), rest_from=c.get('rest_from'), law27=law27,
                 transition_type=a.get('transition_type'), anchored_leg=anc_leg)
        ipz = _unwrap_ip(a, X)
        dday = next((d for d in E2['days'] if d['day'] == c['days'][0]), None)
        story = dday['dir'] if dday is not None else None
        if c['shape'] != 'SS' and c['dir'] in ('up', 'down'):
            story = c['dir']
        misaligned = story in ('up', 'down') and (story == 'up') != (s['dir'] == 'LONG')
        # Canon narrative check + <20% Hard-Wall exemption (suppress counter-narrative unless <20% Hard Wall or sweep zone)
        if misaligned and not a.get('sweep') and (ipz is None or float(ipz.get('zfp_num', 40.0)) >= 20.0):
            log.append(f"{s['day']} {s['shape']} {s['dir']} {s['entry']:.5f}: NARRATIVE - counter-trend without <20% Hard Wall (ZFP {ipz.get('zfp_num') if ipz else 'none'})"); continue
        # Parallel DXY -> [EURUSD || GBPUSD] cascade mirror (both invert DXY direction)
        if MIRROR_OF is not None:
            inv_ = {'LONG': 'SHORT', 'SHORT': 'LONG'}
            want = inv_[s['dir']]
            s['cascade'] = (s['shape'], c.get('role'), s['day'], want) in MIRROR_OF
        s['confidence'], s['conf_parts'] = _confidence(s, X, E2, pair)
        if s['confidence'] < INCLUDE:
            log.append(f"{s['day']} {s['shape']} {s['dir']} {s['entry']:.5f}: CONFIDENCE {s['confidence']} < {INCLUDE} (R-07 GOD_TIER+HIGH only)"); continue
        s['quality'] = 'GOD_TIER' if s['confidence'] >= 85 else 'HIGH'
        # E3C 8.18 'For every setup, run the 6-check ... if 4+ of 6 disagree with the proposed direction -> REVERSE the direction (or REJECT if no reversal pattern exists)': the checks
        # read from the setup's own entry (nearest standing BoM above / below it, nearest unswept sweep level above / below it), the failing bound of the E2 chain, the setup's shape
        # day; check 6 (counter-trend risk) sets size, not direction (E3C:1095). A setup 4 checks reject is discarded: its reversal would be an order E2 did not designate (R3) (D-112)
        import e2_chain as _E
        want_ = 'up' if s['dir'] == 'LONG' else 'down'
        e_ = s['entry']
        t4_ = _E.trend_4h(pair, monday)
        votes = [('4H trend', t4_ if t4_ in ('up', 'down') else None)]
        boms_ = [q for q in X['sd'] if q['tf'] in ('240', '60') and q['kind'] == 'BoM' and q['mit'] <= 1]
        ab_ = [q['bot'] - e_ for q in boms_ if q['type'] == 'Supply' and q['top'] > e_]
        be_ = [e_ - q['top'] for q in boms_ if q['type'] == 'Demand' and q['bot'] < e_]
        votes.append(('BoM alignment', None if not (ab_ or be_) else 'down' if (ab_ and (not be_ or min(ab_) < min(be_))) else 'up'))
        la_ = [l['level'] - e_ for l in X['lsz'] if not l['swept'] and l['level'] > e_]
        lb_ = [e_ - l['level'] for l in X['lsz'] if not l['swept'] and l['level'] < e_]
        votes.append(('liquidity sweep', None if not (la_ or lb_) else 'down' if (la_ and (not lb_ or min(la_) < min(lb_))) else 'up'))
        votes.append(('zone failure', E2.get('bdir') if E2.get('bdir') in ('up', 'down') else None))
        votes.append(('macro shape', story if story in ('up', 'down') else None))
        dis_ = sum(1 for _, d_ in votes if d_ is not None and d_ != want_)
        s['six'] = (dis_, votes)
        if dis_ >= 4:
            log.append(f"{s['day']} {s['shape']} {s['dir']} {s['entry']:.5f}: DIRECTION_VALIDATION_FAILED - {dis_} of the 6 checks disagree (E3C 8.18)"); continue
        setups.append(s)
        if rocket_builder is not None and c['shape'] in ('BS', 'PBS', 'SS') and c.get('role') != 'transition':
            setups += rocket_builder(s, X, E2, env, pair, log)
    # Phase 6.3 (E3C:459-471): duplicates (same category, same day, entries within 5 pips: first kept), conflicts (opposite direction, same day + session, within 15 pips: higher confidence kept),
    # emission cap (pair, anchor bucket, day): one per bucket
    kept = []
    for q in setups:
        dup = next((k for k in kept if k['category'] == q['category'] and k['day'] == q['day'] and abs(k['entry'] - q['entry']) <= 5 * pip and k['dir'] == q['dir']), None)
        con = next((k for k in kept if (k.get('parent_ref') is None) == (q.get('parent_ref') is None) and k['dir'] != q['dir'] and k['day'] == q['day'] and k['session'] == q['session'] and abs(k['entry'] - q['entry']) <= 15 * pip), None)
        if dup is not None:
            log.append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: DUPLICATE of {dup['shape']} {dup['entry']:.5f} (E3C:463)"); continue
        # E3C:464 'If both setups reference the same anchorZoneId -> dedup by anchor bucket + day identity'; E3C:471 cap key '(pair, anchorBucket, day), FIRST kept, rest drop EMISSION_CAPPED':
        # two orders of one day and direction resolved on the same entry structure with the same entry and stop are one order, whatever their categories - the first designated stays (D-120)
        cap = next((k for k in kept if ANCHOR_CAP and k['day'] == q['day'] and k['dir'] == q['dir'] and k.get('src') is not None and k.get('src') == q.get('src') and abs(k['entry'] - q['entry']) < 0.5 * pip
                    and abs(k['sl'] - q['sl']) < 0.5 * pip and not q.get('parent_ref') and not k.get('parent_ref')), None)
        if cap is not None:
            if cap['shape'] == 'SS' and q['shape'] != 'SS':     # the E2-designated swing stays (R3 law); the scalp that resolved to the same order is the one capped
                kept.remove(cap); log.append(f"{cap['day']} {cap['shape']} {cap['dir']} {cap['entry']:.5f}: EMISSION_CAPPED - same anchor, day, entry and stop as {q['shape']} {q['entry']:.5f} (E3C:464, 471)")
            else:
                log.append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: EMISSION_CAPPED - same anchor, day, entry and stop as {cap['shape']} {cap['entry']:.5f} (E3C:464, 471)"); continue
        if con is not None:
            if q.get('confidence', 0) > con.get('confidence', 0):
                kept.remove(con); log.append(f"{con['day']} {con['shape']} {con['dir']} {con['entry']:.5f}: CONFLICT - lower confidence than {q['entry']:.5f} (E3C:462)")
            else:
                log.append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: CONFLICT - lower confidence than {con['entry']:.5f} (E3C:462)"); continue
        kept.append(q)
    # Phase 6.2 (E3C:443-457): trade-flow chains - TP of N = entry of N+1 within 3 pips, depth <= 3
    kept.sort(key=lambda q: (DAY_IDX[q['day']], q['entry'] if q['dir'] == 'LONG' else -q['entry']))
    for q in kept:
        q.setdefault('chain', None)
    e3_kept = [x for x in kept if x.get('parent_ref') is None]
    for i, q in enumerate(e3_kept):
        nxt = next((k for k in e3_kept[i + 1:] if abs(k['entry'] - q.get('tp_level', q['tp'])) <= 3 * pip and DAY_IDX[k['day']] >= DAY_IDX[q['day']]), None)
        if nxt is not None and q.get('depth', 1) < 3:
            nxt['depth'] = q.get('depth', 1) + 1
            nxt['chain'] = q.get('chain') or f"CHAIN-{pair[:2]}{tag}{i + 1}"
            q['chain'] = nxt['chain']
    # a reinforcement whose parent was discarded goes with it; ids last, then each reinforcement names its parent by the parent's final id
    kept = [k for k in kept if k.get('parent_ref') is None or any(k['parent_ref'] is q for q in kept)]
    e3_idx = 0
    rk_counts = {}
    for q in kept:
        if q.get('category') != 'Reinforcement':
            e3_idx += 1
            q['id'] = f"{pair[:2]}{tag}{e3_idx}"
    for k in kept:
        if k.get('parent_ref') is not None:
            pid = k['parent_ref']['id']
            rk_counts[pid] = rk_counts.get(pid, 0) + 1
            k['parent'] = pid
            k['id'] = f"{pid}-R{rk_counts[pid]}"
    if MAX_SETUPS is not None and len(kept) > MAX_SETUPS:
        for q in kept[MAX_SETUPS:]:
            log.append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: EMISSION_CAPPED - more than {MAX_SETUPS} setups this week (L-04)")
        kept = kept[:MAX_SETUPS]
    return {'setups': kept, 'log': log}



def build_setups(pair, monday, X, E2, source=None, rocket_builder=None):
    """primary chain + the conditional setups of the ALTERNATIVE chain (P533 6.6 Step 4: 'For every primary chain, construct at least one alternative chain that activates if the primary
    fails at a specific Decision Zone'): only its breakout family (RWL / BS / WL) - the swing scalps are the same range for both readings"""
    global MIRROR_OF
    MIRROR_OF = (source or {}).get('keys') if pair != 'DXY' else None
    R = _build(pair, monday, X, E2, '', rocket_builder=rocket_builder)
    MIRROR_OF = None
    alts = E2.get('alts') or ([{'alt': E2.get('alt'), 'chain': E2.get('alt_chain')}] if E2.get('alt_chain') is not None else [])
    for k_, a_ in enumerate(alts if ALT_SETUPS else []):
        alt, ameta = a_['chain'], a_['alt'] or {}
        A = _build(pair, monday, X, alt, 'AB'[k_ % 2], rocket_builder=rocket_builder)
        keep = [s for s in A['setups'] if s['shape'] in ('RWL', 'BS', 'PBS', 'WL', 'Ladder')]
        az, ad = ameta.get('zone'), ameta.get('dir')
        keep = keep if (az and ad) else []
        uniq = []
        for s in keep:                                        # the breakout and its transition entry can resolve to the same order: one of them (E3C:463 duplicate)
            if not any(abs(u['entry'] - s['entry']) < 0.5 * D.PIP[pair] and u['dir'] == s['dir'] and u['day'] == s['day'] and not s.get('parent_ref') for u in uniq):    # same anchor, day and direction: the first (E3C:464, 471)
                uniq.append(s)
        keep = [s for s in uniq if not s.get('parent_ref') or s['parent_ref'] in uniq]
        for s in keep:
            s['alt'] = True
            # P533 6.6 Step 4 'construct at least one alternative chain that activates if the primary fails at a specific Decision Zone': the order is live only after a 1H close
            # beyond the Decision Zone in the alternative's direction
            lvl_ = az[1] if ad == 'up' else az[0]
            # the primary chain itself retests the liquidity beyond this bound before it breaks the other way (6.4.2 'Consolidation ends in price retesting opposing liquidity'):
            # that retest is not the primary failing - the trigger stands beyond the retested liquidity (and beyond a sweep bound's reach, Step 0.45a)
            fl_ = E2.get('far_liq')
            if fl_ is not None and E2.get('bdir') in ('up', 'down') and ad != E2.get('bdir'):
                lvl_ = max(lvl_, fl_.get('reach', fl_['top']), fl_['top']) if ad == 'up' else min(lvl_, fl_.get('reach', fl_['bot']), fl_['bot'])
            if ameta.get('reach') is not None:
                lvl_ = max(lvl_, ameta['reach']) if ad == 'up' else min(lvl_, ameta['reach'])
            s['trigger'] = {'dir': ad, 'level': lvl_, 'zone': ameta.get('decision_zone')}
            s['why'] = f"ALTERNATIVE chain - live only after a 1H close {'above' if ad == 'up' else 'below'} {s['trigger']['level']:.5f} ({s['trigger']['zone']}): " + s['why']
        R['setups'] = R['setups'] + keep                      # contingency orders: not counted among the week's trades until triggered (7S.2 'Map the SS->BS Transition Setup as a contingency')
        R['log'] += ['ALT ' + l for l in A['log']]
    b0 = D.boundary_ms(monday)
    ss_days = [DAY_IDX[d['day']] for d in E2['days'] if d['shapes'] == ['SS'] and DAY_IDX[d['day']] < E2.get('n_real', 5)]
    for s in R['setups']:
        day0 = D.week_start_ms(monday) + DAY_IDX[s['day']] * 86400000
        if s.get('rest_from'):
            day0 = D.week_start_ms(monday) + DAY_IDX[s['rest_from']] * 86400000
        s['valid_from'] = max(day0, b0)
        if s.get('law27') and s.get('t0') is not None:
            s['valid_from'] = max(s['valid_from'], s['t0'])  # D-141: the Law-27 entry exists from its reverse whiplash's start
        s['valid_to'] = D.week_start_ms(monday) + (DAY_IDX[s['days'][-1]] + 1) * 86400000
    # Phase 1 / 2 / 6.3 (E3C:115 WorkingDayMap per day; E3C:129 'For each (WorkingDay, zone) pair ... generate a trade candidate'; E3C:468 cap key '(pair, anchorBucket, day)': one setup
    # per anchor per DAY; E3C:996 'f(T) Acceptance: ... 8 DXY + 8 EU + 8 GU ... LESS is REJECT'): a swing scalp of a consolidation is one order per anchor for EACH day of the
    # consolidation, bracketed by its day; which day meets which bound is not designated, so both rest every day (D-78)
    wk0 = D.week_start_ms(monday)
    pip_ = D.PIP[pair]
    path_ = E2.get('path') or []

    def reach_ok(day_i, entry):
        # Fail CLOSED on missing day or empty path (never allow unreachable setups when E2 path absent)
        d_ = next((x for x in E2['days'] if DAY_IDX[x['day']] == day_i), None)
        if d_ is None or len(path_) < 2:
            return False
        def at(t):
            for (ta, pa), (tb, pb) in zip(path_, path_[1:]):
                if ta <= t <= tb:
                    return pa + (pb - pa) * ((t - ta) / (tb - ta) if tb > ta else 1.0)
            return path_[-1][1] if t > path_[-1][0] else path_[0][1]
        seg = [p for t, p in path_ if d_['t0'] <= t <= d_['t1']] + [at(d_['t0']), at(d_['t1'])]
        lo_, hi_ = min(seg), max(seg)
        return (0.0 if lo_ <= entry <= hi_ else min(abs(entry - lo_), abs(entry - hi_))) <= 30 * pip_
    out = []
    for s in R['setups']:
        s['anchor_key'] = (s['dir'], round(s['anchor']['bot'], 6), round(s['anchor']['top'], 6)) if 'bot' in s['anchor'] else (s['dir'], round(s['entry'], 6))
        if s['shape'] == 'SS' and s.get('role') != 'last-swing' and DAY_IDX[s['day']] in ss_days:
            run = sorted(d for d in ss_days if all(x in ss_days for x in range(min(d, DAY_IDX[s['day']]), max(d, DAY_IDX[s['day']]) + 1)))
            ok_days = [d for d in run if reach_ok(d, s['entry'])]
            for d in run:
                if d not in ok_days:
                    R['log'].append(f"{DAYS[d]} SS {s['dir']} {s['entry']:.5f}: NOT REACHABLE - the day's path stays more than 30 pips away (law 2)")
            if ok_days:
                # Emit ONE clean setup spanning its reachable SS window (preserving parent_ref identity for E4 rockets in daily mode)
                s.update(day=DAYS[ok_days[0]], days=[DAYS[d] for d in ok_days],
                         valid_from=max(wk0 + ok_days[0] * 86400000, b0), valid_to=wk0 + (ok_days[-1] + 1) * 86400000)
                s['t0'], s['t1'] = s['valid_from'], s['valid_to']
                out.append(s)
        else:
            out.append(s)
    # R5: NO arbitrary MAX_SETUPS eviction on quality-filtered GOD_TIER + HIGH setups
    if MAX_SETUPS is not None:
        trades = [q for q in out if q.get('category') != 'Reinforcement' and not q.get('alt')]
        extra = len(trades) - MAX_SETUPS
        if extra > 0:
            raw = lambda q: sum(v for _, v in (q.get('conf_parts') or []))
            for q in sorted(trades, key=lambda q: (-DAY_IDX[q['day']], q.get('confidence', 0), raw(q)))[:extra]:
                out = [x for x in out if x is not q and x.get('parent_ref') is not q]
                R['log'].append(f"{q['day']} {q['shape']} {q['dir']} {q['entry']:.5f}: EMISSION_CAPPED - more than {MAX_SETUPS} trades this week")
    out.sort(key=lambda q: (DAY_IDX[q['day']], 0 if q.get('parent_ref') is None else 1))
    pfx = next((q['id'][:2] for q in out if not q.get('alt')), pair[:2])
    n = 0
    rk_final = {}
    for q in out:
        if q.get('alt') or q.get('category') == 'Reinforcement':
            continue
        n += 1
        q['id'] = f"{pfx}{n}"
    for q in out:
        if q.get('parent_ref') is not None:
            pid = q['parent_ref']['id']
            rk_final[pid] = rk_final.get(pid, 0) + 1
            q['parent'] = pid
            if not q.get('alt'):
                q['id'] = f"{pid}-R{rk_final[pid]}"
    R['setups'] = out
    R['keys'] = {(q['shape'], q.get('role'), q['day'], q['dir']) for q in out if not q.get('alt') and (pair == 'DXY' or q.get('cascade'))}
    return R
