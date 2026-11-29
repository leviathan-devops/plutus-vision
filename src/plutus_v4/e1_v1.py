"""e1_v1.py - the supply/demand + liquidity layer of Engine 1 = the SEALED V1 baseline's own output, taken as data (operator ruling R-30:
"the Liquidity zones are A+ and the S/D are A- ... this already solves 1 side of the coin"; R-04: E1 = supply, demand, liquidity AND IP zones).
The sealed file is never edited: its source is run through the Pinebox engine exactly as the Pine IDE runs it (the IDE's default window = the newest 400 bars),
on the bars CLOSED before the temporal anchor, per timeframe, and its boxes are read back:
  bgColor #3179f5.. = bullish order block (demand)   #f77c80.. = bearish order block (supply)   #2E8B57.. = liquidity band (the green ladder)
usage: python3 e1_v1.py MONDAY PAIR [TF]"""
import hashlib, json, os, sys, urllib.error, urllib.request
import e1_data as D

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SEALED = os.environ.get(
    'PLUTUS_V1_SEALED',
    os.path.join(REPO_ROOT, 'baseline', 'v1-ship-approved-working-baseline', 'plutus-vision-v1.pine'),
)
STATION = os.environ.get('PLUTUS_PINE_STATION', 'http://127.0.0.1:9741/model')
IDE_WINDOW = 400                                   # pinebox pine-ide.mjs: cfg.limit = 400 (the window the operator sees V1 computed on)
TFS = ('240', '60', '30', '15')
TFNAME = {'240': '4H', '60': '1H', '30': '30m', '15': '15m'}
# The station's engine reports syminfo.mintick = 0.01 for every symbol (measured), and the sealed V1 floors its band thickness on max(0.35 x ATR(14), mintick) (:1202-1203)
# and paints [top - max(span, thickness), top] (:1244-1249). On TradingView the tick is DXY 0.001, EUR/USD and GBP/USD 0.00001. The bars are therefore sent scaled by
# 0.01 / tick, so the engine's 0.01 IS the chart's tick, and the boxes are scaled back: every number V1 draws is V1's own (R-30: taken as data, never rebuilt).
TV_TICK = {'DXY': 0.001, 'EURUSD': 0.00001, 'GBPUSD': 0.00001}
ENGINE_TICK = 0.01


def _bars_sha256(bars, sealed_sha):
    h = hashlib.sha256()
    h.update(sealed_sha.encode('utf-8'))
    for b in bars:
        h.update(f"|{b['time']},{b['open']},{b['high']},{b['low']},{b['close']},{b.get('volume') or 0}".encode('utf-8'))
    return h.hexdigest()


def _sealed_source_and_sha():
    if not os.path.isfile(SEALED):
        raise FileNotFoundError(f"Sealed V1 Pine file missing: {SEALED}")
    with open(SEALED, 'rb') as fh:
        raw = fh.read()
    return raw.decode('utf-8'), hashlib.sha256(raw).hexdigest()


def harvest(pair, monday, tf):
    """-> {'tf', 'bars', 'order_blocks': [{side, bot, top, time}], 'liquidity': [{bot, top}]} ; cached on disk (deterministic for closed bars)"""
    cache = os.path.join(HERE, 'cache', 'v1s', f'{pair}_{tf}_{monday}.json' if monday not in D.ASOF else f'{pair}_{tf}_{monday}_{D.ASOF[monday]}.json')     # a daily update has its own bars (D-136)
    bars = [{**b, 'volume': b.get('volume') or 0} for b in D.closed(pair, tf, monday)[-IDE_WINDOW:]]
    if not bars:
        raise ValueError(f"No closed bars available for {pair} {tf} as of {monday} (ASOF={D.ASOF.get(monday)})")
    src_text, sealed_sha = _sealed_source_and_sha()
    b_sha = _bars_sha256(bars, sealed_sha)
    if os.path.exists(cache):
        try:
            with open(cache) as fh:
                cached = json.load(fh)
            same_window = (
                cached.get('bars') == len(bars)
                and cached.get('first_bar') == bars[0]['time']
                and cached.get('last_bar') == bars[-1]['time']
            )
            cached_sha = cached.get('bar_sha256')
            if same_window and (cached_sha is None or cached_sha == b_sha):
                return cached
        except (OSError, ValueError, KeyError):
            pass
    k = ENGINE_TICK / TV_TICK[pair]
    sent = [{**b, 'open': b['open'] * k, 'high': b['high'] * k, 'low': b['low'] * k, 'close': b['close'] * k} for b in bars]
    body = {'source': src_text, 'instanceId': f'e1v1-{pair}-{tf}', 'bars': sent, 'market': {'symbol': pair, 'ticker': pair, 'timeframe': tf}}
    payload = json.dumps(body).encode()
    r = None
    last_exc = None
    import time
    for attempt in range(4):
        req = urllib.request.Request(STATION, data=payload, headers={'content-type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=600) as resp:
                r = json.load(resp)
            break
        except urllib.error.HTTPError as exc:
            if 400 <= exc.code < 500:
                raise RuntimeError(f"Pine Station client error HTTP {exc.code} at {STATION} for {pair} {tf} {monday}") from exc
            last_exc = exc
            time.sleep(1.5 * (attempt + 1))
        except (urllib.error.URLError, OSError) as exc:
            last_exc = exc
            time.sleep(1.5 * (attempt + 1))
    if r is None:
        raise RuntimeError(f"Pine Station harvest failed at {STATION} for {pair} {tf} {monday}: {last_exc}") from last_exc
    m = (r.get('data') or r).get('model')
    if not isinstance(m, dict) or 'boxes' not in m:
        raise RuntimeError(f"Pine Station returned malformed model for {pair} {tf} {monday}: {str(r)[:240]}")
    obs, liq = [], []
    for b in m['boxes']:
        c = (b.get('bgColor') or '').lower()
        lo, hi = min(b['top'], b['bottom']) / k, max(b['top'], b['bottom']) / k
        if c.startswith('#3179f5'):
            obs.append({'side': 'Demand', 'bot': lo, 'top': hi, 'time': b['left']})
        elif c.startswith('#f77c80'):
            obs.append({'side': 'Supply', 'bot': lo, 'top': hi, 'time': b['left']})
        elif c.startswith('#2e8b57'):
            liq.append({'bot': lo, 'top': hi})
    out = {'tf': tf, 'bars': len(bars), 'first_bar': bars[0]['time'], 'last_bar': bars[-1]['time'],
           'bar_sha256': b_sha, 'sealed_sha256': sealed_sha[:16],
           'order_blocks': sorted(obs, key=lambda z: -z['top']), 'liquidity': sorted(liq, key=lambda z: -z['top'])}
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    with open(cache, 'w') as fh:
        json.dump(out, fh)
    return out


def harvest_all(pair, monday):
    return {tf: harvest(pair, monday, tf) for tf in TFS}


if __name__ == '__main__':
    monday, pair = sys.argv[1], sys.argv[2]
    f = '%.3f' if pair == 'DXY' else '%.5f'
    for tf in ([sys.argv[3]] if len(sys.argv) > 3 else TFS):
        h = harvest(pair, monday, tf)
        print(f"{pair} {TFNAME[tf]} | {h['bars']} bars {D.ts(h['first_bar'])} -> {D.ts(h['last_bar'])} | order blocks {len(h['order_blocks'])} | liquidity bands {len(h['liquidity'])}")
        for z in h['order_blocks']:
            print('   OB  %-6s %s - %s  from %s' % (z['side'], f % z['bot'], f % z['top'], D.ts(z['time'])))
        print('   LQ  ' + '  '.join('%s-%s' % (f % z['bot'], f % z['top']) for z in h['liquidity']))
