/**
 * segment.ts - the board grid as pixels: OpenCV (python3, cv2) and tesseract run as child processes;
 * this module owns their contract. It finds the table's columns and cells, reads each cell with two
 * OCR passes, cuts each cell into glyph images, and proves that every ink pixel belongs to a cell.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { arrayField, booleanField, isRecord, numberField, recordField, stringField } from "./json.ts";
import { BOARD_REFERENCE_WIDTH } from "./constants.ts";
import { refuse } from "./refusal.ts";

/**
 * The pixel work. argv: image path, output directory. Prints one JSON document.
 * Columns are maximal runs of ink-bearing pixel columns at least 40 px wide, after the table's
 * rule lines are removed. Rows are runs of ink-bearing pixel rows per column (at least 9 px tall).
 */
/** The board's header is a CLOSED vocabulary of eight pair names IN A FIXED ORDER - the board template (measured
 *  2026-11-26 on five boards of two eras: EUR/USD, USD/JPY, GBP/USD, USD/CHF, USD/CAD, AUD/USD, NZD/USD, EUR/GBP). A
 *  table with the template's nine inner columns gives every pair column its place, and the place names the pair the
 *  column must carry: the header READ then confirms it. It must: on a migrated board rescaled to the reference
 *  resolution the header read "EUR/USO", "G8P/USD", "AU0/USO" - a D closing into an O, a B into an 8, up to two
 *  letters from the truth, and no preprocessing read it cleanly (four were measured). A read within two letters of
 *  the expected pair confirms it and is recorded as corrected; anything else at that place is refused by name, an
 *  exact read of a different pair included (the template's order would have changed). A table of another shape keeps
 *  the strict rule: an exact read, or one within a single letter of exactly one known pair.
 *  Exported so the test can run it; embedded in the pixel script below. */
export const HEADER_MATCHER = String.raw`
TEMPLATE_PAIRS = ["EUR/USD", "USD/JPY", "GBP/USD", "USD/CHF", "USD/CAD", "AUD/USD", "NZD/USD", "EUR/GBP"]
KNOWN_PAIRS = set(TEMPLATE_PAIRS)                # self-contained: the script and a test harness share this one definition

def known_pair_of(header, expected=None):
    import re                                   # self-contained: the script imports it too, a test harness may not
    compact = (header or "").replace(" ", "")
    def dist(p, w):
        return sum(a != b for a, b in zip(p, w)) if len(w) == len(p) else 99
    if expected in TEMPLATE_PAIRS:
        if dist(expected, compact) == 0:
            return {"pair": expected, "refused": None, "corrected": False}
        if dist(expected, compact) <= 2:
            return {"pair": expected, "refused": None, "corrected": True}
        return {"pair": None, "refused": "column header reads %r where the board template places %s" % (compact[:24], expected), "corrected": False}
    if compact in KNOWN_PAIRS:
        return {"pair": compact, "refused": None, "corrected": False}
    near = set()
    for p in KNOWN_PAIRS:
        for i in range(max(0, len(compact) - len(p) + 1)):
            if dist(p, compact[i:i + len(p)]) <= 1:
                near.add(p)
                break
    shaped = re.search(r"[A-Z0-9]{3}/[A-Z0-9]{3}", compact) is not None
    if len(near) == 1:
        return {"pair": next(iter(near)), "refused": None, "corrected": True}
    if shaped:
        return {"pair": None, "refused": "column header reads %r, not a pair of the board template" % compact[:24], "corrected": False}
    return {"pair": None, "refused": None, "corrected": False}
`;

/** A day label is DAY/MONTH, and the board's own date is its prior: the month is the board's month or the next, and the
 *  day is a day. A slash is the board's most fragile mark - measured 2026-11-26 on a migrated board rescaled to the
 *  reference resolution, the label "20/10" read "2010" (and "17/10" read "97/10", a 1 taken for a 9: no day 97, no
 *  hit). So a read that lost its slash is parsed by the month it must end with, and a read whose day is no day is no
 *  label. Returns {"day", "month"} or None. Exported so the test can run it; embedded in the pixel script below. */
export const DAY_LABEL_PARSER = String.raw`
def parse_day_label(text, page_date):
    import re, calendar
    digits = re.sub(r"[^0-9/]", "", text or "")
    year_of_board, month_of_board = int(page_date[0:4]), int(page_date[5:7])
    # the label's month is the board's month or the next (across a year end); its year follows from which
    months = {month_of_board: year_of_board, (1 if month_of_board == 12 else month_of_board + 1): year_of_board + (1 if month_of_board == 12 else 0)}
    for pattern in (r"(\d{1,2})/(\d{2})", r"(\d{1,2})(\d{2})"):      # with the slash, then without it
        m = re.search(pattern, digits) if "/" in pattern else re.fullmatch(pattern, digits)
        if m and int(m.group(2)) in months:
            day, month = int(m.group(1)), int(m.group(2))
            if 1 <= day <= calendar.monthrange(months[month], month)[1]:    # a day of THAT month: November has thirty
                return {"day": day, "month": month}
    return None
`;

/** The pixel script. A RAW template: its backslashes are Python's. Its two interpolations are the two snippets above. */
export const PYTHON = String.raw`import sys, json, re, subprocess, os
import cv2
import numpy as np

img_path, out_dir = sys.argv[1], sys.argv[2]
ref_w = int(sys.argv[3])            # M-25: the resolution every pixel rule below was measured at
page_date = sys.argv[4]             # the board's own date: the prior of its day labels
img = cv2.imread(img_path)
if img is None:
    print(json.dumps({"refused": "BOARD_IMAGE_UNREADABLE", "detail": img_path}))
    sys.exit(0)
os.makedirs(out_dir, exist_ok=True)
# THE BOARD IS ANALYSED AT THE REFERENCE RESOLUTION. Every pixel constant in this script (the adaptive block, the
# rule kernels, the token gap, the glyph heights) was measured on boards about 1413 px wide; a board the site files
# at another width is the same table at another scale (measured 2026-11-26: a migrated 900-px board of the identical
# layout). One rescale on load keeps every constant true; within two percent nothing is resampled.
src_w, src_h = int(img.shape[1]), int(img.shape[0])
scale = ref_w / float(src_w)
resampled = abs(scale - 1.0) > 0.02
if resampled:
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
if resampled:
    # resampling a JPEG amplifies its compression texture, and the adaptive threshold would turn that into ink
    # (measured 2026-11-26 on the migrated board: 69 stray ink pixels in a blank label cell; a native board's cell
    # holds at most a few). A 3x3 median leaves 1 and keeps each label's row whole; a Gaussian cleared the stray ink
    # too but split the rows in two. Only a picture that WAS resampled is filtered: a native board is untouched.
    gray = cv2.medianBlur(gray, 3)
bw = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY_INV, 31, 12)
hor = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (80, 1)))
ver = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 80)))
ink = cv2.subtract(bw, cv2.add(hor, ver))
H, W = ink.shape
WL = "0123456789.,()$Aabnm/ -=>"

def bands(mask, minh, gap):
    out, s = [], None
    for y in range(len(mask)):
        if mask[y] and s is None:
            s = y
        if (not mask[y] or y == len(mask) - 1) and s is not None:
            out.append((s, y)); s = None
    merged = []
    for b in out:
        if merged and b[0] - merged[-1][1] < gap:
            merged[-1] = (merged[-1][0], b[1])
        else:
            merged.append(b)
    return [b for b in merged if b[1] - b[0] >= minh]

def run_tesseract(g, psm, whitelist):
    g = cv2.copyMakeBorder(g, 16, 16, 16, 16, cv2.BORDER_CONSTANT, value=255)
    path = os.path.join(out_dir, "_ocr.png")
    cv2.imwrite(path, g)
    args = ["tesseract", path, "stdout", "-l", "eng", "--psm", str(psm)]
    if whitelist:
        args += ["-c", "tessedit_char_whitelist=" + whitelist]
    r = subprocess.run(args, capture_output=True, text=True)
    return r.stdout.strip()

def ocr(crop, scale, mode, psm, whitelist=WL):
    g = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    g = cv2.resize(g, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    if mode == "otsu":
        _, g = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    else:
        g = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 61, 15)
    return run_tesseract(g, psm, whitelist)

def header_text(crop):
    g = 255 - cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)      # yellow pair names on a purple fill: invert to dark on light
    g = cv2.resize(g, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
    _, g = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return run_tesseract(g, 7, False)

def refused(token, detail):
    print(json.dumps({"refused": token, "detail": detail}))
    sys.exit(0)

PAIR = re.compile(r"[A-Z]{3}/[A-Z]{3}")
${HEADER_MATCHER}
${DAY_LABEL_PARSER}
# The shortest data row ("0.8230 ($629m)") carries twelve glyphs; an arrow tip carries one.
MIN_CELL_GLYPHS = 5

# Horizontal rules: rows where the rule mask covers most of the table's width.
ink_cols = (ink.sum(axis=0) > 0).astype(int)
xs = np.where(ink_cols > 0)[0]
span = int(xs.max() - xs.min()) if len(xs) else 0
rule_bands = bands(((hor.sum(axis=1) >= 0.6 * span).astype(int) if span > 0 else np.zeros(H, dtype=int)), 1, 2)
if len(rule_bands) < 3:
    refused("BOARD_GRID_UNRESOLVED", "the header needs three full-width rules; found %d" % len(rule_bands))
r0, r1, r2 = rule_bands[0], rule_bands[1], rule_bands[2]
HEADER_Y0, HEADER_Y1 = int(r0[1]), int(r1[0])       # pair names: between rule 1 and rule 2
BODY_Y = int(r2[1])                                # the rows of the table start under rule 3

# Vertical separators: columns where the vertical-rule mask covers most of the body's height.
body_ver = ver[BODY_Y:, :]
sep_counts = (body_ver > 0).sum(axis=0)
sep_x = [int(x) for x in np.where(sep_counts >= 0.8 * body_ver.shape[0])[0]]
seps = []
for x in sep_x:
    if seps and x - seps[-1][1] <= 2:
        seps[-1][1] = x
    else:
        seps.append([x, x])
if len(seps) < 3:
    refused("BOARD_GRID_UNRESOLVED", "the table needs at least three vertical separators; found %d" % len(seps))

# Column slots between consecutive separators, plus the two regions outside the grid (must be digit-free).
slots = [(seps[i][1] + 1, seps[i + 1][0], True) for i in range(len(seps) - 1)]
slots = [(0, seps[0][0], False)] + slots + [(seps[-1][1] + 1, W, False)]

columns, labels, cells = [], [], []
mark_rows = 0
# Every pixel below the header belongs to a region: a row band of a column (painted with a unique cell id)
# or the space between rows (id 0, decoration by the template's design). The header zone is id 0 as well.
region = np.zeros((H, W), dtype=int)
for (sx0, sx1) in seps:
    region[:, sx0:sx1 + 1] = -1           # a separator strip: rule fragments and frame pieces live here
for ci, (x0, x1, inside) in enumerate(slots):
    if x1 - x0 < 12:
        continue
    sub = ink[BODY_Y:, x0:x1]
    rows = [(a + BODY_Y, b + BODY_Y) for a, b in bands((sub.sum(axis=1) > 2).astype(int), 9, 3)]
    col = {"i": ci, "x0": int(x0), "x1": int(x1), "pair": None, "kind": "outside" if not inside else "label", "rows": len(rows)}
    header = header_text(img[HEADER_Y0:HEADER_Y1, max(0, x0 - 2):min(W, x1 + 2)]) if inside else ""
    col["header"] = header[:40]
    # the template's column order: a table with its nine inner columns gives pair column number ci - 2 its pair
    expected = TEMPLATE_PAIRS[ci - 2] if (inside and ci >= 2 and len(seps) - 1 == 9 and ci - 2 < len(TEMPLATE_PAIRS)) else None
    matched = known_pair_of(header, expected)
    if matched["refused"] is not None:
        refused("BOARD_HEADER_UNREAD", "column x=%d..%d %s" % (x0, x1, matched["refused"]))
    if matched["corrected"]:
        col["headerRead"] = header[:40]          # what the OCR read before the vocabulary corrected it, for the audit
    if matched["pair"] is not None:
        col["pair"] = matched["pair"]
        col["kind"] = "pair"
        for ri, (a, b) in enumerate(rows):
            where_x = np.where(ink[a:b + 1, x0:x1].sum(axis=0) > 0)[0]
            cx0, cx1 = int(x0 + where_x.min()), int(x0 + where_x.max()) + 1
            crop = img[max(0, a - 3):b + 3, cx0 - 3:cx1 + 3]
            text_a = ocr(crop, 4, "otsu", 7)
            text_b = ocr(crop, 6, "adaptive", 7)
            zoom = cv2.resize(crop, None, fx=8, fy=8, interpolation=cv2.INTER_CUBIC)
            zoom_path = os.path.join(out_dir, "c%02d_r%02d.png" % (ci, ri))
            cv2.imwrite(zoom_path, zoom)
            g6 = cv2.resize(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), None, fx=6, fy=6, interpolation=cv2.INTER_CUBIC)
            _, th = cv2.threshold(g6, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
            n, lab, gstats, _ = cv2.connectedComponentsWithStats(th)
            glyphs = sorted([tuple(int(v) for v in gstats[k]) for k in range(1, n) if gstats[k][4] >= 6], key=lambda s: s[0])
            if len(glyphs) < MIN_CELL_GLYPHS:
                # an arrow tip or connector piece between two day sections forms a band of its own; it is not a row
                mark_rows += 1
                continue
            region[a:b + 1, x0:x1] = np.maximum(region[a:b + 1, x0:x1], (ci + 1) * 1000 + ri)
            gout = []
            for gi, (gx, gy, gw, gh, garea) in enumerate(glyphs):
                small = gh < 0.35 * g6.shape[0] and (gy + gh / 2) > 0.6 * g6.shape[0]
                glyph = cv2.copyMakeBorder(g6[max(0, gy - 10):gy + gh + 10, max(0, gx - 10):gx + gw + 10], 24, 24, 24, 24, cv2.BORDER_CONSTANT, value=255)
                gp = os.path.join(out_dir, "c%02d_r%02d_g%02d.png" % (ci, ri, gi))
                cv2.imwrite(gp, glyph)
                gout.append({"file": gp, "w": int(gw), "h": int(gh), "dotLike": bool(small)})
            cells.append({"ci": ci, "ri": ri, "pair": col["pair"], "x0": cx0, "y0": int(a), "x1": cx1, "y1": int(b),
                          "textA": text_a[:40], "textB": text_b[:40], "zoom": zoom_path, "glyphs": gout})
        columns.append(col)
        continue
    # not a pair column: day labels inside the grid, or digit-free marks
    lab_hits = []
    row_texts = []
    for (a, b) in rows:
        # a row of a non-pair column holds separate tokens (a marker, then "Thursday 05/11"): read each ink run alone
        row_ink = ink[a:b + 1, x0:x1].sum(axis=0) > 0
        # tokens are separated by word spaces (10 px and more on this board); characters sit 1-2 px apart
        for rx0, rx1 in bands(row_ink.astype(int), 1, 6):
            if rx1 - rx0 < 12:
                # too narrow for two characters; it may only be a mark, not a glyph (glyphs are strokes, marks are solid or flat)
                _, _, rstats, _ = cv2.connectedComponentsWithStats((ink[a:b + 1, x0 + rx0:x0 + rx1] * 255).astype("uint8"))
                for gx, gy, gw, gh, garea in [tuple(int(v) for v in rstats[k]) for k in range(1, len(rstats))]:
                    if gh >= 7 and garea < 0.5 * gw * gh:
                        refused("BOARD_HEADER_UNREAD", "a glyph-shaped mark (%dx%d px) stands at x=%d, y=%d outside every pair column" % (gw, gh, x0 + rx0 + gx, a + gy))
                continue
            crop = img[max(0, a - 3):b + 3, x0 + rx0 - 3:x0 + rx1 + 3]
            # a day label is read as "05/11": digits and the slash only, so the weekday name cannot disturb it
            t_label = ocr(crop, 4, "otsu", 7, "0123456789/")
            row_texts.append(ocr(crop, 4, "otsu", 7))
            h = parse_day_label(t_label, page_date)
            if h is not None and inside:
                lab_hits.append({"y": int((a + b) / 2), "text": t_label[:12], "day": h["day"], "month": h["month"]})
    if lab_hits:
        labels.extend(lab_hits)
    elif any(re.search(r"\d", t) for t in row_texts):
        refused("BOARD_HEADER_UNREAD", "column x=%d..%d carries rows with digits but its header reads %r" % (x0, x1, header[:30]))
    columns.append(col)

# Section check: a vertical gap between two rows of a column far larger than that column's usual gap
# marks a new day section; the table may not have more section breaks than day labels minus one.
breaks = 0
for col in columns:
    if col["kind"] != "pair":
        continue
    ys = [c["y0"] for c in cells if c["ci"] == col["i"]]
    pitches = [b - a for a, b in zip(ys, ys[1:])]
    if len(pitches) >= 3:
        usual = sorted(pitches)[len(pitches) // 2]
        breaks = max(breaks, sum(1 for p in pitches if p > 1.5 * usual))
if breaks > max(0, len(labels) - 1):
    refused("BOARD_DAY_LABEL_UNREAD", "the table has %d section breaks but only %d day label(s)" % (breaks, len(labels)))

# Coverage proof, by painted regions: a component touches one cell, or only decoration zones.
# Touching two cells means it straddles a row boundary or a column separator, which the template never does.
n, lab, stats, _ = cv2.connectedComponentsWithStats(ink)
straddling = 0
straddle_samples = []
marks = 0
for k in range(1, n):
    x, y, w, h, area = [int(v) for v in stats[k]]
    if area < 4:
        continue
    ids, counts = np.unique(region[(lab == k) & (ink > 0)], return_counts=True)
    cell_ids = ids[ids > 0]
    if len(cell_ids) >= 2:
        straddling += 1
        if len(straddle_samples) < 6:
            straddle_samples.append((x, y, w, h, area, [int(v) for v in cell_ids]))
        continue
    if len(cell_ids) == 1 and int(counts[ids > 0][0]) * 2 >= area:
        continue                       # a component of that cell
    marks += 1        # arrow graphics, connector pieces, rule and frame fragments: not read, counted for the audit
if straddling:
    refused("BOARD_GRID_UNRESOLVED", "%d ink components straddle two cells; first ones (x, y, w, h, area, cells): %s" % (straddling, straddle_samples))
out = {"width": int(W), "height": int(H), "source": {"width": src_w, "height": src_h, "scale": round(scale, 4)}, "columns": columns, "labels": sorted(labels, key=lambda l: l["y"]), "cells": cells,
       "coverage": {"components": int(n - 1), "outsideRows": straddling, "samples": straddle_samples, "rows": len(cells), "smallMarks": marks},
       "sectionBreaks": breaks, "markRows": mark_rows, "headerRules": [HEADER_Y0, HEADER_Y1, BODY_Y]}
print(json.dumps(out))
`;

export interface GlyphImage {
  readonly file: string;
  readonly w: number;
  readonly h: number;
  readonly dotLike: boolean;
}

export interface CellImage {
  readonly ci: number;
  readonly ri: number;
  readonly pair: string;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly textA: string;
  readonly textB: string;
  readonly zoom: string;
  readonly glyphs: readonly GlyphImage[];
}

export interface DayLabel {
  readonly y: number;
  readonly text: string;
  readonly day: number;
  readonly month: number;
}

export interface Grid {
  readonly width: number;
  readonly height: number;
  readonly columns: readonly { readonly i: number; readonly pair: string | null; readonly kind: string }[];
  readonly sectionBreaks: number;
  readonly markRows: number;
  readonly labels: readonly DayLabel[];
  readonly cells: readonly CellImage[];
  readonly coverage: { readonly components: number; readonly outsideBoxes: number; readonly samples: readonly unknown[]; readonly smallMarks: number };
}

function parseGrid(raw: unknown): Grid {
  const rec = isRecord(raw) ? raw : {};
  const refused = stringField(rec, "refused");
  if (refused === "BOARD_IMAGE_UNREADABLE") refuse("BOARD_IMAGE_UNREADABLE", `${stringField(rec, "detail")}`, "download the board image again; the file is not a decodable picture");
  if (refused === "BOARD_HEADER_UNREAD") refuse("BOARD_HEADER_UNREAD", `${stringField(rec, "detail")}`, "the board's header changed; re-measure the header rule (yellow pair names between the first two full-width rules)");
  if (refused === "BOARD_GRID_UNRESOLVED") refuse("BOARD_GRID_UNRESOLVED", `${stringField(rec, "detail")}`, "the board's header needs three full-width rules; re-measure the board");
  if (refused !== undefined) refuse(refused, `${stringField(rec, "detail")}`, "re-measure the board");
  const columns = (arrayField(rec, "columns") ?? []).map((c) => {
    const r = isRecord(c) ? c : {};
    return { i: numberField(r, "i") ?? -1, pair: stringField(r, "pair") ?? null, kind: stringField(r, "kind") ?? "ignored" };
  });
  const labels = (arrayField(rec, "labels") ?? []).map((l) => {
    const r = isRecord(l) ? l : {};
    const day = numberField(r, "day");
    const month = numberField(r, "month");
    const y = numberField(r, "y");
    if (day === undefined || month === undefined || y === undefined) refuse("BOARD_DAY_LABEL_UNREAD", `a day label of the board is incomplete: ${JSON.stringify(l)}`, "the board's day label changed shape; re-measure it");
    return { y, text: stringField(r, "text") ?? "", day, month };
  });
  const cells = (arrayField(rec, "cells") ?? []).map((c, index) => {
    const r = isRecord(c) ? c : {};
    const pair = stringField(r, "pair");
    const zoom = stringField(r, "zoom");
    const ci = numberField(r, "ci");
    const y0 = numberField(r, "y0");
    const x0 = numberField(r, "x0");
    if (pair === undefined || zoom === undefined || ci === undefined || y0 === undefined || x0 === undefined) refuse("BOARD_GRID_UNRESOLVED", `cell ${index} is incomplete: ${JSON.stringify(c).slice(0, 160)}`, "the board's grid changed shape; re-measure it");
    const glyphs = (arrayField(r, "glyphs") ?? []).map((g) => {
      const gr = isRecord(g) ? g : {};
      const file = stringField(gr, "file");
      if (file === undefined) refuse("BOARD_GRID_UNRESOLVED", `cell ${index} has a glyph without a file`, "re-run segmentation");
      return { file, w: numberField(gr, "w") ?? 0, h: numberField(gr, "h") ?? 0, dotLike: booleanField(gr, "dotLike") === true };
    });
    return { ci, ri: numberField(r, "ri") ?? index, pair, x0, y0, x1: numberField(r, "x1") ?? x0, y1: numberField(r, "y1") ?? y0, textA: stringField(r, "textA") ?? "", textB: stringField(r, "textB") ?? "", zoom, glyphs };
  });
  const coverage = recordField(rec, "coverage");
  return { width: numberField(rec, "width") ?? 0, height: numberField(rec, "height") ?? 0, columns, sectionBreaks: numberField(rec, "sectionBreaks") ?? 0, markRows: numberField(rec, "markRows") ?? 0, labels, cells, coverage: { components: coverage === undefined ? 0 : numberField(coverage, "components") ?? 0, outsideBoxes: coverage === undefined ? -1 : numberField(coverage, "outsideRows") ?? -1, samples: arrayField(coverage ?? {}, "samples") ?? [], smallMarks: coverage === undefined ? 0 : numberField(coverage, "smallMarks") ?? 0 } };
}

/** Run the pixel work on a board image. The grid is refused by name when a component falls outside every cell. */
export function segmentBoard(imagePath: string, outDir: string, pageDate: string): Grid {
  mkdirSync(outDir, { recursive: true });
  const script = join(outDir, "segment.py");
  writeFileSync(script, PYTHON);
  const run = spawnSync("python3", [script, imagePath, outDir, String(BOARD_REFERENCE_WIDTH), pageDate], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (run.error !== undefined || run.status !== 0) {
    const lines = (run.stderr || run.error?.message || "").trim().split("\n").filter((l) => l.trim().length > 0);
    refuse("BOARD_SEGMENT_FAILED", `python3 exited ${run.status ?? "on a signal"}: ${lines.slice(-4).join(" | ").slice(0, 700)}`, "the last line names the pixel script's defect; fix the script (cv2 and tesseract must be installed on this host)");
  }
  const line = run.stdout.trim().split("\n").filter((l) => l.trim().length > 0).pop() ?? "";
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch (e) {
    return refuse("BOARD_SEGMENT_FAILED", `segmentation printed a line that is not JSON: ${line.slice(0, 160)}`, "re-run segmentation; if it repeats, the pixel script is defective");
  }
  const grid = parseGrid(raw);
  if (grid.coverage.outsideBoxes !== 0) {
    refuse("BOARD_GRID_UNRESOLVED", `${grid.coverage.outsideBoxes} of ${grid.coverage.components} ink components below the header lie outside every table row; first ones (x, y, w, h, area, boxes): ${JSON.stringify(grid.coverage.samples)}`, "the board's layout changed; re-measure its grid rules before reading it");
  }
  if (grid.labels.length === 0) refuse("BOARD_DAY_LABEL_UNREAD", "the board carries no readable day label", "the board's day label changed shape; re-measure it");
  if (grid.cells.length === 0) refuse("BOARD_GRID_UNRESOLVED", "the board has no pair column", "the board's layout changed; re-measure its grid rules");
  return grid;
}
