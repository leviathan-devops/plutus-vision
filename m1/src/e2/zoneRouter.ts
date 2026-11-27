// zoneRouter.ts - Wave W1 Structural Zone-to-Zone E2 Trajectory Router
// ZERO synthetic cartoon wave arrays, ZERO +/-36p range clamps, ZERO dummy Markov cycles.
// Single directional source of truth: delegates to deriveCompassWeeklyBias() in compass.ts (zero split-brain).
// Validates all numeric inputs strictly against NaN/non-finite poisoning.
import type { CardZone } from '../card';
import type { Direction } from './classify';
import type { ShapeDayZone } from './chain';
import { deriveCompassWeeklyBias } from './compass';
import type { ClockType, E2ShapeBox, E2TrajectoryWaypoint } from './rollingWindow';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const BAR_30M_MS = 1_800_000;

const SHAPE_FULL_TITLE: Record<string, string> = {
  SS: 'SWING SCALPS',
  BS: 'BREAKOUT SURGE',
  PBS: 'PIERCING BREAKOUT SURGE',
  R: 'RECOVERY',
  RS: 'RECOVERY SURGE',
  WL: 'WHIPLASH',
  PWL: 'PIERCING WHIPLASH',
  RWL: 'REVERSE WHIPLASH',
  PRWL: 'PIERCING REVERSE WHIPLASH',
  WLS: 'WHIPLASH STORM',
};

function snap30m(ms: number): number {
  return Math.round(ms / BAR_30M_MS) * BAR_30M_MS;
}

function round5(n: number): number {
  return Math.round(n * 1e5) / 1e5;
}

function shapeTitle(shape: string): string {
  return SHAPE_FULL_TITLE[shape] ?? shape.toUpperCase();
}

export interface ZoneRouterInput {
  monMs: number;
  cutoffAnchorTime: number;
  spot: number;
  days: readonly ShapeDayZone[];
  zones: readonly CardZone[];
  pip: number;
  weeklyAtr: number;
  macroBiasDirection?: Direction;
}

export interface ZoneRouterOutput {
  waypoints: E2TrajectoryWaypoint[];
  shapeBoxes: E2ShapeBox[];
  weeklyDirection: Direction;
  structuralTargets: {
    manipulationZoneId: string | null;
    primaryTargetZoneId: string | null;
    terminalZoneId: string | null;
  };
  audit: string[];
}

/**
 * Find the best real E1 structural zone strictly in `dir` ('up' above ref, 'down' below ref)
 * within `[minDist, maxDist]`. Unified helper (zero above/below duplication).
 */
function pickZoneInDir(
  zones: readonly CardZone[],
  ref: number,
  dir: 'up' | 'down',
  minDist: number,
  maxDist: number,
  preferHardWall: boolean,
): CardZone | null {
  const cands = zones
    .filter(z => {
      if (z.score < 6 || !(z.hi > z.lo)) return false;
      const dist = dir === 'up' ? z.lo - ref : ref - z.hi;
      return dist >= minDist && dist <= maxDist;
    })
    .sort((a, b) => {
      if (preferHardWall) {
        const aHard = a.zfp < 30 || a.degree === 'HEAVY' || a.degree === 'EXTREME' ? 1 : 0;
        const bHard = b.zfp < 30 || b.degree === 'HEAVY' || b.degree === 'EXTREME' ? 1 : 0;
        if (bHard !== aHard) return bHard - aHard;
      }
      const dA = dir === 'up' ? a.lo - ref : ref - a.hi;
      const dB = dir === 'up' ? b.lo - ref : ref - b.hi;
      if (Math.abs(dA - dB) > 1e-6) return dA - dB;
      return b.score - a.score;
    });
  return cands[0] ?? null;
}

/** Pick an ordered ladder of distinct real E1 structural zones in `dir` starting beyond `ref`. */
function zoneLadder(
  zones: readonly CardZone[],
  ref: number,
  dir: 'up' | 'down',
  minStep: number,
  maxReach: number,
): CardZone[] {
  const raw = zones
    .filter(z => {
      if (z.score < 6 || !(z.hi > z.lo)) return false;
      const dist = dir === 'up' ? z.lo - ref : ref - z.hi;
      return dist > minStep && dist <= maxReach;
    })
    .sort((a, b) => (dir === 'up' ? a.lo - b.lo : b.hi - a.hi));

  const out: CardZone[] = [];
  for (const z of raw) {
    const prev = out[out.length - 1];
    if (!prev) {
      out.push(z);
      continue;
    }
    const gap = dir === 'up' ? z.lo - prev.lo : prev.hi - z.hi;
    if (gap >= minStep) out.push(z);
    else if (z.score > prev.score) out[out.length - 1] = z;
  }
  return out;
}

interface VertexSink {
  push(v: { rawMs: number; price: number; shape: string; clockType: ClockType; zone: CardZone | null; label: string }): void;
  cursor(): number;
  list(): E2TrajectoryWaypoint[];
}

function createVertexSink(startAnchorTime: number, startSpot: number): VertexSink {
  const pts: E2TrajectoryWaypoint[] = [];
  let lastTime = startAnchorTime;
  let curPrice = startSpot;
  return {
    push(v) {
      if (!Number.isFinite(v.price) || !Number.isFinite(v.rawMs)) {
        throw new Error(`ZONE_ROUTER_NON_FINITE_VERTEX: invalid price=${v.price} time=${v.rawMs}`);
      }
      const t = Math.max(snap30m(v.rawMs), lastTime + BAR_30M_MS);
      const p = round5(v.price);
      pts.push({
        timeMs: t,
        price: p,
        weekTag: 'W0',
        kind: 'PROJECTED',
        clockType: v.clockType,
        shape: v.shape,
        zoneId: v.zone ? v.zone.id : null,
        label: v.label,
      });
      lastTime = t;
      curPrice = p;
    },
    cursor: () => curPrice,
    list: () => pts,
  };
}

function routeRangeWeek(
  sink: VertexSink,
  ipZones: readonly CardZone[],
  days: readonly ShapeDayZone[],
  monMs: number,
  spot: number,
  pip: number,
  weeklyAtr: number,
): { manipulationZone: CardZone | null; primaryTargetZone: CardZone | null; terminalZone: CardZone | null; auditLine: string } {
  const dayShapeAt = (idx: number): string => days[idx]?.shape ?? 'SS';
  const rangeCap = Math.max(18 * pip, 0.32 * weeklyAtr);
  const ceil = pickZoneInDir(ipZones, spot, 'up', 6 * pip, rangeCap, true);
  const floor = pickZoneInDir(ipZones, spot, 'down', 6 * pip, rangeCap, true);
  const ceilPx = ceil ? ceil.lo : round5(spot + 0.24 * weeklyAtr);
  const floorPx = floor ? floor.hi : round5(spot - 0.24 * weeklyAtr);
  const midPx = round5((ceilPx + floorPx) / 2);
  const eqZone = ipZones.find(z => z.role === 'equilibrium' && z.hi >= floorPx && z.lo <= ceilPx) ?? null;
  const eqPx = eqZone ? (eqZone.lo + eqZone.hi) / 2 : midPx;

  const monShape = dayShapeAt(0);
  const startDown =
    days[0]?.direction === 'down'
      ? true
      : days[0]?.direction === 'up'
        ? false
        : floor && ceil
          ? spot - floor.hi < ceil.lo - spot
          : true;

  const firstWall = startDown ? floor : ceil;
  const secondWall = startDown ? ceil : floor;
  const firstPx = startDown ? floorPx : ceilPx;
  const secondPx = startDown ? ceilPx : floorPx;

  sink.push({ rawMs: monMs + 14 * HOUR_MS, price: firstPx, shape: monShape, clockType: 'SCHEDULED_5M', zone: firstWall, label: `Mon ${monShape} ${startDown ? 'Floor Sweep' : 'Ceiling Test'}` });
  sink.push({ rawMs: monMs + DAY_MS + 14 * HOUR_MS, price: eqPx, shape: dayShapeAt(1), clockType: 'SCHEDULED_5M', zone: eqZone, label: `Tue ${dayShapeAt(1)} Equilibrium Retest` });
  sink.push({ rawMs: monMs + 2 * DAY_MS + 14 * HOUR_MS, price: secondPx, shape: dayShapeAt(2), clockType: 'SCHEDULED_5M', zone: secondWall, label: `Wed ${dayShapeAt(2)} ${startDown ? 'Ceiling Test' : 'Floor Sweep'}` });
  sink.push({ rawMs: monMs + 3 * DAY_MS + 14 * HOUR_MS, price: firstPx, shape: dayShapeAt(3), clockType: 'SCHEDULED_5M', zone: firstWall, label: `Thu ${dayShapeAt(3)} ${startDown ? 'Support Sweep' : 'Resistance Test'}` });
  sink.push({ rawMs: monMs + 4 * DAY_MS + 20 * HOUR_MS, price: eqPx, shape: dayShapeAt(4), clockType: 'UNSCHEDULED_30M', zone: eqZone, label: `Fri ${dayShapeAt(4)} Equilibrium Close` });

  return {
    manipulationZone: firstWall,
    primaryTargetZone: secondWall,
    terminalZone: eqZone,
    auditLine: `ZONE_ROUTER(range): ceil=${ceil?.id ?? 'atr'}@${ceilPx.toFixed(5)} floor=${floor?.id ?? 'atr'}@${floorPx.toFixed(5)} atr=${Math.round(weeklyAtr / pip)}p`,
  };
}

function routeDirectionalWeek(
  sink: VertexSink,
  ipZones: readonly CardZone[],
  days: readonly ShapeDayZone[],
  weeklyDir: 'up' | 'down',
  monMs: number,
  spot: number,
  pip: number,
  weeklyAtr: number,
): { manipulationZone: CardZone | null; primaryTargetZone: CardZone | null; terminalZone: CardZone | null; auditLine: string } {
  const isUp = weeklyDir === 'up';
  const oppDir: 'up' | 'down' = isUp ? 'down' : 'up';
  const dayShapeAt = (idx: number): string => days[idx]?.shape ?? 'BS';
  const maxReach = Math.max(1.15 * weeklyAtr, 130 * pip);
  const minLeg = Math.max(10 * pip, 0.14 * weeklyAtr);
  const ladder = zoneLadder(ipZones, spot, weeklyDir, minLeg, maxReach);
  const hasBreakoutSurge = days.some(d => d.shape === 'BS' || d.shape === 'PBS');

  const monShape = dayShapeAt(0);
  const tueShape = dayShapeAt(1);
  // Genuine 2-day Recovery/Reverse-Whiplash consolidation (Mon & Tue BOTH R/RWL, never contradicting a Tue BS breakout!)
  const isRecoveryStart = (monShape === 'R' || monShape === 'RWL' || monShape === 'PRWL') && (tueShape === 'R' || tueShape === 'RWL' || tueShape === 'PRWL');
  const manipMinDist = isRecoveryStart ? 10 * pip : 4 * pip;
  const manipReach = isRecoveryStart ? Math.max(30 * pip, 0.28 * weeklyAtr) : Math.max(18 * pip, 0.35 * weeklyAtr);
  const manipulationZone = pickZoneInDir(ipZones, spot, oppDir, manipMinDist, manipReach, isRecoveryStart);
  const manipMaxDist = isRecoveryStart ? Math.min(28 * pip, 0.24 * weeklyAtr) : Math.min(20 * pip, 0.20 * weeklyAtr);
  const manipPx = manipulationZone
    ? isUp
      ? Math.max(spot - manipMaxDist, manipulationZone.hi)
      : Math.min(spot + manipMaxDist, manipulationZone.lo)
    : round5(isUp ? spot - Math.min(isRecoveryStart ? 22 * pip : 14 * pip, (isRecoveryStart ? 0.18 : 0.14) * weeklyAtr) : spot + Math.min(isRecoveryStart ? 22 * pip : 14 * pip, (isRecoveryStart ? 0.18 : 0.14) * weeklyAtr));

  const desiredTravel = hasBreakoutSurge ? Math.max(46 * pip, 0.64 * weeklyAtr) : Math.max(36 * pip, 0.46 * weeklyAtr);
  const hardWallMinDist = hasBreakoutSurge ? Math.max(34 * pip, 0.44 * weeklyAtr) : Math.max(26 * pip, 0.34 * weeklyAtr);
  const firstWall: CardZone | null = ladder[0] ?? null;
  let primaryTargetZone: CardZone | null = null;
  for (const z of ladder) {
    const dist = isUp ? z.lo - spot : spot - z.hi;
    primaryTargetZone = z;
    if ((dist >= hardWallMinDist && (z.zfp < 25 || z.degree === 'EXTREME')) || dist >= desiredTravel) break;
  }

  const zoneTargetPx = primaryTargetZone ? (isUp ? primaryTargetZone.lo : primaryTargetZone.hi) : null;
  const zoneDist = zoneTargetPx !== null ? Math.abs(zoneTargetPx - spot) : 0;
  const maxAllowedDist = Math.max(1.12 * weeklyAtr, 145 * pip);
  const usedZoneTarget =
    zoneTargetPx !== null &&
    zoneDist >= desiredTravel * 0.65 &&
    zoneDist <= Math.min(desiredTravel * 1.25, maxAllowedDist);
  const rawTargetPx = usedZoneTarget
    ? zoneTargetPx!
    : round5(isUp ? spot + desiredTravel : spot - desiredTravel);
  const targetPx = isUp
    ? Math.min(rawTargetPx, round5(spot + maxAllowedDist))
    : Math.max(rawTargetPx, round5(spot - maxAllowedDist));
  const attachedTargetZone = usedZoneTarget && Math.abs(targetPx - zoneTargetPx!) < 1e-6 ? primaryTargetZone : null;

  const hasRetestRung =
    firstWall !== null &&
    primaryTargetZone !== null &&
    firstWall.id !== primaryTargetZone.id &&
    Math.abs((isUp ? firstWall.lo : firstWall.hi) - targetPx) >= 16 * pip;

  let tuePx: number;
  if (isRecoveryStart) {
    // Recovery / Reverse-Whiplash Power-of-3 (AMD): Mon London (11:00Z) peaks at opposing wall, Tue NY breaks structure, Wed distributes
    sink.push({ rawMs: monMs + 11 * HOUR_MS, price: manipPx, shape: monShape, clockType: 'UNSCHEDULED_30M', zone: manipulationZone, label: `Mon ${monShape} ${isUp ? 'Demand Sweep' : 'Supply Sweep'}` });
    const tueRawPx = round5(spot + (targetPx - spot) * 0.28);
    const tueSnap = hasRetestRung && Math.abs((isUp ? firstWall!.lo : firstWall!.hi) - tueRawPx) <= 12 * pip;
    tuePx = tueSnap ? (isUp ? firstWall!.lo : firstWall!.hi) : tueRawPx;
    sink.push({ rawMs: monMs + DAY_MS + 14 * HOUR_MS, price: tuePx, shape: tueShape, clockType: 'SCHEDULED_5M', zone: tueSnap ? firstWall : null, label: `Tue ${tueShape} Structure Break` });
    const wedRawPx = round5(spot + (targetPx - spot) * 0.64);
    const wedZone = ladder.find(z => Math.abs((isUp ? z.lo : z.hi) - wedRawPx) <= 14 * pip) ?? null;
    const wedPx = wedZone ? (isUp ? wedZone.lo : wedZone.hi) : wedRawPx;
    sink.push({ rawMs: monMs + 2 * DAY_MS + 14 * HOUR_MS, price: wedPx, shape: dayShapeAt(2), clockType: 'SCHEDULED_5M', zone: wedZone, label: `Wed ${dayShapeAt(2)} Distribution` });
  } else {
    // Vertex 1 (Mon 08:30Z): London manipulation sweep into opposing E1 zone (Primary E3 Entry)
    sink.push({ rawMs: monMs + 8.5 * HOUR_MS, price: manipPx, shape: monShape, clockType: 'UNSCHEDULED_30M', zone: manipulationZone, label: `Mon ${monShape} ${isUp ? 'Demand Sweep' : 'Supply Sweep'}` });

    // Vertex 2 (Tue 14:00Z): Initial structure break (~34% of weekly travel)
    const tueRawPx = round5(spot + (targetPx - spot) * 0.34);
    const tueSnap = hasRetestRung && Math.abs((isUp ? firstWall!.lo : firstWall!.hi) - tueRawPx) <= 14 * pip;
    tuePx = tueSnap ? (isUp ? firstWall!.lo : firstWall!.hi) : tueRawPx;
    sink.push({ rawMs: monMs + DAY_MS + 14 * HOUR_MS, price: tuePx, shape: dayShapeAt(1), clockType: 'SCHEDULED_5M', zone: tueSnap ? firstWall : null, label: `Tue ${dayShapeAt(1)} Structure Break` });

    // Vertex 3 (Wed 14:00Z): Mid-week expansion (~68% of weekly travel — Ladder Entry / Continuation)
    const wedRawPx = round5(spot + (targetPx - spot) * 0.68);
    const wedZone = ladder.find(z => Math.abs((isUp ? z.lo : z.hi) - wedRawPx) <= 14 * pip) ?? null;
    const wedPx = wedZone ? (isUp ? wedZone.lo : wedZone.hi) : wedRawPx;
    sink.push({ rawMs: monMs + 2 * DAY_MS + 14 * HOUR_MS, price: wedPx, shape: dayShapeAt(2), clockType: 'SCHEDULED_5M', zone: wedZone, label: `Wed ${dayShapeAt(2)} Expansion` });
  }

  // Vertex 4 (Thu 18:00Z): Primary E1 Structural Target / Hard Wall arrival (zone attached ONLY if price actually snapped to it)
  sink.push({ rawMs: monMs + 3 * DAY_MS + 18 * HOUR_MS, price: targetPx, shape: dayShapeAt(3), clockType: 'SCHEDULED_5M', zone: attachedTargetZone, label: `Thu ${dayShapeAt(3)} Target (${attachedTargetZone?.name ?? 'ATR Target'})` });

  // Vertex 5 (Fri 20:00Z): Terminal close (profit-taking retrace off Thursday extreme)
  const targetZfp = attachedTargetZone?.zfp ?? 40;
  const totalMove = targetPx - spot;
  const bounceFrac = isRecoveryStart ? (targetZfp < 30 ? 0.24 : 0.18) : (targetZfp < 25 ? 0.18 : targetZfp < 40 ? 0.12 : 0.04);
  const rawFri = targetPx - totalMove * bounceFrac;
  const candTermZone = pickZoneInDir(ipZones, targetPx, oppDir, 4 * pip, Math.abs(totalMove) * 0.24, false);
  const snappedTerm = candTermZone !== null && Math.abs((candTermZone.lo + candTermZone.hi) / 2 - rawFri) <= 12 * pip;
  let friPx = snappedTerm ? (candTermZone!.lo + candTermZone!.hi) / 2 : rawFri;
  let clampedFri = false;
  if (isUp && friPx <= spot + 10 * pip) { friPx = spot + Math.max(12 * pip, Math.abs(totalMove) * 0.78); clampedFri = true; }
  if (!isUp && friPx >= spot - 10 * pip) { friPx = spot - Math.max(12 * pip, Math.abs(totalMove) * 0.78); clampedFri = true; }
  const terminalZone = snappedTerm && !clampedFri ? candTermZone : null;
  sink.push({ rawMs: monMs + 4 * DAY_MS + 20 * HOUR_MS, price: friPx, shape: dayShapeAt(4), clockType: 'UNSCHEDULED_30M', zone: terminalZone, label: `Fri ${dayShapeAt(4)} NY Close` });

  return {
    manipulationZone,
    primaryTargetZone: attachedTargetZone,
    terminalZone,
    auditLine: `ZONE_ROUTER(${weeklyDir}): manip=${manipulationZone?.id ?? 'atr'}@${manipPx.toFixed(5)} -> tue=${tuePx.toFixed(5)} -> target=${attachedTargetZone?.id ?? 'atr'}@${targetPx.toFixed(5)} (zfp=${attachedTargetZone?.zfp ?? 'na'}) -> fri=${friPx.toFixed(5)} | travel=${Math.round(Math.abs(targetPx - spot) / pip)}p atr=${Math.round(weeklyAtr / pip)}p`,
  };
}

function buildW0ShapeBoxes(
  days: readonly ShapeDayZone[],
  pts: readonly E2TrajectoryWaypoint[],
  weeklyDir: Direction,
  monMs: number,
  pip: number,
  fallbackPrice: number,
): E2ShapeBox[] {
  const shapeBoxes: E2ShapeBox[] = [];
  for (let d = 0; d < days.length; d++) {
    const day = days[d]!;
    const s = day.shape ?? (weeklyDir === 'range' ? 'SS' : 'BS');
    const dir = day.direction;
    const dStart = monMs + d * DAY_MS;
    const dEnd = dStart + (d === 4 ? 21 : 23) * HOUR_MS;
    const dayPts = pts.filter(p => p.timeMs >= dStart && p.timeMs <= dEnd + HOUR_MS);
    const refPrices = dayPts.length > 0 ? dayPts.map(p => p.price) : [fallbackPrice];
    const lo = Math.min(...refPrices) - 5 * pip;
    const hi = Math.max(...refPrices) + 5 * pip;
    const prev = shapeBoxes[shapeBoxes.length - 1];
    if (prev && prev.shape === s && prev.direction === dir) {
      prev.endMs = dEnd;
      prev.hi = round5(Math.max(prev.hi, hi));
      prev.lo = round5(Math.min(prev.lo, lo));
    } else {
      shapeBoxes.push({
        weekTag: 'W0',
        shape: s,
        title: shapeTitle(s),
        direction: dir,
        startMs: prev ? Math.max(dStart, prev.endMs + 2 * HOUR_MS) : dStart,
        endMs: dEnd,
        hi: round5(hi),
        lo: round5(lo),
      });
    }
  }
  return shapeBoxes;
}

/**
 * Route a clean, unclipped, institutional Mon->Fri zone-to-zone E2 trajectory.
 * Strictly validates all numeric inputs (refusing NaN/non-finite) and uses ONE single directional
 * authority (`macroBiasDirection` from DxyCompass or `deriveCompassWeeklyBias` from compass.ts).
 */
export function routeZoneToZoneWeek(inp: ZoneRouterInput): ZoneRouterOutput {
  if (!Number.isFinite(inp.spot) || inp.spot <= 0) throw new Error(`ZONE_ROUTER_INVALID_SPOT: got ${inp.spot}`);
  if (!Number.isFinite(inp.pip) || inp.pip <= 0) throw new Error(`ZONE_ROUTER_INVALID_PIP: got ${inp.pip}`);
  if (!Number.isFinite(inp.weeklyAtr) || inp.weeklyAtr <= 0) throw new Error(`ZONE_ROUTER_INVALID_ATR: got ${inp.weeklyAtr}`);
  if (!Number.isFinite(inp.monMs) || inp.monMs <= 0) throw new Error(`ZONE_ROUTER_INVALID_MON_MS: got ${inp.monMs}`);
  if (!Number.isFinite(inp.cutoffAnchorTime) || inp.cutoffAnchorTime <= 0) {
    throw new Error(`ZONE_ROUTER_INVALID_CUTOFF: got ${inp.cutoffAnchorTime}`);
  }

  const weeklyAtr = Math.max(45 * inp.pip, inp.weeklyAtr);
  const ipZones = inp.zones.filter(z => z.score >= 6 && z.hi > z.lo && Number.isFinite(z.lo) && Number.isFinite(z.hi));

  // Single directional source of truth: honor ANY explicit macroBiasDirection from DxyCompass
  // (including explicit 'range'!) so compass and router NEVER split-brain.
  const emptyChain = { shapes: [], links: [], cumulative: 0, terminated: '', audit: '', gap: null };
  const weeklyDir: Direction =
    inp.macroBiasDirection !== undefined
      ? inp.macroBiasDirection
      : deriveCompassWeeklyBias(inp.days, emptyChain, 'range', 'range');

  const sink = createVertexSink(inp.cutoffAnchorTime, inp.spot);
  const routed =
    weeklyDir === 'range'
      ? routeRangeWeek(sink, ipZones, inp.days, inp.monMs, inp.spot, inp.pip, weeklyAtr)
      : routeDirectionalWeek(sink, ipZones, inp.days, weeklyDir, inp.monMs, inp.spot, inp.pip, weeklyAtr);

  const waypoints = sink.list();
  const shapeBoxes = buildW0ShapeBoxes(inp.days, waypoints, weeklyDir, inp.monMs, inp.pip, sink.cursor());

  return {
    waypoints,
    shapeBoxes,
    weeklyDirection: weeklyDir,
    structuralTargets: {
      manipulationZoneId: routed.manipulationZone?.id ?? null,
      primaryTargetZoneId: routed.primaryTargetZone?.id ?? null,
      terminalZoneId: routed.terminalZone?.id ?? null,
    },
    audit: [routed.auditLine],
  };
}
