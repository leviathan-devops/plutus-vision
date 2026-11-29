"""e3_trades.py — Unified Engine 3 (Standard Setups) + Engine 4 (Rockets) Orchestrator.

Delegates standard Primary/ALT trade setups strictly to `e3_setups.py` (Engine 3)
and Rocket/Trip-Wire reinforcements strictly to `e4_rockets.py` (Engine 4).
Returns explicit `e3_setups` and `e4_rockets` slices alongside merged `setups`
so downstream pipelines (`plutus.py`) stay compatible while allowing completely
independent evaluation and Pine toggles (`show_e3` vs `show_e4`).
"""
import e3_setups as E3S
import e4_rockets as E4R

# Re-export shared constants & helpers expected by plutus.py / diagnostics
RRR_FLOOR = E3S.RRR_FLOOR
GOLD_MIN = E3S.GOLD_MIN
GOLD_MAX = E3S.GOLD_MAX
SL_CEIL = E3S.SL_CEIL
MAX_SETUPS = E3S.MAX_SETUPS
DAY_IDX = E3S.DAY_IDX
DAYS = E3S.DAYS
FWD = E3S.FWD


def build(pair, monday, X, E2, source=None, include_e4=False):
    """Build Engine 3 setups and (optionally) Engine 4 rockets, exposing both slices cleanly."""
    rocket_fn = E4R.build_rockets_for_parent if include_e4 else None
    R = E3S.build_setups(pair, monday, X, E2, source=source, rocket_builder=rocket_fn)
    R['e3_setups'] = [s for s in R['setups'] if s.get('category') != 'Reinforcement']
    R['e4_rockets'] = [s for s in R['setups'] if s.get('category') == 'Reinforcement']
    R['e4_log'] = [l for l in R['log'] if 'reinforcement' in l.lower()]
    R['e3_log'] = [l for l in R['log'] if 'reinforcement' not in l.lower()]
    return R


def pine(pair, monday, R):
    """Emit separate Pine v6 display blocks for Engine 3 (`show_e3`) and Engine 4 (`show_e4`) via pure e1_pine composer."""
    import e1_pine as EP
    return EP.pine_setups(pair, monday, R) + EP.pine_rockets(pair, monday, R)


if __name__ == '__main__':
    import sys, e1_pine as EP, e2_chain as E2M, e1_data as D
    monday, pair = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'DXY'
    X = EP.run(pair, monday)
    lead = E2M.build('DXY', monday, EP.run('DXY', monday)) if pair != 'DXY' else None
    E2 = E2M.build(pair, monday, X, lead)
    R = build(pair, monday, X, E2)
    f = '%.3f' if pair == 'DXY' else '%.5f'
    print(f"=== ENGINE 3 (STANDARD SETUPS: {len(R['e3_setups'])}) ===")
    for s in R['e3_setups']:
        print(f"  {s['id']} {s['day']} {s['shape']:<6} {s['dir']:<5} E {f % s['entry']} SL {f % s['sl']} ({s['sl_pips']}p) TP {f % s['tp']} RRR {s['rrr']} | {s['category']}")
    print(f"=== ENGINE 4 (ROCKETS: {len(R['e4_rockets'])}) ===")
    for s in R['e4_rockets']:
        print(f"  {s['id']} {s['day']} {s['shape']:<6} {s['dir']:<5} E {f % s['entry']} SL {f % s['sl']} ({s['sl_pips']}p) TP {f % s['tp']} RRR {s['rrr']} | parent={s.get('parent')}")
