/**
 * browser.ts - the program's page executor as the tool's ONE page executor (executor/executor, owned by the tool's
 * session). The executor loads pages and hands back whatever the page returns; it understands nothing.
 *
 * The executor is the program's OWN (e1-tool/executor): a program that must run from a clean copy in an empty HOME
 * cannot depend on another tool's installed runtime. Its command answers one JSON object { ok, verb, id, port, data }
 * with exit 0, `REFUSED <TOKEN> - <detail>` with exit 1, and usage with exit 2. Its port is 30000 + the instance id.
 */
import { execFile } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { join } from "node:path";
import { TOOL_ROOT } from "./constants.ts";
import { booleanField, isRecord, numberField, parseJson, recordField, stringField } from "./json.ts";
import { refuse } from "./refusal.ts";

/** The executor's documented bound (executor/src/main.js, EXPR_CAP): one expression of at most 20,000 characters. */
const EXPR_CAP = 20_000;
/** How long a page may take to reach a declared condition. */
const PAGE_WAIT_MS = 45_000;
const POLL_MS = 500;
/** When a page is ready to be read: it has a document with text. NOT `readyState === "complete"` - measured
 *  2026-11-26: forex.com and investinglive article pages keep a long-polling script or an ad loading forever, so the
 *  complete event never fires while the article is fully rendered (status `loading: true`, the text on screen). */
const READY = "document.readyState !== 'loading' && !!document.body && document.body.innerText.trim().length > 200";
/** How long the executor may take to come up and answer its health check. */
const UP_WAIT_MS = 40_000;
/** The command, by default the program's own: <the tool's root>/executor/executor */
export const DEFAULT_EXECUTOR_CLI = join(TOOL_ROOT, "executor", "executor");

interface CliOutcome {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

async function runCli(cli: string, args: readonly string[]): Promise<CliOutcome> {
  const { promise, resolve, reject } = Promise.withResolvers<{ stdout: string; stderr: string }>();
  execFile(cli, [...args], { maxBuffer: 96 * 1024 * 1024 }, (error, stdout, stderr) => {
    if (error === null) resolve({ stdout: String(stdout), stderr: String(stderr) });
    else reject({ stdout: String(stdout), stderr: String(stderr), message: error.message });
  });
  try {
    return { code: 0, ...await promise };
  } catch (e) {
    if (typeof e === "object" && e !== null && "stderr" in e && typeof e.stderr === "string" && "stdout" in e && typeof e.stdout === "string" && "message" in e && typeof e.message === "string" && /ENOENT/.test(e.message)) {
      return { code: 127, stdout: "", stderr: `the executor's command is not at ${cli} - it ships with the program (executor/executor); for its Electron run npm ci in executor/` };
    }
    if (typeof e === "object" && e !== null && "stderr" in e && typeof e.stderr === "string" && "stdout" in e && typeof e.stdout === "string") return { code: 1, stdout: e.stdout, stderr: e.stderr };
    return { code: 1, stdout: "", stderr: e instanceof Error ? e.message : String(e) };
  }
}

/** The command's one JSON object is the last non-empty line of its output; a refused command is a named refusal. */
function dataOf(out: CliOutcome, verb: string, remedy: string): unknown {
  const last = (out.code === 0 ? out.stdout : out.stderr).trim().split("\n").filter((l) => l.trim().length > 0).pop() ?? "";
  if (out.code !== 0) refuse(`EXECUTOR_${verb.toUpperCase()}_REFUSED`, `${verb} exited ${out.code}: ${(out.stderr.trim() || out.stdout.trim()).slice(0, 240)}`, remedy);
  const parsed = parseJson(last, "EXECUTOR_OUTPUT_UNREADABLE", `${verb} printed a line that is not JSON: ${last.slice(0, 160)}`, "the command's output contract changed; re-measure it");
  if (!isRecord(parsed) || parsed.ok !== true) refuse(`EXECUTOR_${verb.toUpperCase()}_REFUSED`, `${verb} answered ${JSON.stringify(parsed).slice(0, 240)}`, remedy);
  return parsed.data;
}

export class PageExecutor {
  /** an empty or blank command is no override: the default is the program's own executor */
  constructor(readonly id: number, readonly session: string, cli?: string) { this.cli = cli !== undefined && cli.trim().length > 0 ? cli : DEFAULT_EXECUTOR_CLI; }
  readonly cli: string;

  private scoped(args: readonly string[]): readonly string[] {
    return [...args, "--id", String(this.id), "--session", this.session];
  }

  /** The health check as a value: null until the executor answers `up: true` with a pid. It never refuses - a health
   *  check that cannot be read means "not up". */
  private async health(): Promise<{ readonly port: number; readonly pid: number } | null> {
    const out = await runCli(this.cli, ["health", "--id", String(this.id)]);
    if (out.code !== 0) return null;
    const last = out.stdout.trim().split("\n").pop() ?? "";
    let parsed: unknown;
    try { parsed = last.length > 0 ? JSON.parse(last) : null; } catch { return null; }
    const data = isRecord(parsed) ? recordField(parsed, "data") : undefined;
    if (data === undefined || booleanField(data, "up") !== true) return null;
    const pid = numberField(data, "pid");
    return pid === undefined ? null : { port: 30_000 + this.id, pid };
  }

  /** Bring the executor up and wait until its health check answers `up: true`. An instance that is already up and
   *  healthy IS the up: a resumed graph must not refuse the remedy its own refusal names. */
  async up(): Promise<{ readonly port: number; readonly pid: number }> {
    const alive = await this.health();
    if (alive !== null) return alive;
    dataOf(await runCli(this.cli, this.scoped(["up"])), "up", "the computer-use core must be installed; check that an instance id between 10 and 99 is free, and that executor/node_modules holds Electron (npm ci in executor/)");
    const deadline = Date.now() + UP_WAIT_MS;
    while (Date.now() < deadline) {
      const ready = await this.health();
      if (ready !== null) return ready;
      await sleep(POLL_MS);
    }
    return refuse("EXECUTOR_UP_FAILED", `executor ${this.id} did not answer its health check within ${UP_WAIT_MS} ms`, "check the display adapter (computer-use core) and the instance id, then re-run the stage");
  }

  /** Load a page and wait until it has a document with text. */
  async navigate(url: string): Promise<void> {
    if (!/^https?:\/\//.test(url)) refuse("PAGE_URL_REFUSED", `${url} is not an http(s) address`, "the source table carries http(s) addresses only");
    dataOf(await runCli(this.cli, this.scoped(["navigate", "--url", url])), "navigate", "the site must be reachable from this host; a refused scheme or an unreachable host is named in the command's output");
    await this.waitFor(READY, PAGE_WAIT_MS);
  }

  /** Evaluate one expression in the page (the value is whatever the page returns). */
  async evalJs(expression: string): Promise<unknown> {
    if (expression.length > EXPR_CAP) refuse("EXECUTOR_EXPR_TOO_LONG", `expression of ${expression.length} characters exceeds ${EXPR_CAP}`, "split the expression");
    return dataOf(await runCli(this.cli, this.scoped(["eval", "--js", expression])), "eval", "the page must be loaded; evaluate only after navigate()");
  }

  /** Poll one declared condition until it holds, or refuse naming the condition. */
  async waitFor(condition: string, timeoutMs: number): Promise<unknown> {
    const deadline = Date.now() + timeoutMs;
    let value: unknown = null;
    while (Date.now() < deadline) {
      value = await this.evalJs(condition);
      if (value === true) return value;
      await sleep(POLL_MS);
    }
    return refuse("PAGE_CONDITION_TIMEOUT", `the page did not reach the condition \`${condition}\` within ${timeoutMs} ms (last value ${JSON.stringify(value).slice(0, 120)})`, "the site changed its page structure or is slow; re-measure the page and re-run the stage");
  }

  /** Save the window as a PNG. */
  async shot(out: string): Promise<{ readonly sha256: string; readonly bytes: number }> {
    const data = dataOf(await runCli(this.cli, this.scoped(["shot", "--out", out])), "shot", "the executor must be up and the out path writable");
    const rec = isRecord(data) ? data : {};
    const sha = stringField(rec, "sha256");
    const bytes = numberField(rec, "bytes");
    if (sha === undefined || bytes === undefined) refuse("EXECUTOR_SHOT_UNREADABLE", `shot returned ${JSON.stringify(data).slice(0, 160)}`, "the command's output contract changed; re-measure it");
    return { sha256: sha, bytes };
  }

  /** Tear the executor down. A failure here is loud too: a left-up executor holds a display. */
  async down(): Promise<void> {
    dataOf(await runCli(this.cli, this.scoped(["down"])), "down", "the instance belongs to this session; if it was already taken down the id is free and the run can end");
  }
}
