// labelBrief.ts - the brief given to the FRESH-CONTEXT sub-agent that lists a week's obviously catchable trades on
// the BARE chart (design/goal-full-vision/FRONT_SCOPES.md section 8 step 3, extended by ruling R-49: "The
// winning-trade library is the reference for what a winning setup looks like. The label list of a week ... compared
// against it"). The reader receives ONE week and its bare captures and nothing else about this project's history; its
// list is the denominator of the coverage grade (m1/src/grade/e3.ts).
//   bun m1/src/grade/labelBrief.ts --asset DXY --week 2026-11-09 --capture /path/bare-1H.png [--capture ...] [--out /path/labels.json]
//   -> prints the brief, verbatim, for the dispatch; every capture is listed with its sha256
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const LIBRARY = '/home/leviathan/Pictures/WINNING_TRADE_LIBARARY';      // the operator's own name for the folder

/** the brief; every capture with its hash, the library's path, the week and the output file filled in */
export function labelBrief(week: { asset: string; monday: string; captures: readonly { path: string; sha256: string }[]; out: string; library?: string | null }): string {
  const lib = week.library === undefined ? LIBRARY : week.library;
  const caps = week.captures.map(c => `  - ${c.path}  sha256 ${c.sha256}`).join('\n');
  return `You receive ONE trading week and the captures of its BARE chart (no indicator loaded). Nothing else about this project's history.

THE WEEK: ${week.asset}, Monday ${week.monday} to Friday (five trading days).
THE CAPTURES (open each with your own eyes before you list anything):
${caps}
${lib === null ? 'THE REFERENCE: none is given; judge only what is obvious on the bare chart.' : `THE REFERENCE for what a winning setup looks like: the winning-trade library at ${lib} - labelled examples organised by macro-shape chain (SS --> BS, BS --> R\\RWL, WL --> SS, R --> BS\\WL, PBS --> R --> WL(S), Swing Scalps, LIQUIDITY LADDERS), and the training texts under its Original_Training_Data.`}

YOUR ONE TASK: list the obviously catchable trades of that week from the bare chart, judged against that reference.

WRITE one line per trade to ${week.out} as a JSON array, each entry exactly:
  { "day": "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday", "direction": "LONG" | "SHORT", "level": <the entry price>, "note": "<one sentence: the structure, and the library example it matches>" }
RULES: only trades that are obvious on the bare chart; the day is the day the entry would be placed; the level is the entry price; if nothing is obviously catchable, write [].
You do not read any other document of this project, you do not open the program's cards or renders, and you do not change anything.

REPORT: the file's path and its sha256, the number of entries, and for each entry the capture and the place in it where you read it.`;
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  const arg = (n: string) => { const i = argv.indexOf(n); return i === -1 ? null : argv[i + 1]!; };
  const asset = arg('--asset') ?? 'DXY', monday = arg('--week');
  const caps: string[] = []; for (let i = 0; i < argv.length; i++) if (argv[i] === '--capture') caps.push(argv[i + 1]!);
  if (monday === null || caps.length === 0) { console.error('usage: bun m1/src/grade/labelBrief.ts --asset <asset> --week <monday> --capture <png> [--capture <png> ...] [--out <labels.json>]'); process.exit(2); }
  const captures = caps.map(p => { if (!existsSync(p)) throw new Error(`CAPTURE_ABSENT: ${p}`); return { path: p, sha256: createHash('sha256').update(readFileSync(p)).digest('hex') }; });
  process.stdout.write(labelBrief({ asset, monday, captures, out: arg('--out') ?? `/tmp/e1-probe/labels-${asset}-${monday}.json`, library: argv.includes('--no-library') ? null : undefined }) + '\n');
}
