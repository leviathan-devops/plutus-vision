import { readFileSync } from "node:fs";
import { Judge } from "./judge.ts";
import { calibrate, readImageBoard } from "./reconcile.ts";
import { refuse, runMain } from "./refusal.ts";
/** The digits of an amount string such as "2.9bn" -> "2.9". */
function digits(value: string): string {
  return value.replace(/[a-z]+$/i, "");
}

/** The unit of an amount string, spelled as the tool spells it. */
function unit(value: string): string {
  return (value.match(/[a-z]+$/i) ?? [""])[0].replace(/^b$/, "bn").replace(/^m$/, "mn");
}

await runMain(async () => {
  const judge = new Judge("http://127.0.0.1:8090/v1/systemone");
  const thresholds = await calibrate(judge);
  console.log(JSON.stringify({ levels: { strike: thresholds.strike.toFixed(4), amount: thresholds.amount.toFixed(4), unit: thresholds.unit.toFixed(4) }, controls: thresholds.controls.length }));
  const controlsOf = JSON.parse(readFileSync("fixtures/controls.json", "utf8")).controls as { board: string; pair: string; date: string; strike: string; notional: string; verified: boolean }[];
  let wrong = 0;
  let missing = 0;
  let confirmed = 0;
  for (const board of ["FXO-021126.jpg", "FXO-031126.jpg", "FXO-041126.jpg", "FXO-051126.jpg"]) {
    const pageDate = `2026-${board.slice(6, 8)}-${board.slice(4, 6)}`; // FXO-DDMMYY
    const read = await readImageBoard(judge, `fixtures/boards/${board}`, `out/check-boards/${board}`, pageDate, thresholds);
    const labels = controlsOf.filter((c) => c.board === board);
    confirmed += read.rows.length;
    for (const l of labels) {
      const got = read.rows.find((r) => r.pair === l.pair && r.date === l.date && Math.abs(r.strike - Number(l.strike)) < 1e-9);
      if (got === undefined) {
        missing += 1;
        console.log(`  MISSING ${board} ${l.pair} ${l.date} ${l.strike} ${l.notional}`);
        continue;
      }
      if (Number(digits(got.notional + got.unit)) !== Number(digits(l.notional)) || unit(got.notional + got.unit) !== unit(l.notional)) {
        wrong += 1;
        console.log(`  WRONG ${board} ${l.pair} ${l.date} ${l.strike}: read ${got.notional}${got.unit}, label ${l.notional}`);
      }
    }
    console.log(`${board}: ${read.rows.length} confirmed, ${read.unclear.length} unclear, ${labels.length} control cells`);
  }
  console.log(JSON.stringify({ confirmed, wrong, missing }));
  if (wrong > 0 || missing > 0) refuse("BOARD_CHECK_FAILED", `${wrong} confirmed-wrong and ${missing} missing control cells`, "a change to the reader broke a labelled cell; fix the reader and re-run this check");
});
