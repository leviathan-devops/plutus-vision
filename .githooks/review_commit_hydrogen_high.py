#!/usr/bin/env python3
"""Mechanical External Commit-Review Gate — Gemini 4 Hydrogen High (`agy --model gemini-4-hydrogen-high`).

Runs synchronously inside `.githooks/pre-commit` on every commit attempt in
`/home/leviathan/JARVIS_WORKSPACE/Antigravity/repos/plutus-vision`:
  1. Reads `SEALED_SHAS`, `REQUIRED_BLUEPRINTS`, `.plutus-review/COMMIT_BRIEF.md`, and the
     approved v5.3 blueprint strictly from the STAGED GIT INDEX (`git show :<rel>`),
     closing all index-vs-working-tree tampering bypasses.
  2. Computes cryptographic `REVIEW_BUNDLE_SHA` over staged names + staged diff + staged brief + staged blueprints.
  3. Checks `.git/plutus-review-receipts/<REVIEW_BUNDLE_SHA>.json` for a valid prior APPROVE on the exact bundle.
  4. Writes the complete untruncated audit bundle to `.git/plutus-review-receipts/payload-<sha12>.md`
     and bounds the inline `--print=...` CLI argv strictly <= 56,000 UTF-8 bytes (< 43% of Linux
     131,072-byte MAX_ARG_STRLEN) with fail-closed OSError handling.
  5. Fails CLOSED (exit 1) on REJECT, any blocking bug, blueprint misalignment, non-milestone fluff,
     timeout, OSError, or malformed reviewer output. Seals an immutable audit receipt on APPROVE (exit 0).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

SEALED_SHAS = {
    "baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine":
        "82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43",
    "docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.0_LOCKED.md":
        "431bef9368b691adabbd551088663625d596cda7827d7418a147e68b943d62ff",
}

REQUIRED_BLUEPRINTS = [
    "docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md",
    "docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md",
    "docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md",
]

REQUIRED_BRIEF_SECTIONS = [
    "Milestone Token",
    "Blueprint Sections",
    "What Was Accomplished",
    "Verification",
]

AGY_BIN = os.environ.get("PLUTUS_REVIEW_AGY_BIN", "/home/leviathan/.local/bin/agy")
REVIEW_MODEL = "gemini-4-hydrogen-high"
REVIEW_EFFORT = "high"
# Hard UTF-8 byte cap for the single --print=<prompt> argument (< 43% of Linux 131,072B MAX_ARG_STRLEN)
MAX_ARGV_PROMPT_BYTES = 56_000


def run_cmd(cmd: list[str], cwd: Path, timeout: int = 180) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=str(cwd), capture_output=True, text=True, timeout=timeout)


def read_staged_blob(repo: Path, rel: str) -> bytes | None:
    """Read raw bytes strictly from the staged git index (`git show :<rel>`)."""
    res = subprocess.run(
        ["git", "show", f":{rel}"],
        cwd=str(repo),
        capture_output=True,
        timeout=30,
    )
    if res.returncode != 0:
        return None
    return res.stdout


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def truncate_utf8_bytes(text: str, max_bytes: int) -> str:
    if max_bytes <= 0:
        return ""
    encoded = text.encode("utf-8")
    if len(encoded) <= max_bytes:
        return text
    return encoded[:max_bytes].decode("utf-8", errors="ignore")


def extract_json_object(raw: str) -> dict:
    txt = raw.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", txt, re.S)
    if fence:
        txt = fence.group(1).strip()
    try:
        obj = json.loads(txt)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass
    start = txt.find("{")
    end = txt.rfind("}")
    if start != -1 and end > start:
        obj = json.loads(txt[start : end + 1])
        if isinstance(obj, dict):
            return obj
    raise ValueError(f"Could not parse JSON verdict object from reviewer output: {raw[:300]!r}")


def main() -> int:
    repo = Path(run_cmd(["git", "rev-parse", "--show-toplevel"], Path.cwd()).stdout.strip()).resolve()
    git_dir_raw = run_cmd(["git", "rev-parse", "--git-dir"], repo).stdout.strip()
    git_dir = (repo / git_dir_raw).resolve() if not os.path.isabs(git_dir_raw) else Path(git_dir_raw)
    receipts_dir = git_dir / "plutus-review-receipts"
    receipts_dir.mkdir(parents=True, exist_ok=True)

    # 0. Inspect staged changes first
    staged_names = run_cmd(["git", "diff", "--cached", "--name-status"], repo).stdout.strip()
    if not staged_names:
        print("COMMIT_REJECTED_NOTHING_STAGED: no staged changes to review.", file=sys.stderr)
        return 1

    # 1. Verify immutable baseline & locked blueprint SHA-256 STRICTLY FROM STAGED INDEX
    for rel, expected_sha in SEALED_SHAS.items():
        blob = read_staged_blob(repo, rel)
        if blob is None:
            print(f"COMMIT_REJECTED_IMMUTABLE_MISSING_IN_INDEX: {rel} is missing from git index.", file=sys.stderr)
            return 1
        actual = sha256_bytes(blob)
        if actual != expected_sha:
            print(
                f"COMMIT_REJECTED_IMMUTABLE_DRIFT: staged index blob {rel} was modified!\n"
                f"  expected: {expected_sha}\n"
                f"  actual:   {actual}",
                file=sys.stderr,
            )
            return 1

    # 2. Verify authoritative design blueprints STRICTLY FROM STAGED INDEX
    blueprint_hashes: dict[str, str] = {}
    staged_blueprints: dict[str, str] = {}
    for rel in REQUIRED_BLUEPRINTS:
        blob = read_staged_blob(repo, rel)
        if blob is None:
            print(f"COMMIT_REJECTED_BLUEPRINT_MISSING_IN_INDEX: {rel} is absent from git index.", file=sys.stderr)
            return 1
        blueprint_hashes[rel] = sha256_bytes(blob)
        staged_blueprints[rel] = blob.decode("utf-8", errors="replace")

    # 3. Verify .plutus-review/COMMIT_BRIEF.md STRICTLY FROM STAGED INDEX
    brief_blob = read_staged_blob(repo, ".plutus-review/COMMIT_BRIEF.md")
    if brief_blob is None:
        print(
            "COMMIT_REJECTED_BRIEF_MISSING_IN_INDEX: .plutus-review/COMMIT_BRIEF.md must be staged before every commit.\n"
            "Write Milestone Token, Blueprint Sections, What Was Accomplished, and Verification evidence and `git add` it.",
            file=sys.stderr,
        )
        return 1
    brief_text = brief_blob.decode("utf-8", errors="replace").strip()
    if len(brief_text) < 200:
        print(
            f"COMMIT_REJECTED_BRIEF_TOO_SHORT: staged .plutus-review/COMMIT_BRIEF.md has {len(brief_text)} chars (min 200).",
            file=sys.stderr,
        )
        return 1
    missing_sec = [s for s in REQUIRED_BRIEF_SECTIONS if s.lower() not in brief_text.lower()]
    if missing_sec:
        print(
            f"COMMIT_REJECTED_BRIEF_INCOMPLETE: missing required sections in staged COMMIT_BRIEF.md: {missing_sec}",
            file=sys.stderr,
        )
        return 1

    staged_stat = run_cmd(["git", "diff", "--cached", "--stat"], repo).stdout.strip()
    staged_diff_full = run_cmd(["git", "diff", "--cached", "--unified=3"], repo).stdout

    # 4. Compute cryptographic bundle hash binding strictly staged artifacts
    h = hashlib.sha256()
    h.update(staged_names.encode("utf-8"))
    h.update(b"\n--DIFF--\n")
    h.update(staged_diff_full.encode("utf-8", errors="replace"))
    h.update(b"\n--BRIEF--\n")
    h.update(brief_blob)
    h.update(b"\n--BLUEPRINTS--\n")
    h.update(json.dumps(blueprint_hashes, sort_keys=True).encode("utf-8"))
    bundle_sha = h.hexdigest()

    # Check if a valid APPROVE receipt already exists for THIS EXACT staged bundle SHA
    receipt_path = receipts_dir / f"{bundle_sha}.json"
    if receipt_path.is_file():
        try:
            rec = json.loads(receipt_path.read_text(encoding="utf-8"))
            if (
                rec.get("bundle_sha") == bundle_sha
                and rec.get("verdict") == "APPROVE"
                and rec.get("milestone_worthy") is True
                and rec.get("blueprint_aligned") is True
                and not rec.get("blocking_bugs")
                and rec.get("model") == REVIEW_MODEL
            ):
                print(
                    f"[pre-commit] CACHED APPROVE receipt verified "
                    f"(bundle={bundle_sha[:12]}, model={REVIEW_MODEL}, conv={rec.get('conversation_id','')[:8]})"
                )
                return 0
        except Exception:
            pass

    v53_text = staged_blueprints["docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md"]
    v11_text = staged_blueprints["docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md"]
    dpl1_text = staged_blueprints["docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md"]

    # 5. Write complete untruncated audit bundle on disk (eliminates Linux MAX_ARG_STRLEN E2BIG cliff!)
    priority_diff = run_cmd(
        [
            "git", "diff", "--cached", "--unified=3", "--",
            ".githooks", ".plutus-review", "README.md", "docs/blueprints", "docs/specs", "m1/src", "e1-tool/src",
        ],
        repo,
    ).stdout
    payload_path = receipts_dir / f"payload-{bundle_sha[:12]}.md"
    payload_full = (
        f"# Plutus Vision Pre-Commit Review Payload (bundle={bundle_sha})\n\n"
        f"## STAGED COMMIT BRIEF (`.plutus-review/COMMIT_BRIEF.md`)\n{brief_text}\n\n"
        f"## STAGED FILES (`git diff --cached --name-status`)\n```\n{staged_names}\n```\n\n"
        f"## STAGED DIFF STAT\n```\n{staged_stat}\n```\n\n"
        f"## STAGED DESIGN BLUEPRINT v5.3 (`docs/blueprints/DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`)\n{v53_text}\n\n"
        f"## STAGED INDICATOR BLUEPRINT v1.1 (`docs/blueprints/TRIDENT_INDICATOR_FIRST_PRINCIPLES_BLUEPRINT_v1.1.md`)\n{v11_text}\n\n"
        f"## STAGED MASTER BUILD SPEC DPL1 (`docs/specs/PLUTUS_VISION_v5.3_MASTER_BUILD_SPEC.md`)\n{dpl1_text}\n\n"
        f"## STAGED DIFF (FULL)\n```diff\n{staged_diff_full}\n```\n"
    )
    payload_path.write_text(payload_full, encoding="utf-8")

    # Build bounded inline prompt strictly <= MAX_ARGV_PROMPT_BYTES (56 KB < 131,072B Linux limit)
    header_prompt = f"""You are an INDEPENDENT, HOSTILE PRINCIPAL CODE & ARCHITECTURE REVIEWER running on Gemini 4 Hydrogen High (`{REVIEW_MODEL}`, effort=`{REVIEW_EFFORT}`).
You are the mechanical `pre-commit` gate for the Plutus Vision repository (`{repo}`).
Do NOT edit any files. Audit the staged commit strictly against the approved v5.3 Design Blueprint and issue a strict APPROVE or REJECT verdict.

### COMPLETE UNTRUNCATED AUDIT PAYLOAD ON DISK
Full staged brief + full v5.3 blueprint + full staged diff are saved at: `{payload_path}`
(Read `{payload_path}` or staged blueprint files directly if you need any hunk beyond the inline excerpt below.)

### REVIEW RUBRIC (FAIL CLOSED)
1. **Milestone Worthiness:** Reject trivial WIP/noise commits. Approve ONLY genuine, coherent milestones (including clean initial repo bootstrap commits when properly structured and verified).
2. **Blueprint Alignment (`DESIGN_BLUEPRINT_v5.3_MATRIX_VISION.md`):** Verify staged code/hooks/docs align with the approved v5.3 architecture (4-engine separation, single Unified LMV, Blacksmith Orange `#E85D04` polyline, 3-week rolling window `W-2, W-1 -> W0` at `+-30m` candle precision, parallel `DXY -> [EU || GU]`, Two-Tier Shield SL Law, `$0` free feeds, zero dashed lines, untouched sealed V1 SHA `82da437a` & locked v1.0 SHA `431bef93`).
3. **Bug & Safety Audit:** Inspect the actual staged diff carefully for logic bugs, security/bypass flaws in hooks, broken paths, missing error handling, or silent fallbacks. Note: if the Commit Brief explicitly declares a clean bootstrap seed of unmodified legacy `m1/src` prior to Phase 0 bug fixes, do NOT reject for pre-existing legacy bugs explicitly deferred to Phase 0 — instead audit the bootstrap structure, blueprints, immutable locks, and `.githooks/` gate logic rigorously!
4. **Honesty Check:** Reject if the Commit Brief claims tests/verifications that contradict the staged code.

### STAGED COMMIT BRIEF (`.plutus-review/COMMIT_BRIEF.md`)
{truncate_utf8_bytes(brief_text, 6000)}

### STAGED FILES & DIFF STAT
{truncate_utf8_bytes(staged_names, 5000)}
---
{truncate_utf8_bytes(staged_stat, 4000)}

### REQUIRED OUTPUT FORMAT
Respond ONLY with a single valid JSON object (no surrounding prose) matching this exact schema:
{{
  "verdict": "APPROVE" | "REJECT",
  "milestone_worthy": true | false,
  "blueprint_aligned": true | false,
  "summary": "concise 1-3 sentence technical audit verdict",
  "blocking_bugs": ["exact file:line — defect description (MUST be [] for APPROVE)"],
  "warnings": ["optional non-blocking notes"]
}}
"""
    remaining = MAX_ARGV_PROMPT_BYTES - len(header_prompt.encode("utf-8")) - 512
    inline_diff = truncate_utf8_bytes(priority_diff or staged_diff_full, max(0, remaining))
    review_prompt = header_prompt + f"\n### PRIORITY STAGED DIFF EXCERPT (truncated to <= {MAX_ARGV_PROMPT_BYTES}B argv cap; full diff in `{payload_path}`)\n```diff\n{inline_diff}\n```\n"

    # Final hard assertion against Linux MAX_ARG_STRLEN E2BIG
    prompt_bytes = len(review_prompt.encode("utf-8"))
    if prompt_bytes > MAX_ARGV_PROMPT_BYTES:
        review_prompt = truncate_utf8_bytes(review_prompt, MAX_ARGV_PROMPT_BYTES)
        prompt_bytes = len(review_prompt.encode("utf-8"))

    print(
        f"[pre-commit] Invoking external reviewer ({REVIEW_MODEL}, effort={REVIEW_EFFORT}) "
        f"for bundle {bundle_sha[:12]} (argv={prompt_bytes}B, payload={payload_path.name})..."
    )
    try:
        res = run_cmd(
            [
                AGY_BIN,
                "--model", REVIEW_MODEL,
                "--effort", REVIEW_EFFORT,
                "--disable-slash-commands",
                "--output-format", "json",
                f"--print={review_prompt}",
            ],
            cwd=repo,
            timeout=240,
        )
    except subprocess.TimeoutExpired:
        print("COMMIT_REJECTED_REVIEWER_TIMEOUT: external Hydrogen-High reviewer timed out (>240s).", file=sys.stderr)
        return 1
    except OSError as exc:
        print(f"COMMIT_REJECTED_REVIEWER_OSERROR: failed to launch {AGY_BIN} ({exc}).", file=sys.stderr)
        return 1

    if res.returncode != 0:
        print(
            f"COMMIT_REJECTED_REVIEWER_EXEC_FAILED (rc={res.returncode}):\n"
            f"{(res.stderr or res.stdout)[-1200:]}",
            file=sys.stderr,
        )
        return 1

    try:
        outer = json.loads(res.stdout.strip().splitlines()[-1])
        conv_id = str(outer.get("conversation_id") or "")
        duration_s = float(outer.get("duration_seconds") or 0.0)
        raw_resp = str(outer.get("response") or "")
        verdict_obj = extract_json_object(raw_resp)
    except Exception as exc:
        print(
            f"COMMIT_REJECTED_REVIEWER_PARSE_ERROR: {exc}\n"
            f"Raw stdout tail: {res.stdout[-800:]}",
            file=sys.stderr,
        )
        return 1

    verdict = str(verdict_obj.get("verdict") or "").upper().strip()
    milestone_worthy = bool(verdict_obj.get("milestone_worthy") is True)
    blueprint_aligned = bool(verdict_obj.get("blueprint_aligned") is True)
    summary = str(verdict_obj.get("summary") or "").strip()
    blocking_bugs = [str(x) for x in (verdict_obj.get("blocking_bugs") or []) if str(x).strip()]
    warnings = [str(x) for x in (verdict_obj.get("warnings") or []) if str(x).strip()]

    receipt = {
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "bundle_sha": bundle_sha,
        "model": REVIEW_MODEL,
        "effort": REVIEW_EFFORT,
        "conversation_id": conv_id,
        "duration_seconds": round(duration_s, 2),
        "verdict": verdict,
        "milestone_worthy": milestone_worthy,
        "blueprint_aligned": blueprint_aligned,
        "summary": summary,
        "blocking_bugs": blocking_bugs,
        "warnings": warnings,
        "blueprint_hashes": blueprint_hashes,
        "argv_bytes": prompt_bytes,
    }

    with (receipts_dir / "ledger.jsonl").open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(receipt) + "\n")

    passed = (
        verdict == "APPROVE"
        and milestone_worthy
        and blueprint_aligned
        and len(blocking_bugs) == 0
    )

    if not passed:
        print("======================================================================", file=sys.stderr)
        print(f"COMMIT_REJECTED_BY_HYDROGEN_HIGH (conv={conv_id[:8]}, {duration_s:.1f}s)", file=sys.stderr)
        print(f"  verdict={verdict} milestone_worthy={milestone_worthy} blueprint_aligned={blueprint_aligned}", file=sys.stderr)
        print(f"  summary: {summary}", file=sys.stderr)
        for bug in blocking_bugs:
            print(f"  [BLOCKING] {bug}", file=sys.stderr)
        for w in warnings:
            print(f"  [WARN]     {w}", file=sys.stderr)
        print("Fix every blocking defect, update .plutus-review/COMMIT_BRIEF.md, and retry.", file=sys.stderr)
        print("======================================================================", file=sys.stderr)
        return 1

    receipt_path.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print("======================================================================")
    print(f"[pre-commit] APPROVED BY HYDROGEN HIGH (conv={conv_id[:8]}, {duration_s:.1f}s)")
    print(f"  summary: {summary}")
    for w in warnings:
        print(f"  [WARN]   {w}")
    print(f"  receipt: {receipt_path}")
    print("======================================================================")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
