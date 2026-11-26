// freeze.ts - the freeze is a lock in the path (ST-08: "the freeze is immutable; regenerate the record only by
// operator order"). A run never overwrites a card the record names. A record it cannot READ protects everything:
// the guard refuses with FROZEN_RECORD_UNREADABLE instead of quietly protecting nothing.
import { existsSync, readFileSync } from 'node:fs';
import { isRecord } from './guard';
import { E1Refusal } from './refusals';

/** Refuse when the card at cardPath (absolute) is named in the record at frozenPath. No record on disk means
 *  nothing is frozen in that directory. A record without a readable shas object is refused before any card is
 *  written under root. */
export function assertNotFrozen(frozenPath: string, cardPath: string, root: string): void {
  if (!existsSync(frozenPath)) return;
  const record: unknown = JSON.parse(readFileSync(frozenPath, 'utf8'));
  const shas: unknown = isRecord(record) && 'shas' in record ? record.shas : null;
  if (!isRecord(shas))
    throw new E1Refusal('E1_FREEZE_UNAVAILABLE', `${frozenPath} carries no shas object, so the freeze cannot be checked and no card is written under ${root} - restore the record ({schema, frozenAt, shas: {"<path from the repo root>": "<sha256>"}})`);
  const rel = cardPath.startsWith(root) ? cardPath.slice(root.length) : cardPath;
  if (existsSync(cardPath) && rel in shas)
    throw new Error(`CARD_FROZEN: ${rel} is a frozen artifact (${frozenPath}) - a run never overwrites it; regenerate the record only by operator order`);
}
