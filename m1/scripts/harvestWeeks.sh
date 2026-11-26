#!/usr/bin/env bash
# harvestWeeks.sh - run the WHOLE chain for a list of weeks, mechanically, one after another, with every week's
# failure captured in its own line (one refused week never stops the rest):
#   e1-tool acquisition (Protocol A boards + H.10 + analysts + derivatives, the operator's tool, no render)
#   -> m1/src/harvest.ts (the week's evidence)
#   -> m1/src/run.ts (the three cards, to a scratch dir: never the frozen out dir)
#   -> m1/src/grade/e2-judge.ts (the day calls, the System One judge, the control pair)
#   -> m1/src/grade/run.ts (the GRADE line)
#   usage: PV_BROWSER_CLI=<staged cli> bash m1/scripts/harvestWeeks.sh <out dir> <monday> [<monday> ...]
#          PV_BROWSER_CLI, when set, names another page executor's command; by default the tool runs the program's
#          OWN executor (e1-tool/executor) - never another tool's installed runtime
set -u
# A refusal's summary quotes its MESSAGE: Bun's stack trace prints the source line above it, and a source line
# of a template literal reads as an unexpanded message (measured 2026-11-26: "${iso(optCutoff)}" in a summary).
PV=/home/leviathan/JARVIS_WORKSPACE/Shared_Workspace/PLUTUS_VISION
OUT="$1"; shift
mkdir -p "$OUT"
SUMMARY="$OUT/SUMMARY.txt"
for W in "$@"; do
  D="$OUT/$W"; mkdir -p "$D"
  s=$(date +%s)
  # 1. the acquisition (skipped when the run already settled its last stage: a re-run would re-read nothing and the
  #    tool takes its browser up and down again)
  if ! grep -q '"e1-verify"' <(python3 -c "
import sqlite3,sys
try:
    db=sqlite3.connect('file:$PV/e1-tool/out/DXY-$W/e1-run.durable.sqlite?mode=ro',uri=True)
    print('\n'.join(r[0] for r in db.execute('select kind from tasks')))
except Exception: print('')"); then
    (cd "$PV/e1-tool" && PV_BROWSER_CLI="${PV_BROWSER_CLI:-}" bun --no-install src/run.ts --asset DXY --week "$W" --pinebox-session pv-e3 --pinebox-instance 3 --no-render > "$D/tool.log" 2>&1; echo "exit=$?" >> "$D/tool.log")
    # the browser goes down through the CORE after every week, refused or not: a page that never stops loading once
    # left an instance whose control server held every later navigation (measured 2026-11-26: ten weeks in a row)
    computer shell down --id 61 --session e1-tool >/dev/null 2>&1 || true
  fi
  if ! grep -q '^exit=0' "$D/tool.log" 2>/dev/null; then
    echo "$W | ACQUISITION_REFUSED | $(grep -v '^[0-9]* |' "$D/tool.log" | grep -m1 -o 'REFUSED.*' | cut -c1-220) | $(( $(date +%s) - s ))s" >> "$SUMMARY"; continue
  fi
  # 2. the evidence
  if ! (cd "$PV" && bun m1/src/harvest.ts --asset DXY --week "$W" --tool-run "e1-tool/out/DXY-$W" > "$D/harvest.log" 2>&1); then
    echo "$W | HARVEST_REFUSED | $(grep -v '^[0-9]* |' "$D/harvest.log" | grep -m1 -o 'HARVEST_[A-Z_]*: .*' | cut -c1-220) | $(( $(date +%s) - s ))s" >> "$SUMMARY"; continue
  fi
  # 3. the cards
  if ! (cd "$PV" && bun m1/src/run.ts DXY "$W" --out "$D" > "$D/cards.log" 2>&1); then
    echo "$W | CARDS_REFUSED | $(grep -v '^[0-9]* |' "$D/cards.log" | grep -m1 -o 'E[123]_[A-Z_]*: .*' | cut -c1-220) | $(( $(date +%s) - s ))s" >> "$SUMMARY"; continue
  fi
  # 4. the judge (a refusal here leaves the E2 layer ungraded: the rig names it, the other layers still grade)
  (cd "$PV" && bun m1/src/grade/e2-judge.ts --asset DXY --week "$W" --dir "$D" --out "$D/e2-judged.json" > "$D/judge.log" 2>&1) || echo "$W | judge: $(grep -o 'E2_JUDGE_[A-Z_]*\|JUDGE_[A-Z_]*' "$D/judge.log" | head -1)" >> "$SUMMARY"
  # 5. the rig
  (cd "$PV" && bun m1/src/grade/run.ts --asset DXY --week "$W" --dir "$D" --e2-rows "$D/e2-judged.json" --out "$D/grade.json" > "$D/rig.log" 2>&1; echo "rig exit=$?" >> "$D/rig.log")
  echo "$W | $(grep '^GRADE' "$D/rig.log" | head -1 | cut -c1-260) | $(( $(date +%s) - s ))s" >> "$SUMMARY"
done
echo "DONE $(date -u +%H:%M:%SZ) weeks: $*" >> "$SUMMARY"
