import { PageExecutor } from "../browser.ts";
import { Judge } from "../judge.ts";
import { calibrate } from "../reconcile.ts";
import { protocolA } from "../protocolA.ts";
import { h10Release } from "../h10.ts";
import { boundaries } from "../boundary.ts";
import { runMain } from "../refusal.ts";
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 200);
await runMain(async () => {
  for (const [id, session] of [[5, "e1-tool"], [61, ""]] as const) {
    try {
      await new PageExecutor(id, session).up();
      console.log(`NOT REFUSED (defect): id=${id} session=${JSON.stringify(session)}`);
    } catch (e) {
      console.log(`refused: id=${id} session=${JSON.stringify(session)} -> ${message(e)}`);
    }
  }
  const browser = new PageExecutor(61, "e1-tool");
  const t0 = Date.now();
  console.log(JSON.stringify({ up: await browser.up(), ms: Date.now() - t0 }));
  try {
    const b = boundaries(process.argv[3] ?? "2026-11-09", (process.argv[2] ?? "FRIDAY_17_ET") === "DAY1_MORNING" ? "DAY1_MORNING" : "FRIDAY_17_ET");
    const judge = new Judge("http://127.0.0.1:8090/v1/systemone");
    const thresholds = await calibrate(judge);
    const h10 = await h10Release(browser, b.reportAsOfMs);
    console.log(JSON.stringify({ mode: b.optionsMode, cutoff: new Date(b.optionsCutoffMs).toISOString(), h10 }));
    const t1 = Date.now();
    const pa = await protocolA(browser, judge, b, thresholds, "out/smoke/protocolA");
    console.log(JSON.stringify({ protocolMs: Date.now() - t1, pages: pa.pages.map((p) => ({ date: p.date, kind: p.kind, published: p.published, rows: p.rows.length, unclear: p.unclear.length })), excluded: pa.excluded, rows: pa.rows.length, unclear: pa.unclear.length }));
    for (const p of pa.pages) for (const r of p.rows) console.log(`  ${r.date} ${p.kind.padEnd(5)} ${r.pair.padEnd(8)} ${String(r.strike).padEnd(8)} ${r.notional}${r.unit}`);
    for (const u of pa.unclear) console.log(`  ?? ${u.date} ${u.pair} ${u.field}: ${u.reason} <= ${u.evidence.slice(0, 140)}`);
  } finally {
    await browser.down();
    console.log("browser down");
  }
});
