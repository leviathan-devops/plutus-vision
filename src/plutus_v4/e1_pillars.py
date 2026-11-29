"""e1_pillars.py - Live Engine 1 mathematical primitives used by e1_ip.py (Pillar 1 pivots + Pillar 3/8 Fed H.10 K-factor).

Dead duplicate helpers previously living here (0 callers across src/plutus_v4/) were pruned in Wave W1.
"""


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
