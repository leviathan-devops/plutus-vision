/**
 * verify.ts - L4 (blueprint section 8): the prompt's Pine checks (10.13), the label grep, the zone
 * geometry, the baseline pin, the render readback and the target diff. Nothing here edits the card:
 * a difference is listed, and it is resolved by fixing the tool or by a ruling.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { BASELINE_LINES, BASELINE_SHA256, BASELINE_TITLE, CLUSTER_WIDTH, FORMULA_REMNANTS, LSZ_SIMILAR_MAX, LSZ_SIMILAR_MIN, PINE_LIMITS, SANITY_PCT, STRIKE_NEAR_PCT, TSR_FORWARD_DAYS, TSL_BACK_DAYS, ZONE_CAP, ZONE_LABEL } from "./constants.ts";
import { arrayField, isRecord, numberField, stringField } from "./json.ts";
import type { Level, Strike, Zone } from "./types.ts";
import type { LoadReadback } from "./pinebox.ts";

export interface Check {
  readonly name: string;
  readonly pass: boolean;
  readonly detail: string;
}

export interface Target {
  readonly id: number;
  readonly bottom: number;
  readonly top: number;
  readonly degree: string;
  readonly verdict: "CORRECT" | "REFINE";
  /** the levels a REFINE zone must contain */
  readonly core: readonly [number, number] | null;
}

export interface TargetDifference {
  readonly target: number | null;
  readonly kind: "CENTRE" | "WIDTH" | "CORE" | "MISSING" | "ADDED";
  readonly detail: string;
}

const EPS = 1e-9;
const TARGET_CENTRE_TOL = 0.05; // Q-11: a card zone matches when its centre is within 0.05 of the target centre
const DAY_MS = 86_400_000;

const centre = (z: { readonly bottom: number; readonly top: number }): number => (z.bottom + z.top) / 2;

/** Q-11: centre within 0.05 and width not larger; a REFINE target must also have its core inside the card zone. */
export function targetDiff(zones: readonly Zone[], targets: readonly Target[]): { readonly matched: readonly number[]; readonly differences: readonly TargetDifference[] } {
  const differences: TargetDifference[] = [];
  const matched: number[] = [];
  const taken = new Set<number>();
  for (const t of targets) {
    const candidates = zones.filter((z) => !taken.has(z.id)).map((z) => ({ z, d: Math.abs(centre(z) - centre(t)) })).filter((x) => x.d <= TARGET_CENTRE_TOL + EPS).sort((a, b) => a.d - b.d);
    const best = candidates[0];
    if (best === undefined) {
      differences.push({ target: t.id, kind: "MISSING", detail: `target ${t.id} [${t.bottom.toFixed(3)}-${t.top.toFixed(3)}]: no card zone has its centre within ${TARGET_CENTRE_TOL} of ${centre(t).toFixed(3)}` });
      continue;
    }
    taken.add(best.z.id);
    let ok = true;
    if (best.z.top - best.z.bottom > t.top - t.bottom + EPS) {
      differences.push({ target: t.id, kind: "WIDTH", detail: `target ${t.id} [${t.bottom.toFixed(3)}-${t.top.toFixed(3)}] width ${(t.top - t.bottom).toFixed(3)}: card zone [${best.z.bottom.toFixed(3)}-${best.z.top.toFixed(3)}] is wider at ${(best.z.top - best.z.bottom).toFixed(3)} (${best.z.name}, ${best.z.degree}, rank ${best.z.rank}, ${best.z.rendered ? "drawn" : "in map only"})` });
      ok = false;
    }
    if (t.core !== null && !(best.z.bottom - EPS <= t.core[0] && t.core[1] <= best.z.top + EPS)) {
      differences.push({ target: t.id, kind: "CORE", detail: `target ${t.id} must contain its core [${t.core[0].toFixed(3)}-${t.core[1].toFixed(3)}]: card zone is [${best.z.bottom.toFixed(3)}-${best.z.top.toFixed(3)}]` });
      ok = false;
    }
    if (!best.z.rendered) {
      differences.push({ target: t.id, kind: "MISSING", detail: `target ${t.id}: its card zone [${best.z.bottom.toFixed(3)}-${best.z.top.toFixed(3)}] is ${best.z.degree} score ${best.z.score.toFixed(1)}, rank ${best.z.rank} - not among the ${ZONE_CAP} rendered` });
      ok = false;
    }
    if (ok) matched.push(t.id);
  }
  for (const z of zones.filter((x) => x.rendered)) {
    if (!taken.has(z.id)) differences.push({ target: null, kind: "ADDED", detail: `rendered zone [${z.bottom.toFixed(3)}-${z.top.toFixed(3)}] ${z.name} ${z.degree} score ${z.score.toFixed(1)} matches no target (operator: no further zones)` });
  }
  return { matched, differences };
}

/** Zone geometry: every edge is a member level's price and no zone is wider than 0.15. */
export function geometryChecks(zones: readonly Zone[], levels: readonly Level[]): Check[] {
  const byId = new Map(levels.map((l) => [l.id, l] as const));
  const badEdges = zones.filter((z) => !z.levelIds.some((id) => Math.abs((byId.get(id)?.price ?? Number.NaN) - z.top) < EPS) || !z.levelIds.some((id) => Math.abs((byId.get(id)?.price ?? Number.NaN) - z.bottom) < EPS));
  const tooWide = zones.filter((z) => z.top - z.bottom > CLUSTER_WIDTH + EPS);
  return [
    { name: "zone edges are member prices", pass: badEdges.length === 0, detail: badEdges.length === 0 ? `${zones.length} zones` : `${badEdges.length} zones have a padded edge: ${badEdges.map((z) => `${z.bottom.toFixed(3)}-${z.top.toFixed(3)}`).join(", ")}` },
    { name: "no zone wider than 0.15", pass: tooWide.length === 0, detail: tooWide.length === 0 ? `${zones.length} zones` : `${tooWide.map((z) => `${z.bottom.toFixed(3)}-${z.top.toFixed(3)} ${(z.top - z.bottom).toFixed(3)}`).join(", ")}` },
    { name: `at most ${ZONE_CAP} zones rendered`, pass: zones.filter((z) => z.rendered).length <= ZONE_CAP, detail: `${zones.filter((z) => z.rendered).length} rendered of ${zones.length}` },
  ];
}

/** The baseline pin: the first 1214 lines equal the approved bytes once the PG6 edit is undone. */
export function baselineCheck(pine: string): Check {
  const lines = pine.split("\n");
  const head = lines.slice(0, BASELINE_LINES);
  const pg6 = `indicator("Plutus Vision E1 v5", overlay = true, max_labels_count = ${PINE_LIMITS}, max_lines_count = ${PINE_LIMITS}, max_boxes_count = ${PINE_LIMITS})`;
  const restored = head.map((l) => (l === pg6 ? BASELINE_TITLE : l)).join("\n") + "\n";
  const sha = createHash("sha256").update(restored).digest("hex");
  return { name: "baseline pin", pass: sha === BASELINE_SHA256, detail: sha === BASELINE_SHA256 ? `first ${BASELINE_LINES} lines equal the approved baseline` : `first ${BASELINE_LINES} lines hash to ${sha}` };
}

/** The applicable 10.13 checks and PG2, PG4, PG6, PG8 on the composed text. */
export function pineChecks(pine: string, card: { readonly zones: readonly Zone[]; readonly strikes: readonly Strike[]; readonly spot: number; readonly weekMonday: string }): Check[] {
  const e1 = pine.slice(pine.indexOf("e1ShowIP"));
  const remnants = FORMULA_REMNANTS.filter((s) => e1.includes(s));
  // the checks read what the Pine carries: the rendered zones and the strikes drawn
  const rendered = card.zones.filter((z) => z.rendered);
  const outOfRange = rendered.filter((z) => [z.bottom, z.top].some((p) => Math.abs(p - card.spot) / card.spot > SANITY_PCT + EPS));
  const drawnTops = (e1.match(/var array<float> dxy_zTp = array\.from\(([^)]*)\)/)?.[1] ?? "").split(",").map((x) => Number(x.trim()));
  const ordered = drawnTops.length === rendered.length && drawnTops.every((top, i) => i === 0 || drawnTops[i - 1] >= top);
  const far = card.strikes.filter((s) => !card.zones.some((z) => Math.abs(s.dxy - Math.min(Math.max(s.dxy, z.bottom), z.top)) / s.dxy <= STRIKE_NEAR_PCT + EPS));
  // the zone labels of the E1 block: each must carry the three fields of 10.7, one per line
  // the extractor and the validator share ONE pattern: a zone name is capital letters, spaces and hyphens (MID-RANGE
  // SUPPORT): measured 2026-11-26 - the old extractor's alphabet had no hyphen and counted 5 labels for 6 zones.
  const zoneLabelLine = new RegExp(`label\\.new\\(e1TsLbl, [^,]+, "(${ZONE_LABEL.source.slice(1, -1)})"`, "g");
  const labels = [...e1.matchAll(zoneLabelLine)].map((m) => m[1] ?? "");
  const monday = Date.parse(`${card.weekMonday}T00:00:00Z`);
  const friday = monday + 4 * DAY_MS;
  const tsL = Number(/int e1TsL\s+=\s+(\d+)/.exec(e1)?.[1]);
  const tsR = Number(/int e1TsR\s+=\s+(\d+)/.exec(e1)?.[1]);
  const endOfFriday = new Date(friday); endOfFriday.setUTCHours(23, 59, 59, 0);
  return [
    { name: "10.13-1 price sanity", pass: outOfRange.length === 0, detail: outOfRange.length === 0 ? `every zone price within 3% of spot ${card.spot.toFixed(3)}` : outOfRange.map((z) => `${z.bottom.toFixed(3)}-${z.top.toFixed(3)}`).join(", ") },
    { name: "10.13-3 no formula remnants", pass: remnants.length === 0, detail: remnants.length === 0 ? "none of the five strings in the E1 block" : remnants.join(", ") },
    { name: "10.13-4 zone ordering", pass: ordered, detail: ordered ? "rendered zones run highest to lowest" : "a rendered zone sits above the one before it" },
    { name: "10.13-6 option strike proximity", pass: far.length === 0, detail: far.length === 0 ? `${card.strikes.length} strikes each within 0.5% of a zone` : `${far.length} strikes near no zone: ${far.map((s) => s.dxy.toFixed(3)).join(", ")}` },
    { name: "10.13-8 timestamp validity", pass: tsL === monday - TSL_BACK_DAYS * DAY_MS && tsR === endOfFriday.getTime() + TSR_FORWARD_DAYS * DAY_MS, detail: `tsL ${new Date(tsL).toISOString()} tsR ${new Date(tsR).toISOString()}` },
    { name: "PG2 no conversion in Pine", pass: remnants.length === 0, detail: remnants.length === 0 ? "the E1 block carries prices only" : remnants.join(", ") },
    { name: "PG6 drawing limits", pass: pine.includes(`max_boxes_count = ${PINE_LIMITS}`) && pine.includes(`max_labels_count = ${PINE_LIMITS}`) && pine.includes(`max_lines_count = ${PINE_LIMITS}`), detail: `limits of ${PINE_LIMITS}` },
    { name: "PG8 no abbreviated degree", pass: !/\b(MOD-HEAVY|EXT|HVY)\b/.test(e1), detail: "every degree spelled in full" },
    { name: "label format", pass: labels.length === rendered.length && labels.every((l) => ZONE_LABEL.test(l)), detail: `${labels.length} zone labels carrying ZoneName, PressureDegree and ZFP (one per line) for ${rendered.length} rendered zones` },
  ];
}

/** LSZ widths against zone widths (U-18), for the render check. */
export function lszConsistency(zoneWidths: readonly number[], lszWidths: readonly number[]): Check {
  if (zoneWidths.length === 0 || lszWidths.length === 0) return { name: "10.13-5 LSZ consistency", pass: true, detail: "no LSZ drawn" };
  const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const ratio = mean(lszWidths) / mean(zoneWidths);
  return { name: "10.13-5 LSZ consistency", pass: ratio >= LSZ_SIMILAR_MIN - EPS && ratio <= LSZ_SIMILAR_MAX + EPS, detail: `mean LSZ width ${(mean(lszWidths)).toFixed(3)} against mean zone width ${mean(zoneWidths).toFixed(3)}: ratio ${ratio.toFixed(2)}` };
}

/** The render readback equals the card: boxes, labels and lines are the baseline's plus the E1 block's. */
export function renderChecks(baseline: LoadReadback, composition: LoadReadback, card: { readonly zones: readonly Zone[]; readonly strikes: readonly Strike[]; readonly lszDrawn: number }, previousCaptureSha: string | null, captureSha: string | null): Check[] {
  const zones = card.zones.filter((z) => z.rendered).length;
  return [
    { name: "render boxes", pass: composition.boxes === baseline.boxes + zones + card.lszDrawn, detail: `${composition.boxes} loaded = ${baseline.boxes} baseline + ${zones} zones + ${card.lszDrawn} LSZ` },
    { name: "render labels", pass: composition.labels === baseline.labels + zones + card.strikes.length, detail: `${composition.labels} loaded = ${baseline.labels} baseline + ${zones} zones + ${card.strikes.length} strikes` },
    { name: "render lines", pass: composition.lines === baseline.lines + card.strikes.length, detail: `${composition.lines} loaded = ${baseline.lines} baseline + ${card.strikes.length} strikes` },
    { name: "capture fresh", pass: captureSha !== null && captureSha !== previousCaptureSha, detail: captureSha === null ? "no capture" : `capture ${captureSha.slice(0, 16)}${captureSha === previousCaptureSha ? " equals the previous capture" : ""}` },
  ];
}

/** The target file, read and validated. */
export function readTargets(path: string): { readonly asset: string; readonly week: string; readonly targets: readonly Target[] } {
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isRecord(raw)) throw new Error(`${path} is not a JSON object`);
  // the return type is stated: a literal returned inside an object literal is widened to string without it
  const targets = (arrayField(raw, "targets") ?? []).map((t, i): Target => {
    const r = isRecord(t) ? t : {};
    const bottom = numberField(r, "bottom");
    const top = numberField(r, "top");
    const id = numberField(r, "id");
    const core = arrayField(r, "core")?.map((c) => (typeof c === "number" ? c : Number.NaN));
    const verdict = stringField(r, "verdict");
    if (bottom === undefined || top === undefined || id === undefined || verdict === undefined) throw new Error(`${path}: target ${i} is incomplete`);
    if (verdict !== "CORRECT" && verdict !== "REFINE") throw new Error(`${path}: target ${i} carries the verdict "${verdict}", not CORRECT or REFINE`);
    const pair: readonly [number, number] | null = core !== undefined && core.length === 2 && core.every((c) => Number.isFinite(c)) ? [core[0]!, core[1]!] : null;
    return { id, bottom, top, degree: stringField(r, "degree") ?? "", verdict, core: pair };
  });
  return { asset: stringField(raw, "asset") ?? "", week: stringField(raw, "week") ?? "", targets };
}

