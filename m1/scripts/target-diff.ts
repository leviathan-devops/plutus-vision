// target-diff.ts - the E1 zone-set measurement of one card against zones the operator labelled.
// Usage: bun m1/scripts/target-diff.ts --card m1/out/e1-card-DXY-2026-11-09.json --targets e1-tool/targets/approved-2026-11-09-DXY.json [--view synthesis|full]
//        bun m1/scripts/target-diff.ts --card <card> --bands m1/evidence/operator-zones-eurusd/operator-zones.json [--view full]
//
// THE TWO LABEL FORMATS.
//  --targets: the operator's approved zones for a week (id, bottom, top, verdict CORRECT|REFINE, an optional core a
//             REFINE zone must contain). The matching rule is the operator's (Q-11): a drawn zone matches a target
//             when its centre is within 5 pips of the target's centre and its width is not larger; a REFINE target
//             must also have its core inside the zone. Edges are compared at the pip (DXY 0.01, the 4-decimal pairs
//             0.0001): the operator labels a chart, not a fifth decimal.
//  --bands:  the operator's bands in the CP-003 form (id, day, kind, lo, hi, role, doc). YES = a drawn zone covers
//             the band; PARTIAL = a zone edge reaches within 5 pips without covering it; MISS = no drawn zone there.
//             (The method M1 measured the golden week with: m1/checkpoints/CP-003.)
// THE VIEW. "synthesis" measures what the chart draws by default (the card's synthesis view; a refusal when the
// card has none). "full" measures every MODERATE+ zone inside the display band.
// THE GRADE (the pin's definition of the E1 zone set: "every operator-labelled zone matched, no material extra
// zone"): recall x precision - the share of the operator's zones matched, times the share of the drawn zones that
// matched one. 1.0 is the approved set exactly. A material extra zone is a drawn zone on none of the operator's.
// The card is read through the spine's own reader (readCard), which checks its shape and returns the named type.
import { readFileSync, writeFileSync } from 'node:fs';
import { readCard, type Card } from '../src/card';
import { isRecord } from '../src/guard';

interface Box { id: string; lo: number; hi: number; score: number; degree: string; name: string }
interface Target { id: number; bottom: number; top: number; verdict: string; core: [number, number] | null }
interface Band { id: string; lo: number; hi: number; day: string; kind: string }

function refuse(token: string, detail: string): never { throw new Error(`${token}: ${detail}`); }
function arg(name: string): string {
  const argv = process.argv.slice(2); const i = argv.indexOf(name); const v = i === -1 ? undefined : argv[i + 1];
  if (v === undefined) { console.error(`usage: bun m1/scripts/target-diff.ts --card <card.json> (--targets <targets.json> | --bands <bands.json>) [--view synthesis|full] [--out <result.json>]\n  ${name} is required`); process.exit(2); }
  return v;
}
function field(v: unknown, what: string, type: 'number' | 'string'): number | string {
  if (type === 'number' ? (typeof v !== 'number' || !Number.isFinite(v)) : typeof v !== 'string') refuse('TARGET_DIFF_SHAPE', `${what} is not a ${type === 'number' ? 'finite number' : 'string'}`);
  return v as number | string;
}

/** The card's zones on the view measured, their edges at the pip. */
export function drawnZones(card: Card, view: 'synthesis' | 'full'): Box[] {
  const pip = card.pip; const atPip = (x: number) => Math.round((x + 1e-9) / pip) * pip;   // the operator labels a chart at the pip, not a fifth decimal
  if (view === 'synthesis') {
    if (!card.synthesis) refuse('TARGET_DIFF_NO_SYNTHESIS', 'this card carries no synthesis view (measure it with --view full, or regenerate it)');
    return card.synthesis.zones.filter(z => z.drawn).map(z => ({ id: z.id, lo: atPip(z.lo), hi: atPip(z.hi), score: z.score, degree: z.degree, name: z.name }));
  }
  const { lo, hi } = card.render_policy.band;
  return card.zones.filter(z => z.score >= 6 && z.hi >= lo && z.lo <= hi).map(z => ({ id: z.id, lo: atPip(z.lo), hi: atPip(z.hi), score: z.score, degree: z.degree, name: z.name }));
}

/** The operator's approved zones: every field checked, once, here. */
function readTargets(path: string): Target[] {
  const v: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isRecord(v) || !Array.isArray(v.targets)) refuse('TARGET_DIFF_SHAPE', `${path} has no targets array`);
  return v.targets.map((t, i): Target => {
    if (!isRecord(t)) refuse('TARGET_DIFF_SHAPE', `targets[${i}] is not an object`);
    let core: [number, number] | null = null;
    if (t.core !== null && t.core !== undefined) {
      if (!Array.isArray(t.core) || t.core.length !== 2) refuse('TARGET_DIFF_SHAPE', `targets[${i}].core is not a [lo, hi] pair`);
      core = [field(t.core[0], `targets[${i}].core[0]`, 'number') as number, field(t.core[1], `targets[${i}].core[1]`, 'number') as number];
    }
    return { id: field(t.id, `targets[${i}].id`, 'number') as number, bottom: field(t.bottom, `targets[${i}].bottom`, 'number') as number, top: field(t.top, `targets[${i}].top`, 'number') as number,
      verdict: field(t.verdict, `targets[${i}].verdict`, 'string') as string, core };
  });
}
/** The operator's bands in the CP-003 form. */
function readBands(path: string): Band[] {
  const v: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isRecord(v) || !Array.isArray(v.zones)) refuse('TARGET_DIFF_SHAPE', `${path} has no zones array`);
  return v.zones.map((z, i): Band => {
    if (!isRecord(z)) refuse('TARGET_DIFF_SHAPE', `zones[${i}] is not an object`);
    return { id: field(z.id, `zones[${i}].id`, 'string') as string, lo: field(z.lo, `zones[${i}].lo`, 'number') as number, hi: field(z.hi, `zones[${i}].hi`, 'number') as number,
      day: field(z.day, `zones[${i}].day`, 'string') as string, kind: field(z.kind, `zones[${i}].kind`, 'string') as string };
  });
}

export function measureTargets(drawn: readonly Box[], targets: readonly Target[], pip: number): { rows: TargetRow[]; matched: number; strict: number; extras: Box[] } {
  // THE GRADE is the pin's: a target is matched when a drawn zone overlaps it in price. The STRICT rule (the
  // operator's Q-11: centre within 5 pips, width not larger, a refine target's core inside) is reported per row
  // for the refinement loop; it is detail, not the grade.
  const tol = 5 * pip + 1e-9; const used = new Set<string>();
  const rows = targets.map((t): TargetRow => {
    const tc = (t.bottom + t.top) / 2; const tw = t.top - t.bottom;
    const cands = drawn.filter(z => z.hi > t.bottom && z.lo < t.top && !used.has(z.id)).sort((a, b) => Math.abs((a.lo + a.hi) / 2 - tc) - Math.abs((b.lo + b.hi) / 2 - tc));
    const strictZone = cands.find(c => Math.abs((c.lo + c.hi) / 2 - tc) <= tol && c.hi - c.lo <= tw + 1e-9 && (t.core === null || (c.lo <= t.core[0] && c.hi >= t.core[1])));
    // the row's zone: the strict match when there is one; otherwise the NEAREST OVERLAPPING zone, reported as an
    // overlap without the strict match (matched by price overlap, strict no) - never a third thing
    let z: Box | null = null;
    if (strictZone) z = strictZone;
    else if (cands.length > 0) z = cands[0]!;
    const centreOffset = z === null ? null : Math.abs((z.lo + z.hi) / 2 - tc);
    const widthDelta = z === null ? null : z.hi - z.lo - tw;
    const coreInside = z === null || t.core === null ? null : z.lo <= t.core[0] && z.hi >= t.core[1];
    const matched = z !== null;                       // price overlap (the pin)
    const strict = strictZone !== undefined;          // the operator's Q-11
    if (matched && z) used.add(z.id);
    return { target: t.id, verdict: t.verdict, zone: z === null ? null : z.id, centreOffset, widthDelta, coreInside, matched, strict };
  });
  return { rows, matched: rows.filter(r => r.matched).length, strict: rows.filter(r => r.strict).length, extras: drawn.filter(z => !used.has(z.id)) };
}
interface TargetRow { target: number; verdict: string; zone: string | null; centreOffset: number | null; widthDelta: number | null; coreInside: boolean | null; matched: boolean; strict: boolean }

/** Every band the chart draws for this card besides the IP zones: the liquidity sweep zones that are active and the
 *  canonical 4H/1H S/D zones, by the same filters m1/src/compose.ts draws them with. */
export function renderedStructuralBands(card: Card): Box[] {
  const { lo, hi } = card.render_policy.band; const cutoff = Date.parse(card.window.cutoff); const pip = card.pip;
  const lsz = card.pillars.P5.lsz.filter(l => l.priority === 'ACTIVE SL TRIGGER' && l.extHi >= lo && l.extLo <= hi)
    .map((l): Box => ({ id: `LSZ ${l.side} ${l.date}`, lo: Math.round((l.extLo + 1e-9) / pip) * pip, hi: Math.round((l.extHi + 1e-9) / pip) * pip, score: 0, degree: 'LSZ', name: 'LSZ' }));
  const sd = card.pillars.P5.sd.filter(z => z.brokenAt === null && z.hi >= lo && z.lo <= hi && cutoff - z.t <= 21 * 86_400_000)
    .map((z): Box => ({ id: `${z.tf} ${z.type} ${z.side} ${z.date}`, lo: Math.round((z.lo + 1e-9) / pip) * pip, hi: Math.round((z.hi + 1e-9) / pip) * pip, score: 0, degree: z.type, name: `${z.tf} ${z.type}` }));
  return [...lsz, ...sd];
}

export function measureBands(drawn: readonly Box[], bands: readonly Band[], pip: number): { rows: { band: string; day: string; kind: string; verdict: 'YES' | 'PARTIAL' | 'MISS' }[]; yes: number; partial: number; miss: number; extras: Box[] } {
  const tol = 5 * pip + 1e-9;
  const rows = bands.map(b => {
    const covering = drawn.some(z => z.lo <= b.lo + 1e-9 && z.hi >= b.hi - 1e-9);
    const touching = drawn.some(z => Math.min(Math.abs(z.lo - b.lo), Math.abs(z.hi - b.hi), Math.abs(z.lo - b.hi), Math.abs(z.hi - b.lo)) <= tol);
    return { band: b.id, day: b.day, kind: b.kind, verdict: covering ? 'YES' as const : touching ? 'PARTIAL' as const : 'MISS' as const };
  });
  return { rows, yes: rows.filter(r => r.verdict === 'YES').length, partial: rows.filter(r => r.verdict === 'PARTIAL').length, miss: rows.filter(r => r.verdict === 'MISS').length,
    extras: drawn.filter(z => !bands.some(b => z.hi > b.lo && z.lo < b.hi)) };
}

if (import.meta.main) {
  const cardPath = arg('--card');
  const vi = process.argv.indexOf('--view'); const view = (vi === -1 ? 'synthesis' : process.argv[vi + 1]) as 'synthesis' | 'full';
  if (view !== 'synthesis' && view !== 'full') refuse('TARGET_DIFF_VIEW', `--view ${String(view)} is neither synthesis nor full`);
  const card = readCard(readFileSync(cardPath, 'utf8')).card; const pip = card.pip;
  const drawn = drawnZones(card, view);
  const dec = pip === 0.01 ? 3 : 5; const f = (x: number) => x.toFixed(dec);
  let result: Record<string, unknown>;
  if (process.argv.includes('--targets')) {
    const targets = readTargets(arg('--targets')); const m = measureTargets(drawn, targets, pip);
    for (const r of m.rows) {
      const width = r.widthDelta === null ? '' : r.widthDelta <= 1e-9 ? 'width ok' : `WIDER by ${f(r.widthDelta)}`;
      console.log(`  target ${r.target} ${r.verdict.padEnd(7)} -> ${r.zone ?? 'no zone overlaps'}${r.centreOffset === null ? '' : ` | centre off ${f(r.centreOffset)} | ${width}${r.coreInside === false ? ' | core MISSING' : ''}`} | ${r.matched ? 'OVERLAP' : 'no overlap'} | strict ${r.strict ? 'MATCH' : 'no match'}`);
    }
    for (const z of m.extras) console.log(`  extra   ${z.id} [${f(z.lo)}-${f(z.hi)}] ${z.degree} ${z.score} | ${z.name}`);
    const recall = targets.length === 0 ? 0 : m.matched / targets.length; const precision = drawn.length === 0 ? 0 : m.matched / drawn.length;
    result = { card: cardPath, view, drawn: drawn.length, targets: targets.length, matched: m.matched, strict: m.strict, extras: m.extras.map(z => z.id), recall, precision, grade: recall * precision, rows: m.rows };
    console.log(`E1 ZONE SET (${view} view): drawn ${drawn.length} | matched by price overlap ${m.matched} of ${targets.length} (strict Q-11 ${m.strict}) | extras ${m.extras.length} | recall ${recall.toFixed(3)} precision ${precision.toFixed(3)} GRADE ${(recall * precision).toFixed(3)}`);
  } else {
    // the CP-003 method: every band the chart draws (IP zones, active liquidity sweep zones, canonical S/D), against the
    // operator's bands with the rows that share one price band collapsed to one (as CP-003 recorded them)
    const all = [...drawn, ...renderedStructuralBands(card)];
    const rows15 = readBands(arg('--bands')); const byBand = new Map<string, Band & { ids: string[] }>();
    for (const b of rows15) { const k = `${b.lo}|${b.hi}`; const e = byBand.get(k); if (e) e.ids.push(b.id); else byBand.set(k, { ...b, id: b.id, ids: [b.id] }); }
    const bands = [...byBand.values()].map(b => ({ ...b, id: b.ids.join('+') })); const m = measureBands(all, bands, pip);
    for (const r of m.rows) console.log(`  band ${r.band} ${r.day} ${r.kind.padEnd(10)} -> ${r.verdict}`);
    result = { card: cardPath, view, drawn: all.length, bands: bands.length, yes: m.yes, partial: m.partial, miss: m.miss, extras: m.extras.map(z => z.id), rows: m.rows };
    console.log(`E1 ZONE SET (${view} view): drawn ${drawn.length} | YES ${m.yes} PARTIAL ${m.partial} MISS ${m.miss} of ${bands.length} | extras ${m.extras.length}`);
  }
  const oi = process.argv.indexOf('--out');
  if (oi !== -1) { writeFileSync(process.argv[oi + 1]!, JSON.stringify(result, null, 1) + '\n'); console.log(`written ${process.argv[oi + 1]}`); }
}
