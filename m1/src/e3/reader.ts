// reader.ts - read an E3 card. A file that is not a sealed E3 card of this schema is refused by name, never read
// loosely (the same law as the E2 reader).
import type { E3Card } from './index';
import { E3_SCHEMA } from './index';
import { isRecord } from '../guard';

export function readE3Card(text: string, what: string): { sha256: string; card: E3Card } {
  const v: unknown = JSON.parse(text);
  if (!isRecord(v) || !isRecord(v.card) || v.card.schema !== E3_SCHEMA || !Array.isArray(v.card.setups) || !Array.isArray(v.card.calendar) || !isRecord(v.card.counts))
    throw new Error(`E3_CARD_UNAVAILABLE: ${what} is not a sealed ${E3_SCHEMA} card with its setups, calendar and counts - regenerate the three cards with bun m1/src/run.ts <asset> <monday>`);
  for (const s of v.card.setups) {
    if (!isRecord(s) || typeof s.setupId !== 'string' || typeof s.day !== 'string' || (s.direction !== 'LONG' && s.direction !== 'SHORT') || typeof s.entry !== 'number' || typeof s.sl !== 'number' || typeof s.tp !== 'number')
      throw new Error(`E3_CARD_UNAVAILABLE: ${what} carries a setup without its day, direction, entry, stop and target - regenerate the three cards with bun m1/src/run.ts`);
  }
  return { sha256: typeof v.sha256 === 'string' ? v.sha256 : '', card: v.card as unknown as E3Card };
}
