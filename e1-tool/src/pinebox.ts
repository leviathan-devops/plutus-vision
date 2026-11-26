/**
 * pinebox.ts - L3 RENDER: the Pinebox CLI as the render stage (blueprint section 7).
 * Exit 0 = one JSON line; exit 1 = a named refusal on stderr.
 *
 * The laws of the page this client rides (measured 2026-11-24; Pinebox's own capture laws agree):
 *  - the page drops its socket between calls: PAGE_ABSENT, and the identical call re-issued at
 *    once succeeds;
 *  - a load is acknowledged before it is applied, and the counts can be the previous script's: the
 *    script's own drawing count (onChart) is the readback that is trusted;
 *  - a verb the page takes long over times out at the CLI (rc=28) while the page goes on with it:
 *    a request sent at once only restarts the work, so the identical call is re-issued after the
 *    settle interval and then returns in under three seconds.
 * A load is accepted only when the page reports the expected title and drawing count.
 */
import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { PAGE_ABSENT_REFUSAL, PINEBOX_ATTEMPTS, PINEBOX_LOAD_ATTEMPTS, PINEBOX_RETRY_MS, PINEBOX_SETTLE_MS, VERB_TIMEOUT_REFUSAL } from "./constants.ts";
import { isRecord, numberField, recordField, stringField } from "./json.ts";
import { refuse } from "./refusal.ts";

interface Raw {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface LoadReadback {
  readonly boxes: number;
  readonly labels: number;
  readonly lines: number;
  /** the script's own drawing count, the one readback that is not stale */
  readonly onChart: number;
  readonly title: string;
}

/** One load attempt: a readback, or (when the page never answered) not yet applied. */
type LoadAttempt = { readonly applied: true; readonly readback: LoadReadback } | { readonly applied: false };

async function run(cli: string, args: readonly string[]): Promise<Raw> {
  const { promise, resolve } = Promise.withResolvers<Raw>();
  execFile(cli, [...args], { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
    const code = error === null ? 0 : typeof error.code === "number" ? error.code : 1;
    resolve({ code, stdout: String(stdout), stderr: String(stderr) });
  });
  return promise;
}

export class Pinebox {
  constructor(readonly id: number, readonly session: string, readonly cli = "/home/leviathan/.local/bin/pinebox") {}

  /** The JSON line of a successful call; anything else is a named refusal. */
  private json(stdout: string, verb: string): Record<string, unknown> {
    const line = stdout.trim().split("\n").filter((l) => l.trim().length > 0).pop() ?? "";
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (e) {
      return refuse("PINEBOX_OUTPUT_UNREADABLE", `${verb} printed a line that is not JSON: ${line.slice(0, 160)}`, "the CLI output contract changed; re-measure it");
    }
    if (!isRecord(parsed) || parsed.ok !== true) refuse("PINEBOX_OUTPUT_UNREADABLE", `${verb} answered ${JSON.stringify(parsed).slice(0, 240)}`, "the CLI output contract changed; re-measure it");
    return parsed;
  }

  /**
   * The JSON of one successful call. PAGE_ABSENT is re-issued at once. A verb that did not answer
   * in time is re-issued after the settle interval and no sooner. Anything else refuses by the
   * CLI's own token.
   */
  private async request(verb: string, args: readonly string[]): Promise<Record<string, unknown>> {
    const full = [verb, ...args, "--id", String(this.id), "--session", this.session];
    for (let attempt = 1; attempt <= PINEBOX_ATTEMPTS; attempt += 1) {
      const last = await run(this.cli, full);
      if (last.code === 0) return this.json(last.stdout, verb);
      const line = last.stderr.trim().split("\n")[0] ?? "";
      if (PAGE_ABSENT_REFUSAL.test(line) && attempt < PINEBOX_ATTEMPTS) {
        await sleep(PINEBOX_RETRY_MS);
        continue;
      }
      if (VERB_TIMEOUT_REFUSAL.test(last.stderr) && attempt < PINEBOX_ATTEMPTS) {
        await sleep(PINEBOX_SETTLE_MS);
        continue;
      }
      const token = /^REFUSED\s+([A-Z0-9_]+)/.exec(line)?.[1] ?? `EXIT_${last.code}`;
      refuse(`PINEBOX_${token}`, line.replace(/^REFUSED\s+/, "").slice(0, 200), "the page must be attached to this session and its tab in front: reopen the tab in the same session and re-run the render stage");
    }
    return refuse("PINEBOX_PAGE_UNANSWERING", `${verb}: the page stayed absent or silent through ${PINEBOX_ATTEMPTS} identical calls`, "run `pinebox down` then spawn it again for this session and re-run the render stage");
  }

  /** One load attempt: a readback, or (when the page never answered) not yet applied. */
  private async attemptLoad(pine: string, pair: string, tf: string): Promise<LoadAttempt | undefined> {
    let last: Raw = { code: 1, stdout: "", stderr: "" };
    for (let attempt = 1; attempt <= PINEBOX_ATTEMPTS; attempt += 1) {
      last = await run(this.cli, ["load", "--pine", pine, "--pair", pair, "--tf", tf, "--id", String(this.id), "--session", this.session]);
      if (last.code === 0 || VERB_TIMEOUT_REFUSAL.test(last.stderr)) break;
      if (!PAGE_ABSENT_REFUSAL.test(last.stderr.trim()) || attempt === PINEBOX_ATTEMPTS) {
        const line = last.stderr.trim().split("\n")[0] ?? "";
        const token = /^REFUSED\s+([A-Z0-9_]+)/.exec(line)?.[1] ?? `EXIT_${last.code}`;
        refuse(`PINEBOX_${token}`, line.replace(/^REFUSED\s+/, "").slice(0, 200), "the page must be attached to this session and its tab in front: reopen the tab in the same session and re-run the render stage");
      }
      await sleep(PINEBOX_RETRY_MS);
    }
    if (last.code !== 0) return undefined;
    const parsed = this.json(last.stdout, "load");
    const result = recordField(parsed, "result");
    const counts = result === undefined ? undefined : recordField(result, "counts");
    const boxes = counts === undefined ? undefined : numberField(counts, "boxes");
    const labels = counts === undefined ? undefined : numberField(counts, "labels");
    const lines = counts === undefined ? undefined : numberField(counts, "lines");
    const onChart = result === undefined ? undefined : numberField(result, "onChart");
    const title = result === undefined ? undefined : stringField(result, "title");
    if (boxes === undefined || labels === undefined || lines === undefined || onChart === undefined || title === undefined) refuse("PINEBOX_READBACK_UNREADABLE", `load of ${pine} returned ${JSON.stringify(parsed).slice(0, 240)}`, "the CLI output contract changed; re-measure it");
    return { applied: true, readback: { boxes, labels, lines, onChart, title } };
  }

  /**
   * Load a Pine file and read it back. A readback is accepted only when the page reports the
   * expected title and drawing count; until then the identical load is re-issued after the settle
   * interval, and the refusal names both numbers.
   */
  async load(pine: string, pair: string, tf: string, title: string, expectOnChart: number | null): Promise<LoadReadback> {
    let last: LoadReadback | null = null;
    for (let attempt = 1; attempt <= PINEBOX_LOAD_ATTEMPTS; attempt += 1) {
      if (attempt > 1) await sleep(PINEBOX_SETTLE_MS);
      const tried = await this.attemptLoad(pine, pair, tf);
      if (tried === undefined || !tried.applied) continue;
      last = tried.readback;
      if (last.title === title && (expectOnChart === null || last.onChart === expectOnChart)) return last;
    }
    return refuse("RENDER_COUNT_MISMATCH", `the page did not apply ${pine}: it reports title "${last?.title ?? "nothing"}" with drawing count ${last?.onChart ?? "none"} (expected title "${title}"${expectOnChart === null ? "" : ` and drawing count ${expectOnChart}`}) after ${PINEBOX_LOAD_ATTEMPTS} identical loads`, "the Pinebox page settled on another script; run `pinebox down` then spawn it again for this session and re-run the render stage");
  }

  /** Bring the tab to the front so the page answers and composites a fresh frame. */
  async focus(): Promise<void> {
    await this.request("view", ["--confirm"]);
  }

  /** Capture the chart section to a PNG. */
  async shot(out: string): Promise<{ readonly sha256: string; readonly bytes: number }> {
    const shot = await this.request("shot", ["--section", "chart", "--out", out]);
    const sha256 = stringField(shot, "sha256");
    if (sha256 === undefined) refuse("PINEBOX_READBACK_UNREADABLE", `shot returned ${JSON.stringify(shot).slice(0, 240)}`, "the CLI output contract changed; re-measure it");
    return { sha256, bytes: numberField(shot, "bytes") ?? 0 };
  }
}
