import { segmentBoard } from "../segment.ts";
import { isRefusal, runMain } from "../refusal.ts";
await runMain(async () => {
  for (const board of ["FXO-021126", "FXO-031126", "FXO-041126", "FXO-051126"]) {
    const t0 = Date.now();
    try {
      const grid = segmentBoard(`fixtures/boards/${board}.jpg`, `out/smoke/${board}`);
      const perPair = grid.columns.filter((c) => c.pair !== null).map((c) => `${c.pair}:${grid.cells.filter((x) => x.ci === c.i).length}`);
      console.log(JSON.stringify({ board, ms: Date.now() - t0, size: [grid.width, grid.height], labels: grid.labels.map((l) => `${l.day}/${l.month}@${l.y}`), cells: grid.cells.length, markRows: grid.markRows, marks: grid.coverage.smallMarks, sectionBreaks: grid.sectionBreaks, perPair }));
    } catch (e) {
      console.log(`${board}: ${isRefusal(e) ? e.message : String(e)}`);
    }
  }
});
