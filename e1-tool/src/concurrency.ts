/**
 * concurrency.ts - bounded parallel work (Warhead 11). Independent units run in parallel; every
 * unit's own outcome is captured (settle-all: one failure never kills the wave and nothing is
 * silently skipped); after all have settled the first failure in unit order is rethrown.
 */
type Outcome<R> = { readonly ok: true; readonly value: R } | { readonly ok: false; readonly error: unknown };

export async function mapLimit<T, R>(items: readonly T[], limit: number, work: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const outcomes: Outcome<R>[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      outcomes[index] = await work(items[index], index).then(
        (value): Outcome<R> => ({ ok: true, value }),
        (error: unknown): Outcome<R> => ({ ok: false, error }),
      );
    }
  });
  await Promise.all(workers);
  return outcomes.map((o) => {
    if (o === undefined) throw new Error(`a parallel unit ended without an outcome (${outcomes.filter((x) => x === undefined).length} of ${outcomes.length})`);
    return o.ok ? o.value : (() => {
      throw o.error;
    })();
  });
}
