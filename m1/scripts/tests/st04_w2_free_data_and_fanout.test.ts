import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkZeroCostEndpoint } from '../../src/sources/freeGuard';
import { fetchFreeTvBars } from '../../src/sources/tvApi';
import { computeYieldDifferentials, fetchTvDatafeedBatch, FREE_TV_SYMBOLS } from '../../src/sources/tvDatafeed';
import { fetchMt5Ticks, parseMt5TicksPayload } from '../../src/sources/mt5Ticks';
import { computeIceDxySpot, fetchFedH10, parseFedH10Csv } from '../../src/sources/h10';
import { fetchCftcCot, parseCftcCotRows } from '../../src/sources/cot';
import { assertCoordinateFreeCompass, buildDxyCompass } from '../../src/dxyCompass';
import { executeDxyParallelFanOut, PAIR_PROFILES } from '../../src/fanout';
import { runFanOutWeek } from '../../src/run';
import { SCHEMA_M1, type Card } from '../../src/card';
import type { E2Plan } from '../../src/e2/index';

describe('ST-04 $0 Free Data Stack (P10-P12) & Paid-API Refusal', () => {
  test('test_zero_cost_guard: refuses paid vendor hosts and embedded API keys across all adapters', async () => {
    expect(checkZeroCostEndpoint('https://api.polygon.io/v2/aggs/ticker/C:EURUSD')).toContain('PAID_ENDPOINT_REFUSED');
    expect(checkZeroCostEndpoint('https://api.twelvedata.com/time_series?symbol=EUR/USD')).toContain('PAID_ENDPOINT_REFUSED');
    expect(checkZeroCostEndpoint('https://example.com/feed?apikey=secret123')).toContain('PAID_ENDPOINT_REFUSED');
    expect(checkZeroCostEndpoint('https://www.federalreserve.gov/datadownload/Output.aspx?rel=H10')).toBeNull();

    const paidTv = await fetchFreeTvBars({
      asset: 'EURUSD',
      tf: '1H',
      fromMs: Date.UTC(2026, 10, 1),
      toMs: Date.UTC(2026, 10, 5),
      endpointUrl: 'https://api.polygon.io/v2/aggs',
    });
    expect(paidTv.status).toBe('UNVERIFIABLE');
    if (paidTv.status === 'UNVERIFIABLE') expect(paidTv.code).toBe('PAID_ENDPOINT_REFUSED');

    const paidH10 = await fetchFedH10({ url: 'https://api.twelvedata.com/h10' });
    expect(paidH10.status).toBe('UNVERIFIABLE');
    if (paidH10.status === 'UNVERIFIABLE') expect(paidH10.code).toBe('PAID_ENDPOINT_REFUSED');

    const paidCot = await fetchCftcCot({ url: 'https://barchart.com/ondemand/cot' });
    expect(paidCot.status).toBe('UNVERIFIABLE');
    if (paidCot.status === 'UNVERIFIABLE') expect(paidCot.code).toBe('PAID_ENDPOINT_REFUSED');
  });

  test('test_live_free_feeds: live $0 Federal Reserve H.10, local TradingView bars, live MT5 ticks, and live tvDatafeed P10/P11', async () => {
    // 1. Local TradingView bar store (EURUSD 1H)
    const tvStore = await fetchFreeTvBars({
      asset: 'EURUSD',
      tf: '1H',
      fromMs: Date.UTC(2026, 10, 2, 0, 0),
      toMs: Date.UTC(2026, 10, 9, 9, 0),
    });
    expect(tvStore.status).toBe('LIVE');
    expect(tvStore.costUsd).toBe(0);
    if (tvStore.status === 'LIVE') {
      expect(tvStore.data.bars.length).toBeGreaterThan(50);
    }

    // 2. Live $0 Federal Reserve H.10 CSV + ICE DXY basket formula
    const h10 = await fetchFedH10({ timeoutMs: 10_000 });
    expect(h10.status).toBe('LIVE');
    expect(h10.costUsd).toBe(0);
    if (h10.status === 'LIVE') {
      expect(h10.data.latest.EUR).toBeGreaterThan(0.8);
      expect(h10.data.latest.GBP).toBeGreaterThan(1.0);
      expect(h10.data.latest.dxyBasketSpot).toBeGreaterThan(80);
      expect(h10.data.latest.dxyBasketSpot).toBeLessThan(130);
    }

    // 3. Live $0 local MT5 bridge (127.0.0.1:2222)
    const mt5 = fetchMt5Ticks(['EURUSD', 'GBPUSD'], { timeoutMs: 8_000 });
    expect(mt5.costUsd).toBe(0);
    expect(mt5.status).toBe('LIVE');
    if (mt5.status === 'LIVE') {
      expect(mt5.data.EURUSD!.bid).toBeGreaterThan(0.8);
      expect(mt5.data.GBPUSD!.bid).toBeGreaterThan(1.0);
      expect(mt5.data.EURUSD!.ask).toBeGreaterThanOrEqual(mt5.data.EURUSD!.bid);
    }

    // 4. Live $0 Python tvDatafeed P10 Futures + P11 2Y Yields
    const tvBatch = fetchTvDatafeedBatch(
      [
        { ...FREE_TV_SYMBOLS.DXY_FUTURES, interval: '1D', bars: 3 },
        { ...FREE_TV_SYMBOLS.EUR_FUTURES, interval: '1D', bars: 3 },
        { ...FREE_TV_SYMBOLS.GBP_FUTURES, interval: '1D', bars: 3 },
        { ...FREE_TV_SYMBOLS.US02Y, interval: '1D', bars: 3 },
        { ...FREE_TV_SYMBOLS.DE02Y, interval: '1D', bars: 3 },
        { ...FREE_TV_SYMBOLS.GB02Y, interval: '1D', bars: 3 },
      ],
      { timeoutMs: 25_000 },
    );
    expect(tvBatch.costUsd).toBe(0);
    expect(tvBatch.status).toBe('LIVE');
    if (tvBatch.status === 'LIVE') {
      expect(tvBatch.data['ICEUS:DX1!']?.lastClose).toBeGreaterThan(80);
      expect(tvBatch.data['CME:6E1!']?.lastClose).toBeGreaterThan(0.8);
      expect(tvBatch.data['CME:6B1!']?.lastClose).toBeGreaterThan(1.0);
      const diffs = computeYieldDifferentials(tvBatch.data);
      expect(diffs.status).toBe('LIVE');
      if (diffs.status === 'LIVE') {
        expect(Number.isFinite(diffs.data.usMinusDeBps)).toBe(true);
        expect(Number.isFinite(diffs.data.usMinusGbBps)).toBe(true);
      }

      // Family B3-POS: missing TVC:GB02Y MUST return UNVERIFIABLE (zero fabricated yield)
      const withoutGb = { ...tvBatch.data };
      delete withoutGb['TVC:GB02Y'];
      const missingDiffs = computeYieldDifferentials(withoutGb);
      expect(missingDiffs.status).toBe('UNVERIFIABLE');
      if (missingDiffs.status === 'UNVERIFIABLE') {
        expect(missingDiffs.detail).toContain('TVC:GB02Y');
      }
    }
  }, 30_000);

  test('test_cot_and_h10_parsers: offline CFTC returns typed UNVERIFIABLE (never fabricates), valid COT/H10 rows parse cleanly', async () => {
    const offlineCot = await fetchCftcCot({
      fetcher: (async () => new Response('Forbidden', { status: 403 })) as unknown as typeof fetch,
    });
    expect(offlineCot.status).toBe('UNVERIFIABLE');
    if (offlineCot.status === 'UNVERIFIABLE') expect(offlineCot.code).toBe('FEED_OFFLINE');

    const parsedCot = parseCftcCotRows([
      {
        cftc_contract_market_code: '099741',
        report_date_as_yyyy_mm_dd: '2026-11-17T00:00:00.000',
        lev_money_positions_long: '120000',
        lev_money_positions_short: '95000',
        asset_mgr_positions_long: '310000',
        asset_mgr_positions_short: '200000',
      },
      {
        cftc_contract_market_code: '096742',
        report_date_as_yyyy_mm_dd: '2026-11-17T00:00:00.000',
        lev_money_positions_long: '40000',
        lev_money_positions_short: '62000',
        asset_mgr_positions_long: '80000',
        asset_mgr_positions_short: '75000',
      },
    ]);
    expect(parsedCot.status).toBe('LIVE');
    if (parsedCot.status === 'LIVE') {
      const eu = parsedCot.data.find(r => r.asset === 'EURUSD');
      const gu = parsedCot.data.find(r => r.asset === 'GBPUSD');
      expect(eu?.levMoneyNet).toBe(25000);
      expect(eu?.netBias).toBe('NET_LONG');
      expect(gu?.levMoneyNet).toBe(-22000);
      expect(gu?.netBias).toBe('NET_SHORT');
    }

    const spot = computeIceDxySpot({ EUR: 1.0981, GBP: 1.3104, JPY: 158.76, CAD: 1.4323, SEK: 10.2114, CHF: 0.8394 });
    expect(spot).toBeGreaterThan(100);
    expect(spot).toBeLessThan(110);

    const badCsv = parseFedH10Csv('garbage,csv\n1,2');
    expect(badCsv.status).toBe('UNVERIFIABLE');

    // Warn #2 fix: partial MT5 symbol failure MUST return UNVERIFIABLE rather than silently skipping the errored pair
    const partialMt5 = parseMt5TicksPayload(
      { ok: true, ticks: { EURUSD: { bid: 1.09, ask: 1.0902, time_msc: 1000 }, GBPUSD: { error: 'SYMBOL_TICK_NONE' } } },
      ['EURUSD', 'GBPUSD'],
    );
    expect(partialMt5.status).toBe('UNVERIFIABLE');
    if (partialMt5.status === 'UNVERIFIABLE') expect(partialMt5.detail).toContain('GBPUSD');
  });
});

describe('ST-04 Coordinate-Free DXY Compass & Parallel Isolated Fan-Out DXY -> [EURUSD || GBPUSD]', () => {
  const sampleDxyCard = {
    schema_version: SCHEMA_M1,
    asset: 'DXY',
    week_monday: '2026-11-09',
    pip: 0.01,
    unit: 1,
    window: { open: '2026-11-08T22:00:00Z', cutoff: '2026-11-09T09:00:00Z', end: '2026-11-13T21:00:00Z', render_from: '', render_to: '' },
    spot_at_cutoff: 104.20,
    regime: { state: 'TRENDING_PRESSURE', direction: 'up' },
    zones: [
      { id: 'DXY_Z_RES', role: 'resistance', lo: 104.24, hi: 104.35, score: 10, degree: 'EXTREME', zfp: 14 },
      { id: 'DXY_Z_SUP', role: 'support', lo: 103.50, hi: 103.65, score: 9, degree: 'HEAVY', zfp: 18 },
    ],
  } as unknown as Card;

  const sampleDxyE2 = {
    schema: 'pv-e2-card/1',
    statement: 'Primary Timeframe: 1H | Structural Validation: 4H',
    current: { shape: 'BS', base: 'BS', direction: 'up', confidence: 'HIGH', value: 0.75, anchorZoneId: 'DXY_Z_SUP', anchorZfp: 18, evidence: [] },
    primary: { shapes: ['BS', 'RWL'], links: [], cumulative: 0.56, terminated: 'ok', audit: '', gap: null },
    alternative: null,
    days: [
      { dayIdx: 0, day: 'Monday', shape: 'BS', direction: 'up', keyZoneId: 'DXY_Z_RES', keyZoneType: 'Hard Wall', supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null, session: 'London Mid', confidence: 0.75, gap: null },
    ],
    pairs: { EURUSD: [], GBPUSD: [] },
  } as unknown as E2Plan;

  test('test_dxy_compass_coordinate_free: emits exact §4 schema, maps London Mid accurately, rejects NaN spot and smuggled coordinates', () => {
    const compass = buildDxyCompass({
      dxyCard: sampleDxyCard,
      dxyE2: sampleDxyE2,
      dxyE1Sha: 'abc123',
      dxyE2Sha: 'def456',
    });
    // Exact Blueprint §4 contract fields
    expect(compass.schema).toBe('pv-dxy-compass/1');
    expect(compass.week_monday).toBe('2026-11-09');
    expect(compass.cutoff_utc).toBe('2026-11-09T09:00:00Z');
    expect(compass.dxy_e1_sha).toBe('sha256:abc123');
    expect(compass.dxy_e2_sha).toBe('sha256:def456');
    expect(compass.macro_bias).toBe('up');
    expect(compass.regime_state).toBe('TRENDING_PRESSURE');
    expect(compass.energy_recovery_lock).toBe(false);
    expect(compass.pair_polarity).toEqual({ EURUSD: -1, GBPUSD: -1 });
    expect(compass.pair_bias.EURUSD).toBe('SHORT');
    expect(compass.pair_bias.GBPUSD).toBe('SHORT');
    // Blocking #3: London Mid maps accurately to 09:30-12:00 UTC (never NY hours)
    expect(compass.sweep_clocks[0]?.utc_window).toBe('09:30-12:00 UTC');
    expect(compass.day_shapes[0]?.clock_anchors_utc).toEqual(['09:30Z', '11:00Z']);
    // Nearest resistance wall at 104.24 vs spot 104.20 with pip 0.01 = 4.0 pips (relative only!)
    expect(compass.nearest_macro_wall_distance_pips).toBe(4);
    expect(() => assertCoordinateFreeCompass(compass)).not.toThrow();

    // Blocking #2: NaN / non-positive spot_at_cutoff MUST throw DXY_COMPASS_INVALID_SPOT
    expect(() =>
      buildDxyCompass({ dxyCard: { ...sampleDxyCard, spot_at_cutoff: Number.NaN } as unknown as Card, dxyE2: sampleDxyE2 }),
    ).toThrow('DXY_COMPASS_INVALID_SPOT');
    expect(() =>
      buildDxyCompass({ dxyCard: { ...sampleDxyCard, spot_at_cutoff: 0 } as unknown as Card, dxyE2: sampleDxyE2 }),
    ).toThrow('DXY_COMPASS_INVALID_SPOT');

    // Adversarial: smuggling a raw `spot` or `lo` coordinate MUST throw COMPASS_COORDINATE_LEAK
    expect(() => assertCoordinateFreeCompass({ ...compass, leaked: { spot: 104.2 } })).toThrow('COMPASS_COORDINATE_LEAK');
    expect(() => assertCoordinateFreeCompass({ ...compass, hard_walls: [{ ...compass.hard_walls[0], lo: 104.24 }] })).toThrow('COMPASS_COORDINATE_LEAK');
  });

  test('test_parallel_fanout_isolation: DXY precedes EU || GU, workers execute concurrently with frozen isolated snapshots and distinct profiles', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w2-fanout-'));
    try {
      const events: string[] = [];
      let concurrentWorkersActive = 0;
      let maxConcurrentWorkers = 0;

      const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
      const out = await executeDxyParallelFanOut({
        compassOutPath: join(dir, 'dxy-compass.json'),
        runDxy: async () => {
          events.push('DXY_START');
          await sleep(15);
          const compass = buildDxyCompass({ dxyCard: sampleDxyCard, dxyE2: sampleDxyE2, dxyE1Sha: 'e1sha', dxyE2Sha: 'e2sha' });
          events.push('DXY_DONE');
          return { compass, output: { ok: true } };
        },
        runEurUsd: async ctx => {
          events.push('EU_START');
          concurrentWorkersActive += 1;
          maxConcurrentWorkers = Math.max(maxConcurrentWorkers, concurrentWorkersActive);
          // Attempting to mutate shared compass MUST fail (strictly frozen isolated copy)
          expect(() => {
            (ctx.compass as unknown as Record<string, unknown>).macro_bias = 'down';
          }).toThrow();
          await sleep(25);
          concurrentWorkersActive -= 1;
          events.push('EU_DONE');
          return { pair: ctx.pair, law7: ctx.profile.law7BufferPips, geometry: ctx.profile.entryGeometry, bias: ctx.macroDirection };
        },
        runGbpUsd: async ctx => {
          events.push('GU_START');
          concurrentWorkersActive += 1;
          maxConcurrentWorkers = Math.max(maxConcurrentWorkers, concurrentWorkersActive);
          await sleep(25);
          concurrentWorkersActive -= 1;
          events.push('GU_DONE');
          return { pair: ctx.pair, law7: ctx.profile.law7BufferPips, geometry: ctx.profile.entryGeometry, shield: ctx.profile.frontShieldPctRange, bias: ctx.macroDirection };
        },
      });

      expect(out.invariants.dxyPrecededBothPairs).toBe(true);
      expect(out.invariants.coordinateFreeVerified).toBe(true);
      expect(out.dxyCompletedAtMs).toBeLessThanOrEqual(out.eurusd.startedAtMs);
      expect(out.dxyCompletedAtMs).toBeLessThanOrEqual(out.gbpusd.startedAtMs);
      expect(maxConcurrentWorkers).toBe(2);
      expect(events[0]).toBe('DXY_START');
      expect(events[1]).toBe('DXY_DONE');

      expect(PAIR_PROFILES.EURUSD.law7BufferPips).toBe(2);
      expect(PAIR_PROFILES.EURUSD.entryGeometry).toBe('SD_ULMV_OVERLAP');
      expect(PAIR_PROFILES.GBPUSD.law7BufferPips).toBe(3);
      expect(PAIR_PROFILES.GBPUSD.entryGeometry).toBe('FRONT_LIQUIDITY_SHIELD');
      expect(PAIR_PROFILES.GBPUSD.frontShieldPctRange).toEqual([67, 80]);

      const diskCompass = JSON.parse(readFileSync(out.compassPath!, 'utf8'));
      expect(() => assertCoordinateFreeCompass(diskCompass)).not.toThrow();
      expect(diskCompass.macro_bias).toBe('up');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('test_real_run_ts_fanout_end_to_end: m1/src/run.ts runFanOutWeek executes real DXY -> [EURUSD || GBPUSD] on real 2026-11-09 TV bars', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w2-real-fanout-'));
    try {
      const res = await runFanOutWeek('2026-11-09', dir, { allowArchiveAbsentMode: true });
      expect(res.invariants.dxyPrecededBothPairs).toBe(true);
      expect(res.invariants.coordinateFreeVerified).toBe(true);
      expect(res.dxyOutput.card.asset).toBe('DXY');
      expect(res.dxyOutput.card.unified_lmv.length).toBeGreaterThan(0);
      expect(res.eurusd.result.card.asset).toBe('EURUSD');
      expect(res.eurusd.result.card.unified_lmv.length).toBeGreaterThan(0);
      expect(res.gbpusd.result.card.asset).toBe('GBPUSD');
      expect(res.gbpusd.result.card.unified_lmv.length).toBeGreaterThan(0);

      // Verify real coordinate-free dxy-compass-2026-11-09.json written on disk with live SHAs
      const diskCompass = JSON.parse(readFileSync(res.compassPath!, 'utf8'));
      expect(() => assertCoordinateFreeCompass(diskCompass)).not.toThrow();
      expect(diskCompass.schema).toBe('pv-dxy-compass/1');
      expect(diskCompass.week_monday).toBe('2026-11-09');
      expect(diskCompass.dxy_e1_sha).toBe(`sha256:${res.dxyOutput.sha}`);
      expect(diskCompass.dxy_e2_sha).toBe(`sha256:${res.dxyOutput.e2.sha256}`);
      expect(diskCompass.pair_polarity).toEqual({ EURUSD: -1, GBPUSD: -1 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 20_000);
});
