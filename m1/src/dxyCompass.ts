// dxyCompass.ts - Coordinate-Free DXY Compass Artifact Builder (Wave W2 / MPSE Seam 2 / D9).
// Aligned verbatim to DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md §4 (lines 143-159).
// Emits dxy-compass.json carrying ONLY macro bias, inverted pair polarity, E2 day shapes,
// regime state, energy_recovery_lock, RELATIVE DXY Hard Wall distances (in pips, NEVER raw DXY prices),
// and UTC session sweep clocks. Mechanically refuses NaN/invalid spot_at_cutoff and any coordinate leak.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Card } from './card';
import type { E2Plan } from './e2/index';
import { deriveCompassWeeklyBias } from './e2/compass';
import type { FeedOutcome } from './sources/freeGuard';
import type { YieldDifferentialSnapshot } from './sources/tvDatafeed';
import type { H10FeedResult } from './sources/h10';
import type { CotPositionRow } from './sources/cot';

export const DXY_COMPASS_SCHEMA = 'pv-dxy-compass/1';

export type MacroBiasDir = 'up' | 'down' | 'range';
export type PairMacroDirection = 'LONG' | 'SHORT' | 'RANGE';

export interface RelativeDxyWall {
  id: string;
  role: 'resistance' | 'support' | 'equilibrium';
  degree: string;
  zfp: number;
  direction_from_spot: 'ABOVE' | 'BELOW' | 'INSIDE';
  distance_pips: number;
}

export interface CompassDayShape {
  day: string;
  shape: string | null;
  dir: MacroBiasDir;
  clock_anchors_utc: string[];
}

export interface SweepClockWindow {
  day: string;
  session: string;
  clock_type: 'SCHEDULED_5M' | 'UNSCHEDULED_30M';
  utc_window: string;
  catalyst: string;
}

export interface DxyCompass {
  schema: typeof DXY_COMPASS_SCHEMA;
  week_monday: string;
  cutoff_utc: string;
  dxy_e1_sha: string;
  dxy_e2_sha: string;
  generated_at_ms: number;
  macro_bias: MacroBiasDir;
  regime_state: string;
  energy_recovery_lock: boolean;
  day_shapes: CompassDayShape[];
  pair_polarity: {
    EURUSD: -1;
    GBPUSD: -1;
  };
  pair_bias: {
    EURUSD: PairMacroDirection;
    GBPUSD: PairMacroDirection;
  };
  active_e2_shape: {
    current_shape: string;
    base: string | null;
    direction: MacroBiasDir;
    chain: string[];
    confidence: number;
  };
  /** Relative distances in pips to DXY Hard Walls (strictly coordinate-free: zero raw DXY price levels). */
  hard_walls: RelativeDxyWall[];
  /** Nearest DXY Hard Wall distance in pips in the direction of macro_bias (drives E3 shieldBleedRisk b4). */
  nearest_macro_wall_distance_pips: number | null;
  sweep_clocks: SweepClockWindow[];
  free_feeds: {
    cost_usd: 0;
    yield_diffs_bps: { us_minus_de: number; us_minus_gb: number } | null;
    h10_date: string | null;
    cot_status: 'LIVE' | 'UNVERIFIABLE';
    missing_tokens: string[];
  };
}

const SESSION_UTC_MAP: Record<string, { window: string; anchors: string[] }> = {
  'London Open': { window: '07:00-09:30 UTC', anchors: ['07:00Z', '08:00Z'] },
  'London Mid': { window: '09:30-12:00 UTC', anchors: ['09:30Z', '11:00Z'] },
  'NY Overlap': { window: '12:00-15:00 UTC', anchors: ['12:30Z', '14:00Z'] },
  'NY Open': { window: '13:00-15:00 UTC', anchors: ['13:30Z', '14:00Z'] },
  'NY Mid': { window: '15:00-17:30 UTC', anchors: ['15:00Z', '16:30Z'] },
  'NY Close': { window: '17:30-21:00 UTC', anchors: ['18:00Z', '20:00Z'] },
};

const FORBIDDEN_COORDINATE_KEYS = new Set([
  'spot',
  'spot_at_cutoff',
  'price',
  'lo',
  'hi',
  'top',
  'bottom',
  'entry',
  'sl',
  'tp',
  'frontEdge',
  'backEdge',
  'reactionExtreme',
  'defendedEdge',
  'dxyPrice',
  'dxySpot',
]);

/**
 * Recursive mechanical check guaranteeing dxy-compass.json is 100% coordinate-free.
 * Throws COMPASS_COORDINATE_LEAK if any raw DXY price coordinate key is present.
 */
export function assertCoordinateFreeCompass(obj: unknown, path = 'root'): void {
  if (obj === null || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => assertCoordinateFreeCompass(item, `${path}[${idx}]`));
    return;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (FORBIDDEN_COORDINATE_KEYS.has(k)) {
      throw new Error(`COMPASS_COORDINATE_LEAK: forbidden raw price coordinate key "${k}" at ${path}.${k}`);
    }
    assertCoordinateFreeCompass(v, `${path}.${k}`);
  }
}

function invertDxyDirToPair(bias: MacroBiasDir): PairMacroDirection {
  if (bias === 'up') return 'SHORT';
  if (bias === 'down') return 'LONG';
  return 'RANGE';
}

export interface BuildDxyCompassInput {
  dxyCard: Card;
  dxyE2: E2Plan;
  dxyE1Sha?: string;
  dxyE2Sha?: string;
  yieldDiffs?: FeedOutcome<YieldDifferentialSnapshot>;
  h10?: FeedOutcome<H10FeedResult>;
  cot?: FeedOutcome<CotPositionRow[]>;
  nowMs?: number;
}

/**
 * Build the coordinate-free DXY Compass (§4 contract) from DXY's E1 card, E2 shape plan, and $0 free macro feeds.
 */
export function buildDxyCompass(inp: BuildDxyCompassInput): DxyCompass {
  const { dxyCard, dxyE2 } = inp;
  if (dxyCard.asset !== 'DXY') {
    throw new Error(`DXY_COMPASS_ASSET_MISMATCH: expected DXY card, got "${dxyCard.asset}"`);
  }
  const pip = dxyCard.pip;
  if (!Number.isFinite(pip) || pip <= 0) {
    throw new Error(`DXY_COMPASS_INVALID_PIP: non-positive pip ${pip}`);
  }
  const spot = dxyCard.spot_at_cutoff;
  if (!Number.isFinite(spot) || spot <= 0) {
    throw new Error(`DXY_COMPASS_INVALID_SPOT: non-finite or non-positive spot_at_cutoff (${String(spot)})`);
  }

  // Derive macro_bias ('up' | 'down' | 'range') from DXY's projected E2 day map & chain
  // (never trapped on 'range' when SS breaks out into BS/PBS), falling back to P9 regime direction.
  const fallbackRegime: MacroBiasDir =
    dxyCard.regime.direction === 'up' || dxyCard.regime.direction === 'down'
      ? dxyCard.regime.direction
      : 'range';
  const macroBias: MacroBiasDir = deriveCompassWeeklyBias(
    dxyE2.days,
    dxyE2.primary,
    dxyE2.current.direction,
    fallbackRegime,
  );

  const pairDir = invertDxyDirToPair(macroBias);

  // Extract relative distances (pips ONLY) to DXY Hard Walls (EXTREME/HEAVY or ZFP < 25)
  const hardWalls: RelativeDxyWall[] = [];
  for (const z of dxyCard.zones) {
    if (z.score < 6) continue;
    if (!(z.zfp < 25 || z.degree === 'EXTREME' || z.degree === 'HEAVY')) continue;
    if (!Number.isFinite(z.lo) || !Number.isFinite(z.hi) || z.hi < z.lo) {
      throw new Error(`DXY_COMPASS_INVALID_ZONE: zone ${z.id} has invalid bounds [${String(z.lo)}, ${String(z.hi)}]`);
    }
    let directionFromSpot: RelativeDxyWall['direction_from_spot'];
    let distPrice: number;
    if (z.lo > spot) {
      directionFromSpot = 'ABOVE';
      distPrice = z.lo - spot;
    } else if (z.hi < spot) {
      directionFromSpot = 'BELOW';
      distPrice = spot - z.hi;
    } else {
      directionFromSpot = 'INSIDE';
      distPrice = 0;
    }
    hardWalls.push({
      id: z.id,
      role: z.role,
      degree: z.degree,
      zfp: Math.round(z.zfp * 10) / 10,
      direction_from_spot: directionFromSpot,
      distance_pips: Math.round((distPrice / pip) * 10) / 10,
    });
  }
  hardWalls.sort((a, b) => a.distance_pips - b.distance_pips);
  const topWalls = hardWalls.slice(0, 12);

  // Nearest wall in macro direction (drives E3 shieldBleedRisk b4: 2-6p short of DXY Hard Wall)
  const desiredSide = macroBias === 'up' ? 'ABOVE' : macroBias === 'down' ? 'BELOW' : null;
  const nearestMacroWall = desiredSide
    ? topWalls.find(w => w.direction_from_spot === desiredSide) ?? null
    : topWalls[0] ?? null;

  // Map every day shape + accurate UTC session clock window (including London Mid 09:30-12:00 UTC)
  const dayShapes: CompassDayShape[] = dxyE2.days.map(d => {
    const sess = d.session ?? 'London Open';
    const meta = SESSION_UTC_MAP[sess] ?? SESSION_UTC_MAP['London Open']!;
    return {
      day: d.day,
      shape: d.shape,
      dir: d.direction,
      clock_anchors_utc: [...meta.anchors],
    };
  });

  const sweepClocks: SweepClockWindow[] = dxyE2.days.map(d => {
    const sess = d.session ?? 'London Open';
    const meta = SESSION_UTC_MAP[sess] ?? SESSION_UTC_MAP['London Open']!;
    return {
      day: d.day,
      session: sess,
      clock_type: 'UNSCHEDULED_30M',
      utc_window: meta.window,
      catalyst: d.shape ? `E2 ${d.shape} (${d.direction})` : 'NO_SHAPE_DAY',
    };
  });
  sweepClocks.push({
    day: 'Daily Mon-Fri',
    session: 'NY Option Cut',
    clock_type: 'SCHEDULED_5M',
    utc_window: '14:00 UTC (+/-5m)',
    catalyst: 'FX Option Expiry Cut ($850M+ strikes)',
  });

  const missingTokens: string[] = [];
  if (inp.yieldDiffs && inp.yieldDiffs.status === 'UNVERIFIABLE') missingTokens.push(`P11_YIELDS:${inp.yieldDiffs.code}`);
  if (inp.h10 && inp.h10.status === 'UNVERIFIABLE') missingTokens.push(`H10:${inp.h10.code}`);
  if (inp.cot && inp.cot.status === 'UNVERIFIABLE') missingTokens.push(`P12_COT:${inp.cot.code}`);

  const normalizeSha = (s?: string) => (!s ? 'sha256:unsealed' : s.startsWith('sha256:') ? s : `sha256:${s}`);
  const recoveryShapes = new Set(['R', 'RS', 'RWL', 'PRWL']);
  const energyRecoveryLock =
    recoveryShapes.has(dxyE2.current.shape) ||
    String(dxyCard.regime.state ?? '').toUpperCase().includes('EXHAUST');

  const compass: DxyCompass = {
    schema: DXY_COMPASS_SCHEMA,
    week_monday: dxyCard.week_monday,
    cutoff_utc: dxyCard.window.cutoff,
    dxy_e1_sha: normalizeSha(inp.dxyE1Sha),
    dxy_e2_sha: normalizeSha(inp.dxyE2Sha ?? dxyCard.e2_sha256),
    generated_at_ms: inp.nowMs ?? Date.now(),
    macro_bias: macroBias,
    regime_state: String(dxyCard.regime.state ?? 'UNKNOWN'),
    energy_recovery_lock: energyRecoveryLock,
    day_shapes: dayShapes,
    pair_polarity: {
      EURUSD: -1,
      GBPUSD: -1,
    },
    pair_bias: {
      EURUSD: pairDir,
      GBPUSD: pairDir,
    },
    active_e2_shape: {
      current_shape: dxyE2.current.shape,
      base: dxyE2.current.base,
      direction: dxyE2.current.direction,
      chain: [...dxyE2.primary.shapes],
      confidence: dxyE2.current.value,
    },
    hard_walls: topWalls,
    nearest_macro_wall_distance_pips: nearestMacroWall ? nearestMacroWall.distance_pips : null,
    sweep_clocks: sweepClocks,
    free_feeds: {
      cost_usd: 0,
      yield_diffs_bps:
        inp.yieldDiffs?.status === 'LIVE'
          ? { us_minus_de: inp.yieldDiffs.data.usMinusDeBps, us_minus_gb: inp.yieldDiffs.data.usMinusGbBps }
          : null,
      h10_date: inp.h10?.status === 'LIVE' ? inp.h10.data.latest.date : null,
      cot_status: inp.cot?.status === 'LIVE' ? 'LIVE' : 'UNVERIFIABLE',
      missing_tokens: missingTokens,
    },
  };

  assertCoordinateFreeCompass(compass);
  return compass;
}

export function writeDxyCompass(outPath: string, compass: DxyCompass): string {
  assertCoordinateFreeCompass(compass);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(compass, null, 2) + '\n', 'utf8');
  return outPath;
}
