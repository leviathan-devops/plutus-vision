/**
 * harness.ts - the aether v2 runtime binding (pi-durable 1.1.0).
 * Every stage of the tool is a durable code task on the Harness: its result is committed before the
 * next stage is created, and an interrupted run resumes from the last committed checkpoint.
 * No model-generation task is ever created here.
 *
 * The runtime packages are loaded by dynamic import on purpose: a static import would crash at load
 * time with a bare module error before any refusal could be named. Here an absent package becomes
 * `PI_DURABLE_UNAVAILABLE` with its remedy.
 */
import type * as PiDurable from "@earendil-works/pi-durable";
import type * as PiAi from "@earendil-works/pi-ai";
import type * as ChordContextModule from "@earendil-works/chord/context";
import type * as NodeStorageModule from "@earendil-works/pi-durable/storage/sqlite/node";
import type { SqliteStorage } from "@earendil-works/pi-durable/storage/sqlite";
import type { Context } from "@earendil-works/chord";
import type { Conversation, Extension, Harness, NextTaskState, SettledTask, Task, TaskId } from "@earendil-works/pi-durable";
import { Refusal } from "./refusal.ts";


export interface Runtime {
  readonly pd: PiDurable;
  readonly ai: PiAi;
  readonly chord: ChordContextModule;
  readonly node: NodeStorageModule;
}

async function load<T>(specifier: string, token: string, root: string, remedy: string): Promise<T> {
  try {
    // the loaded namespace is cast to the type-only namespace of the same package: identical shapes, no member is read through the cast
    const mod = (await import(specifier)) as T;
    return mod;
  } catch (e) {
    throw new Refusal(token, `${specifier} did not load from ${root}: ${e instanceof Error ? e.message : String(e)}`, remedy);
  }
}

export async function loadRuntime(root: string): Promise<Runtime> {
  const install = "run from the e1-tool package root after `bun install` (dependencies are pinned in package.json)";
  const pd = await load<PiDurable>("@earendil-works/pi-durable", "PI_DURABLE_UNAVAILABLE", root, install);
  const ai = await load<PiAi>("@earendil-works/pi-ai", "PI_AI_UNAVAILABLE", root, install);
  const chord = await load<ChordContextModule>("@earendil-works/chord/context", "CHORD_UNAVAILABLE", root, install);
  const node = await load<NodeStorageModule>("@earendil-works/pi-durable/storage/sqlite/node", "NODE_STORAGE_UNAVAILABLE", root, "run on bun >= 1.1 with node:sqlite available");
  return { pd, ai, chord, node };
}

export interface OpenHarnessOptions {
  /** the tool package root (where node_modules resolves) */
  readonly root: string;
  /** the durable transcript file; one per run week */
  readonly storagePath: string;
  /** the task graph extension: the stages this run can execute */
  readonly extension: Extension;
}

export interface E1Harness {
  readonly ctx: Context;
  /** create one durable task in the root conversation and resolve with its committed result */
  run<I, S extends { phase: string }, R>(task: Task<I, S, R, object>, input: I): Promise<R>;
  /** kinds of the tasks this transcript holds and whether each is terminal (what a resumed run already did) */
  receipts(): Promise<{ kind: string; terminal: boolean }[]>;
  close(): Promise<void>;
}

export async function openE1Harness(opts: OpenHarnessOptions): Promise<E1Harness> {
  const rt = await loadRuntime(opts.root);
  let storage: SqliteStorage;
  try {
    storage = await rt.node.openNodeSqliteStorage(opts.storagePath);
  } catch (e) {
    throw new Refusal("STORAGE_UNAVAILABLE", `durable storage cannot open at ${opts.storagePath}: ${e instanceof Error ? e.message : String(e)}`, "use a fresh storage path for this run; a file written by a newer pi-durable schema or locked by another process cannot be opened by the pinned runtime");
  }
  const registry = rt.pd.createRegistry();
  registry.install(opts.extension);
  const models = rt.ai.createModels();
  const ctx = rt.chord.BACKGROUND_CONTEXT;
  let harness: Harness;
  try {
    harness = await rt.pd.Harness.open(storage, { models, registry }, ctx);
  } catch (e) {
    throw new Refusal("HARNESS_UNAVAILABLE", `pi-durable Harness did not open: ${e instanceof Error ? e.message : String(e)}`, "the storage file may belong to a newer pi-durable schema; open a fresh storage path for this run");
  }
  let root: Conversation;
  try {
    root = await harness.root(ctx, {});
  } catch (e) {
    throw new Refusal("HARNESS_UNAVAILABLE", `the root conversation did not open: ${e instanceof Error ? e.message : String(e)}`, "open a fresh storage path for this run");
  }
  harness.resume();

  return {
    ctx,
    async run(task, input) {
      const name = task.definition.name;
      let id: TaskId<R>;
      try {
        id = await root.commit((tx) => tx.createTask(task, input, { ownership: { kind: "conversation" } }), ctx);
      } catch (e) {
        throw new Refusal("TASK_CREATE_FAILED", `${name}: ${e instanceof Error ? e.message : String(e)}`, "the stage's task definition must be installed in the extension before it is created");
      }
      let settled: SettledTask<R>;
      try {
        settled = await harness.waitForTask(id, ctx);
      } catch (e) {
        throw new Refusal("TASK_WAIT_FAILED", `${name}: ${e instanceof Error ? e.message : String(e)}`, "the Harness closed while the stage ran; re-run to resume from the last committed checkpoint");
      }
      const outcome = settled.state.outcome;
      if (!outcome || outcome.status !== "completed") {
        const detail = outcome && "error" in outcome && outcome.error ? ` ${outcome.error.message}` : outcome && "reason" in outcome && outcome.reason ? ` ${outcome.reason}` : "";
        throw new Refusal("TASK_FAILED", `${name} settled ${outcome?.status ?? "without an outcome"}.${detail}`, "fix the named stage and re-run; committed stages before it are not repeated");
      }
      return outcome.result;
    },
    async receipts() {
      const view = await harness.inspect(ctx);
      return view.tasks.map((t) => ({ kind: t.record.kind, terminal: false }));
    },
    close: () => harness.close(ctx),
  };
}

/** Checkpoint of a pure stage: its input, nothing else. */
export type PureCheckpoint<I> = { phase: "run"; input: I };

/**
 * A pure stage: computes a result from its input and commits it. Re-running the phase after an
 * interruption repeats the computation, which is safe because a pure stage has no side effect.
 */
export function stage<I, R>(pd: PiDurable, name: string, run: (input: I) => Promise<R>): Task<I, PureCheckpoint<I>, R, object> {
  return pd.defineTask<I, PureCheckpoint<I>, R, object>({
    name,
    version: 1,
    initial: (input) => ({ phase: "run", input }),
    phases: {
      run: async (task, runtime, context) => {
        const input = task.state.checkpoint.input;
        let next: NextTaskState<PureCheckpoint<I>, R>;
        try {
          next = { status: "terminal", outcome: { status: "completed", result: await run(input) } };
        } catch (e) {
          next = { status: "terminal", outcome: { status: "failed", error: { message: e instanceof Error ? e.message : String(e) } } };
        }
        await runtime.commit(() => next, context);
      },
    },
    abort: async (_task, runtime, context) => {
      await runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted", reason: "abort" } }), context);
    },
  });
}

/** Checkpoint of a side-effecting stage: `intent` before the effect is recorded, `execute` once the effect may have happened. */
export type EffectCheckpoint<I> = { phase: "intent"; input: I } | { phase: "execute"; input: I };

/**
 * A side-effecting stage (browser up, Pinebox load): it commits its INTENT before acting, so a
 * recovery that finds the checkpoint at `execute` knows the effect may already have happened.
 */
export function effectStage<I, R>(pd: PiDurable, name: string, run: (input: I) => Promise<R>): Task<I, EffectCheckpoint<I>, R, object> {
  return pd.defineTask<I, EffectCheckpoint<I>, R, object>({
    name,
    version: 1,
    initial: (input) => ({ phase: "intent", input }),
    phases: {
      intent: async (task, runtime, context) => {
        const input = task.state.checkpoint.input;
        await runtime.commit(() => ({ status: "running", checkpoint: { phase: "execute", input } }), context);
      },
      execute: async (task, runtime, context) => {
        const input = task.state.checkpoint.input;
        let next: NextTaskState<EffectCheckpoint<I>, R>;
        try {
          next = { status: "terminal", outcome: { status: "completed", result: await run(input) } };
        } catch (e) {
          next = { status: "terminal", outcome: { status: "failed", error: { message: e instanceof Error ? e.message : String(e) } } };
        }
        await runtime.commit(() => next, context);
      },
    },
    abort: async (_task, runtime, context) => {
      await runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted", reason: "abort" } }), context);
    },
  });
}
