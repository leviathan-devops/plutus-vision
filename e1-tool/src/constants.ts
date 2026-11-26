/**
 * constants.ts - every number of the tool, each with the row of its derivation table
 * (derivations.md, the table of design/DESIGN_BLUEPRINT_E1_ZONE_TOOL_v1.md section 5).
 * C-xx: quoted from Original_Canon_Data/Trident_System_Prompt_v5.3.3_DOWNLOAD_ME.md (line cited).
 * U-xx: undefined in the prompt; the proposed value the operator's approval put in force.
 * M-xx: measured on this host on 2026-11-24; K-xx: a host fact. Q-xx: a blueprint ruling.
 * derivations.md is the gate's copy: a constant here without a row there fails the gate.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------------------------- paths and hosts
export const TOOL_ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."); // K-11: the tool package root
export const PV_ROOT = join(TOOL_ROOT, ".."); // K-12: the PLUTUS_VISION project root
export const JUDGE_URL = "http://127.0.0.1:8090/v1/systemone"; // K-01: the System One judge adapter
export const JUDGE_STATE_CAP = 24_000; // K-02: the adapter's state_char_cap
export const JUDGE_CONCURRENCY = 4; // M-01: requests in flight; the server's model batch is 32
export const STORE_DIR = "/home/leviathan/.local/share/pinebox/data/tv-bars"; // K-03: the Pinebox bar store
export const STORE_TIMEFRAMES = [15, 30, 60, 240] as const; // K-04: the stored minute timeframes
export const MIN_BARS = 300; // M-02: a store with fewer bars cannot cover the scans
export const BASELINE_FILE = join(PV_ROOT, "m1", "out", "plutus-vision-v5-e1.pine"); // K-05
export const BASELINE_LINES = 1214; // K-06: the approved baseline part
export const BASELINE_SHA256 = "5449edb136a3a342c57a70ee4cb1346c7ac694e2129f8152dc3690b526ec0d08"; // K-07
export const BASELINE_TITLE = 'indicator("Plutus Vision E1 v5", overlay = true, max_labels_count = 500, max_lines_count = 500, max_boxes_count = 500)'; // K-08
export const PINE_LIMITS = 2000; // C-19: PG6
export const FILL_TRANSPARENCY = 70; // C-19: 10.5
export const BORDER_TRANSPARENCY = 0; // C-19: 10.5
export const BORDER_WIDTH = 2; // C-19: 10.7
export const STRIKE_WIDE_USD = 1.5e9; // C-19: 10.5
export const STRIKE_COLOR = "255,200,60" as const; // C-19: 10.5
export const LADDER: Readonly<Record<"RES" | "MID" | "SUP", readonly [readonly [number, number, number], readonly [number, number, number]]>> = { RES: [[180, 40, 30], [240, 160, 90]], MID: [[255, 152, 0], [205, 117, 50]], SUP: [[0, 150, 150], [80, 210, 200]] }; // C-19: 10.5
export const LADDER_TIERS = 6; // C-19: EXTREME to MINIMAL
export const LSZ_COLORS = { STANDARD: "40,180,80", ACTIVE: "80,230,100" } as const; // C-19: 10.5
export const FORMULA_REMNANTS: readonly string[] = ["1.7361", "0.576", "50.14348112", "K /"]; // C-19: PG2, 10.13 check 3
/** C-19: 10.7 - the three fields of a zone label, ZoneName, PressureDegree and ZFP. M-22: on one line they need about 270 px and the chart shows two weeks of a zone (about 130 px), so the degree and the ZFP were cut off; one field per line fits, nothing abbreviated (PG8). The pattern reads the Pine text, where a line break is the two characters backslash-n. A ZoneName is words of capital letters joined by single spaces or hyphens: MID-RANGE SUPPORT is a name the renderer writes, and an alphabet without the hyphen counted five labels for six zones and refused three weeks (measured 2026-11-26); no leading, trailing or doubled separator. */
export const ZONE_LABEL = /^(?:[A-Z]+(?:[ -][A-Z]+)*)\\n(?:EXTREME|HEAVY|MODERATE-HEAVY|MODERATE|LIGHT|MINIMAL)\\n(?:<10%|10-25%|20-35%|30-45%|40-60%|>60%) ZFP$/;

// ---------------------------------------------------------------------------------------------- the prompt's numbers
/** C-02: lines 1059 and 1469 */
export const TOL_EXACT = 0.03;
export const TOL_ZONE = 0.1;
/** C-03: line 1059 */
export const LEGACY_BONUS = 0.5;
/** C-04: lines 1070-1088 */
export const MA_LENGTHS = [9, 10, 20, 50, 100, 200] as const;
export const MA_WEIGHT: Readonly<Record<number, number>> = { 200: 3.0, 100: 2.0, 50: 1.5, 20: 1.0, 10: 0.5, 9: 0.5 };
export const MA_CLUSTER_WIDTH = 0.15;
export const MA_POINTS = { triplePlus: 2, double: 1, single: 0.5 } as const;
/** C-05: line 1086 */
export const RECAPTURE_SESSIONS = 3;
export const RECAPTURE_BONUS = 2;
export const RECAPTURE_LENGTHS = [50, 100, 200] as const;
/** C-06: lines 1126-1128 */
export const DXY_C0 = 50.14348112;
export const DXY_WEIGHT: Readonly<Record<"EUR" | "JPY" | "GBP" | "CAD" | "SEK" | "CHF", number>> = { EUR: -0.576, JPY: 0.136, GBP: -0.119, CAD: 0.091, SEK: 0.042, CHF: 0.036 };
/** C-07: lines 1121 and 1131-1137 */
export const CONVERT_FLOOR_USD = 0.5e9;
export const TIER1_USD = 1.5e9;
export const TIER2_USD = 0.85e9;
/** C-19: Pillar 8, lines 1436-1452 */
export const STRIKE_BAND: Readonly<Record<1 | 2 | 3, number>> = { 1: 0.07, 2: 0.1, 3: 0.15 };
/** C-09: lines 1191-1195 (the tier weights; the scoring rule is lines 1195 and 1469) */
export const ANALYST_WEIGHT: Readonly<Record<1 | 2 | 3, number>> = { 1: 3.0, 2: 2.0, 3: 1.0 };
/** C-10: lines 1211-1225 */
export const SCAN_DAYS = 90;
export const SCAN_EXTENSION_DAYS = 180;
export const SCAN_EXTENSION_WITHIN = 1.0;
export const WICK_MIN = 0.15;
export const CLOSE_PCT = 0.5;
/** C-11: lines 1234-1239 */
export const OB_MAX_CANDLES = 3;
export const OB_MOVE = 1.0;
export const OB_DAYS = 5;
export const OB_HIGH_MOVE = 2.0;
export const OB_HIGH_DAYS = 10;
/** C-12: lines 1262-1300 */
export const LSZ_WIDTH = 0.05;
export const LSZ_EXTENSION = 0.1;
export const LSZ_GAP = 0.15;
export const LSZ_ACTIVE = 0.3;
/** C-13: lines 1292-1306 */
export const MAGNET_WITHIN = 0.05;
export const MAGNET_BONUS_PAIR = 1.5;
export const MAGNET_BONUS_MANY = 2.0;
export const MAGNET_BONUS_REVERSAL = 2.0;
/** C-14: lines 1318-1336 */
export const INTRA_FIB = [0.382, 0.618] as const;
export const INTRA_EDGE_PCT = 0.4;
export const INTRA_POINTS = 0.5;
/** C-15: lines 1343-1392 */
export const Z4_DAYS = 60;
export const Z4_MOVE = 0.5;
export const Z4_MAX_WIDTH = 0.4;
export const Z4_MAX_AGE_WEEKS = 3;
export const Z4_NEAR_IP = 0.5;
export const Z4_HARD_MITIGATIONS = 3;
export const Z4_BOM_MAX_MITIGATION = 1; // C-15: "a BoM zone with 0X-1X mitigation"
/** C-16: the confluence, bonus and degree tables, lines 1467-1494 */
export const DIMENSION_MAX = 2;
export const BONUS_CAP = 2.0;
export const CONFLUENT_BONUS = 2.0;
export const SWEEP_TARGET_BONUS = 1.0;
export const REVERIFICATION_MIN_USD = 0.85e9;
export const POI_CONFLUENT = 2;
export const POI_IP_ONLY = 1;
export interface DegreeRow {
  readonly min: number;
  readonly max: number;
  readonly name: "EXTREME" | "HEAVY" | "MODERATE-HEAVY" | "MODERATE" | "LIGHT" | "MINIMAL";
  readonly zfp: string;
  /** the lower bound of the failure-probability range, in percent */
  readonly failLow: number;
}
export const DEGREES: readonly DegreeRow[] = [
  { min: 12, max: 14, name: "EXTREME", zfp: "<10% ZFP", failLow: 0 },
  { min: 10, max: 11, name: "HEAVY", zfp: "10-25% ZFP", failLow: 10 },
  { min: 8, max: 9, name: "MODERATE-HEAVY", zfp: "20-35% ZFP", failLow: 20 },
  { min: 6, max: 7, name: "MODERATE", zfp: "30-45% ZFP", failLow: 30 },
  { min: 4, max: 5, name: "LIGHT", zfp: "40-60% ZFP", failLow: 40 },
  { min: 0, max: 3, name: "MINIMAL", zfp: ">60% ZFP", failLow: 60 },
];
export const BREAKOUT_RISK_PCT = 50;
/** C-17: lines 1499-1508 */
export const CLUSTER_WIDTH = 0.15;
export const TIGHT_WIDTH = 0.1;
export const GAP_MIN = 0.2;
export const GAP_SIGNALS = 2;
/** C-20: operator ruling, six zones at most */
export const ZONE_CAP = 6;
/** C-22: the control pair must separate by this much */
export const JUDGE_SEPARATION = 0.5;
export const JUDGE_MIN_CONTROLS = 3; // M-03: a family is calibrated on at least three labelled controls

// ---------------------------------------------------------------------------------------------- the undefined numbers (proposed, in force by approval)
export const SWING_NEIGHBOUR_DAYS = 1; // U-01
export const OB_BODY_PCT = 0.5; // U-02
export const Z4_HOLD_DAYS = 3; // U-04
export const Z4_MOVE_BARS = 18; // U-04: 18 four-hour bars are three trading days
export const Z4_LOOKBACK_DAYS = 5; // U-04
export const Z4_LOCAL_BARS = 2; // U-05: an origin is at a local extreme against two bars on each side
export const ROLL_HOUR_NY = 17; // U-07
export const NY_ZONE = "America/New_York"; // U-07
export const STRUCT_POINTS = { swing: 2, magnet: 2, zone4hEdge: 1, intra: INTRA_POINTS } as const; // U-10
export const ANALYST_TOL = 0.03; // U-11
export const ANALYST_WINDOW_DAYS = 7; // U-11
export const PRICE_LOW = 50; // U-12
export const PRICE_HIGH = 130; // U-12
export const BOM_MOVE = 1.0; // U-15
export const REACTION_MOVE = 0.5; // U-15
export const LSZ_SIMILAR_MIN = 0.5; // U-18
export const LSZ_SIMILAR_MAX = 2.0; // U-18
export const ANALYST_LISTING_PAGES = 12; // U-11: the most recent articles a listing is read to
export const H10_RELEASE_HOUR_NY = 16.15; // M-04: the Fed's About page, updated Mondays at 4:15 p.m.

// ---------------------------------------------------------------------------------------------- the pilot's boundaries (C-19: lines 1577 and 899-916; Q-06)
export const AS_OF_HOUR_ET = 17;
export const DAY1_CUT_HOUR_ET = 10;
export const TSL_BACK_DAYS = 14;
export const TSR_FORWARD_DAYS = 21;
/** M-21: the label anchor. 10.4 anchors labels at tsMid, which falls beyond the newest bar of the Pinebox chart (the fixture ends 2026-11-10, tsMid is 2026-11-14): the approved composition anchored labels just inside the left edge, and so does this one (U-17, open). */
export const TSLBL_AFTER_TSL_HOURS = 6;
/** M-23: the strike labels' anchor, this many days before the box start. The Pinebox renderer draws every label's text to the RIGHT of its anchor whatever its style (measured on frame 3: a label styled "right" stayed at the box start and covered two zone labels), so a strike label is moved by its anchor: its text ends where the boxes begin. */
export const STRIKE_LABEL_BEFORE_DAYS = 16;
export const SANITY_PCT = 0.03; // C-19: 10.13 check 1
export const STRIKE_NEAR_PCT = 0.005; // C-19: 10.13 check 6
export const ORDERS_INDEX_URL = "https://investinglive.com/Orders/"; // C-18: line 810
export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"] as const; // C-18: the day-page slug
export const H10_INDEX_URL = "https://www.federalreserve.gov/releases/h10/"; // C-06: line 754
export const H10_ROWS: Readonly<Record<string, string>> = { EUR: "*EMU MEMBERS", GBP: "*UNITED KINGDOM", AUD: "*AUSTRALIA", NZD: "*NEW ZEALAND", CAD: "CANADA", JPY: "JAPAN", SEK: "SWEDEN", CHF: "SWITZERLAND" }; // M-05: the release table's row labels
export const COMPONENT_PAIRS: Readonly<Record<string, "EUR" | "JPY" | "GBP" | "CAD" | "SEK" | "CHF">> = { "USD/JPY": "JPY", "GBP/USD": "GBP", "USD/CAD": "CAD", "USD/CHF": "CHF", "USD/SEK": "SEK" }; // C-06
export const R1_PAIRS: readonly string[] = ["EUR/USD", "GBP/USD", "AUD/USD"]; // C-16: Step 9.8
/** M-24: a pair's strikes lie inside a range wide enough for two decades of it - an OCR read outside it is not a
 *  strike. Measured 2026-11-26: 107.5 and 108.5 were CONFIRMED as EUR/USD strikes on a 2025 board and were stopped
 *  only by the final price sanity, after the whole run. The gate sits where a row is born: outside the range the
 *  row is UNCLEAR and named, never a row. */
export const STRIKE_RANGE: Readonly<Record<string, readonly [number, number]>> = { "EUR/USD": [0.90, 1.40], "GBP/USD": [1.10, 1.70], "AUD/USD": [0.50, 0.95], "NZD/USD": [0.45, 0.90], "USD/JPY": [90, 180], "USD/CHF": [0.70, 1.20], "USD/CAD": [1.10, 1.60], "EUR/GBP": [0.75, 0.98] };
/** M-25: the resolution every pixel rule of the board segmenter was measured at - the median width of the four fixture
 *  boards (1412, 1421, 1414, 1405 px). A board of any other width is rescaled to it once, on load, before any mask is
 *  built; for the fixtures that is a no-op within two percent. Measured 2026-11-26: a migrated 900-px board of the same
 *  layout was refused ("a glyph-shaped mark (3x8 px) stands at x=124, y=125 outside every pair column") because at
 *  its scale the day label "17/10" split at the token gap, and a lone 0 read as a mark. */
export const BOARD_REFERENCE_WIDTH = 1413;
/** U-13: the zone names of Step 7 in assignment priority; LIQUIDITY SWEEP and BREAKOUT EXTENSION need Pillar 9 and are never assigned by this tool. */
export const ZONE_NAMES = { EQUILIBRIUM: "EQUILIBRIUM ZONE", CEILING: "RESISTANCE CEILING", UPPER: "UPPER RESISTANCE", MID: "MID-RANGE SUPPORT", KEY: "KEY SUPPORT BAND" } as const;
export const SCORE_CAP = 14; // C-16: "Maximum total score: 14"
export const TIER_OVERRIDE_POINTS = 1; // C-07: "Tier 3 Override: Options-Derived dimension score = 1" (line 1141)
export const QUARTER_FIGURES: readonly number[] = [0, 0.5, 0.25, 0.75]; // C-16: the Psychological row
export const STRUCTURAL_PROXIMITY_MIN = 1; // C-16: "Proximity to anchor or structural extreme" = 1 point
export const DERIVATIVES_URLS: readonly string[] = ["https://www.theice.com/products/1216/US-Dollar-Index-Options", "https://www.cmegroup.com/markets/fx/g10/us-dollar-index.quikstrike.html"]; // C-19: Pillar 7, lines 768-769
export const TOKEN_ABSENT = "STEP_TEXT_ABSENT_IN_5_3_3"; // Q-01

// ---------------------------------------------------------------------------------------------- the reader's instrument (measured 2026-11-24)
export const BROWSER_EXPR_CAP = 20_000; // M-06: the CLI accepts an expression of at most 20,000 characters
export const PAGE_WAIT_MS = 45_000; // M-07
export const POLL_MS = 500; // M-07
export const UP_WAIT_MS = 40_000; // M-07
export const CLI_MAX_BUFFER = 96 * 1024 * 1024; // M-07
export const PINEBOX_ATTEMPTS = 3; // M-08: the page drops its socket between calls
export const PINEBOX_RETRY_MS = 2_000; // M-08
export const PAGE_ABSENT_REFUSAL = /^REFUSED\s+PAGE_ABSENT\b/; // M-08: the page drops its socket between calls; the identical call re-issued succeeds
export const VERB_TIMEOUT_REFUSAL = /^REFUSED\s+BACKEND_UNREACHABLE\b[\s\S]*rc=28/; // M-19: a verb that did not answer in time: the page may still be applying the load
/**
 * M-19: the settle interval of a Pinebox load, measured 2026-11-24. Swapping the chart to a large script
 * (the 71 KB baseline, an 88 KB composition) takes the page past the CLI's 30 s verb limit whatever came
 * before; a tiny script applies in 2 s; a script applied once reads back at once. The first apply of a
 * large script finished 60 to 110 s after its request even while it was re-issued. A load is accepted
 * only when the readback shows the expected title and drawing count.
 */
export const PINEBOX_SETTLE_MS = 60_000;
/** M-19: how many times a load is re-issued before RENDER_COUNT_MISMATCH. Measured: the first apply of a large script finished within 90 s in two runs and took longer than 120 s in a third. */
export const PINEBOX_LOAD_ATTEMPTS = 6;
export const BASELINE_TITLE_TEXT = "Plutus Vision E1 v5"; // K-08: the title of the approved baseline
export const BASELINE_ONLY_TITLE_TEXT = "Plutus Vision E1 v5 baseline"; // M-19: the diagnostic load of the baseline alone carries its own title, so the readback can tell it from the composition
export const MIN_BOARD_BYTES = 10_000; // M-09: a board JPEG is about 140,000 bytes
export const RULE_WIDTH_PX = 80; // M-10: a full-width rule on the board
export const RULE_HEIGHT_PX = 80; // M-10
export const THRESH_BLOCK = 31; // M-10: the adaptive threshold's block
export const THRESH_C = 12; // M-10
export const THRESH_SECOND_BLOCK = 61; // M-10: pass B's block
export const THRESH_SECOND_C = 15; // M-10
export const RULE_SPAN_SHARE = 0.6; // M-10: a rule covers most of the table's width
export const RULE_MIN_COUNT = 3; // M-10: the header's three rules
export const SEP_MIN_SEPARATORS = 3; // M-10
export const SEP_HEIGHT_SHARE = 0.8; // M-10: a separator spans most of the body
export const ROW_MIN_PX = 9; // M-11: a text row is at least 9 px tall
export const ROW_GAP_PX = 3; // M-11
export const OCR_A_SCALE = 4; // M-12
export const OCR_B_SCALE = 6; // M-12
export const ZOOM_SCALE = 8; // M-12: the cell crop the judge reads
export const GLYPH_SCALE = 6; // M-12
export const GLYPH_MIN_AREA = 6; // M-12
export const CROP_PAD_X = 4; // M-12
export const CROP_PAD_Y = 3; // M-12
export const GLYPH_PAD_PX = 10; // M-12
export const GLYPH_BORDER_PX = 24; // M-12
export const OCR_BORDER_PX = 16; // M-12
export const HEADER_SCALE = 4; // M-12
export const HEADER_PAD_X = 2; // M-12
export const DOT_HEIGHT_SHARE = 0.35; // M-13: a decimal point is far shorter than a digit
export const DOT_POSITION_SHARE = 0.6; // M-13: and sits low
export const SEP_GROUP_GAP_PX = 2; // M-10
export const MARK_ROW_MIN_GLYPHS = 5; // M-11: the shortest data row carries twelve glyphs
export const TOKEN_GAP_PX = 6; // M-11: word spaces are 10 px and more
export const TOKEN_MIN_WIDTH_PX = 12; // M-11
export const COMPONENT_MIN_AREA = 4; // M-10
export const REGION_TOLERANCE_PX = 0; // M-10: the proof is by painted region, no tolerance
export const MAX_IMAGES_PER_REQUEST = 1; // M-14: the adapter's two images are a reference and a target pair
export const OCR_PSM_CELL = 7; // M-12: single text line
export const OCR_PSM_HEADER = 7; // M-12

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
export const HOURS_PER_DAY = 24; // M-16: the unit of the trading-day roll
export const UTC_OFFSETS_HOURS = [5, 4] as const; // M-15: Eastern Standard and Daylight Time
