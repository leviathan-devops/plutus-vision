#!/usr/bin/env python3
"""p10_p12_harvest.py — $0 Free Microstructure & Sovereign Yield/COT Harvester (Wave W6).

Pulls strictly $0 public/TradingView feeds into src/sidecar/raw/p10_p12/ with zero paid APIs:
  - P10 Futures Volume & Delta proxies: CME:6E1! (EURUSD), CME:6B1! (GBPUSD), ICEUS:DX1! (DXY)
  - P12 Sovereign 2Y Yields: TVC:US02Y, TVC:DE02Y, TVC:GB02Y
  - P12 Weekly CFTC COT Legacy Futures: publicreporting.cftc.gov Socrata endpoint (099741, 096742, 098662)

Usage:
  python3 src/sidecar/p10_p12_harvest.py [--refresh]
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW_DIR = Path(os.environ.get("PLUTUS_P10_P12_RAW_DIR", str(HERE / "raw" / "p10_p12")))
BUN_BIN = Path(os.environ.get("PLUTUS_BUN_BIN", str(Path.home() / ".bun" / "bin" / "bun")))
TV_DATA_JS = Path(
    os.environ.get(
        "PLUTUS_TV_DATA_JS",
        str(Path.home() / ".gemini/config/plugins/tradingview-api/node_modules/@mathieuc/tradingview/dist/data/index.js"),
    )
)

CFTC_URL = (
    "https://publicreporting.cftc.gov/resource/6dca-aqww.json?"
    "$where=cftc_contract_market_code%20in('099741','096742','098662')"
    "%20AND%20report_date_as_yyyy_mm_dd>='2025-10-01'"
    "&$limit=1000&$order=report_date_as_yyyy_mm_dd%20ASC"
)


def harvest_tv_series(force: bool = False) -> dict[str, int]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    needed = ["6E_60.json", "6B_60.json", "DX_60.json", "US02Y_1D.json", "DE02Y_1D.json", "GB02Y_1D.json"]
    if not force and all((RAW_DIR / fn).exists() for fn in needed):
        return {fn: len(json.loads((RAW_DIR / fn).read_text()).get("candles", [])) for fn in needed}

    js = f"""
import {{ getCandles }} from {json.dumps(str(TV_DATA_JS))};
import fs from "fs";
import path from "path";
const rawDir = {json.dumps(str(RAW_DIR))};
const targets = [
  {{ key: "6E_60", sym: "CME:6E1!", tf: "60", count: 6500 }},
  {{ key: "6B_60", sym: "CME:6B1!", tf: "60", count: 6500 }},
  {{ key: "DX_60", sym: "ICEUS:DX1!", tf: "60", count: 6500 }},
  {{ key: "US02Y_1D", sym: "TVC:US02Y", tf: "1D", count: 400 }},
  {{ key: "DE02Y_1D", sym: "TVC:DE02Y", tf: "1D", count: 400 }},
  {{ key: "GB02Y_1D", sym: "TVC:GB02Y", tf: "1D", count: 400 }},
];
for (const t of targets) {{
  const c = await getCandles({{ symbol: t.sym, timeframe: t.tf, count: t.count, timeoutMs: 15000 }});
  if (!c || c.length === 0) {{
    throw new Error(`EMPTY_TV_CANDLES: zero bars returned for ${{t.sym}} ${{t.tf}}`);
  }}
  fs.writeFileSync(path.join(rawDir, `${{t.key}}.json`), JSON.stringify({{ symbol: t.sym, timeframe: t.tf, candles: c }}));
}}
process.exit(0);
"""
    subprocess.run([str(BUN_BIN), "-e", js], check=True)
    return {fn: len(json.loads((RAW_DIR / fn).read_text()).get("candles", [])) for fn in needed if (RAW_DIR / fn).exists()}


def harvest_cot(force: bool = False) -> int:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    out = RAW_DIR / "cftc_cot_2025_2026.json"
    if not force and out.exists():
        return len(json.loads(out.read_text()))
    req = urllib.request.Request(CFTC_URL, headers={"User-Agent": "Mozilla/5.0 (compatible; plutus-v4-sidecar)"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        rows = json.loads(resp.read().decode("utf-8"))
    out.write_text(json.dumps(rows, indent=1), encoding="utf-8")
    return len(rows)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true", help="Re-download fresh series from TradingView & CFTC")
    args = ap.parse_args()
    tv_counts = harvest_tv_series(force=args.refresh)
    cot_count = harvest_cot(force=args.refresh)
    print(json.dumps({"ok": True, "raw_dir": str(RAW_DIR), "tv_series": tv_counts, "cftc_cot_rows": cot_count}))


if __name__ == "__main__":
    main()
