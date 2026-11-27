// run_script_suite.ts - Deterministic Plutus Vision v5.3 Script Testing Suite (Wave W5 / §11 & §12).
// Runs ST-01..ST-08, 4-week multi-pair benchmark grading (DXY -> [EURUSD || GBPUSD]), 5/5 mutation-kill
// verification in isolated temp sandboxes, immutable baseline SHA locks, live Pinebox station health,
// append-only Family A-D throw-ledger (targets/deep-ct-throw-ledger.jsonl), and targets/script-suite-report.json.
// Usage: bun m1/scripts/run_script_suite.ts --all --strict
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runBenchmarkGrading } from './grade_benchmark_weeks';
import { lintPineLineGrammar } from '../src/compose';
import { computeShieldBleedRisk, refineSetupMonotonic, evaluateSixCheckConsensus, toSetupVerdict } from '../src/e3/shieldSl';
import { buildUnifiedLmvMatrix } from '../src/organs/unifiedLmv';
import { computeYieldDifferentials } from '../src/sources/tvDatafeed';
import { assertE4Unlocked } from '../src/e4/lock';

const ROOT = new URL('../../', import.meta.url).pathname;
const V1_LOCK_PATH = 'baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine';
const V1_LOCK_SHA = '82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43';
const V10_DOC_PATH = 'docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md';
const V10_DOC_SHA = '431bef9368b691adabbd551088663625d596cda7827d7418a147e68b943d62ff';

function sha256File(rel: string): string {
  return createHash('sha256').update(readFileSync(join(ROOT, rel))).digest('hex');
}

function sha16(s: string): string {
  return createHash('sha256').update(s).digest('hex').slice(0, 16);
}

interface ThrowLedgerRow {
  ts: string;
  family: 'A' | 'B' | 'C' | 'D' | 'MUTANT';
  scenarioId: string;
  polarity: 'POSITIVE' | 'NEGATIVE';
  code: string;
  passed: boolean;
  inputHash16: string;
  detail: string;
}

interface MutantSpec {
  id: string;
  file: string;
  find: string;
  replace: string;
  testFile: string;
}

const MUTANTS: MutantSpec[] = [
  {
    id: 'M1_OBCV_POLARITY_FLIP',
    file: 'm1/src/organs/obcv.ts',
    find: "const side = dir === 1 ? 'demand' : 'supply';",
    replace: "const side = dir === 1 ? 'supply' : 'demand';",
    testFile: 'm1/scripts/tests/st01_st03_w0_phase0.test.ts',
  },
  {
    id: 'M2_SWEEP_BROKEN_REVERT',
    file: 'm1/src/organs/candlePressure.ts',
    find: "return ev('SWEEP', { pierce: false, reclaim: true });",
    replace: "return ev('SWEEP', { pierce: true, reclaim: true });",
    testFile: 'm1/scripts/tests/st01_st03_w0_phase0.test.ts',
  },
  {
    id: 'M3_HARDCODE_001_PIP',
    file: 'm1/src/e3/index.ts',
    find: 'Math.abs(a.entry - b.entry) > DUPLICATE_PIPS * pip',
    replace: 'Math.abs(a.entry - b.entry) > DUPLICATE_PIPS * 0.01',
    testFile: 'm1/scripts/tests/st01_st03_w0_phase0.test.ts',
  },
  {
    id: 'M4_INJECT_DASHED_LINE',
    file: 'm1/src/compose.ts',
    find: "border_color = color.rgb(46, 204, 113), border_width = 1, border_style = line.style_solid",
    replace: "border_color = color.rgb(46, 204, 113), border_width = 1, border_style = line.style_dashed",
    testFile: 'm1/scripts/tests/st02_st07_w1_unified_lmv.test.ts',
  },
  {
    id: 'M5_RELAX_RRR_FLOOR_35',
    file: 'm1/src/e3/shieldSl.ts',
    find: 'export const E3_RRR_MIN = 4.0;',
    replace: 'export const E3_RRR_MIN = 3.5;',
    testFile: 'm1/scripts/tests/st06_st07_w4_e3_shield_sl.test.ts',
  },
];

function runMutantKills(): { total: number; killed: number; results: { id: string; killed: boolean; exitCode: number }[] } {
  const results: { id: string; killed: boolean; exitCode: number }[] = [];
  for (const m of MUTANTS) {
    const sandbox = join(tmpdir(), `plutus-mutant-${m.id}-${Date.now()}`);
    mkdirSync(sandbox, { recursive: true });
    try {
      cpSync(join(ROOT, 'm1'), join(sandbox, 'm1'), { recursive: true });
      cpSync(join(ROOT, 'baseline'), join(sandbox, 'baseline'), { recursive: true });
      const targetPath = join(sandbox, m.file);
      const orig = readFileSync(targetPath, 'utf8');
      if (!orig.includes(m.find)) {
        throw new Error(`MUTANT_ANCHOR_MISSING: ${m.id} could not find anchor in ${m.file}`);
      }
      writeFileSync(targetPath, orig.replace(m.find, m.replace), 'utf8');
      const run = spawnSync('bun', ['test', join(sandbox, m.testFile)], {
        cwd: sandbox,
        encoding: 'utf8',
        timeout: 30_000,
      });
      const killed = run.status !== 0;
      results.push({ id: m.id, killed, exitCode: run.status ?? -1 });
    } finally {
      rmSync(sandbox, { recursive: true, force: true });
    }
  }
  return { total: results.length, killed: results.filter(r => r.killed).length, results };
}

function runAdversarialPressureLedger(): ThrowLedgerRow[] {
  const ts = new Date().toISOString();
  const rows: ThrowLedgerRow[] = [];

  // Family A2-POS: NaN OHLC injection into UnifiedLMV returns EvalErr (zero throw)
  const a2 = buildUnifiedLmvMatrix({
    asset: 'EURUSD',
    pip: 0.0001,
    cutoff: 9999,
    lanes: { '1H': [{ time: 1000, open: Number.NaN, high: 1.1, low: 1.0, close: 1.05 }] },
  });
  rows.push({
    ts, family: 'A', scenarioId: 'A2-POS-NAN-OHLC', polarity: 'POSITIVE',
    code: a2.ok ? 'UNEXPECTED_PASS' : a2.code,
    passed: !a2.ok && a2.code === 'TYPE_MISMATCH',
    inputHash16: sha16('A2-NAN-OHLC'),
    detail: a2.ok ? 'failed to reject NaN' : a2.detail,
  });

  // Family A3-POS: Boundary RRR = 3.99 rejected cleanly
  const cleanBleed = computeShieldBleedRisk({
    b1_nyNewsOptionVol: false, b2_mitigatedThinLqzOrLvn: false,
    b3_highAtrOrReversalShape: false, b4_dxyShortOfHardWall2to6p: false, b5_lqz2MagneticWithin5to12p: false,
  });
  const a3 = refineSetupMonotonic({
    direction: 'LONG', pip: 0.0001, rawEntry: 1.3100,
    lqz1: { id: 'TIGHT', frontEdge: 1.3100, backEdge: 1.3095, reactionExtreme: 1.3095, defendedEdge: 1.3100 },
    bleed: cleanBleed, tp: 1.31319,
  });
  rows.push({
    ts, family: 'A', scenarioId: 'A3-POS-RRR-399', polarity: 'POSITIVE',
    code: a3.rejectCode ?? 'UNEXPECTED_PASS',
    passed: !a3.ok && a3.rejectCode === 'RRR_BELOW_4',
    inputHash16: sha16('A3-RRR-399'),
    detail: `rrr=${a3.rrr} rejectCode=${a3.rejectCode}`,
  });

  // Family A4-NEG: Clean London LQZ #1 bounce (B=0, RRR >= 5.0 -> GOD_TIER VALID)
  const a4 = refineSetupMonotonic({
    direction: 'LONG', pip: 0.0001, rawEntry: 1.310075,
    lqz1: { id: 'CLEAN', frontEdge: 1.3100, backEdge: 1.3094, reactionExtreme: 1.3094, defendedEdge: 1.3096 },
    bleed: cleanBleed, tp: 1.3154,
  });
  const a4Verdict = toSetupVerdict({ quality: 'GOD_TIER', rrr: a4.rrr, slPips: a4.slPips, tier: a4.tier, consensusStatus: 'PASS' });
  rows.push({
    ts, family: 'A', scenarioId: 'A4-NEG-CLEAN-LONDON-GOD-TIER', polarity: 'NEGATIVE',
    code: a4Verdict.status,
    passed: a4.ok && a4Verdict.status === 'VALID',
    inputHash16: sha16('A4-CLEAN-LONDON'),
    detail: `rrr=${a4.rrr} slPips=${a4.slPips} verdict=${a4Verdict.status}`,
  });

  // Family B3-POS: Missing TVC:GB02Y yield feed returns UNVERIFIABLE (zero fabrication)
  const b3 = computeYieldDifferentials({
    'TVC:US02Y': { exchange: 'TVC', symbol: 'US02Y', interval: '1D', bars: [], lastClose: 4.65, lastTimeMs: 1000 },
    'TVC:DE02Y': { exchange: 'TVC', symbol: 'DE02Y', interval: '1D', bars: [], lastClose: 3.09, lastTimeMs: 1000 },
  });
  rows.push({
    ts, family: 'B', scenarioId: 'B3-POS-MISSING-GB02Y', polarity: 'POSITIVE',
    code: b3.status === 'UNVERIFIABLE' ? b3.code : 'UNEXPECTED_LIVE',
    passed: b3.status === 'UNVERIFIABLE',
    inputHash16: sha16('B3-MISSING-GB02Y'),
    detail: b3.status === 'UNVERIFIABLE' ? b3.detail : 'unexpected live',
  });

  // Family B4-NEG: Strict 6-check consensus passes when all 6 align + E4 hard locked
  const b4 = evaluateSixCheckConsensus({
    c1_dxyBiasLock: () => 'PASS', c2_htfSdAlignment: () => 'PASS', c3_unifiedLmvConfirm: () => 'PASS',
    c4_e2TrajectoryLeg: () => 'PASS', c5_sessionClockValid: () => 'PASS', c6_4hExemptionFreshness: () => 'PASS',
  });
  const e4Lock = assertE4Unlocked('SPIDERWEB');
  rows.push({
    ts, family: 'B', scenarioId: 'B4-NEG-CONSENSUS-AND-E4-LOCK', polarity: 'NEGATIVE',
    code: `${b4.status}|${e4Lock.code}`,
    passed: b4.status === 'PASS' && b4.evaluatedCount === 6 && e4Lock.code === 'E4_LOCKED_PENDING_E3_MASTERY',
    inputHash16: sha16('B4-CONSENSUS-E4LOCK'),
    detail: `evaluated=${b4.evaluatedCount}/6 e4=${e4Lock.code}`,
  });

  // Family C1-POS: Deliberate dashed-line injection caught by ST-07 linter
  const c1 = lintPineLineGrammar('line.new(0,1,1,1, style = line.style_dashed)');
  rows.push({
    ts, family: 'C', scenarioId: 'C1-POS-DASHED-INJECTION', polarity: 'POSITIVE',
    code: c1.ok ? 'UNEXPECTED_PASS' : 'PINE_DASHED_LINE_FORBIDDEN',
    passed: !c1.ok && c1.dashedCount === 1,
    inputHash16: sha16('C1-DASHED'),
    detail: c1.violations.join('; '),
  });

  // Family D: Verify Hydrogen-High pre-commit receipts exist in .git/plutus-review-receipts/ledger.jsonl
  const ledgerPath = join(ROOT, '.git/plutus-review-receipts/ledger.jsonl');
  const receiptCount = existsSync(ledgerPath)
    ? readFileSync(ledgerPath, 'utf8').trim().split('\n').filter(Boolean).length
    : 0;
  rows.push({
    ts, family: 'D', scenarioId: 'D5-NEG-HYDROGEN-RECEIPTS-PRESENT', polarity: 'NEGATIVE',
    code: receiptCount > 0 ? 'HYDROGEN_RECEIPTS_OK' : 'HYDROGEN_RECEIPTS_ABSENT',
    passed: receiptCount > 0,
    inputHash16: sha16(`D5-RECEIPTS-${receiptCount}`),
    detail: `pre-commit ledger entries=${receiptCount}`,
  });

  return rows;
}

async function checkPineboxHealth(): Promise<{ stationUp: boolean; railUp: boolean; engine: string }> {
  try {
    const [st, rl] = await Promise.all([
      fetch('http://127.0.0.1:9741/health', { signal: AbortSignal.timeout(15_000) }),
      fetch('http://127.0.0.1:9754/health', { signal: AbortSignal.timeout(15_000) }),
    ]);
    const stJson = st.ok ? (await st.json() as { data?: { engine?: { name?: string; version?: string } } }) : null;
    return {
      stationUp: st.ok,
      railUp: rl.ok,
      engine: stJson?.data?.engine ? `${stJson.data.engine.name} ${stJson.data.engine.version}` : 'unknown',
    };
  } catch {
    return { stationUp: false, railUp: false, engine: 'offline' };
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const strict = args.has('--strict');

  // 1. Immutable lock SHA verification
  const v1Sha = sha256File(V1_LOCK_PATH);
  const v10Sha = sha256File(V10_DOC_PATH);
  const locksOk = v1Sha === V1_LOCK_SHA && v10Sha === V10_DOC_SHA;
  if (!locksOk) {
    throw new Error(`IMMUTABLE_LOCK_DRIFT: v1=${v1Sha} (expected ${V1_LOCK_SHA}), v1.0=${v10Sha} (expected ${V10_DOC_SHA})`);
  }

  // 2. Unit & integration contract suite (ST-01..ST-07)
  const unitRun = spawnSync('bun', ['test', 'm1/scripts/tests/'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 90_000,
  });
  const unitOk = unitRun.status === 0;

  // 3. Organ regression checks
  const organScripts = ['checkAssembly.ts', 'checkObcv.ts', 'checkLmv.ts', 'checkPressure.ts', 'checkCandlePressure.ts'];
  const organResults = organScripts.map(s => {
    const r = spawnSync('bun', [`m1/scripts/${s}`], { cwd: ROOT, encoding: 'utf8', timeout: 15_000 });
    return { script: s, ok: r.status === 0 };
  });
  const organsOk = organResults.every(o => o.ok);

  // 4. Multi-week benchmark grading & real Pine v6 composition (strict ±2h honest grader)
  const benchmark = await runBenchmarkGrading();
  const benchmarkOk =
    benchmark.unclassifiedCount === 0 &&
    benchmark.directionAccuracyPct >= 75.0 &&
    benchmark.medianTimeAlignedMaePips !== null &&
    benchmark.medianTimeAlignedMaePips <= 22.0 &&
    benchmark.medianHourlyPearsonR !== null &&
    benchmark.medianHourlyPearsonR >= 0.45 &&
    benchmark.allSetupsCompliant &&
    benchmark.pineLint.ok &&
    benchmark.pineLint.hasBlacksmithOrange;

  // 5. 5/5 Mutation-kill verification
  const mutants = runMutantKills();
  const mutantsOk = mutants.killed === mutants.total;

  // 6. Family A-D throw-ledger
  const ledgerRows = runAdversarialPressureLedger();
  for (const m of mutants.results) {
    ledgerRows.push({
      ts: new Date().toISOString(),
      family: 'MUTANT',
      scenarioId: m.id,
      polarity: 'POSITIVE',
      code: m.killed ? 'MUTANT_KILLED' : 'MUTANT_SURVIVED',
      passed: m.killed,
      inputHash16: sha16(m.id),
      detail: `exitCode=${m.exitCode}`,
    });
  }
  mkdirSync(join(ROOT, 'targets'), { recursive: true });
  const ledgerPath = join(ROOT, 'targets/deep-ct-throw-ledger.jsonl');
  for (const r of ledgerRows) appendFileSync(ledgerPath, JSON.stringify(r) + '\n', 'utf8');
  const ledgerOk = ledgerRows.every(r => r.passed);

  // 7. Live Pinebox station & rail health (ST-08)
  const pinebox = await checkPineboxHealth();
  const pineboxOk = pinebox.stationUp && pinebox.railUp;

  // 8. Check rendered visual PNG proofs if present
  const visualDir = join(ROOT, 'visual');
  const visualFiles = ['pinebox-v5.3-EURUSD.png', 'pinebox-v5.3-GBPUSD.png', 'pinebox-v5.3-DXY.png'].map(name => {
    const p = join(visualDir, name);
    return {
      file: `visual/${name}`,
      present: existsSync(p),
      sha16: existsSync(p) ? sha256File(`visual/${name}`).slice(0, 16) : null,
    };
  });

  const allPassed = locksOk && unitOk && organsOk && benchmarkOk && mutantsOk && ledgerOk && pineboxOk;
  const report = {
    generatedAt: new Date().toISOString(),
    strict,
    allPassed,
    immutableLocks: { ok: locksOk, v1Sha, v10Sha },
    unitTests: { ok: unitOk, exitCode: unitRun.status },
    organChecks: { ok: organsOk, results: organResults },
    benchmark: {
      ok: benchmarkOk,
      totalAssetWeeks: benchmark.totalAssetWeeks,
      unclassifiedCount: benchmark.unclassifiedCount,
      directionHits: benchmark.directionHits,
      directionAccuracyPct: benchmark.directionAccuracyPct,
      medianTimeAlignedMaePips: benchmark.medianTimeAlignedMaePips,
      medianHourlyPearsonR: benchmark.medianHourlyPearsonR,
      totalE3Setups: benchmark.totalE3Setups,
      allSetupsCompliant: benchmark.allSetupsCompliant,
      pinePath: benchmark.pinePath,
      pineSha256: benchmark.pineSha256,
      pineStats: benchmark.pineStats,
      pineLint: benchmark.pineLint,
    },
    mutationKills: mutants,
    adversarialLedger: { ok: ledgerOk, rowsWritten: ledgerRows.length, path: 'targets/deep-ct-throw-ledger.jsonl' },
    pineboxHealth: pinebox,
    visualReceipts: visualFiles,
  };

  writeFileSync(join(ROOT, 'targets/script-suite-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(report, null, 2));
  if (strict && !allPassed) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
