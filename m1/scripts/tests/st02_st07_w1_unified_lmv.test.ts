import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadBars, type Bar } from '../../src/bars';
import { fsSource } from '../../src/fs-source';
import { buildUnifiedLmvMatrix, type UnifiedLmvShape } from '../../src/organs/unifiedLmv';
import { applyV1BaselineTransforms, BASELINE, compose, lintPineLineGrammar } from '../../src/compose';
import { SCHEMA_M1, type Card } from '../../src/card';
import { pipFor } from '../../src/units';

const B = (time: number, open: number, high: number, low: number, close: number): Bar => ({ time, open, high, low, close });

describe('ST-02 Unified LMV Engine (1H->30m->15m, 3 Canon Shapes, MPSE Dialect-P Totality)', () => {
  test('test_unified_lmv_matrix: adversarial totality refuses NaN, bad OHLC, post-cutoff, unknown asset, zero pip without throwing', () => {
    const validBar = B(1000, 1.08, 1.081, 1.079, 1.0805);
    const rAsset = buildUnifiedLmvMatrix({ asset: 'BTCUSD', pip: 0.01, cutoff: 9999, lanes: { '1H': [validBar] } });
    expect(rAsset.ok).toBe(false);
    if (!rAsset.ok) expect(rAsset.code).toBe('UNBOUND_SYMBOL');

    const rPip = buildUnifiedLmvMatrix({ asset: 'EURUSD', pip: 0, cutoff: 9999, lanes: { '1H': [validBar] } });
    expect(rPip.ok).toBe(false);
    if (!rPip.ok) expect(rPip.code).toBe('DIV_BY_ZERO');

    const rNan = buildUnifiedLmvMatrix({ asset: 'EURUSD', pip: 0.0001, cutoff: 9999, lanes: { '1H': [B(1000, Number.NaN, 1.08, 1.07, 1.08)] } });
    expect(rNan.ok).toBe(false);
    if (!rNan.ok) expect(rNan.code).toBe('TYPE_MISMATCH');

    const rPost = buildUnifiedLmvMatrix({ asset: 'EURUSD', pip: 0.0001, cutoff: 1000, lanes: { '1H': [validBar] } });
    expect(rPost.ok).toBe(false);
    if (!rPost.ok) expect(rPost.code).toBe('POST_CUTOFF');
  });

  test('test_unified_lmv_matrix: detects all 3 canon shapes on real TradingView bars (DXY, EURUSD, GBPUSD 1H/30m/15m)', async () => {
    const src = fsSource();
    const cutoff = Date.UTC(2026, 10, 9, 9, 0, 0); // 2026-11-09 09:00 UTC
    const from = cutoff - 21 * 86_400_000;
    const seenShapes = new Set<UnifiedLmvShape>();

    for (const asset of ['DXY', 'EURUSD', 'GBPUSD'] as const) {
      const [h1, m30, m15] = await Promise.all([
        loadBars(src, asset, '1H', from, cutoff),
        loadBars(src, asset, '30m', from, cutoff),
        loadBars(src, asset, '15m', from, cutoff),
      ]);
      const res = buildUnifiedLmvMatrix({
        asset,
        pip: pipFor(asset),
        cutoff,
        lanes: {
          '1H': h1.filter(b => b.time < cutoff),
          '30m': m30.filter(b => b.time < cutoff),
          '15m': m15.filter(b => b.time < cutoff),
        },
      });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      expect(res.value.rows.length).toBeGreaterThan(0);
      // Verify 8-column row-completeness and solid green rectangle grammar on EVERY row
      for (const r of res.value.rows) {
        seenShapes.add(r.shape);
        expect(r.renderStyle).toBe('SOLID_GREEN_RECTANGLE');
        expect(r.frontEdge).not.toBe(r.backEdge);
        expect(r.hi).toBeGreaterThan(r.lo);
        expect(r.defendedEdge).toBeGreaterThanOrEqual(r.lo);
        expect(r.defendedEdge).toBeLessThanOrEqual(r.hi);
        expect(r.id.startsWith('ULMV|')).toBe(true);
      }
    }

    // All 3 canon candle shapes MUST fire on real historical TradingView bars
    expect(seenShapes.has('LIQUIDITY_SWEEP')).toBe(true);
    expect(seenShapes.has('LONG_WICK')).toBe(true);
    expect(seenShapes.has('SHORT_WICK_CONSOL')).toBe(true);
  });

  test('test_unified_lmv_matrix: SHORT_WICK_CONSOL counts first retest on bar i+2 and balanced cap preserves both sides', () => {
    const t0 = Date.UTC(2026, 10, 2, 0, 0, 0);
    const step = 3_600_000;
    // Construct a clean 3-bar SHORT_WICK_CONSOL demand base at bars 3..5 [1.0900, 1.0904]
    // with impulsive departure on bar 6 (i+1) and immediate retest on bar 7 (i+2).
    const bars: Bar[] = [
      B(t0 + 0 * step, 1.0930, 1.0940, 1.0910, 1.0920),
      B(t0 + 1 * step, 1.0920, 1.0930, 1.0905, 1.0910),
      B(t0 + 2 * step, 1.0910, 1.0915, 1.0900, 1.0903),
      // 3-bar tight low-wick consolidation cluster (bars 3, 4, 5): span = 4p in [1.0900, 1.0904]
      B(t0 + 3 * step, 1.0901, 1.0904, 1.0900, 1.0903),
      B(t0 + 4 * step, 1.0903, 1.0904, 1.0900, 1.0901),
      B(t0 + 5 * step, 1.0901, 1.0904, 1.0900, 1.0903),
      // Bar 6 (i+1): strong impulsive departure well above 1.0904
      B(t0 + 6 * step, 1.0905, 1.0925, 1.0905, 1.0922),
      // Bar 7 (i+2): immediate pullback tapping back into [1.0900, 1.0904] (without forming a competing LONG_WICK) and holding above lo
      B(t0 + 7 * step, 1.0922, 1.0923, 1.0902, 1.0905),
      B(t0 + 8 * step, 1.0905, 1.0945, 1.0905, 1.0942),
    ];
    const res = buildUnifiedLmvMatrix({ asset: 'EURUSD', pip: 0.0001, cutoff: t0 + 20 * step, lanes: { '1H': bars } });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const consol = res.value.rows.find(r => r.shape === 'SHORT_WICK_CONSOL' && r.originTime === t0 + 5 * step);
    expect(consol).toBeDefined();
    expect(consol!.touches).toBeGreaterThanOrEqual(1);

    // Balanced per-side cap: generate 20 BUY_SIDE long-wick bars + 4 SELL_SIDE long-wick bars with maxRows=12
    const balancedBars: Bar[] = [];
    let k = 0;
    for (let j = 0; j < 20; j++) {
      const base = 1.0800 + j * 0.0005;
      balancedBars.push(B(t0 + (k++) * step, base + 0.0018, base + 0.0020, base, base + 0.0019));
    }
    for (let j = 0; j < 4; j++) {
      const base = 1.1200 + j * 0.0005;
      balancedBars.push(B(t0 + (k++) * step, base + 0.0001, base + 0.0020, base, base + 0.0002));
    }
    const capRes = buildUnifiedLmvMatrix({
      asset: 'EURUSD',
      pip: 0.0001,
      cutoff: t0 + (k + 5) * step,
      lanes: { '1H': balancedBars },
      maxRowsPerTf: 12,
    });
    expect(capRes.ok).toBe(true);
    if (!capRes.ok) return;
    const buyCount = capRes.value.rows.filter(r => r.side === 'BUY_SIDE').length;
    const sellCount = capRes.value.rows.filter(r => r.side === 'SELL_SIDE').length;
    expect(buyCount).toBeGreaterThan(0);
    expect(sellCount).toBeGreaterThan(0);
    expect(buyCount).toBeLessThanOrEqual(6);
    expect(sellCount).toBeLessThanOrEqual(6);
  });
});

describe('ST-07 Pine Line-Grammar Enforcement (0 Dashed, 0 Dotted, 0 e1ShowLsz, 0 Yellow)', () => {
  test('test_pine_line_grammar: adversarial linter rejects dashed/dotted/e1ShowLsz/yellow tokens', () => {
    const bad = 'e1ShowLsz = input.bool(true)\nline.new(0,1,1,1, style = line.style_dashed, color = color.yellow)\nline.new(0,1,1,1, style = line.style_dotted)';
    const res = lintPineLineGrammar(bad);
    expect(res.ok).toBe(false);
    expect(res.dashedCount).toBe(1);
    expect(res.dottedCount).toBe(1);
    expect(res.legacyLszCount).toBe(1);
    expect(res.yellowPolylineCount).toBe(1);
  });

  test('test_pine_line_grammar: transformed immutable V1 baseline has 0 dashed, 0 dotted, 0 e1ShowLsz, 0 yellow', () => {
    const root = new URL('../../../', import.meta.url).pathname;
    const rawV1 = readFileSync(`${root}${BASELINE}`, 'utf8');
    // Raw V1 DOES contain legacy dashed/dotted lines (proving our test is non-vacuous!)
    const rawLint = lintPineLineGrammar(rawV1);
    expect(rawLint.ok).toBe(false);
    expect(rawLint.dashedCount + rawLint.dottedCount).toBeGreaterThanOrEqual(5);

    const transformed = applyV1BaselineTransforms(rawV1);
    const cleanLint = lintPineLineGrammar(transformed);
    expect(cleanLint.ok).toBe(true);
    expect(cleanLint.dashedCount).toBe(0);
    expect(cleanLint.dottedCount).toBe(0);
    expect(cleanLint.legacyLszCount).toBe(0);
    expect(cleanLint.yellowPolylineCount).toBe(0);
    expect(transformed.includes('Plutus Vision v5.3 Matrix Vision')).toBe(true);
    expect(transformed.includes('color.rgb(46, 204, 113)')).toBe(true);
  });

  test('test_pine_line_grammar: end-to-end compose() wires card.unified_lmv, filters synthetic intra fibs, keeps e1ShowIntra=false, and guards V1 f_lqzRender', () => {
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w1-compose-'));
    try {
      const cutoff = '2026-11-09T09:00:00.000Z';
      const card: Card = {
        schema_version: SCHEMA_M1,
        asset: 'EURUSD',
        week_monday: '2026-11-09',
        pip: 0.0001,
        window: { from: '2026-10-19T00:00:00.000Z', cutoff },
        spot_at_cutoff: 1.095,
        regime: { state: 'TRENDING', direction: 'UP', adx: 28, bias: 'bullish' },
        render_policy: { band: { lo: 1.08, hi: 1.11 } },
        zones: [
          {
            id: 'Z1',
            name: 'DEMAND FLOOR',
            role: 'support',
            lo: 1.0900,
            hi: 1.0920,
            origin: Date.parse('2026-11-05T08:00:00Z'),
            score: 8,
            degree: 'HEAVY',
            zfp: 74,
            members: [],
            intra: [
              { price: 1.0910, source: 'zone fib 50%' },
              { price: 1.0900, source: 'round number' },
              { price: 1.0914, source: '1H OB reaction open' },
            ],
            core: null,
            spike: null,
          } as unknown as Card['zones'][number],
        ],
        unified_lmv: [
          {
            id: 'ULMV|EURUSD|1H|BUY_SIDE|LIQUIDITY_SWEEP|1.09050',
            tf: '1H',
            side: 'BUY_SIDE',
            shape: 'LIQUIDITY_SWEEP',
            lo: 1.0900,
            hi: 1.0912,
            frontEdge: 1.0912,
            backEdge: 1.0900,
            reactionExtreme: 1.0898,
            defendedEdge: 1.0904,
            originTime: Date.parse('2026-11-06T12:00:00Z'),
            pipWidth: 12,
            touches: 2,
            mitigated: true,
            renderStyle: 'SOLID_GREEN_RECTANGLE',
          },
        ],
        pillars: {
          P3P8: { K: null },
          P5: {
            lsz: [
              { side: 'BUY', date: '2026-11-04', extLo: 1.0850, extHi: 1.0860, priority: 'ACTIVE SL TRIGGER' },
            ],
            sd: [],
          },
        } as unknown as Card['pillars'],
        missing_data: [],
      } as unknown as Card;

      writeFileSync(join(dir, 'e1-card-EURUSD-2026-11-09.json'), JSON.stringify({ sha256: 'a'.repeat(64), card }, null, 2));
      const composed = compose({ write: false, cardDir: dir });
      const lint = lintPineLineGrammar(composed.text);
      expect(lint.ok).toBe(true);
      expect(lint.dashedCount).toBe(0);
      expect(lint.dottedCount).toBe(0);
      expect(lint.legacyLszCount).toBe(0);
      expect(lint.yellowPolylineCount).toBe(0);

      // Blocking #1: Unified LMV emitted from card.unified_lmv, NOT legacy P5.lsz
      expect(composed.ulmv).toBe(1);
      expect(composed.text).toContain('ULMV|EURUSD|1H|BUY_SIDE|LIQUIDITY_SWEEP|1.09050');
      expect(composed.text).not.toContain('LSZ BUY 2026-11-04 ACTIVE');

      // Blocking #2: e1ShowIntra is OFF by default and excludes synthetic fibs / round numbers
      expect(composed.text).toMatch(/e1ShowIntra\s*=\s*input\.bool\(false/);
      const e1iPxLine = (composed.text.split('\n').find(l => l.trim().startsWith('e1iPx =') || l.trim().startsWith('var e1iPx =')) ?? '').trim();
      expect(e1iPxLine).toContain('e1iPx = array.from(1.09140)');
      expect(e1iPxLine).not.toContain('1.09100');
      expect(e1iPxLine).not.toContain('1.09000');

      // Blocking #5: V1 f_lqzRender deferred behind e1CardHasULmv guard
      expect(composed.text).toContain('if not e1CardHasULmv');
      expect(composed.text).not.toContain('if barstate.islast\n    f_lqzRender()');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
