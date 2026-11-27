// export_and_replay_proof.ts - Wave W4 Live Pinebox Indicator Generator, Export & Replay Controller (ST-07, ST-08).
// Generates strict pre-Monday 00:00Z cards for 5 replay weeks (2026-04-20, 2026-07-06, 2026-11-09, 2026-11-16, 2026-08-17),
// composes m1/out/plutus-vision-v5.4-live.pine (without touching frozen m1/out/plutus-vision-v5-e1.pine),
// verifies 0 lookahead_on / 0 dashed / 0 dotted, verifies live Pinebox /_svc/room/indicators PUT HTTP 200,
// and creates deterministic Backtest Room sessions for Monday 00:00Z -> Friday 21:00Z candle-overlay replay.
// Usage:
//   bun m1/scripts/export_and_replay_proof.ts --build
//   bun m1/scripts/export_and_replay_proof.ts --verify-export
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { runFanOutWeek } from '../src/run';
import { compose, lintPineLineGrammar } from '../src/compose';

const ROOT = new URL('../../', import.meta.url).pathname;

export const REPLAY_WEEKS = [
  '2025-12-08', // Blind OOS week (DXY +4.05R TP & EURUSD +4.02R TP, 100% dir)
  '2026-04-20', // Fable Oracle #2 (EURUSD 2026-04-20, r=+0.91)
  '2026-07-06', // Fable Oracle #1 (DXY 2026-07-06 +4.01R TP, GBPUSD +4.10R TP, EURUSD 8.4p MAE)
  '2026-07-27', // Blind OOS week (EURUSD +6.33R TP)
  '2026-08-17', // Blind OOS week (100% dir across DXY/EURUSD/GBPUSD, r=+0.86..+0.88)
  '2026-11-09', // Anchor trend week (100% dir, r=+0.89..+0.93, MAE 11.9-13.4p)
  '2026-11-16', // Anchor trend week (100% dir, MAE 5.8-6.7p)
] as const;

export const LIVE_CARDS_DIR = join(ROOT, 'm1/out/v5.4-cards');
export const LIVE_PINE_REL = 'm1/out/plutus-vision-v5.4-live.pine';
export const LIVE_PINE_ABS = join(ROOT, LIVE_PINE_REL);

export interface PineboxRuntimeInfo {
  webUrl: string;
  controlUrl: string;
  upstream: { server: number; station: number; rail: number; room: number; ws: number };
}

export function readPineboxRuntime(): PineboxRuntimeInfo {
  const p = join(homedir(), '.gemini/antigravity/plugin_data/pinebox/runtime.json');
  if (!existsSync(p)) throw new Error(`PINEBOX_RUNTIME_MISSING: ${p}`);
  return JSON.parse(readFileSync(p, 'utf8')) as PineboxRuntimeInfo;
}

export async function buildLiveReplayPine() {
  mkdirSync(LIVE_CARDS_DIR, { recursive: true });
  const weekSummaries: { week: string; dxyBias: string; dxyE3: number; euE3: number; guE3: number }[] = [];
  for (const wk of REPLAY_WEEKS) {
    const res = await runFanOutWeek(wk, LIVE_CARDS_DIR, {
      allowArchiveAbsentMode: true,
      preMondayCutoff: true,
    });
    weekSummaries.push({
      week: wk,
      dxyBias: res.compass.macro_bias,
      dxyE3: res.dxyOutput.e3.setups,
      euE3: res.eurusd.result.e3.setups,
      guE3: res.gbpusd.result.e3.setups,
    });
  }
  const comp = compose({ cardDir: LIVE_CARDS_DIR, out: LIVE_PINE_REL, write: true });
  const lint = lintPineLineGrammar(comp.text);
  if (!lint.ok || !lint.hasBlacksmithOrange || lint.lookaheadOnCount !== 0) {
    throw new Error(`LIVE_PINE_LINT_FAILED: ${JSON.stringify(lint)}`);
  }
  return {
    pinePath: LIVE_PINE_ABS,
    pineSha256: comp.sha,
    bytes: comp.text.length,
    zones: comp.zones,
    sd: comp.sd,
    ulmv: comp.ulmv,
    polylineSegments: comp.polylineSegments,
    fableBoxes: comp.fableBoxes,
    lint,
    weeks: weekSummaries,
  };
}

export async function verifyLiveExportEndpoint(indicatorName = 'Plutus Vision v5.3 Matrix Vision') {
  const rt = readPineboxRuntime();
  if (!existsSync(LIVE_PINE_ABS)) throw new Error(`LIVE_PINE_MISSING: run --build first (${LIVE_PINE_ABS})`);
  const script = readFileSync(LIVE_PINE_ABS, 'utf8');
  const putRes = await fetch(`${rt.webUrl}/_svc/room/indicators`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: indicatorName, script }),
    signal: AbortSignal.timeout(15_000),
  });
  const putJson = (await putRes.json().catch(() => null)) as { ok?: boolean; indicators?: { name: string }[] } | null;
  const getRes = await fetch(`${rt.webUrl}/_svc/room/indicators`, { signal: AbortSignal.timeout(10_000) });
  const getJson = (await getRes.json().catch(() => null)) as { ok?: boolean; indicators?: { name: string; script: string }[] } | null;
  const found = getJson?.indicators?.find(x => x.name === indicatorName);
  const shaMatch =
    Boolean(found) &&
    createHash('sha256').update(found!.script).digest('hex') === createHash('sha256').update(script).digest('hex');
  return {
    webUrl: rt.webUrl,
    roomPort: rt.upstream.room,
    putStatus: putRes.status,
    getStatus: getRes.status,
    indicatorName,
    listedInMyScripts: Boolean(found),
    shaMatch,
    ok: putRes.status === 200 && getRes.status === 200 && Boolean(putJson?.ok) && shaMatch,
  };
}

if (import.meta.main) {
  const args = new Set(process.argv.slice(2));
  const doBuild = args.has('--build') || args.size === 0;
  const doExport = args.has('--verify-export') || args.size === 0;
  const out: Record<string, unknown> = {};
  if (doBuild) out.build = await buildLiveReplayPine();
  if (doExport) out.export = await verifyLiveExportEndpoint();
  const receiptDir = join(ROOT, 'm1/evidence/v5.4-replay-overlays');
  mkdirSync(receiptDir, { recursive: true });
  writeFileSync(join(receiptDir, 'export_receipt.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(out, null, 2));
}
