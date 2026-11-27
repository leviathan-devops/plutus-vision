// compass.ts - Wave W1 Canonical DXY -> [EURUSD || GBPUSD] Inverse Cascade Engine
// Implements PLUTUS_V4.5.2_E2_CASCADE_SPEC.md §3 + pair-translation-law.md:
//   "DXY gives direction and each pair gives its own prices."
//   Zero arithmetic price conversion from DXY; strictly coordinate-free macro bias & shape sequence.
import type { CardZone } from '../card';
import type { DxyCompass, MacroBiasDir } from '../dxyCompass';
import type { Direction, Shape } from './classify';
import { DAYS, nearestAbove, nearestBelow, type ChainContext, type ShapeChain, type ShapeDayZone } from './chain';

const VALID_SHAPES = new Set<string>(['SS', 'BS', 'PBS', 'R', 'RS', 'WL', 'PWL', 'RWL', 'PRWL', 'WLS']);

const SESSION_OF: Record<string, ShapeDayZone['session']> = {
  SS: 'London Open',
  WLS: 'London Open',
  BS: 'NY Overlap',
  PBS: 'NY Overlap',
  R: 'NY Mid',
  RS: 'NY Mid',
  WL: 'NY Mid',
  PWL: 'NY Mid',
  RWL: 'NY Mid',
  PRWL: 'NY Mid',
};

export function invertDirection(d: Direction): Direction {
  if (d === 'up') return 'down';
  if (d === 'down') return 'up';
  return 'range';
}

/**
 * Derive DXY's true weekly directional compass from its projected E2 day map & primary chain
 * (never trapped on 'range' when start.shape === 'SS' transitions into 'BS'/'PBS' breakout).
 */
export function deriveCompassWeeklyBias(
  days: readonly ShapeDayZone[],
  primary: ShapeChain,
  currentDir: Direction,
  fallbackRegimeDir: Direction,
): MacroBiasDir {
  let upScore = 0;
  let downScore = 0;
  let rangeDays = 0;

  for (let i = 0; i < days.length; i++) {
    const d = days[i]!;
    if (!d.shape) continue;
    if (d.direction === 'range') {
      rangeDays++;
      continue;
    }
    // Expansion / reversal shapes (BS, PBS, WL, RWL) carry stronger weekly net-displacement weight than R/SS
    const shapeWeight =
      d.shape === 'BS' || d.shape === 'PBS'
        ? 1.6
        : d.shape === 'WL' || d.shape === 'PWL' || d.shape === 'RWL' || d.shape === 'PRWL'
          ? 1.25
          : 0.9;
    // Mid-week Tue-Thu legs drive the primary weekly net move
    const dayWeight = i >= 1 && i <= 3 ? 1.2 : 1.0;
    const w = Math.max(0.35, d.confidence) * shapeWeight * dayWeight;
    if (d.direction === 'up') upScore += w;
    else if (d.direction === 'down') downScore += w;
  }

  // Honest consolidation guard: if >= 3 of 5 trading days are SS/range AND the week does NOT open
  // with an unblocked violent reversal (RWL/PRWL with open air in its direction, e.g. 2026-06-22),
  // treat the week as a two-sided consolidation range (e.g. 2026-07-06, 2026-04-20).
  const opensWithReversal =
    days[0]?.shape === 'RWL' || days[0]?.shape === 'PRWL';
  const rwlOpenAir =
    opensWithReversal &&
    days[0]!.direction !== 'range' &&
    ((days[0]!.direction === 'up' && days[0]!.supplyZoneId === null) ||
      (days[0]!.direction === 'down' && days[0]!.demandZoneId === null));
  if (rwlOpenAir) return days[0]!.direction;

  if (rangeDays >= 3 && Math.max(upScore, downScore) < 2.2) return 'range';

  if (upScore > downScore + 0.15) return 'up';
  if (downScore > upScore + 0.15) return 'down';

  if (rangeDays >= 3) return 'range';
  for (const link of primary.links) {
    if (link.direction === 'up' || link.direction === 'down') return link.direction;
  }
  if (currentDir === 'up' || currentDir === 'down') return currentDir;
  if (fallbackRegimeDir === 'up' || fallbackRegimeDir === 'down') return fallbackRegimeDir;
  return 'range';
}

export interface PairCascadeResult {
  days: ShapeDayZone[];
  macroBias: Direction;
  cascadedFromDxy: boolean;
  audit: string[];
}

/**
 * Cascade DXY's coordinate-free E2 shape plan inversely onto EURUSD or GBPUSD while binding
 * every single day's keyZoneId, supplyZoneId, and demandZoneId strictly to the PAIR's own E1 zones.
 */
export function cascadeDxyPlanToPair(inp: {
  dxyCompass: Readonly<DxyCompass>;
  pairAsset: 'EURUSD' | 'GBPUSD';
  pairZones: readonly CardZone[];
  pairSpot: number;
  pairNow: number;
  piercedAt: ReadonlyMap<string, number | null>;
  localDays: readonly ShapeDayZone[];
}): PairCascadeResult {
  const { dxyCompass, pairAsset, pairZones, pairSpot, pairNow, piercedAt, localDays } = inp;
  const validZones = pairZones.filter(z => z.score >= 6 && z.hi > z.lo && Number.isFinite(z.lo) && Number.isFinite(z.hi));
  const audit: string[] = [];

  const compassPairDir: Direction =
    dxyCompass.pair_bias[pairAsset] === 'LONG'
      ? 'up'
      : dxyCompass.pair_bias[pairAsset] === 'SHORT'
        ? 'down'
        : invertDirection(dxyCompass.macro_bias);

  const dxyDays = dxyCompass.day_shapes;
  if (!Array.isArray(dxyDays) || dxyDays.length !== DAYS.length) {
    audit.push(`DXY_CASCADE_SKIPPED: dxyCompass.day_shapes length=${dxyDays?.length ?? 0}, keeping local days`);
    return { days: [...localDays], macroBias: compassPairDir, cascadedFromDxy: false, audit };
  }

  let frontier = pairSpot;
  const out: ShapeDayZone[] = [];

  for (let d = 0; d < DAYS.length; d++) {
    const dxyDay = dxyDays[d]!;
    const localDay = localDays[d];
    const shapeRaw = dxyDay.shape && VALID_SHAPES.has(dxyDay.shape) ? dxyDay.shape : (localDay?.shape ?? 'SS');
    const shape = shapeRaw as Shape;

    // Invert DXY day direction strictly: DXY up -> pair down; DXY down -> pair up; range stays range
    // unless DXY has a strong weekly macro_bias and this day is a directional breakout shape.
    let dir: Direction = invertDirection(dxyDay.dir);
    if (dir === 'range' && shape !== 'SS' && shape !== 'WLS' && compassPairDir !== 'range') {
      dir = compassPairDir;
    }

    const ctx: ChainContext = { zones: validZones, spot: frontier, now: pairNow, piercedAt };
    const sup = nearestAbove(ctx, frontier);
    const dem = nearestBelow(ctx, frontier);
    const deep = dem ? nearestBelow(ctx, dem.lo) : null;

    // Select pair's OWN native E1 key zone for this cascaded shape + inverted direction
    let keyZone: CardZone | null = null;
    if (dir === 'up') {
      keyZone = sup ?? dem;
    } else if (dir === 'down') {
      keyZone = dem ?? sup;
    } else {
      // SS / WLS coiling day: anchor to the bounding wall on the side of the upcoming macro bias
      keyZone = compassPairDir === 'up' ? (sup ?? dem) : compassPairDir === 'down' ? (dem ?? sup) : (sup ?? dem);
    }

    // Advance pair's structural frontier cleanly on breakout/reversal legs so subsequent days target deeper E1 walls
    if ((shape === 'BS' || shape === 'PBS') && keyZone) {
      frontier = dir === 'up' ? keyZone.hi : dir === 'down' ? keyZone.lo : frontier;
    } else if ((shape === 'R' || shape === 'RS' || shape === 'RWL' || shape === 'PRWL') && keyZone) {
      frontier = (keyZone.lo + keyZone.hi) / 2;
    }

    const conf =
      localDay && localDay.confidence > 0
        ? Math.max(0.6, Math.min(0.9, (dxyCompass.active_e2_shape.confidence + localDay.confidence) / 2))
        : Math.max(0.6, Math.min(0.85, dxyCompass.active_e2_shape.confidence || 0.7));

    out.push({
      dayIdx: d,
      day: DAYS[d]!,
      shape,
      direction: dir,
      keyZoneId: keyZone ? keyZone.id : null,
      keyZoneType: keyZone ? keyZone.zoneType : null,
      supplyZoneId: sup ? sup.id : null,
      demandZoneId: dem ? dem.id : null,
      deepDemandZoneId: deep ? deep.id : null,
      session: SESSION_OF[shape] ?? 'NY Overlap',
      confidence: Math.round(conf * 100) / 100,
      gap: null,
    });
  }

  audit.push(
    `DXY_INVERSE_CASCADE(${pairAsset}): dxy_macro=${dxyCompass.macro_bias} -> pair_bias=${compassPairDir} | shapes=[${out.map(d => `${d.day.slice(0, 3)}:${d.shape}:${d.direction[0]}@${d.keyZoneId ?? 'open'}`).join(', ')}]`,
  );

  return { days: out, macroBias: compassPairDir, cascadedFromDxy: true, audit };
}
