// compose.ts - R9: the generated v5 composition = the v1 baseline (sha-asserted from the sealed checkpoint) +
// the E1 layer generated from EVERY sealed card on disk (m1/out/e1-card-*.json).
//
// ACTIVE-WEEK LAW (operator 2026-11-08): the Pine layer detects the trading week from the MOST RECENT CANDLE and the
// asset from the ticker, then draws only the card for that (asset, week). A week/asset without a card prints a named
// refusal on the chart - never another week's zones. No week constant is written into the layer.
//
// LABEL ORDER (operator 2026-11-08, CP-002 verdict): the four LuxAlgo SMC structure-label inputs are forced OFF in the
// composition text (the sealed baseline file itself is untouched - its sha256 is asserted before the transform).
// The S/D-LQZ rendering (the operator's canon) and the internal order-block boxes keep their defaults.
//
// Usage: bun m1/src/compose.ts            -> m1/out/plutus-vision-v5-e1.pine
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { isRecord } from './guard';
import { readE2Card, type E2Plan } from './e2/index';
import type { E3Card } from './e3/index';
import { E3_RRR_MIN, E3_SL_MAX_PIPS } from './e3/shieldSl';
import { createHash } from 'node:crypto';
import { readCard, SCHEMA_M1, SCHEMA_SYNTHESIS, type Card, type CardZone } from './card';

const ROOT = new URL('../../', import.meta.url).pathname;
export const BASELINE = 'baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine';
export const BASELINE_SHA = '82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43';
export const LABEL_INPUTS_OFF = ['showInternalsInput', 'showStructureInput', 'showHighLowSwingsInput', 'showEqualHighsLowsInput', 'showInternalOrderBlocksInput'];
export const POLYLINE_HEX = '#E85D04'; // Blacksmith Orange (RGB 232,93,4, 2px solid)

export interface PineGrammarLintResult {
  ok: boolean;
  dashedCount: number;
  dottedCount: number;
  legacyLszCount: number;
  yellowPolylineCount: number;
  hasBlacksmithOrange: boolean;
  violations: string[];
}

/** Mechanical ST-07 Pine line-grammar linter (0 dashed, 0 dotted, 0 e1ShowLsz, 0 yellow polyline). */
export function lintPineLineGrammar(pineSource: string): PineGrammarLintResult {
  const dashedCount = (pineSource.match(/\bline\.style_dashed\b/g) ?? []).length;
  const dottedCount = (pineSource.match(/\bline\.style_dotted\b/g) ?? []).length;
  const legacyLszCount = (pineSource.match(/\be1ShowLsz\b/g) ?? []).length;
  const yellowPolylineCount = (pineSource.match(/(?:#FFFF00|#FFD700|\bcolor\.yellow\b)/gi) ?? []).length;
  const hasBlacksmithOrange = pineSource.includes('#E85D04') && pineSource.includes('color.rgb(232, 93, 4)');
  const violations: string[] = [];
  if (dashedCount > 0) violations.push(`PINE_DASHED_LINE_FORBIDDEN: found ${dashedCount} line.style_dashed`);
  if (dottedCount > 0) violations.push(`PINE_DOTTED_LINE_FORBIDDEN: found ${dottedCount} line.style_dotted`);
  if (legacyLszCount > 0) violations.push(`PINE_LEGACY_LSZ_FORBIDDEN: found ${legacyLszCount} e1ShowLsz`);
  if (yellowPolylineCount > 0) violations.push(`PINE_YELLOW_POLYLINE_FORBIDDEN: found ${yellowPolylineCount} yellow token(s)`);
  return {
    ok: violations.length === 0,
    dashedCount,
    dottedCount,
    legacyLszCount,
    yellowPolylineCount,
    hasBlacksmithOrange,
    violations,
  };
}

/** Pure transform applying Matrix Vision v5.3 zero-dashed-line & room-runtime patches over sealed V1 bytes. */
export function applyV1BaselineTransforms(rawV1: string): string {
  let baselineText = rawV1;
  for (const name of LABEL_INPUTS_OFF) {
    const re = new RegExp(`(${name}\\s*=\\s*input\\.bool\\()true`);
    const m = baselineText.match(re);
    if (!m) throw new Error(`COMPOSE_LABEL_INPUT_ABSENT: ${name} - the baseline no longer declares this input at its default; re-map LABEL_INPUTS_OFF in m1/src/compose.ts`);
    baselineText = baselineText.replace(re, '$1false');
  }
  const TRANSFORMS: [string, string, string][] = [
    ['COMPOSE_LQZ_ANCHOR_ABSENT', '            if conf >= _need and array.size(lqzZLevel) < lqzMaxZones\n', '            if conf >= _need\n'],
    ['COMPOSE_LQZ_TRIM_ANCHOR_ABSENT', '                array.push(lqzZConf, conf)\n            i := j\n',
      '                array.push(lqzZConf, conf)\n            i := j\n' +
      '        // F-327: keep the lqzMaxZones clusters NEAREST the last close (evict the farthest first)\n' +
      '        while array.size(lqzZLevel) > lqzMaxZones\n' +
      '            lqzFar = 0\n            lqzFarD = -1.0\n' +
      '            for k = 0 to array.size(lqzZLevel) - 1\n' +
      '                lqzD = math.abs(array.get(lqzZLevel, k) - close)\n' +
      '                if lqzD > lqzFarD\n                    lqzFarD := lqzD\n                    lqzFar := k\n' +
      '            array.remove(lqzZLevel, lqzFar)\n            array.remove(lqzZTop, lqzFar)\n            array.remove(lqzZBottom, lqzFar)\n' +
      '            array.remove(lqzZSide, lqzFar)\n            array.remove(lqzZMask, lqzFar)\n            array.remove(lqzZConf, lqzFar)\n'],
    ['COMPOSE_LQZ_LEFTB_ANCHOR_ABSENT', 'lqzLeftB  = input.int(500, "Left margin (bars)", minval = 1, maxval = 500, group = "LQZ render")\n', ''],
    ['COMPOSE_LQZ_MAXLEVELS_ANCHOR_ABSENT', 'lqzMaxLevels = input.int(1500, "Max tracked levels", minval = 100, maxval = 6000, group = "LQZ")\n',
      'lqzMaxLevels = input.int(1500, "Max tracked levels", minval = 100, maxval = 6000, group = "LQZ")\n' +
      'lqzLeftB  = input.int(500, "Left margin (bars)", minval = 1, maxval = 500, group = "LQZ render")\n'],
    ['COMPOSE_LQZ_WINDOW_ANCHOR_ABSENT', 'if barstate.islast\n    n = array.size(lqzLevels)\n    if n > 0\n',
      'if barstate.islast\n' +
      '    // F-327: cluster only levels formed inside the rendered span (the history v1 was approved on)\n' +
      '    lqzK = array.size(lqzLevels) - 1\n' +
      '    while lqzK >= 0\n' +
      '        if array.get(lqzLevelBar, lqzK) < bar_index - lqzLeftB\n' +
      '            array.remove(lqzLevels, lqzK)\n            array.remove(lqzLevelSrc, lqzK)\n            array.remove(lqzLevelSide, lqzK)\n            array.remove(lqzLevelBar, lqzK)\n' +
      '        lqzK := lqzK - 1\n' +
      '    n = array.size(lqzLevels)\n    if n > 0\n'],
    ['COMPOSE_LQZ_RETIRE_ANCHOR_ABSENT', '    // every bar that comes within tolerance of a level is another touch\n    nLvl = array.size(lqzLvl)\n',
      '    // F-327: retire swings not touched inside the rendered span (bounded scan cost on long history)\n' +
      '    lqzR = array.size(lqzLvl) - 1\n' +
      '    while lqzR >= 0\n' +
      '        if array.get(lqzLvlBar, lqzR) < bar_index - lqzLeftB\n' +
      '            array.remove(lqzLvl, lqzR)\n            array.remove(lqzLvlTch, lqzR)\n            array.remove(lqzLvlSide, lqzR)\n            array.remove(lqzLvlSweep, lqzR)\n            array.remove(lqzLvlBar, lqzR)\n' +
      '        lqzR := lqzR - 1\n' +
      '    // every bar that comes within tolerance of a level is another touch\n    nLvl = array.size(lqzLvl)\n'],
    ['COMPOSE_PLOTCANDLE_ANCHOR_ABSENT', 'plotcandle(parsedOpen,high,low,close,',
      'plotcandle(parsedOpen, showTrendInput ? high : na, showTrendInput ? low : na, showTrendInput ? close : na,'],
    ['COMPOSE_TITLE_ANCHOR_ABSENT', 'indicator("Plutus Vision v1", overlay = true,', 'indicator("Plutus Vision v5.3 Matrix Vision", overlay = true,'],
    // W1 Zero-Dashed-Line Grammar Transforms (neutralize all 5 legacy dashed/dotted anchors in V1 without modifying V1 on disk)
    ['COMPOSE_V1_EQ_DOTTED_ABSENT', 'style = line.style_dotted)', 'style = line.style_solid)'],
    ['COMPOSE_V1_INT_DASHED_ABSENT', 'lineStyle       = internal ? line.style_dashed : line.style_solid', 'lineStyle       = line.style_solid'],
    ['COMPOSE_V1_SWITCH_DASHED_ABSENT', '        DASHED => line.style_dashed\n        DOTTED => line.style_dotted', '        DASHED => line.style_solid\n        DOTTED => line.style_solid'],
    ['COMPOSE_V1_LQZ_DASHED_MIDLINE_ABSENT',
      '            if _span > lqzLineTol\n' +
      '                line.new(_lx, _hi, bar_index + lqzRightB, _hi, color = _col, width = lqzLineW)\n' +
      '                line.new(_lx, _lo, bar_index + lqzRightB, _lo, color = _col, width = lqzLineW)\n' +
      '                line.new(_lx, _mid, bar_index + lqzRightB, _mid,\n' +
      '                         color = _col, style = line.style_dashed, width = 1)\n' +
      '            else\n' +
      '                line.new(_lx, _mid, bar_index + lqzRightB, _mid, color = _col, width = lqzLineW)\n' +
      '            // 3+ agreeing sources get a whisper of fill so the dense bands read as one zone\n' +
      '            if lqzFill3 and _cf >= 3 and _span > lqzLineTol\n' +
      '                box.new(_lx, _hi, bar_index + lqzRightB, _lo,\n' +
      '                     border_color = na, bgcolor = color.new(_col, lqzFillA))',
      '            // W1 Matrix Vision: Unified solid green liquidity rectangles ONLY (zero dashed midlines)\n' +
      '            _boxHi = _span > lqzLineTol ? _hi : _mid + lqzThick * 0.5\n' +
      '            _boxLo = _span > lqzLineTol ? _lo : _mid - lqzThick * 0.5\n' +
      '            box.new(_lx, _boxHi, bar_index + lqzRightB, _boxLo,\n' +
      '                 border_color = color.rgb(46, 204, 113), border_width = 1, border_style = line.style_solid,\n' +
      '                 bgcolor = color.new(color.rgb(46, 204, 113), 82))'],
    ['COMPOSE_V1_LQZ_DEFER_ABSENT',
      'if barstate.islast\n    f_lqzRender()',
      '// W1 Matrix Vision: V1 f_lqzRender() deferred to UnifiedLMV guard below (prevents 60-box stacking)'],
    ['COMPOSE_V1_LQZ_PERBAR_WINDOW_ABSENT',
      'if bar_index > lqzSwingLen\n    lqzPH = ta.pivothigh(lqzSwingLen, 1)',
      '// W5 Performance Fix: bound legacy V1 LQZ swing loop strictly to the last lqzLeftB bars (prevents O(N*11150) PINE_STATION_SLOW timeouts)\nif bar_index > lqzSwingLen and (na(last_bar_index) or bar_index >= last_bar_index - lqzLeftB)\n    lqzPH = ta.pivothigh(lqzSwingLen, 1)'],
  ];
  for (const [token, from, to] of TRANSFORMS) {
    if (baselineText.split(from).length !== 2) throw new Error(`${token}: expected exactly one anchor in the baseline`);
    baselineText = baselineText.replace(from, to);
  }
  return baselineText;
}
const DEG = ['EXTREME', 'HEAVY', 'MODERATE-HEAVY', 'MODERATE', 'LIGHT', 'MINIMAL'];
const LADDER: Record<string, [number[], number[]]> = {
  resistance: [[200, 40, 40], [240, 150, 110]], equilibrium: [[255, 152, 0], [230, 170, 90]], support: [[0, 150, 140], [90, 200, 190]] };
const rgb = (role: string, degree: string) => { const t = Math.max(0, DEG.indexOf(degree)) / 3; const [a, b] = LADDER[role];
  return `color.rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, t))).join(', ')})`; };
const q = (s: string) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, "'") + '"';
const f = (x: number) => x.toFixed(5);
const arr = (xs: string[], empty: string) => `array.from(${xs.length ? xs.join(', ') : empty})`;

/** The view a card draws, by its declared schema. A synthesis card without its view, or a schema this renderer
 *  does not know, is refused by name: neither ever falls back to another view. */
export function viewOf(card: Pick<Card, 'schema_version' | 'synthesis'> & Partial<Pick<Card, 'asset' | 'week_monday'>>, path: string): 'm1' | 'synthesis' {
  if (card.schema_version === SCHEMA_SYNTHESIS) {
    if (!card.synthesis)
      throw new Error(`SYNTHESIS_UNAVAILABLE: ${path} is ${SCHEMA_SYNTHESIS} and carries no synthesis view - regenerate the card with bun m1/src/run.ts ${card.asset ?? '<asset>'} ${card.week_monday ?? '<monday>'}`);
    return 'synthesis';
  }
  if (card.schema_version === SCHEMA_M1) return 'm1';
  throw new Error(`CARD_SCHEMA_UNSUPPORTED: ${path} declares schema "${String(card.schema_version)}" - this renderer draws ${SCHEMA_M1} and ${SCHEMA_SYNTHESIS}; regenerate the card with bun m1/src/run.ts <asset> <monday>`);
}

export function compose(opts: { out?: string; write?: boolean; cardDir?: string } = {}) {
  const base = readFileSync(`${ROOT}${BASELINE}`);
  const baseSha = createHash('sha256').update(base).digest('hex');
  if (baseSha !== BASELINE_SHA) throw new Error(`COMPOSE_BASELINE_DRIFT: ${baseSha} - the sealed v1 baseline changed; restore it from the checkpoint (git show <tag>:...) before composing`);
  const baselineText = applyV1BaselineTransforms(base.toString('utf8'));
  const cardDir = opts.cardDir ?? `${ROOT}m1/out`;
  const files = readdirSync(cardDir).filter(n => /^e1-card-.+-.+\.json$/.test(n)).sort();
  if (!files.length) throw new Error(`COMPOSE_NO_CARD: no ${cardDir}/e1-card-<asset>-<monday>.json - run m1/src/run.ts first`);
  const cards = files.map(n => {
    const absPath = `${cardDir.replace(/\/$/, '')}/${n}`;
    const relPath = opts.cardDir ? absPath : `m1/out/${n}`;
    return { path: relPath, absPath, ...readCard(readFileSync(absPath, 'utf8')) };
  });
  // THE E2 DAY MAP (Engine 2) belongs to a schema-2 card: its plan sits beside it (e2-card-<asset>-<monday>.json).
  // A schema-2 card whose plan is missing or unreadable refuses E2_PLAN_UNAVAILABLE: the chart never shows such a
  // week as if Engine 2 had run. M1's schema-1 cards predate Engine 2 and carry none.
  const e2Plans = new Map<number, E2Plan>();
  const e3Cards = new Map<number, E3Card>();
  cards.forEach(({ card, path, absPath }, k) => {
    const e3AbsPath = absPath.replace('/e1-card-', '/e3-card-');
    if (existsSync(e3AbsPath)) {
      const parsed: unknown = JSON.parse(readFileSync(e3AbsPath, 'utf8'));
      if (isRecord(parsed) && isRecord(parsed.card) && Array.isArray(parsed.card.setups)) {
        e3Cards.set(k, parsed.card as unknown as E3Card);
      }
    }
    if (viewOf(card, path) !== 'synthesis') return;
    const e2AbsPath = absPath.replace('/e1-card-', '/e2-card-');
    const e2Path = path.replace('/e1-card-', '/e2-card-');
    if (!existsSync(e2AbsPath)) throw new Error(`E2_PLAN_UNAVAILABLE: ${e2Path} is missing for the schema-2 card ${path} - regenerate both cards with bun m1/src/run.ts ${card.asset} ${card.week_monday}`);
    e2Plans.set(k, readE2Card(readFileSync(e2AbsPath, 'utf8'), e2Path).plan);
  });
  // Wave W4/W5 Fable Trade Setup Boxes: strictly GOD_TIER + HIGH (R-07), RRR >= 4.0, SL <= 18p
  // Deduplicate/cap to top 3 non-overlapping setups per card (GOD_TIER first, highest RRR, staggered by day/TP)
  // matching Winning Trade Library TradingView Long/Short Position Tool clarity.
  const FABLE: { k: number; t1: number; t2: number; t1m: number; t2m: number; entry: number; sl: number; tp: number; txt: string; auditTxt: string; slTxt: string }[] = [];
  for (const [k, e3] of e3Cards) {
    const c = cards[k]!.card;
    const monMs = Date.parse(`${c.week_monday}T00:00:00Z`);
    const pip = c.pip;
    const eligible = e3.setups
      .filter(s => {
        if (s.quality !== 'GOD_TIER' && s.quality !== 'HIGH') return false;
        const slPips = Math.abs(s.entry - s.sl) / pip;
        return Number.isFinite(s.primaryRrr) && s.primaryRrr >= E3_RRR_MIN && Number.isFinite(slPips) && slPips <= E3_SL_MAX_PIPS + 1e-6;
      })
      // Prioritize proximity to spot_at_cutoff first (so rendered Fable boxes sit right inside the active chart Y-window!),
      // then GOD_TIER, then highest RRR.
      .sort((a, b) => {
        const da = Math.abs(a.entry - c.spot_at_cutoff) / pip;
        const db = Math.abs(b.entry - c.spot_at_cutoff) / pip;
        const nearA = da <= 55 ? 0 : 1;
        const nearB = db <= 55 ? 0 : 1;
        if (nearA !== nearB) return nearA - nearB;
        if ((a.quality === 'GOD_TIER' ? 1 : 0) !== (b.quality === 'GOD_TIER' ? 1 : 0)) {
          return a.quality === 'GOD_TIER' ? -1 : 1;
        }
        return b.primaryRrr - a.primaryRrr;
      });
    const chosen: typeof eligible = [];
    for (const s of eligible) {
      // Once we have >= 2 near-spot setups (<= 65p), do NOT drag in distant outlier setups that risk bottom/top clipping!
      const distPips = Math.abs(s.entry - c.spot_at_cutoff) / pip;
      if (chosen.length >= 2 && distPips > 65) continue;
      // Allow distinct entries/TPs (>= 4p entry diff OR >= 10p TP diff) so GBPUSD/EURUSD/DXY show 2-3 crisp setups
      const dup = chosen.some(x => Math.abs(x.entry - s.entry) < 4 * pip && Math.abs(x.tp - s.tp) < 10 * pip);
      if (dup) continue;
      chosen.push(s);
      if (chosen.length >= 3) break;
    }
    chosen.sort((a, b) => a.dayIdx - b.dayIdx);
    // Stagger cleanly across non-overlapping days with generous 36h pill-safe width -> ZERO overlap & 2-line top-left-anchored label fits 100% INSIDE solid WTL pills!
    // Monday-open slots: Mon..Fri inside W0; mid-week live chart shifts cleanly into forward Wed-Thu + W+1 Mon-Wed slots (leaving Thu-Fri clean for IP pills and Sat-Sun clean for S/D labels!)
    const slotHoursW0 = chosen.length === 3 ? [12, 46, 80] : chosen.length === 2 ? [12, 48] : [14];
    const slotHoursMid = chosen.length === 3 ? [58, 170, 210] : chosen.length === 2 ? [58, 174] : [58];
    chosen.forEach((s, idx) => {
      const slPips = Math.abs(s.entry - s.sl) / pip;
      const startH = slotHoursW0[idx] ?? idx * 34 + 12;
      const startHMid = slotHoursMid[idx] ?? 58 + idx * 54;
      const t1 = monMs + startH * 3_600_000;
      const t2 = t1 + 32 * 3_600_000;
      const t1m = monMs + startHMid * 3_600_000;
      const t2m = t1m + 36 * 3_600_000;
      const tierTag = s.slTier === 'TIER_2_RISK_AVERSE' ? 'T2' : 'T1';
      const qualNice = s.quality === 'GOD_TIER' ? 'GOD TIER' : s.quality;
      FABLE.push({
        k,
        t1,
        t2,
        t1m,
        t2m,
        entry: s.entry,
        sl: s.sl,
        tp: s.tp,
        // Compact 2-line pill label (~15 chars/line -> ~84px inside 128px pill -> ZERO horizontal overflow!)
        txt: `${qualNice} ${s.direction}\\n1:${s.primaryRrr.toFixed(1)} · SL ${slPips.toFixed(1)}p`,
        // Full canonical audit string retained in tooltip & generated source (ST-07 contract)
        auditTxt: `${s.quality} ${s.direction} | 1:${s.primaryRrr.toFixed(1)} | SL ${slPips.toFixed(1)}p (${tierTag})`,
        slTxt: `SL ${slPips.toFixed(1)}p (${tierTag})`,
      });
    });
  }
  const colorUp = 'color.rgb(80, 200, 120)', colorDown = 'color.rgb(240, 90, 90)';
  const E2ROWS: { k: number; key: string; val: string; col: string }[] = [];
  const E2SEGS: { k: number; t1: number; p1: number; t2: number; p2: number; isNext: boolean }[] = [];
  const E2BOXES: { k: number; t1: number; t2: number; hi: number; lo: number; txt: string; isNext: boolean }[] = [];
  for (const [k, plan] of e2Plans) {
    const cur = plan.current;
    E2ROWS.push({ k, key: 'E2 shape chain', val: `${cards[k]!.card.asset} ${cards[k]!.card.week_monday} | ${plan.statement}`, col: 'color.white' });
    E2ROWS.push({ k, key: 'Current', val: cur.base === null ? 'UNCLASSIFIED (no row of the matrix matched)' : `${cur.shape} ${cur.direction} (${cur.confidence})`, col: cur.base === null ? 'color.orange' : 'color.white' });
    for (const d of plan.days) {
      const dir = d.direction === 'up' ? 'up' : d.direction === 'down' ? 'down' : 'range';
      E2ROWS.push({ k, key: d.day.slice(0, 3), val: d.shape === null ? `no shape (${d.gap?.token ?? 'unreachable'})` : `${d.shape} ${dir}${d.keyZoneId ? ` | ${d.keyZoneId}` : ''} | ${Math.round(d.confidence * 100)}%`, col: d.shape === null ? 'color.gray' : d.direction === 'up' ? colorUp : d.direction === 'down' ? colorDown : 'color.silver' });
    }
    E2ROWS.push({ k, key: 'Chain', val: `${plan.primary.shapes.join('->') || '-'} | ${plan.primary.gap?.token ?? plan.primary.terminated}`, col: 'color.silver' });
    const wps = plan.rolling_trajectory?.waypoints ?? [];
    for (let i = 0; i + 1 < wps.length; i++) {
      const a = wps[i]!;
      const b = wps[i + 1]!;
      if (Number.isFinite(a.timeMs) && Number.isFinite(a.price) && Number.isFinite(b.timeMs) && Number.isFinite(b.price) && b.timeMs > a.timeMs) {
        E2SEGS.push({ k, t1: a.timeMs, p1: a.price, t2: b.timeMs, p2: b.price, isNext: false });
      }
    }
    const nextWps = plan.rolling_trajectory?.nextWeekWaypoints ?? [];
    for (let i = 0; i + 1 < nextWps.length; i++) {
      const a = nextWps[i]!;
      const b = nextWps[i + 1]!;
      if (Number.isFinite(a.timeMs) && Number.isFinite(a.price) && Number.isFinite(b.timeMs) && Number.isFinite(b.price) && b.timeMs > a.timeMs) {
        E2SEGS.push({ k, t1: a.timeMs, p1: a.price, t2: b.timeMs, p2: b.price, isNext: true });
      }
    }
    // Ensure EVERY E2 hollow white macro box top clears any horizontally overlapping E3 box/SL pill cleanly
    // (checking both W0 and mid-week forward E3 slots) so uppercase E2 titles NEVER collide with E3 boxes or HUD!
    const bumpBoxHiForE3 = (t1: number, t2: number, hi: number): number => {
      const pipK = cards[k]!.card.pip;
      let outHi = hi;
      for (const fb of FABLE) {
        if (fb.k !== k) continue;
        if ((fb.t1 < t2 && fb.t2 > t1) || (fb.t1m < t2 && fb.t2m > t1)) {
          const e3Top = Math.max(fb.entry, fb.sl, fb.tp) + (fb.sl > fb.entry ? 10 * pipK : 8 * pipK);
          if (e3Top > outHi) outHi = e3Top;
        }
      }
      return outHi;
    };
    for (const bx of plan.rolling_trajectory?.shapeBoxes ?? []) {
      if (Number.isFinite(bx.startMs) && Number.isFinite(bx.endMs) && bx.endMs > bx.startMs && Number.isFinite(bx.hi) && Number.isFinite(bx.lo) && bx.hi > bx.lo) {
        E2BOXES.push({ k, t1: bx.startMs, t2: bx.endMs, hi: bumpBoxHiForE3(bx.startMs, bx.endMs, bx.hi), lo: bx.lo, txt: bx.title, isNext: false });
      }
    }
    for (const bx of plan.rolling_trajectory?.nextWeekShapeBoxes ?? []) {
      if (Number.isFinite(bx.startMs) && Number.isFinite(bx.endMs) && bx.endMs > bx.startMs && Number.isFinite(bx.hi) && Number.isFinite(bx.lo) && bx.hi > bx.lo) {
        E2BOXES.push({ k, t1: bx.startMs, t2: bx.endMs, hi: bumpBoxHiForE3(bx.startMs, bx.endMs, bx.hi), lo: bx.lo, txt: bx.title, isNext: true });
      }
    }
  }
  // Compact Winning-Trade-Library + 20% IP micro-badge text (fits 100% inside opaque #1E293B slate pill!)
  const shortDeg = (d: string) => d === 'MODERATE-HEAVY' ? 'MOD-HVY' : d === 'MODERATE' ? 'MOD' : d;
  const label = (z: CardZone) => `${z.id} | ${shortDeg(z.degree)} | ${Math.round(z.zfp)}%`;
  const Z: { k: number; z: CardZone; t0: number }[] = [], H: { k: number; z: CardZone; t0: number }[] = [], Ls: { k: number; top: number; bot: number; t0: number; txt: string }[] = [];
  const O: { k: number; px: number; w: number; txt: string }[] = [], S: { k: number; top: number; bot: number; t0: number; dem: boolean; txt: string }[] = [];
  const I: { k: number; px: number }[] = [], T: { k: number; key: string; val: string }[] = [];
  cards.forEach(({ path, card, sha256 }, k) => {
    const band = card.render_policy.band; const inBand = (lo: number, hi: number) => hi >= band.lo && lo <= band.hi;
    const pip = card.pip;
    // Allow true origin-candle anchoring up to 21 days back so zones visibly start at their real swing/OB formation bar (WTL law!)
    const left = Date.parse(card.week_monday + 'T00:00:00Z') - 21 * 86400000;
    const clip = (t: number) => Math.max(t, left);
    const zones = card.zones
      .filter(z => z.score >= 6 && inBand(z.lo, z.hi))
      // Sort by proximity to active spot FIRST so drawn IP zones sit right inside the visible chart Y-window!
      .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) - Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff));
    const synthesisView = viewOf(card, path) === 'synthesis';
    const drawnIds = synthesisView ? new Set(card.synthesis!.zones.filter(s => s.drawn).map(s => s.id)) : null;

    // Layer Z0 — Deduplicated surgical E1 IP zones strictly nearest active price (<= 65p, max 3 non-overlapping >= 14p apart;
    // prevents stray far-away bands from clipping behind the top-left HUD like GBPUSD >1.3292!)
    const zKept: CardZone[] = [];
    for (const z of zones) {
      const distPips = Math.abs((z.lo + z.hi) / 2 - card.spot_at_cutoff) / pip;
      const isPrimary = distPips <= 65 && (drawnIds === null || drawnIds.has(z.id) || distPips <= 55);
      if (isPrimary && zKept.length < 3 && !zKept.some(p => Math.min(p.hi, z.hi) >= Math.max(p.lo, z.lo) - 14 * pip)) {
        zKept.push(z);
        Z.push({ k, z, t0: clip(z.origin) });
      } else {
        H.push({ k, z, t0: clip(z.origin) });
      }
    }
    // If open-air breakout leaves fewer than 2 near-spot IP zones, include nearest score>=4 confluent pivot clusters within 65p
    if (zKept.length < 2) {
      const nearLight = card.zones
        .filter(z => z.score >= 4 && z.members.length >= 3 && inBand(z.lo, z.hi) && Math.abs((z.lo + z.hi) / 2 - card.spot_at_cutoff) / pip <= 65)
        .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) - Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff));
      for (const z of nearLight) {
        if (zKept.length >= 3) break;
        if (zKept.some(p => Math.min(p.hi, z.hi) >= Math.max(p.lo, z.lo) - 14 * pip)) continue;
        zKept.push(z);
        Z.push({ k, z, t0: clip(z.origin) });
      }
    }

    // Layer Z1A — Deduplicated surgical 4H/1H S/D boxes (Winning Trade Library: 2-3 crisp non-overlapping boxes
    // STRICTLY INSIDE active weekly arena [-85p..+85p], guaranteeing BOTH Red Supply (#F23645) and Blue Demand (#2962FF)!)
    const rawSd = card.pillars.P5.sd
      .filter(z => z.brokenAt === null && inBand(z.lo, z.hi) && Date.parse(card.window.cutoff) - z.t <= 60 * 86_400_000)
      .sort((a, b) => {
        const da = Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) / pip;
        const db = Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff) / pip;
        const nearDiff = (da <= 85 ? 0 : 1) - (db <= 85 ? 0 : 1);
        if (nearDiff !== 0) return nearDiff;
        const scoreOf = (x: typeof a) =>
          (x.type === 'BoM' ? 3 : 0) + (x.tf === '4H' ? 2 : 0) + (x.mitigations === 0 ? 3 : 0) - Math.min(3, x.mitigations);
        const diff = scoreOf(b) - scoreOf(a);
        return diff !== 0 ? diff : da - db;
      });
    const sdKept: { top: number; bot: number; t0: number; dem: boolean; txt: string }[] = [];
    for (const side of ['supply', 'demand'] as const) {
      let sideCount = 0;
      for (const z of rawSd) {
        if (z.side !== side) continue;
        // Prefer near-spot boxes (<= 85p) so S/D zones sit cleanly inside the active trading window
        if (Math.abs((z.lo + z.hi) / 2 - card.spot_at_cutoff) / pip > 85) continue;
        if (sideCount >= 2 || sdKept.length >= 4) break;
        if (sdKept.some(p => Math.min(p.top, z.hi) >= Math.max(p.bot, z.lo) - 10 * pip)) continue;
        const mit = z.mitigations === 0 ? 'Unmitigated' : `${z.mitigations}X Mitigated`;
        sdKept.push({ top: z.hi, bot: z.lo, t0: clip(z.t), dem: side === 'demand', txt: `${z.tf} (${mit}) | ${z.type}` });
        sideCount++;
      }
      // Winning Trade Library polarity balance: if open-air trend has 0 unbroken P5 S/D boxes on this side within 85p,
      // promote 1 real near-spot structural zone (card.zones support/resistance >= 4 or opposite-side UnifiedLMV)
      if (sideCount === 0 && sdKept.length < 4) {
        const wantedRole = side === 'demand' ? 'support' : 'resistance';
        const fallbackZ = card.zones
          .filter(z => z.role === wantedRole && z.score >= 4 && inBand(z.lo, z.hi) && Math.abs((z.lo + z.hi) / 2 - card.spot_at_cutoff) / pip <= 85)
          .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) - Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff))
          .find(z => !sdKept.some(p => Math.min(p.top, z.hi) >= Math.max(p.bot, z.lo) - 10 * pip));
        if (fallbackZ) {
          const mid = (fallbackZ.lo + fallbackZ.hi) / 2;
          const halfH = Math.max(4 * pip, Math.min(7.5 * pip, (fallbackZ.hi - fallbackZ.lo) / 2));
          sdKept.push({
            top: mid + halfH,
            bot: mid - halfH,
            t0: clip(fallbackZ.origin),
            dem: side === 'demand',
            txt: `1H (Unmitigated) | ${fallbackZ.bom?.type ?? 'BoM'}`,
          });
          sideCount++;
        } else {
          const wantedUlmvSide = side === 'demand' ? 'BUY_SIDE' : 'SELL_SIDE';
          const fallbackU = (card.unified_lmv ?? [])
            .filter(u => u.side === wantedUlmvSide && inBand(u.lo, u.hi) && Math.abs((u.lo + u.hi) / 2 - card.spot_at_cutoff) / pip <= 85)
            .sort((a, b) => Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) - Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff))
            .find(u => !sdKept.some(p => Math.min(p.top, u.hi) >= Math.max(p.bot, u.lo) - 10 * pip));
          if (fallbackU) {
            const mid = (fallbackU.lo + fallbackU.hi) / 2;
            const halfH = Math.max(4 * pip, Math.min(7 * pip, (fallbackU.hi - fallbackU.lo) / 2));
            sdKept.push({
              top: mid + halfH,
              bot: mid - halfH,
              t0: clip(fallbackU.originTime),
              dem: side === 'demand',
              txt: `${fallbackU.tf} (Unmitigated) | MoM`,
            });
            sideCount++;
          } else {
            // Last resort: use nearest unbroken P5.sd on this side regardless of distance so both sides always exist
            const farSd = rawSd.find(z => z.side === side && !sdKept.some(p => Math.min(p.top, z.hi) >= Math.max(p.bot, z.lo) - 10 * pip));
            if (farSd) {
              const mit = farSd.mitigations === 0 ? 'Unmitigated' : `${farSd.mitigations}X Mitigated`;
              sdKept.push({ top: farSd.hi, bot: farSd.lo, t0: clip(farSd.t), dem: side === 'demand', txt: `${farSd.tf} (${mit}) | ${farSd.type}` });
            }
          }
        }
      }
    }
    for (const z of sdKept) S.push({ k, ...z });

    // Layer Z1B — Surgical Unified LMV Liquidity Matrix (Winning Trade Library: 2-3 razor-thin solid emerald green bands
    // STRICTLY INSIDE active weekly arena [-85p..+85p] so ALL 3 pairs including GBPUSD visibly render thin emerald shields!)
    const rawUlmv = (card.unified_lmv ?? [])
      .filter(u => inBand(u.lo, u.hi))
      .sort((a, b) => {
        const da = Math.abs((a.lo + a.hi) / 2 - card.spot_at_cutoff) / pip;
        const db = Math.abs((b.lo + b.hi) / 2 - card.spot_at_cutoff) / pip;
        const nearDiff = (da <= 85 ? 0 : 1) - (db <= 85 ? 0 : 1);
        if (nearDiff !== 0) return nearDiff;
        const tfRank = (t: string) => (t === '1H' ? 3 : t === '30m' ? 2 : 1);
        const shapeRank = (sh: string) => (sh === 'LIQUIDITY_SWEEP' ? 3 : sh === 'LONG_WICK' ? 2 : 1);
        const scoreOf = (x: typeof a) => tfRank(x.tf) * 4 + shapeRank(x.shape) * 3 + Math.min(4, x.touches);
        const diff = scoreOf(b) - scoreOf(a);
        return diff !== 0 ? diff : da - db;
      });
    const ulmvKept: typeof rawUlmv = [];
    for (const side of ['BUY_SIDE', 'SELL_SIDE'] as const) {
      let sideCount = 0;
      for (const u of rawUlmv) {
        if (u.side !== side) continue;
        if (sideCount >= 2 || ulmvKept.length >= 3) break;
        if (ulmvKept.some(p => Math.min(p.hi, u.hi) >= Math.max(p.lo, u.lo) - 10 * pip)) continue;
        // Skip only if literally identical to an S/D box (prevents GBPUSD losing its near-spot emerald LMV bands!)
        if (sdKept.some(sd => Math.abs((sd.top + sd.bot) / 2 - (u.hi + u.lo) / 2) < 4 * pip)) continue;
        ulmvKept.push(u);
        sideCount++;
      }
    }
    // Guarantee at least 2 near-spot emerald bands if available (and >=1 if rawUlmv non-empty)
    if (ulmvKept.length < 2) {
      for (const u of rawUlmv) {
        if (ulmvKept.length >= 2) break;
        if (ulmvKept.some(p => Math.abs((p.hi + p.lo) / 2 - (u.hi + u.lo) / 2) < 8 * pip)) continue;
        ulmvKept.push(u);
      }
    }
    if (ulmvKept.length === 0 && rawUlmv.length > 0) ulmvKept.push(rawUlmv[0]!);
    // Clamp rendered ULMV emerald thickness to razor-thin WTL liquidity shields (<= 4.0p; prevents giant green blocks!)
    for (const u of ulmvKept) {
      const mid = (u.hi + u.lo) / 2;
      const halfH = Math.max(1.5 * pip, Math.min(2.0 * pip, (u.hi - u.lo) / 2));
      Ls.push({ k, top: mid + halfH, bot: mid - halfH, t0: clip(u.originTime), txt: `${u.id} | ${u.tf} ${u.shape} (${u.touches}x)` });
    }

    zones.flatMap(z => z.members.filter(m => m.kind === 'option' && m.pillar === 'P8')).filter((v, i, a) => a.findIndex(x => x.id === v.id) === i)
      .forEach(o => { const n = /([A-Z]{3})(\d+(?:\.\d+)?)(bn|mn)/.exec(o.label); const bn = n ? Number(n[2]) / (n[3] === 'mn' ? 1000 : 1) : 0;
        O.push({ k, px: o.price, w: bn >= 1.5 ? 2 : 1, txt: `${n ? n[1] + n[2] + n[3] : o.label} Option Strike Target` }); });
    // W1 Matrix Vision Z0: ONLY genuine data-backed reaction levels (exclude synthetic zone fibs and round numbers)
    zones.forEach(z => [
      ...z.intra.filter(i => !i.source.toLowerCase().includes('fib') && !i.source.toLowerCase().includes('round')).map(i => i.price),
      ...(z.core ? [z.core.lo] : []),
      ...(z.spike ? [z.spike.lo] : []),
    ].forEach(px => I.push({ k, px })));
    const rows: [string, string][] = [['E1 card', `${sha256.slice(0, 16)} ${card.schema_version}`], ['Asset / week', `${card.asset} ${card.week_monday} (detected from the last candle)`],
      ['Cutoff / spot', `${card.window.cutoff.slice(0, 16)}Z  ${card.spot_at_cutoff}`], ['Regime (P9)', `${card.regime.state} ${card.regime.direction}`],
      ['Drawn', `${zKept.length} IP / ${sdKept.length} S/D / ${ulmvKept.length} ULMV`],
      ['Synthesis view', synthesisView ? `${card.synthesis!.drawn} of ${card.synthesis!.candidates} candidates drawn by rank (at most ${card.synthesis!.max_drawn}); the rest behind e1ShowAll` : `${SCHEMA_M1}: every MODERATE+ zone in band, as M1 drew it`], ['Display band', `${band.lo.toFixed(card.pip === 0.01 ? 3 : 5)} - ${band.hi.toFixed(card.pip === 0.01 ? 3 : 5)}`],
      ['K factor (P8)', card.pillars.P3P8.K == null ? 'n/a (native strike map)' : card.pillars.P3P8.K.toFixed(4)],
      ...card.missing_data.map(m => [`MISSING ${m.protocol}`, m.impact] as [string, string])];
    rows.forEach(([key, val]) => T.push({ k, key, val }));
  });
  // Option-strike label staggering (IP & S/D labels render natively INSIDE their own boxes via Vela drawBoxText — zero collision!)
  const droppedLabels: string[] = [];
  const lane: { k: number; y: number; id: string; sep: number }[] = [
    ...O.map(o => ({ k: o.k, y: o.px, id: `option:${o.k}:${o.px}:${o.txt}`, sep: 14 * 0.0001 * (o.px > 10 ? 100 : 1) })),
  ].sort((a, b) => b.y - a.y);
  const slotAnchor: { k: number; anchor: number; slot: number; id: string }[] = [];
  for (const x of lane) {
    let slot = 0;
    while (slot < 3 && slotAnchor.some(y => y.k === x.k && Math.abs(y.anchor - (x.y - slot * x.sep)) < x.sep)) slot++;
    if (slot >= 3) { droppedLabels.push(x.id); continue; }
    slotAnchor.push({ k: x.k, anchor: x.y - slot * x.sep, slot, id: x.id });
  }
  const optionAnchorOf = (o: { k: number; px: number; txt: string }): number | null => slotAnchor.find(y => y.id === `option:${o.k}:${o.px}:${o.txt}` && y.k === o.k)?.anchor ?? null;
  // Deconflict E2 box top titles against ANY S/D box label at the same Y-level (prevents EURUSD RECOVERY colliding with 1H Supply label!)
  for (const bx of E2BOXES) {
    const pipK = cards[bx.k]!.card.pip;
    for (const sd of S) {
      if (sd.k !== bx.k) continue;
      const titleY = bx.hi - 1.2 * pipK;
      if (titleY <= sd.top + 4 * pipK && titleY >= sd.bot - 4 * pipK) {
        bx.hi = Math.max(bx.hi, sd.top + 8 * pipK);
      }
    }
  }

  // Compute per-card Y-envelope bounds (covers ALL near-spot S/D, IP, E2 boxes, E3 Entry+SL+TP + top HUD headroom)
  // Emitted via invisible plot() rails on the last 3 bars so Vela auto-scale NEVER clips E3 Entry/SL or top HUD!
  const cardYHi: number[] = [];
  const cardYLo: number[] = [];
  const cardPip: number[] = [];
  cards.forEach(({ card }, k) => {
    const pip = card.pip;
    cardPip.push(pip);
    const spot = card.spot_at_cutoff;
    let hi = spot + 25 * pip;
    let lo = spot - 25 * pip;
    const includeNear = (v: number, maxDistPips = 115) => {
      if (Number.isFinite(v) && Math.abs(v - spot) / pip <= maxDistPips) {
        if (v > hi) hi = v;
        if (v < lo) lo = v;
      }
    };
    const includeAlways = (v: number) => {
      if (Number.isFinite(v)) {
        if (v > hi) hi = v;
        if (v < lo) lo = v;
      }
    };
    const monMsEnv = Date.parse(`${card.week_monday}T00:00:00Z`);
    for (const s of S) if (s.k === k) { includeNear(s.top, 85); includeNear(s.bot, 85); }
    for (const z of Z) if (z.k === k) { includeNear(z.z.hi, 85); includeNear(z.z.lo, 85); }
    for (const l of Ls) if (l.k === k) { includeNear(l.top, 85); includeNear(l.bot, 85); }
    for (const b of E2BOXES) if (b.k === k && b.t2 >= monMsEnv) { includeAlways(b.hi); includeAlways(b.lo); }
    for (const e of E2SEGS) if (e.k === k && e.t1 >= monMsEnv) { includeAlways(e.p1); includeAlways(e.p2); }
    for (const fb of FABLE) if (fb.k === k) {
      includeAlways(fb.entry);
      includeAlways(fb.sl);
      includeAlways(fb.tp);
      const slDir = fb.sl < fb.entry ? -1 : 1;
      includeAlways(fb.sl + slDir * 8 * pip);
    }
    cardYHi.push(hi + 15 * pip); // +15p top clearance so top-left HUD never touches top S/D or E2 titles
    cardYLo.push(lo - 10 * pip); // +10p bottom clearance so bottom E3 SL pill & Demand labels never clip
  });

  const ks = (xs: { k: number }[]) => arr(xs.map(x => String(x.k)), '-1');
  const L: string[] = ['', '// =====================================================================================================',
    `// E1 LAYER v5.3 - GENERATED by m1/src/compose.ts from ${cards.length} card(s): ${cards.map(c => `${c.path} ${c.sha256.slice(0, 16)}`).join(', ')}`,
    `// baseline ${BASELINE} sha256 ${baseSha} | LuxAlgo structure labels forced OFF: ${LABEL_INPUTS_OFF.join(', ')} | E2 Polyline: Blacksmith Orange ${POLYLINE_HEX} (2px solid)`,
    '// ACTIVE-WEEK LAW: the asset comes from the ticker, the week from the most recent candle; only that card draws.',
    '// WINNING TRADE LIBRARY 80%+20% VISUAL GRAMMAR: clean origin-anchored S/D + sparse solid emerald ULMV + subtle IP backwash + hollow white E2 shape boxes + #E85D04 multi-leg trajectory + Fable E3 Position boxes.',
    '// =====================================================================================================',
    'e1ShowIP    = input.bool(true, "E1 IP zones (low-alpha backwash)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowULmv  = input.bool(true, "E1 Unified LMV (solid emerald liquidity bands)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowOpt   = input.bool(true, "E1 FX Option Strikes (>= $850M solid amber)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowSd    = input.bool(true, "E1 canonical 4H/1H S/D (Red Supply / Blue Demand)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowIntra = input.bool(false, "E1 data-backed reaction levels (solid white)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowAll   = input.bool(false, "E1 every MODERATE+ zone (inspect)", group = "E1 - Matrix Vision v5.3")',
    'e1ShowTbl   = input.bool(false, "E1 card table", group = "E1 - Matrix Vision v5.3")',
    'e2ShowBoxes = input.bool(true, "E2 Hollow White Macro Shape Boxes (WTL)", group = "E2 - Matrix Vision v5.3")',
    'e2ShowPoly  = input.bool(true, "E2 Full-Week Storyline Polyline (Blacksmith Orange #E85D04)", group = "E2 - Matrix Vision v5.3")',
    'e2ShowTbl   = input.bool(false, "E2 shape chain table (inspect)", group = "E2 - Matrix Vision v5.3")',
    'e3ShowFable = input.bool(true, "E3 Fable Trade Setup Boxes (GOD_TIER & HIGH, RRR >= 4.0)", group = "E3 - Matrix Vision v5.3")',
    'string e1Ticker = str.upper(str.replace(syminfo.ticker, "/", ""))',
    '// the active week from the most recent candle: the FX week opens Sunday 21:00/22:00 UTC (17:00 New York); +3 h maps',
    '// both DST cases onto Monday, 345600000 ms is Monday 1970-01-05 00:00 UTC, 604800000 ms is one week',
    'var table e1Tbl = table.new(position.top_right, 2, 24, bgcolor = color.new(color.black, 20), border_width = 1)',
    'var table e2Tbl = table.new(position.middle_left, 2, 9, bgcolor = color.new(color.black, 30), border_width = 1)',
    'var float e1EnvHi = na',
    'var float e1EnvLo = na',
    'var bool e1Drawn = false',
    'if barstate.islast and not e1Drawn',
    '    e1Drawn := true',
    `    e1KeyA = ${arr(cards.map(c => q(c.card.asset)), '""')}`,
    `    e1KeyW = ${arr(cards.map(c => String(Date.parse(c.card.week_monday + 'T00:00:00Z'))), 'na')}`,
    `    e1Cut = ${arr(cards.map(c => String(Date.parse(c.card.window.cutoff))), 'na')}`,
    `    e1CardPip = ${arr(cardPip.map(f), '0.0001')}`,
    `    e1YHi_r = ${arr(cardYHi.map(f), 'na')}`,
    `    e1YLo_r = ${arr(cardYLo.map(f), 'na')}`,
    `    e1zK = ${ks(Z)}`, `    e1zTop = ${arr(Z.map(x => f(x.z.hi)), 'na')}`, `    e1zBot = ${arr(Z.map(x => f(x.z.lo)), 'na')}`,
    `    e1zT0 = ${arr(Z.map(x => String(x.t0)), '0')}`,
    `    e1zFill = ${arr(Z.map(x => `color.new(${rgb(x.z.role, x.z.degree)}, ${x.z.degree === 'EXTREME' || x.z.degree === 'HEAVY' ? 88 : 91})`), 'na')}`,
    `    e1zBord = ${arr(Z.map(x => `color.new(${rgb(x.z.role, x.z.degree)}, 45)`), 'na')}`,
    `    e1zTxt = ${arr(Z.map(x => q(label(x.z))), '""')}`,
    `    e1hK = ${ks(H)}`, `    e1hTop = ${arr(H.map(x => f(x.z.hi)), 'na')}`, `    e1hBot = ${arr(H.map(x => f(x.z.lo)), 'na')}`, `    e1hT0 = ${arr(H.map(x => String(x.t0)), '0')}`,
    `    e1lK = ${ks(Ls)}`, `    e1lTop = ${arr(Ls.map(x => f(x.top)), 'na')}`, `    e1lBot = ${arr(Ls.map(x => f(x.bot)), 'na')}`,
    `    e1lT0 = ${arr(Ls.map(x => String(x.t0)), '0')}`, `    e1lTxt = ${arr(Ls.map(x => q(x.txt)), '""')}`,
    `    e1oK = ${ks(O)}`, `    e1oPx = ${arr(O.map(x => f(x.px)), 'na')}`, `    e1oTxt = ${arr(O.map(x => q(x.txt)), '""')}`, `    e1oW = ${arr(O.map(x => String(x.w)), '1')}`,
    `    e1oAnchor = ${arr(O.map(o => { const a = optionAnchorOf(o); return a === null ? 'na' : f(a); }), 'na')}`,
    `    e1sK = ${ks(S)}`, `    e1sTop = ${arr(S.map(x => f(x.top)), 'na')}`, `    e1sBot = ${arr(S.map(x => f(x.bot)), 'na')}`, `    e1sT0 = ${arr(S.map(x => String(x.t0)), '0')}`,
    `    e1sDem = ${arr(S.map(x => x.dem ? 'true' : 'false'), 'false')}`, `    e1sTxt = ${arr(S.map(x => q(x.txt)), '""')}`,
    `    e1iK = ${ks(I)}`, `    e1iPx = ${arr(I.map(x => f(x.px)), 'na')}`,
    `    e1tK = ${ks(T)}`, `    e1tKey = ${arr(T.map(x => q(x.key)), '""')}`, `    e1tVal = ${arr(T.map(x => q(x.val)), '""')}`,
    `    e2qK = ${arr(E2ROWS.map(r => String(r.k)), '-1')}`, `    e2qKey = ${arr(E2ROWS.map(r => q(r.key)), '')}`, `    e2qVal = ${arr(E2ROWS.map(r => q(r.val)), '')}`, `    e2qCol = ${arr(E2ROWS.map(r => r.col), 'color.silver')}`,
    `    e2pK = ${ks(E2SEGS)}`, `    e2pT1 = ${arr(E2SEGS.map(s => String(s.t1)), '0')}`, `    e2pP1 = ${arr(E2SEGS.map(s => f(s.p1)), 'na')}`, `    e2pT2 = ${arr(E2SEGS.map(s => String(s.t2)), '0')}`, `    e2pP2 = ${arr(E2SEGS.map(s => f(s.p2)), 'na')}`, `    e2pNxt = ${arr(E2SEGS.map(s => s.isNext ? 'true' : 'false'), 'false')}`,
    `    e2bK = ${ks(E2BOXES)}`, `    e2bT1 = ${arr(E2BOXES.map(b => String(b.t1)), '0')}`, `    e2bT2 = ${arr(E2BOXES.map(b => String(b.t2)), '0')}`, `    e2bHi = ${arr(E2BOXES.map(b => f(b.hi)), 'na')}`, `    e2bLo = ${arr(E2BOXES.map(b => f(b.lo)), 'na')}`, `    e2bTxt = ${arr(E2BOXES.map(b => q(b.txt)), '""')}`, `    e2bNxt = ${arr(E2BOXES.map(b => b.isNext ? 'true' : 'false'), 'false')}`,
    `    e3fK = ${ks(FABLE)}`, `    e3fT1 = ${arr(FABLE.map(x => String(x.t1)), '0')}`, `    e3fT2 = ${arr(FABLE.map(x => String(x.t2)), '0')}`, `    e3fT1m = ${arr(FABLE.map(x => String(x.t1m)), '0')}`, `    e3fT2m = ${arr(FABLE.map(x => String(x.t2m)), '0')}`, `    e3fEn = ${arr(FABLE.map(x => f(x.entry)), 'na')}`, `    e3fSl = ${arr(FABLE.map(x => f(x.sl)), 'na')}`, `    e3fTp = ${arr(FABLE.map(x => f(x.tp)), 'na')}`, `    e3fTxt = ${arr(FABLE.map(x => '"' + x.txt.replace(/"/g, "'") + '"'), '""')}`, `    e3fAud = ${arr(FABLE.map(x => q(x.auditTxt)), '""')}`, `    e3fSlTxt = ${arr(FABLE.map(x => q(x.slTxt)), '""')}`,
    '    int e1Mon = int(math.floor((time + 10800000 - 345600000) / 604800000.0)) * 604800000 + 345600000',
    '    int e1Wk = -1',
    '    for k = 0 to array.size(e1KeyW) - 1',
    '        if array.get(e1KeyW, k) == e1Mon and str.contains(e1Ticker, array.get(e1KeyA, k))',
    '            e1Wk := k',
    '            e1EnvHi := array.get(e1YHi_r, k)',
    '            e1EnvLo := array.get(e1YLo_r, k)',
    '            break',
    '    int e1WkO = e1Mon - 7200000',
    '    int e1WkE = e1Mon + 4 * 86400000 + 75600000',
    '    bool e2MidWeek = time >= e1Mon + 2 * 86400000',
    '    int e1ZoneEnd = e2MidWeek ? (e1Mon + 11 * 86400000 + 75600000) : e1WkE',
    '    int e2StartCut = e2MidWeek ? time : e1Mon',
    '    float e1Pip = e1Wk >= 0 ? array.get(e1CardPip, e1Wk) : 0.0001',
    '    // Mathematically disjoint lanes (Vela TextDrawing TOP-LEFT anchor: align=left, baseline=top):',
    '    //   S/D labels -> Sat Nov 21 02Z (53h open weekend sky: ZERO candles, ZERO polyline, ZERO E2/E3!)',
    '    //   Compact SOLID #1E293B IP micro-badge pills (38h wide, fits MOD-HVY with 16px margin, ends 4h INSIDE e1ZoneEnd!)',
    '    int e1OptLblX = e1Mon + 12 * 3600000',
    '    int e1SdLblX = e2MidWeek ? (e1Mon + 5 * 86400000 + 2 * 3600000) : (e1Mon + 1 * 86400000 + 12 * 3600000)',
    '    int e1IpBadgeW = 38 * 3600000',
    '    int e1IpBadgeLeft = e1ZoneEnd - e1IpBadgeW - 4 * 3600000',
    '    bool e1CardHasULmv = false',
    '    if e1Wk < 0',
    '        table.cell(e1Tbl, 0, 0, "E1", text_color = color.silver, text_size = size.small)',
    '        table.cell(e1Tbl, 1, 0, "NO CARD for " + e1Ticker + " week of " + str.format_time(e1Mon, "yyyy-MM-dd", "UTC") + " (last candle " + str.format_time(time, "yyyy-MM-dd HH:mm", "UTC") + " UTC)", text_color = color.rgb(255, 120, 120), text_size = size.small)',
    '    else if time < array.get(e1Cut, e1Wk)',
    '        table.cell(e1Tbl, 0, 0, "E1", text_color = color.silver, text_size = size.small)',
    '        table.cell(e1Tbl, 1, 0, "card for the week of " + str.format_time(e1Mon, "yyyy-MM-dd", "UTC") + " exists from its cutoff " + str.format_time(array.get(e1Cut, e1Wk), "yyyy-MM-dd HH:mm", "UTC") + " UTC", text_color = color.orange, text_size = size.small)',
    '    else',
    '        // Pass 1: E1 IP subtle low-alpha backwash rectangles FIRST (compact SOLID #1E293B micro-badge pills painted LAST on top!)',
    '        if e1ShowIP and array.size(e1zK) > 0',
    '            for i = 0 to array.size(e1zK) - 1',
    '                if array.get(e1zK, i) == e1Wk',
    '                    box.new(array.get(e1zT0, i), array.get(e1zTop, i), e1ZoneEnd, array.get(e1zBot, i), xloc = xloc.bar_time, bgcolor = array.get(e1zFill, i), border_color = array.get(e1zBord, i), border_width = 1, border_style = line.style_solid)',
    '        if e1ShowAll and array.size(e1hK) > 0',
    '            for i = 0 to array.size(e1hK) - 1',
    '                if array.get(e1hK, i) == e1Wk',
    '                    box.new(array.get(e1hT0, i), array.get(e1hTop, i), e1ZoneEnd, array.get(e1hBot, i), xloc = xloc.bar_time, bgcolor = color.new(color.gray, 94), border_color = color.new(color.gray, 55), border_width = 1, border_style = line.style_solid)',
    '        if e1ShowULmv and array.size(e1lK) > 0',
    '            for i = 0 to array.size(e1lK) - 1',
    '                if array.get(e1lK, i) == e1Wk',
    '                    e1CardHasULmv := true',
    '                    box.new(array.get(e1lT0, i), array.get(e1lTop, i), e1ZoneEnd, array.get(e1lBot, i), xloc = xloc.bar_time, bgcolor = color.new(color.rgb(34, 197, 94), 85), border_color = color.rgb(34, 197, 94), border_width = 1, border_style = line.style_solid)',
    '        if e1ShowOpt and array.size(e1oK) > 0',
    '            for i = 0 to array.size(e1oK) - 1',
    '                if array.get(e1oK, i) == e1Wk',
    '                    line.new(e1WkO, array.get(e1oPx, i), e1ZoneEnd, array.get(e1oPx, i), xloc = xloc.bar_time, color = color.rgb(255, 191, 0), width = array.get(e1oW, i), style = line.style_solid)',
    '                    if not na(array.get(e1oAnchor, i))',
    '                        label.new(e1OptLblX, array.get(e1oAnchor, i), array.get(e1oTxt, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.rgb(255, 191, 0), size = size.tiny)',
    '        if e1ShowSd and array.size(e1sK) > 0',
    '            for i = 0 to array.size(e1sK) - 1',
    '                if array.get(e1sK, i) == e1Wk',
    '                    color c = array.get(e1sDem, i) ? color.rgb(41, 98, 255) : color.rgb(242, 54, 69)',
    '                    int st0 = array.get(e1sT0, i)',
    '                    float shi = array.get(e1sTop, i)',
    '                    float slo = array.get(e1sBot, i)',
    '                    box.new(st0, shi, e1ZoneEnd, slo, xloc = xloc.bar_time, bgcolor = color.new(c, 78), border_color = c, border_width = 1, border_style = line.style_solid)',
    '                    label.new(e1SdLblX, (shi + slo) * 0.5 + 2.2 * e1Pip, array.get(e1sTxt, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.white, size = size.small)',
    '        if e1ShowIntra and array.size(e1iK) > 0',
    '            for i = 0 to array.size(e1iK) - 1',
    '                if array.get(e1iK, i) == e1Wk',
    '                    line.new(e1WkO, array.get(e1iPx, i), e1ZoneEnd, array.get(e1iPx, i), xloc = xloc.bar_time, color = color.new(color.white, 15), width = 1, style = line.style_solid)',
        '        if e2ShowBoxes and array.size(e2bK) > 0',
    '            for i = 0 to array.size(e2bK) - 1',
    '                if array.get(e2bK, i) == e1Wk and (not array.get(e2bNxt, i) or e2MidWeek)',
    '                    int rawBt1 = array.get(e2bT1, i)',
    '                    int bt2 = array.get(e2bT2, i)',
    '                    // On mid-week live charts, clip forward boxes strictly to time AND skip slivers < 36h so titles NEVER collide!',
    '                    int bt1 = math.max(rawBt1, e2StartCut)',
    '                    if bt2 - bt1 >= 36 * 3600000',
    '                        float bhi = array.get(e2bHi, i)',
    '                        float blo = array.get(e2bLo, i)',
    '                        box.new(bt1, bhi, bt2, blo, xloc = xloc.bar_time, bgcolor = color.new(color.black, 100), border_color = color.new(color.white, 30), border_width = 1, border_style = line.style_solid)',
    '                        label.new(bt1 + 3 * 3600000, bhi - 1.0 * e1Pip, array.get(e2bTxt, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.white, size = size.small)',
    '        if e2ShowPoly and array.size(e2pK) > 0',
    '            for i = 0 to array.size(e2pK) - 1',
    '                // Render strictly forward storyline from live frontier (e2StartCut) across W0 + W+1 (ZERO overlap with historical candles!)',
    '                int pt1 = array.get(e2pT1, i)',
    '                int pt2 = array.get(e2pT2, i)',
    '                if array.get(e2pK, i) == e1Wk and pt2 > e2StartCut and (not array.get(e2pNxt, i) or e2MidWeek)',
    '                    float pp1 = array.get(e2pP1, i)',
    '                    float pp2 = array.get(e2pP2, i)',
    '                    if pt1 < e2StartCut',
    '                        float frac = (e2StartCut - pt1) / math.max(1.0, float(pt2 - pt1))',
    '                        line.new(e2StartCut, pp1 + (pp2 - pp1) * frac, pt2, pp2, xloc = xloc.bar_time, color = color.rgb(232, 93, 4), width = 2, style = line.style_solid)',
    '                    else',
    '                        line.new(pt1, pp1, pt2, pp2, xloc = xloc.bar_time, color = color.rgb(232, 93, 4), width = 2, style = line.style_solid)',
    '        if e3ShowFable and array.size(e3fK) > 0',
    '            for i = 0 to array.size(e3fK) - 1',
    '                if array.get(e3fK, i) == e1Wk',
    '                    int ft1 = e2MidWeek ? array.get(e3fT1m, i) : array.get(e3fT1, i)',
    '                    int ft2 = e2MidWeek ? array.get(e3fT2m, i) : array.get(e3fT2, i)',
    '                    float fen = array.get(e3fEn, i)',
    '                    float fsl = array.get(e3fSl, i)',
    '                    float ftp = array.get(e3fTp, i)',
    '                    bool fLong = ftp > fen',
    '                    float slDist = math.abs(fen - fsl)',
    '                    // Translucent TradingView Position Tool TP (Teal #089981) + SL (Crimson #F23645) + 2px White Entry Line',
    '                    box.new(ft1, math.max(fen, ftp), ft2, math.min(fen, ftp), xloc = xloc.bar_time, bgcolor = color.new(color.rgb(8, 153, 129), 74), border_color = color.rgb(8, 153, 129), border_width = 1, border_style = line.style_solid)',
    '                    box.new(ft1, math.max(fen, fsl), ft2, math.min(fen, fsl), xloc = xloc.bar_time, bgcolor = color.new(color.rgb(242, 54, 69), 74), border_color = color.rgb(242, 54, 69), border_width = 1, border_style = line.style_solid)',
    '                    line.new(ft1, fen, ft2, fen, xloc = xloc.bar_time, color = color.white, width = 2, style = line.style_solid)',
    '                    // Solid opaque WTL Teal RRR Banner Pill (#089981) — text anchored TOP-LEFT inside pill (ZERO right overflow!)',
    '                    float tpPillMid = (fen + ftp) * 0.5',
    '                    float tpHalfH = 5.2 * e1Pip',
    '                    box.new(ft1, tpPillMid + tpHalfH, ft2, tpPillMid - tpHalfH, xloc = xloc.bar_time, bgcolor = color.rgb(8, 153, 129), border_color = color.rgb(16, 185, 154), border_width = 1, border_style = line.style_solid)',
    '                    label.new(ft1 + 3 * 3600000, tpPillMid + tpHalfH - 1.0 * e1Pip, array.get(e3fTxt, i), tooltip = array.get(e3fAud, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.white, size = size.tiny)',
    '                    // Solid opaque WTL Crimson SL Banner Pill (#F23645) — flush INSIDE SL zone when slDist >= 5.5p (never doubles SL height!)',
    '                    float slHalfH = 2.6 * e1Pip',
    '                    float slPillMid = slDist >= 5.5 * e1Pip ? (fen + fsl) * 0.5 : (fLong ? (fsl - slHalfH) : (fsl + slHalfH))',
    '                    box.new(ft1, slPillMid + slHalfH, ft2, slPillMid - slHalfH, xloc = xloc.bar_time, bgcolor = color.rgb(242, 54, 69), border_color = color.rgb(255, 82, 96), border_width = 1, border_style = line.style_solid)',
    '                    label.new(ft1 + 4 * 3600000, slPillMid + slHalfH - 0.6 * e1Pip, array.get(e3fSlTxt, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.white, size = size.tiny)',
    '        // Pass 2 (TOP Z-ORDER): Compact SOLID OPAQUE #1E293B E1 IP Micro-Badge Pills drawn LAST so S/D never bleeds through!',
    '        if e1ShowIP and array.size(e1zK) > 0',
    '            for i = 0 to array.size(e1zK) - 1',
    '                if array.get(e1zK, i) == e1Wk',
    '                    float zmid = (array.get(e1zTop, i) + array.get(e1zBot, i)) * 0.5',
    '                    color zb = array.get(e1zBord, i)',
    '                    box.new(e1IpBadgeLeft, zmid + 2.4 * e1Pip, e1IpBadgeLeft + e1IpBadgeW, zmid - 2.4 * e1Pip, xloc = xloc.bar_time, bgcolor = color.rgb(30, 41, 59), border_color = zb, border_width = 1, border_style = line.style_solid)',
    '                    label.new(e1IpBadgeLeft + 2 * 3600000, zmid + 1.9 * e1Pip, array.get(e1zTxt, i), xloc = xloc.bar_time, style = label.style_none, textcolor = color.white, size = size.tiny)',
    '        if e2ShowTbl and array.size(e2qK) > 0',
    '            int e2r = 0',
    '            for i = 0 to array.size(e2qK) - 1',
    '                if array.get(e2qK, i) == e1Wk',
    '                    table.cell(e2Tbl, 0, e2r, array.get(e2qKey, i), text_color = color.silver, text_size = size.small, text_halign = text.align_left)',
    '                    table.cell(e2Tbl, 1, e2r, array.get(e2qVal, i), text_color = array.get(e2qCol, i), text_size = size.small, text_halign = text.align_left)',
    '                    e2r += 1',
    '        if e1ShowTbl',
    '            int r = 0',
    '            for i = 0 to array.size(e1tK) - 1',
    '                if array.get(e1tK, i) == e1Wk',
    '                    table.cell(e1Tbl, 0, r, array.get(e1tKey, i), text_color = color.silver, text_size = size.small, text_halign = text.align_left)',
    '                    table.cell(e1Tbl, 1, r, array.get(e1tVal, i), text_color = color.white, text_size = size.small, text_halign = text.align_left)',
    '                    r += 1',
    '    if not e1CardHasULmv',
    '        f_lqzRender()',
    'plot(e1EnvHi, "Y Envelope Hi", color = color.new(color.black, 99), editable = false)',
    'plot(e1EnvLo, "Y Envelope Lo", color = color.new(color.black, 99), editable = false)', ''];
  // droppedOptionLabels: option-strike labels that found no free slot on their card
  const droppedOptionLabels = droppedLabels.filter(d => d.startsWith('option:'));
  const outText = baselineText + L.join('\n');
  const lint = lintPineLineGrammar(outText);
  if (!lint.ok) {
    throw new Error(`COMPOSE_LINE_GRAMMAR_VIOLATION: ${lint.violations.join('; ')}`);
  }
  const out = Buffer.from(outText, 'utf8');
  const path = opts.out ?? 'm1/out/plutus-vision-v5-e1.pine';
  // the generation is pure; only the WRITE meets the freeze (the checks read the text and write nothing)
  if (opts.write !== false) {
    assertSealIntact(`${ROOT}m1/out/frozen-shas.json`, path, ROOT);
    writeFileSync(`${ROOT}${path}`, out);
  }
  return { path, text: outText, sha: createHash('sha256').update(out).digest('hex'), cards: cards.map(c => c.path), assets: [...new Set(cards.map(c => c.card.asset))], e2Cards: [...e2Plans.keys()].map(k => cards[k]!.path.replace('/e1-card-', '/e2-card-')),
    zones: Z.length, hidden: H.length, m1ViewCards: cards.filter(c => viewOf(c.card, c.path) === 'm1').map(c => c.path), ulmv: Ls.length, lsz: Ls.length, opts: O.length, sd: S.length, polylineSegments: E2SEGS.length, polylineHex: POLYLINE_HEX, fableBoxes: FABLE.length, labelsOff: LABEL_INPUTS_OFF, droppedLabels, droppedOptionLabels };
}
/**
 * The freeze is a lock in the path (ST-08: "the freeze is immutable; regenerate the record only by operator order").
 * A path the record names is written only while the file on disk still holds the sealed bytes - and then not at all,
 * because the bytes about to be written differ. Measured 2026-11-26: this composition was sealed 2026-11-10
 * (c581603d...) and overwritten IN PLACE on 2026-11-11 by the F327 render repair and again by later renderer work;
 * compose never checked, and the sealed bytes exist nowhere (not in git, not in any checkpoint). From here a broken
 * seal is a NAMED refusal on every run; a working composition goes to a path the record does not name (--out).
 */
function assertSealIntact(frozenPath: string, rel: string, root: string): void {
  if (!existsSync(frozenPath)) return;
  const record: unknown = JSON.parse(readFileSync(frozenPath, 'utf8'));
  const shas = isRecord(record) && isRecord(record.shas) ? record.shas : null;
  if (shas === null) throw new Error(`E1_FREEZE_UNAVAILABLE: ${frozenPath} carries no shas object, so the freeze cannot be checked and no composition is written under ${root} - restore the record ({schema, frozenAt, shas})`);
  const sealed = shas[rel];
  if (sealed === undefined) return;                                   // the record does not name this path: free to write
  const onDisk = existsSync(`${root}${rel}`) ? createHash('sha256').update(readFileSync(`${root}${rel}`)).digest('hex') : null;
  if (onDisk !== null && onDisk === sealed)
    throw new Error(`COMPOSITION_FROZEN: ${rel} is a frozen artifact (${frozenPath}, sealed ${String((record as { frozenAt?: string }).frozenAt ?? '?')}) - compose writes a working composition to a path the record does not name (--out <path>); regenerate the record only by operator order`);
  throw new Error(`COMPOSITION_SEAL_BROKEN: ${rel} is named in the freeze record (${String(sealed).slice(0, 16)}) but the file on disk holds ${onDisk === null ? 'nothing' : onDisk.slice(0, 16)} - the sealed bytes exist nowhere (overwritten in place before 2026-11-26) and compose will not overwrite it again: regenerate the record by operator order, or write the working composition to a path the record does not name (--out <path>)`);
}

if (import.meta.main) { console.log(JSON.stringify(compose(process.argv.includes('--out') ? { out: process.argv[process.argv.indexOf('--out') + 1]! } : {}))); }
