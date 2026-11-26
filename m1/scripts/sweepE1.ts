// sweepE1.ts - measure candidate rules for WHICH six zones the synthesis view draws, with the binding candle grade,
// over every week the store holds. A rule is a pure function over the card's zones; the grade is the rig's own
// (m1/src/grade/e1.ts). Nothing here changes the program: it is the evidence for the E1 selection ruling.
//   bun m1/scripts/sweepE1.ts --asset DXY --from 2025-06-02 --to 2026-11-09 [--max-weeks 200] [--out <json>]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { runE1 } from '../src/run';
import { readCard, type Card, type CardZone } from '../src/card';
import { loadBars } from '../src/bars';
import { fsSource } from '../src/fs-source';
import { gradeE1 } from '../src/grade/e1';

const MAX_DRAWN = 6;
const DAY = 86_400_000;
const arg = (n: string, d: string) => { const i = process.argv.indexOf(n); return i === -1 ? d : process.argv[i + 1]!; };
const asset = arg('--asset', 'DXY'), from = arg('--from', '2025-06-02'), to = arg('--to', '2026-11-09'), maxWeeks = Number(arg('--max-weeks', '200')), outPath = arg('--out', '/tmp/e1-probe/sweep-e1.json');
const scratch = '/tmp/e1-probe/sweep-cards'; mkdirSync(scratch, { recursive: true });

/** the candidates every rule selects from: the synthesis view's own - MODERATE and above, inside the render band */
const candidates = (c: Card): CardZone[] => c.zones.filter(z => z.score >= 6 && z.hi >= c.render_policy.band.lo && z.lo <= c.render_policy.band.hi);
type Rule = { id: string; what: string; select: (c: Card, zs: CardZone[]) => CardZone[] };
const byScoreDesc = (a: CardZone, b: CardZone) => b.score - a.score || a.id.localeCompare(b.id);
const byZfpAsc = (a: CardZone, b: CardZone) => a.zfp - b.zfp || byScoreDesc(a, b);
const byDistance = (c: Card) => (a: CardZone, b: CardZone) => {
  const d = (z: CardZone) => c.spot_at_cutoff > z.hi ? c.spot_at_cutoff - z.hi : c.spot_at_cutoff < z.lo ? z.lo - c.spot_at_cutoff : 0;
  return d(a) - d(b) || byScoreDesc(a, b);
};
const RULES: Rule[] = [
  { id: 'R1_score', what: 'the current synthesis: the six highest-scored MODERATE+ zones in band', select: (_c, zs) => [...zs].sort(byScoreDesc).slice(0, MAX_DRAWN) },
  { id: 'R2_zfp', what: 'the six lowest ZFP (least likely to fail - the canon strength-only probability), ties by score', select: (_c, zs) => [...zs].sort(byZfpAsc).slice(0, MAX_DRAWN) },
  { id: 'R3_regime', what: 'regime side only (supports when the card regime is up or flat, resistances when down), then lowest ZFP', select: (c, zs) => [...zs].filter(z => c.regime.direction === 'down' ? z.role === 'resistance' : z.role === 'support').sort(byZfpAsc).slice(0, MAX_DRAWN) },
  { id: 'R4_near', what: 'the six nearest the spot by distance, ties by score', select: (c, zs) => [...zs].sort(byDistance(c)).slice(0, MAX_DRAWN) },
  { id: 'R5_near_zfp', what: 'the six nearest the spot among zones with ZFP <= 50 (those the engine does not expect to fail), ties by score', select: (c, zs) => [...zs].filter(z => z.zfp <= 50).sort(byDistance(c)).slice(0, MAX_DRAWN) },
  { id: 'R6_forgiving', what: 'the six lowest ZFP, capped at three supports and three resistances (both sides shown)', select: (_c, zs) => { const s = [...zs].filter(z => z.role === 'support').sort(byZfpAsc).slice(0, 3), r = [...zs].filter(z => z.role === 'resistance').sort(byZfpAsc).slice(0, 3); return [...s, ...r].sort(byZfpAsc).slice(0, MAX_DRAWN); } },
];

const rows: Record<string, unknown>[] = []; const skipped: string[] = [];
const t0 = Date.parse(`${from}T00:00:00Z`), t1 = Date.parse(`${to}T00:00:00Z`);
const src = fsSource();
outer: for (let t = t0, n = 0; t <= t1 && n < maxWeeks; t += 7 * DAY, n++) {
  const monday = new Date(t).toISOString().slice(0, 10);
  let card: Card;
  try { card = readCard(readFileSync(`${scratch}/e1-card-${asset}-${monday}.json`, 'utf8')).card; } catch { try { card = (await runE1(asset, monday, scratch)).card; } catch (e) { skipped.push(`${monday}: ${String((e as Error).message).slice(0, 110)}`); continue; } }
  const cutoff = Date.parse(card.window.cutoff), weekEnd = t + 4 * DAY + 21 * 3_600_000;
  let bars;
  try { bars = (await loadBars(src, asset, '1H', cutoff, weekEnd + 3_600_000)).filter(b => b.time > cutoff && b.time <= weekEnd); } catch (e) { skipped.push(`${monday}: bars ${(e as Error).message.slice(0, 80)}`); continue; }
  if (bars.length < 80) { skipped.push(`${monday}: only ${bars.length} forward bars - the week is not over in the store`); if (bars.length === 0) break outer; }
  const zs = candidates(card);
  const row: Record<string, unknown> = { monday, candidates: zs.length, spot: card.spot_at_cutoff, regime: card.regime.direction, weekHigh: Math.max(...bars.map(b => b.high)), weekLow: Math.min(...bars.map(b => b.low)) };
  for (const r of RULES) { const sel = r.select(card, zs); const g = gradeE1(sel.map(z => ({ id: z.id, name: z.name, lo: z.lo, hi: z.hi })), bars, card.unit); row[r.id] = { drawn: sel.length, held: g.held, tested: g.tested, untested: g.untested, score: g.score, accuracy: g.accuracy }; }
  rows.push(row);
  if (rows.length % 10 === 0) console.error(`… ${rows.length} weeks graded (${monday})`);
}
const summary = RULES.map(r => {
  const scored = rows.map(x => x[r.id] as { drawn: number; held: number; tested: number; untested: number; score: number | null }).filter(s => s.score !== null);
  const mean = (f: (s: typeof scored[number]) => number) => scored.reduce((n, s) => n + f(s), 0) / scored.length;
  return { rule: r.id, what: r.what, weeks_graded: scored.length, weeks_no_grade: rows.length - scored.length, mean_score: +mean(s => s.score!).toFixed(3), share_at_floor: +(scored.filter(s => s.score! >= 0.8 - 1e-12).length / scored.length).toFixed(2), pooled: `${scored.reduce((n, s) => n + s.held, 0)}/${scored.reduce((n, s) => n + s.tested, 0)}`, mean_untested: +mean(s => s.untested).toFixed(2), mean_drawn: +mean(s => s.drawn).toFixed(1) };
});
writeFileSync(outPath, JSON.stringify({ asset, from, to, weeks: rows.length, skipped, rules: RULES.map(r => ({ id: r.id, what: r.what })), summary, rows }, null, 1) + '\n');
console.log(`weeks graded ${rows.length} | skipped ${skipped.length} | floor 0.80`);
for (const s of summary) console.log(`${s.rule.padEnd(12)} mean ${String(s.mean_score).padEnd(5)} share>=0.80 ${String(s.share_at_floor).padEnd(4)} pooled ${s.pooled.padEnd(8)} untested ${s.mean_untested} drawn ${s.mean_drawn} | ${s.what}`);
