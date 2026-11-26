/**
 * smoke.ts - the harness gate: one durable code task through pi-durable, end to end.
 * PASS prints a JSON line with the committed result. With the runtime package absent it prints the
 * named refusal and exits 17.
 */
import { loadRuntime, openE1Harness, stage } from "../harness.ts";
import { runMain } from "../refusal.ts";

const root = process.env.E1_TOOL_ROOT ?? process.cwd();
const storagePath = process.env.E1_SMOKE_STORAGE ?? `${root}/out/smoke/transcript.sqlite`;

await runMain(async () => {
  const rt = await loadRuntime(root);
  const smoke = stage(rt.pd, "e1.smoke", async (input: { n: number }) => ({ ok: true, doubled: input.n * 2, node: process.pid, root }));
  const extension = rt.pd.defineExtension({ name: "e1-tool-smoke", tasks: [smoke] });
  const h = await openE1Harness({ root, storagePath, extension });
  const result = await h.run(smoke, { n: 21 });
  await h.close();
  console.log(JSON.stringify(result));
});
