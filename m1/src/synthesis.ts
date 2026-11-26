// synthesis.ts - the chart's synthesis view: which of the full map's zones the chart draws by default.
// The blueprint's two-view model (DESIGN_BLUEPRINT_v5.2_COMPILER_GRADE.md section 3.3: a full card and a synthesis
// view; "a display mode is not permission to discard data") with the operator's own cap ("six zones at most",
// first applied at e1/src/e1_run.py:17). The full map is never changed here: it stays in the card, every zone with
// its score and degree. This module only decides what the chart shows first.
//
// THE RULE IS ONE FUNCTION. D-16 (context_management/DECISION_CHAIN.md) records that the operator's ruling is
// requested on which reading defines the drawn zones; when it lands, it lands here and nowhere else.
import type { Zone } from './assemble';

/** The operator's cap on what the chart draws by default. A ruling, not a magic number. */
export const MAX_DRAWN = 6;

export interface SynthesisZone {
  id: string; rank: number; drawn: boolean;
  lo: number; hi: number; score: number; degree: string; name: string;
  pillars: number;      // independent pillars among the zone's members
  distance: number;     // from the spot at the cutoff to the zone's nearest edge (0 when the spot is inside)
}
export interface Synthesis {
  rule: string;
  max_drawn: number;
  candidates: number;   // MODERATE+ zones inside the display band
  drawn: number;
  zones: SynthesisZone[];
}

/** Rank the full map's MODERATE+ zones inside the display band and mark the first MAX_DRAWN drawn. */
export function synthesize(zones: readonly Zone[], band: { lo: number; hi: number }, spot: number): Synthesis {
  const candidates = zones
    .filter(z => z.score >= 6 && z.hi >= band.lo && z.lo <= band.hi)
    .map(z => {
      const inside = z.lo <= spot && spot <= z.hi;
      return { z, pillars: new Set(z.members.map(m => m.pillar)).size, distance: inside ? 0 : Math.min(Math.abs(z.lo - spot), Math.abs(z.hi - spot)) };
    })
    .sort((a, b) => b.z.score - a.z.score || b.pillars - a.pillars || a.distance - b.distance || a.z.hi - b.z.hi);
  return {
    rule: 'MODERATE+ zones inside the display band, ranked by score, then independent pillars, then distance from the spot at the cutoff; at most max_drawn are drawn; every other candidate stays in the card behind the inspect toggle',
    max_drawn: MAX_DRAWN, candidates: candidates.length, drawn: Math.min(MAX_DRAWN, candidates.length),
    zones: candidates.map((c, i) => ({ id: c.z.id, rank: i + 1, drawn: i < MAX_DRAWN, lo: c.z.lo, hi: c.z.hi, score: c.z.score, degree: c.z.degree, name: c.z.name, pillars: c.pillars, distance: c.distance })),
  };
}
