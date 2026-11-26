import { boundaries, expirySlug, plusDays } from "../boundary.ts";
import { assertPriorWeekComplete, loadBars, toDaily, toWeekly } from "../bars.ts";
import { runMain } from "../refusal.ts";
await runMain(async () => {
  const b = boundaries("2026-11-09", "FRIDAY_17_ET");
  const d = boundaries("2026-11-09", "DAY1_MORNING");
  console.log(JSON.stringify({ reportAsOf: new Date(b.reportAsOfMs).toISOString(), optionsCutoffFriday: new Date(b.optionsCutoffMs).toISOString(), optionsCutoffDay1: new Date(d.optionsCutoffMs).toISOString(), tsL: new Date(b.tsL).toISOString(), tsR: new Date(b.tsR).toISOString(), tsMid: new Date(b.tsMid).toISOString(), days: b.weekDays, monthYear: b.monthYear, slug: expirySlug(b.weekDays[0]), priorFriday: plusDays(b.weekMonday, -3) }));
  const h1 = loadBars("TVC_DXY", 60, b.reportAsOfMs);
  const daily = toDaily(h1);
  const last = assertPriorWeekComplete(daily, h1, b.weekMonday);
  const weekly = toWeekly(daily);
  const h4 = loadBars("TVC_DXY", 240, b.reportAsOfMs);
  console.log(JSON.stringify({ h1: h1.length, h1Last: new Date(h1[h1.length - 1].time).toISOString(), daily: daily.length, lastDaily: last.date, lastDailyClose: last.close, weekly: weekly.length, lastWeekly: weekly[weekly.length - 1], h4: h4.length, h4Last: new Date(h4[h4.length - 1].time).toISOString(), firstWeekly: weekly[0].week }));
  const summer = boundaries("2026-07-06", "FRIDAY_17_ET");
  console.log(JSON.stringify({ summerReportAsOf: new Date(summer.reportAsOfMs).toISOString() }));
});
