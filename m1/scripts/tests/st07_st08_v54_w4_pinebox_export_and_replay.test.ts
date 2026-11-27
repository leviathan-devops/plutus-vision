// st07_st08_v54_w4_pinebox_export_and_replay.test.ts - Wave W4 Live Pinebox Export (ST-07) & Replay Overlay Proof (ST-08).
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lintPineLineGrammar } from '../../src/compose';
import { LIVE_PINE_ABS, readPineboxRuntime, verifyLiveExportEndpoint } from '../export_and_replay_proof';

const ROOT = new URL('../../../', import.meta.url).pathname;
const OVERLAY_DIR = join(ROOT, 'm1/evidence/v5.4-replay-overlays');
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const FABLE_ORACLES = [
  {
    rel: 'docs/oracles/fable_split_test/fable_ref_DXY_2026-07-06.jpg',
    sha256: '31ac1559ab499035a5f187fc90860925eac05699f047647003a76294f68c314a',
  },
  {
    rel: 'docs/oracles/fable_split_test/fable_ref_EURUSD_2026-04-20.jpg',
    sha256: '7553e6fa79028937d34baa195439ca33e0839735b8340c43e850e1006171cb84',
  },
] as const;

const REQUIRED_OVERLAY_PNGS = [
  'DXY_2026-07-06_pre_monday.png',
  'DXY_2026-07-06_friday_overlay.png',
  'EURUSD_2026-04-20_pre_monday.png',
  'EURUSD_2026-04-20_friday_overlay.png',
  'GBPUSD_2026-07-06_pre_monday.png',
  'GBPUSD_2026-07-06_friday_overlay.png',
  'EURUSD_2026-07-06_pre_monday.png',
  'EURUSD_2026-07-06_friday_overlay.png',
  'EURUSD_2026-07-27_pre_monday.png',
  'EURUSD_2026-07-27_friday_overlay.png',
  'DXY_2025-12-08_pre_monday.png',
  'DXY_2025-12-08_friday_overlay.png',
  'DXY_2026-11-09_pre_monday.png',
  'DXY_2026-11-09_friday_overlay.png',
  'live_sidebar_verified.png',
] as const;

describe('W4 ST-07 & ST-08: Live Pinebox Export, Health & Mon->Fri Backtest Replay Overlays', () => {
  test('ST-07 live Pinebox EXPORT TO BACKTEST HTTP 200 SHA256 parity + station/rail UP + composed Pine grammar', async () => {
    expect(existsSync(LIVE_PINE_ABS)).toBe(true);
    const pine = readFileSync(LIVE_PINE_ABS, 'utf8');
    const lint = lintPineLineGrammar(pine);
    expect(lint.ok).toBe(true);
    expect(lint.dashedCount).toBe(0);
    expect(lint.dottedCount).toBe(0);
    expect(lint.legacyLszCount).toBe(0);
    expect(lint.yellowPolylineCount).toBe(0);
    expect(lint.lookaheadOnCount).toBe(0);
    expect(lint.hasBlacksmithOrange).toBe(true);
    expect(pine.includes('e1WkBarHi')).toBe(true); // dynamic open-sky header rail above breakout candles
    expect(pine.includes('label.style_label_center')).toBe(true);

    const rt = readPineboxRuntime();
    expect(rt.upstream.room).toBeGreaterThan(0);

    // Verify live Pinebox rail & station are UP
    const stationRes = await fetch(`http://127.0.0.1:${rt.upstream.station}/health`, { signal: AbortSignal.timeout(5000) });
    expect(stationRes.status).toBe(200);
    const stationJson = (await stationRes.json()) as { success?: boolean; data?: { status?: string } };
    expect(stationJson.success).toBe(true);
    expect(stationJson.data?.status).toBe('ok');

    const railRes = await fetch(`http://127.0.0.1:${rt.upstream.rail}/health`, { signal: AbortSignal.timeout(5000) });
    expect(railRes.status).toBe(200);
    const railJson = (await railRes.json()) as { success?: boolean; data?: { station?: { up?: boolean } } };
    expect(railJson.success).toBe(true);
    expect(railJson.data?.station?.up).toBe(true);

    // Verify real PUT/GET /_svc/room/indicators HTTP 200 & SHA256 match
    const exp = await verifyLiveExportEndpoint();
    expect(exp.ok).toBe(true);
    expect(exp.putStatus).toBe(200);
    expect(exp.getStatus).toBe(200);
    expect(exp.listedInMyScripts).toBe(true);
    expect(exp.shaMatch).toBe(true);
  });

  test('ST-08 all pre-Monday & Friday Backtest Room candle-overlay PNGs, live sidebar PNG & Fable oracle SHAs intact', () => {
    for (const o of FABLE_ORACLES) {
      const abs = join(ROOT, o.rel);
      expect(existsSync(abs)).toBe(true);
      const sha = createHash('sha256').update(readFileSync(abs)).digest('hex');
      expect(sha).toBe(o.sha256);
    }

    const receiptPath = join(OVERLAY_DIR, 'export_receipt.json');
    expect(existsSync(receiptPath)).toBe(true);
    const receipt = JSON.parse(readFileSync(receiptPath, 'utf8')) as {
      build?: { lint?: { ok?: boolean; lookaheadOnCount?: number }; fableBoxes?: number };
      export?: { ok?: boolean; putStatus?: number; shaMatch?: boolean };
    };
    expect(receipt.build?.lint?.ok).toBe(true);
    expect(receipt.build?.lint?.lookaheadOnCount).toBe(0);
    expect(receipt.build?.fableBoxes ?? 0).toBeGreaterThanOrEqual(10);
    expect(receipt.export?.ok).toBe(true);
    expect(receipt.export?.putStatus).toBe(200);
    expect(receipt.export?.shaMatch).toBe(true);

    const sessionsPath = join(OVERLAY_DIR, 'replay_sessions.json');
    expect(existsSync(sessionsPath)).toBe(true);
    const sessions = JSON.parse(readFileSync(sessionsPath, 'utf8')) as { symbol: string; week: string; session: string }[];
    expect(sessions.length).toBeGreaterThanOrEqual(7);

    for (const file of REQUIRED_OVERLAY_PNGS) {
      const abs = join(OVERLAY_DIR, file);
      expect(existsSync(abs)).toBe(true);
      const st = statSync(abs);
      expect(st.size).toBeGreaterThan(50_000);
      const head = readFileSync(abs).subarray(0, 8);
      expect(head.equals(PNG_MAGIC)).toBe(true);
    }
  });
});
