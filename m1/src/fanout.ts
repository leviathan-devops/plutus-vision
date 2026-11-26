// fanout.ts - Parallel Isolated Fan-Out Orchestrator: DXY -> [EURUSD || GBPUSD] (Wave W2 / ST-04 / D9 / AP-A2).
// Enforces strict DAG ordering (DXY completes & emits coordinate-free dxy-compass.json BEFORE EU/GU start),
// spawns two isolated concurrent workers via Promise.all with deep-frozen compass snapshots (zero shared mutable
// state), and enforces distinct pair geometry profiles (EURUSD overlap 2p vs GBPUSD 67-80% Front Shield 3p).
import { assertCoordinateFreeCompass, writeDxyCompass, type DxyCompass, type PairMacroDirection } from './dxyCompass';

export type TradingPair = 'EURUSD' | 'GBPUSD';

export interface PairProfile {
  readonly pair: TradingPair;
  readonly pip: 0.0001;
  readonly law7BufferPips: 2 | 3;
  readonly entryGeometry: 'SD_ULMV_OVERLAP' | 'FRONT_LIQUIDITY_SHIELD';
  readonly frontShieldRequired: boolean;
  readonly frontShieldPctRange: readonly [number, number] | null;
}

export const PAIR_PROFILES: Readonly<Record<TradingPair, PairProfile>> = Object.freeze({
  EURUSD: Object.freeze({
    pair: 'EURUSD',
    pip: 0.0001,
    law7BufferPips: 2,
    entryGeometry: 'SD_ULMV_OVERLAP',
    frontShieldRequired: false,
    frontShieldPctRange: null,
  }),
  GBPUSD: Object.freeze({
    pair: 'GBPUSD',
    pip: 0.0001,
    law7BufferPips: 3,
    entryGeometry: 'FRONT_LIQUIDITY_SHIELD',
    frontShieldRequired: true,
    frontShieldPctRange: Object.freeze([67, 80] as const),
  }),
});

export interface IsolatedPairContext {
  readonly pair: TradingPair;
  readonly profile: PairProfile;
  readonly macroDirection: PairMacroDirection;
  readonly compass: Readonly<DxyCompass>;
}

export interface PairWorkerOutcome<T> {
  pair: TradingPair;
  profile: PairProfile;
  startedAtMs: number;
  completedAtMs: number;
  result: T;
}

export interface FanOutResult<TDxy, TEu, TGu> {
  dxyStartedAtMs: number;
  dxyCompletedAtMs: number;
  compass: DxyCompass;
  compassPath: string | null;
  dxyOutput: TDxy;
  eurusd: PairWorkerOutcome<TEu>;
  gbpusd: PairWorkerOutcome<TGu>;
  invariants: {
    dxyPrecededBothPairs: boolean;
    coordinateFreeVerified: boolean;
    isolatedSnapshots: true;
  };
}

function deepFreeze<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  Object.freeze(obj);
  for (const v of Object.values(obj as Record<string, unknown>)) {
    if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) {
      deepFreeze(v);
    }
  }
  return obj;
}

/**
 * Execute Stage 1 (DXY Compass) strictly BEFORE Stage 2 (isolated parallel EURUSD || GBPUSD fan-out).
 * Each pair worker receives its own deep-cloned, deep-frozen copy of `dxy-compass.json` so zero mutable
 * state can ever leak between EURUSD and GBPUSD.
 */
export async function executeDxyParallelFanOut<TDxy, TEu, TGu>(params: {
  runDxy: () => Promise<{ compass: DxyCompass; output: TDxy }>;
  runEurUsd: (ctx: IsolatedPairContext) => Promise<TEu>;
  runGbpUsd: (ctx: IsolatedPairContext) => Promise<TGu>;
  compassOutPath?: string;
}): Promise<FanOutResult<TDxy, TEu, TGu>> {
  const dxyStartedAtMs = Date.now();
  const { compass, output: dxyOutput } = await params.runDxy();
  assertCoordinateFreeCompass(compass);
  const compassPath = params.compassOutPath ? writeDxyCompass(params.compassOutPath, compass) : null;
  const dxyCompletedAtMs = Date.now();

  const euCompass = deepFreeze(structuredClone(compass));
  const guCompass = deepFreeze(structuredClone(compass));

  const euCtx: IsolatedPairContext = Object.freeze({
    pair: 'EURUSD',
    profile: PAIR_PROFILES.EURUSD,
    macroDirection: euCompass.pair_bias.EURUSD,
    compass: euCompass,
  });
  const guCtx: IsolatedPairContext = Object.freeze({
    pair: 'GBPUSD',
    profile: PAIR_PROFILES.GBPUSD,
    macroDirection: guCompass.pair_bias.GBPUSD,
    compass: guCompass,
  });

  // Launch EURUSD and GBPUSD strictly in parallel (never sequential DXY -> EU -> GU!)
  const [eurusd, gbpusd] = await Promise.all([
    (async (): Promise<PairWorkerOutcome<TEu>> => {
      const startedAtMs = Date.now();
      const result = await params.runEurUsd(euCtx);
      const completedAtMs = Date.now();
      return { pair: 'EURUSD', profile: PAIR_PROFILES.EURUSD, startedAtMs, completedAtMs, result };
    })(),
    (async (): Promise<PairWorkerOutcome<TGu>> => {
      const startedAtMs = Date.now();
      const result = await params.runGbpUsd(guCtx);
      const completedAtMs = Date.now();
      return { pair: 'GBPUSD', profile: PAIR_PROFILES.GBPUSD, startedAtMs, completedAtMs, result };
    })(),
  ]);

  const dxyPrecededBothPairs =
    dxyCompletedAtMs <= eurusd.startedAtMs && dxyCompletedAtMs <= gbpusd.startedAtMs;

  if (!dxyPrecededBothPairs) {
    throw new Error(
      `FANOUT_DAG_ORDER_VIOLATION: DXY completed at ${dxyCompletedAtMs} after pair start (EU=${eurusd.startedAtMs}, GU=${gbpusd.startedAtMs})`,
    );
  }

  return {
    dxyStartedAtMs,
    dxyCompletedAtMs,
    compass,
    compassPath,
    dxyOutput,
    eurusd,
    gbpusd,
    invariants: {
      dxyPrecededBothPairs,
      coordinateFreeVerified: true,
      isolatedSnapshots: true,
    },
  };
}
