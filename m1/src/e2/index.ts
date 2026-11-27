// index.ts - Engine 2 over one E1 card: the current shape (classify.ts), the chain, its alternative and the day map
// (chain.ts), and the pair translation of the day map (5.3.3 6.6 :1913-1917 and Part IX 9.10: the same shapes, the
// direction inverted). Primary timeframe 1H, structural validation 4H (:1736): the plan states both.
// runE2 always returns a plan: whatever Engine 2 could not derive is a typed gap in it (chain.ts), never a fabricated
// link, day or alternative. planOrRefuse is the strict entry: a week whose current shape is UNCLASSIFIED refuses by name.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { Bar } from '../bars';
import { loadBars } from '../bars';
import { fsSource } from '../fs-source';
import { E1Refusal } from '../refusals';
import { readCard, type CardZone } from '../card';
import { classify, LOOKBACK_SESSIONS, SESSION_BARS, type Classification } from './classify';
import { alternativeOf, dayMap, extend, DAYS, type ShapeChain, type ShapeDayZone, type Gap } from './chain';
import { isRecord } from '../guard';
import { touchesOf, zoneTouches } from './events';
import type { ZoneSide } from '../organs/candlePressure';
import { buildRollingE2Trajectory, type RollingE2Trajectory } from './rollingWindow';
import type { DxyCompass } from '../dxyCompass';
import { cascadeDxyPlanToPair, deriveCompassWeeklyBias } from './compass';

export const E2_SCHEMA = 'pv-e2-card/1';
export type Alternative = { decisionZoneId: string | null; decisionZfp: number | null; threshold: string; chain: ShapeChain; audit: string } | { unavailable: Gap };
export interface E2Plan {
  schema: typeof E2_SCHEMA;
  statement: 'Primary Timeframe: 1H | Structural Validation: 4H';
  current: Classification;
  primary: ShapeChain;
  alternative: Alternative | null;
  days: ShapeDayZone[];
  pairs: Record<'EURUSD' | 'GBPUSD', ShapeDayZone[]>;
  /** Wave W3 3-week rolling context trajectory (W-2 realized, W-1 realized -> W0 projected, #E85D04 2px solid). */
  rolling_trajectory?: RollingE2Trajectory;
}
const invert = (d: ShapeDayZone['direction']): ShapeDayZone['direction'] => d === 'up' ? 'down' : d === 'down' ? 'up' : 'range';
/** Read an E2 card. A file that is not a sealed E2 plan of this schema is refused by name, never read loosely. */
export function readE2Card(text: string, what: string): { sha256: string; plan: E2Plan } {
  const v: unknown = JSON.parse(text);
  if (!isRecord(v) || !isRecord(v.plan) || v.plan.schema !== E2_SCHEMA || !Array.isArray(v.plan.days) || v.plan.days.length !== DAYS.length || !isRecord(v.plan.current) || !isRecord(v.plan.primary))
    throw new Error(`E2_PLAN_UNAVAILABLE: ${what} is not a sealed ${E2_SCHEMA} plan with ${DAYS.length} days - regenerate both cards with bun m1/src/run.ts <asset> <monday>`);
  return v as unknown as { sha256: string; plan: E2Plan };
}
/** the side a zone's own cascade rule reads: a support zone's floor, anything else its ceiling */
const sideOf = (role: string): ZoneSide => role === 'support' ? 'demand' : 'supply';

/** Derive UTC Monday YYYY-MM-DD from a cutoff timestamp when not explicitly supplied. */
function mondayFromCutoff(cutoff: number): string {
  const d = new Date(cutoff);
  const utcDay = d.getUTCDay();
  const delta = (utcDay + 6) % 7;
  const mon = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - delta);
  return new Date(mon).toISOString().slice(0, 10);
}

/** The plan for (zones, pre-cutoff bars). The zones are Engine 1's output for the week - which set of them is the
 *  caller's decision (the synthesis view by default); every bar at or after the cutoff is refused by the organ. */
export function runE2(
  zones: readonly CardZone[],
  h1: readonly Bar[],
  h4: readonly Bar[],
  unit: number,
  cutoff: number,
  spot: number,
  opts: {
    asset?: 'DXY' | 'EURUSD' | 'GBPUSD' | string;
    weekMonday?: string;
    pip?: number;
    macroBiasDirection?: 'up' | 'down' | 'range';
    dxyCompass?: Readonly<DxyCompass>;
  } = {},
): E2Plan {
  const validZones = zones.filter(z => z.score >= 6 && z.hi > z.lo && Number.isFinite(z.lo) && Number.isFinite(z.hi));
  const current = classify(validZones, h1, h4, unit, cutoff);
  const win = h1.filter(b => b.time < cutoff).slice(-LOOKBACK_SESSIONS * SESSION_BARS);
  const T = zoneTouches(validZones, win, unit, cutoff, win[0]?.time ?? cutoff);
  const piercedAt = new Map<string, number | null>();
  for (const z of validZones) piercedAt.set(z.id, touchesOf(T, z.id, sideOf(z.role))?.piercedAt ?? null);
  const ctx = { zones: validZones, spot, now: cutoff, piercedAt };
  const primary = extend(current, ctx);
  const alternative = alternativeOf(current, primary, ctx);
  const localDays = dayMap(current, primary, ctx);

  // Canonical DXY -> [EURUSD || GBPUSD] Inverse Cascade (PLUTUS_V4.5.2_E2_CASCADE_SPEC §3 + pair-translation-law):
  // DXY gives shape + inverted direction; each pair binds strictly to its OWN native E1 zone prices.
  let days = localDays;
  let effectiveMacroBias = opts.macroBiasDirection;
  if (opts.dxyCompass && (opts.asset === 'EURUSD' || opts.asset === 'GBPUSD')) {
    const cascaded = cascadeDxyPlanToPair({
      dxyCompass: opts.dxyCompass,
      pairAsset: opts.asset,
      pairZones: validZones,
      pairSpot: spot,
      pairNow: cutoff,
      piercedAt,
      localDays,
    });
    days = cascaded.days;
    effectiveMacroBias = cascaded.macroBias;
  } else if (!effectiveMacroBias) {
    effectiveMacroBias = deriveCompassWeeklyBias(days, primary, current.direction, 'range');
  }

  const weekMonday = opts.weekMonday ?? mondayFromCutoff(cutoff);
  const pip = opts.pip ?? (unit >= 0.5 ? 0.01 : 0.0001);
  const rollingRes = buildRollingE2Trajectory({
    zones: validZones,
    h1: h1.filter(b => b.time < cutoff),
    h4: h4.filter(b => b.time < cutoff),
    unit,
    pip,
    cutoffMs: cutoff,
    spot,
    weekMonday,
    w0Days: days,
    w0Current: current,
    macroBiasDirection: effectiveMacroBias,
  });
  const isCascadedPair = Boolean(opts.dxyCompass && (opts.asset === 'EURUSD' || opts.asset === 'GBPUSD'));
  const stripZoneIds = (ds: readonly ShapeDayZone[]): ShapeDayZone[] =>
    ds.map(d => ({ ...d, keyZoneId: null, keyZoneType: null, supplyZoneId: null, demandZoneId: null, deepDemandZoneId: null }));
  const pairs: Record<'EURUSD' | 'GBPUSD', ShapeDayZone[]> = isCascadedPair
    ? {
        EURUSD: opts.asset === 'EURUSD' ? days : stripZoneIds(days),
        GBPUSD: opts.asset === 'GBPUSD' ? days : stripZoneIds(days),
      }
    : {
        EURUSD: stripZoneIds(days).map(d => ({ ...d, direction: invert(d.direction) })),
        GBPUSD: stripZoneIds(days).map(d => ({ ...d, direction: invert(d.direction) })),
      };
  return {
    schema: E2_SCHEMA, statement: 'Primary Timeframe: 1H | Structural Validation: 4H', current, primary, alternative, days,
    pairs,
    ...(rollingRes.ok ? { rolling_trajectory: rollingRes.value } : {}),
  };
}

/** The strict entry: a week whose current shape no row of the matrix matched REFUSES, by name, with the remedy. */
export function planOrRefuse(
  zones: Parameters<typeof runE2>[0],
  h1: readonly Bar[],
  h4: readonly Bar[],
  unit: number,
  cutoff: number,
  spot: number,
  opts: Parameters<typeof runE2>[6] = {},
): E2Plan {
  const plan = runE2(zones, h1, h4, unit, cutoff, spot, opts);
  if (plan.current.base === null)
    throw new E1Refusal('E2_SHAPE_UNAVAILABLE', `CURRENT_SHAPE_UNAVAILABLE: no row of the classification matrix (5.3.3 6.2) matched the prior week's price action against ${zones.length} zone(s) - ${plan.current.evidence.join('; ')} - the remedy: ${plan.primary.gap?.detail.split(' - ')[1] ?? 'the operator\'s ruling'}`);
  return plan;
}

if (import.meta.main) {
  const args = process.argv.slice(2); const oi = args.indexOf('--out'), di = args.indexOf('--dir');
  const [asset, monday] = oi === -1 ? args : args.slice(0, oi);
  const outDir = oi === -1 ? 'm1/out' : args[oi + 1]; const cardDir = di === -1 ? 'm1/out' : args[di + 1];
  if (!asset || !monday || (oi !== -1 && !outDir) || (di !== -1 && !cardDir)) { console.error('usage: bun m1/src/e2/index.ts <DXY|EURUSD|GBPUSD> <monday YYYY-MM-DD> [--dir <dir with the e1 card>] [--out <dir>]'); process.exit(2); }
  const ROOT = new URL('../../../', import.meta.url).pathname;   // m1/src/e2/ is three levels under the repo root
  const { card } = readCard(readFileSync(`${di === -1 ? `${ROOT}m1/out` : cardDir}/e1-card-${asset}-${monday}.json`, 'utf8'));
  if (!card.synthesis) throw new Error(`SYNTHESIS_UNAVAILABLE: m1/out/e1-card-${asset}-${monday}.json carries no synthesis view - regenerate the E1 card with bun m1/src/run.ts ${asset} ${monday}`);
  const cutoff = Date.parse(card.window.cutoff);
  const h1 = (await loadBars(fsSource(), asset, '1H', cutoff - 21 * 86_400_000, cutoff)).filter(b => b.time < cutoff);
  const h4 = (await loadBars(fsSource(), asset, '4H', cutoff - 21 * 86_400_000, cutoff)).filter(b => b.time < cutoff);
  const fullIp = card.zones.filter(z => z.score >= 6 && z.hi > z.lo);
  const plan = planOrRefuse(fullIp, h1, h4, card.unit, cutoff, card.spot_at_cutoff, { asset, weekMonday: monday, pip: card.pip });
  const body = JSON.stringify(plan, null, 1) + '\n';
  const path = `${oi === -1 ? `${ROOT}m1/out` : outDir}/e2-card-${asset}-${monday}.json`;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path, body);
  console.log(`E2 ${asset} ${monday}: current shape ${plan.current.shape} (${plan.current.direction}, ${plan.current.confidence}) | primary ${plan.primary.shapes.join('->') || '-'} | ${plan.primary.terminated}`);
  console.log(`e2 card ${path} sha256 ${createHash('sha256').update(body).digest('hex')}`);
}
