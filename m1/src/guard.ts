// guard.ts - the spine's one canonical object guard. Values narrow to a record; the fields stay unknown until the
// module that owns the shape checks them (the hand validators in harvest.ts, the loaders in evidence/week.ts, the
// measurement in scripts/target-diff.ts). Never recreated at a call site.
export function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
