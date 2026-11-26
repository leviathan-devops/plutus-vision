/**
 * zoneprops.ts - the properties required of every IP zone (5.3.3 lines 1145-1161): BoM or MoM, the
 * zone reaction counter and the liquidity sweep status. The prompt states the concepts and no test;
 * the tests are the proposed values U-15, measured on the 4H bars of the 90 days before the boundary.
 * A visit is a run of consecutive 4H bars whose range overlaps the zone. A strong reaction is a
 * departure that travelled at least 0.50 before the zone was visited again.
 */
import { BOM_MOVE, REACTION_MOVE, SCAN_DAYS } from "./constants.ts";
import type { Bar } from "./bars.ts";
import type { Zone, Zone4H } from "./types.ts";

const EPS = 1e-9;
const DAY_MS = 86_400_000;
const DEPLETED_AT = 3; // line 1157: "3+ reactions (Depleted)"
const ACTIVE_AT = 1; // line 1155: "1-2 reactions (Active)"

export interface ZoneProperties {
  readonly bomMom: "BoM" | "MoM";
  readonly reactions: number;
  readonly counter: "Virgin" | "Active" | "Depleted";
  readonly sweep: "Swept" | "Partial" | "Unswept";
  readonly visits: number;
  readonly firstVisit: string | null;
  /** how the BoM or MoM label was decided: a measured departure, or (for a zone never visited) its origin */
  readonly decidedBy: string;
}

export function zoneProperties(zone: { readonly bottom: number; readonly top: number; readonly name: string }, b4h: readonly Bar[], spot: number, boundaryDate: string, zones4h: readonly Zone4H[]): ZoneProperties {
  const b4 = b4h.filter((b) => b.time >= Date.parse(`${boundaryDate}T00:00:00Z`) - SCAN_DAYS * DAY_MS);
  const support = (zone.top + zone.bottom) / 2 <= spot;
  const visits: [number, number][] = [];
  let i = 0;
  while (i < b4.length) {
    if (b4[i].low <= zone.top + EPS && b4[i].high >= zone.bottom - EPS) {
      let j = i;
      while (j + 1 < b4.length && b4[j + 1].low <= zone.top + EPS && b4[j + 1].high >= zone.bottom - EPS) j += 1;
      visits.push([i, j]);
      i = j + 1;
    } else i += 1;
  }
  if (visits.length === 0) {
    const bomOrigin = zones4h.some((k) => k.type === "BoM" && zone.bottom - EPS <= k.top && k.bottom <= zone.top + EPS);
    return { bomMom: bomOrigin ? "BoM" : "MoM", reactions: 0, counter: "Virgin", sweep: "Unswept", visits: 0, firstVisit: null, decidedBy: "origin (the zone was never visited on the 4H)" };
  }
  let reactions = 0;
  let lastDeparture = 0;
  visits.forEach(([, end], k) => {
    const segment = b4.slice(end + 1, k + 1 < visits.length ? visits[k + 1][0] : b4.length);
    if (segment.length === 0) return;
    const up = Math.max(...segment.map((x) => x.high)) - zone.top;
    const down = zone.bottom - Math.min(...segment.map((x) => x.low));
    const departure = support ? up : down;
    if (departure >= REACTION_MOVE) reactions += 1;
    if (k === visits.length - 1) lastDeparture = departure;
  });
  const after = b4.slice(visits[0][1] + 1);
  const swept = support ? after.some((x) => x.low < zone.bottom - EPS) : after.some((x) => x.high > zone.top + EPS);
  return {
    bomMom: lastDeparture >= BOM_MOVE ? "BoM" : "MoM",
    reactions,
    counter: reactions >= DEPLETED_AT ? "Depleted" : reactions >= ACTIVE_AT ? "Active" : "Virgin",
    sweep: swept ? "Swept" : "Partial",
    visits: visits.length,
    firstVisit: new Date(b4[visits[0][0]].time).toISOString().slice(0, 10),
    decidedBy: `the departure after the latest visit ran ${lastDeparture.toFixed(3)} ${support ? "up" : "down"}`,
  };
}

/** Apply the properties to every zone. */
export function applyZoneProperties(zones: readonly Zone[], b4h: readonly Bar[], spot: number, boundaryDate: string, zones4h: readonly Zone4H[]): string[] {
  const lines: string[] = [];
  for (const z of zones) {
    const p = zoneProperties(z, b4h, spot, boundaryDate, zones4h);
    z.bomMom = p.bomMom;
    z.reactions = p.reactions;
    z.sweep = p.sweep;
    z.status = `${p.counter} (${p.reactions} reactions, ${p.visits} visits, first ${p.firstVisit ?? "none"})`;
    lines.push(`  ${z.name} [${z.bottom.toFixed(3)}-${z.top.toFixed(3)}]: ${p.bomMom} (${p.decidedBy}) | ${p.counter} | ${p.sweep}`);
  }
  return lines;
}
