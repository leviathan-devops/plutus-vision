import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runFanOutWeek } from '../../src/run';
import { compose, lintPineLineGrammar } from '../../src/compose';
import type { E2Plan } from '../../src/e2/index';
import type { E3Card } from '../../src/e3/index';

const REPO_ROOT = join(import.meta.dir, '../../..');
const V1_LOCK_SHA = '82da437af969a3157bd9454cbe70497ce01cf71fe4681b9e2401b754aa90cd43';

describe('W2 ST-03 & ST-04: Path-Coupled E3+Ladder & Canonical E1 Compose (Zero Slot Shift)', () => {
  test('ST-03 test_e3_aligned_with_e2_path: 0 E2-vs-E3 conflicts, all entry/target windows strictly inside Mon-Fri W0', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w2-st03-'));
    try {
      const weeks = ['2026-04-06', '2026-04-20', '2026-07-06', '2026-11-09', '2026-11-16'];
      let totalSetups = 0;
      let totalConflicts = 0;

      for (const week of weeks) {
        const monMs = Date.parse(`${week}T00:00:00Z`);
        const friCloseMs = monMs + 4 * 86_400_000 + 20 * 3_600_000;
        const fan = await runFanOutWeek(week, dir, { allowArchiveAbsentMode: true });
        for (const item of [fan.dxyOutput, fan.eurusd.result, fan.gbpusd.result]) {
          const e2 = JSON.parse(readFileSync(item.e2.path, 'utf8')).plan as E2Plan;
          const e3 = JSON.parse(readFileSync(item.e3.path, 'utf8')).card as E3Card;
          const w0Dir = e2.rolling_trajectory?.weeks?.[2]?.direction ?? 'range';
          const pip = item.card.pip;

          for (const s of e3.setups) {
            totalSetups += 1;
            if ((w0Dir === 'up' && s.direction === 'SHORT') || (w0Dir === 'down' && s.direction === 'LONG')) {
              totalConflicts += 1;
            }
            // Hard R-07 & shield SL invariants
            expect(s.quality === 'GOD_TIER' || s.quality === 'HIGH').toBe(true);
            expect(s.primaryRrr).toBeGreaterThanOrEqual(4.0);
            const slPips = Math.abs(s.entry - s.sl) / pip;
            expect(slPips).toBeGreaterThanOrEqual(10.0 - 1e-6);
            expect(slPips).toBeLessThanOrEqual(18.0 + 1e-6);
            // Strictly anchored inside Mon-Fri W0 (ZERO W+1 shifting)
            expect(s.entryWindowMs).toBeDefined();
            expect(s.targetWindowMs).toBeDefined();
            expect(s.entryWindowMs!).toBeGreaterThanOrEqual(monMs);
            expect(s.entryWindowMs!).toBeLessThanOrEqual(friCloseMs);
            expect(s.targetWindowMs!).toBeGreaterThan(s.entryWindowMs!);
            expect(s.targetWindowMs!).toBeLessThanOrEqual(friCloseMs);
          }

          // Cross-day dedup: no two surviving setups in same direction within 6p
          for (let i = 0; i < e3.setups.length; i++) {
            for (let j = i + 1; j < e3.setups.length; j++) {
              const a = e3.setups[i]!;
              const b = e3.setups[j]!;
              if (a.direction === b.direction) {
                expect(Math.abs(a.entry - b.entry) / pip).toBeGreaterThanOrEqual(6.0 - 1e-6);
              }
            }
          }
        }
      }

      expect(totalSetups).toBeGreaterThan(0);
      expect(totalConflicts).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  test('ST-04 test_e1_canonical_and_zero_slot_shift: static kill-switches + canonical E1/E2/E3 compose grammar + V1 lock intact', async () => {
    // 1. Static kill-switch on m1/src/compose.ts
    const composeSrc = readFileSync(join(REPO_ROOT, 'm1/src/compose.ts'), 'utf8');
    expect(composeSrc).not.toMatch(/\bslotHoursMid\b/);
    expect(composeSrc).not.toMatch(/\be2MidWeek\b/);
    expect(composeSrc).not.toMatch(/\be2StartCut\b/);

    // 2. Immutable V1 baseline lock untouched on disk
    const v1Bytes = readFileSync(join(REPO_ROOT, 'baseline/v1-ship-approved-working-baseline/plutus-vision-v1.pine'));
    const v1Sha = createHash('sha256').update(v1Bytes).digest('hex');
    expect(v1Sha).toBe(V1_LOCK_SHA);

    // 3. End-to-end compose over real 2026-07-06 (archived Protocol A options) + 2026-04-20 fan-out cards
    const dir = mkdtempSync(join(tmpdir(), 'plutus-w2-st04-'));
    try {
      await runFanOutWeek('2026-07-06', dir, { allowArchiveAbsentMode: true });
      await runFanOutWeek('2026-04-20', dir, { allowArchiveAbsentMode: true });

      const out = compose({ write: false, cardDir: dir });
      const lint = lintPineLineGrammar(out.text);
      expect(lint.ok).toBe(true);
      expect(lint.dashedCount).toBe(0);
      expect(lint.dottedCount).toBe(0);
      expect(lint.lookaheadOnCount).toBe(0);
      expect(out.text).not.toContain('barmerge.lookahead_on');

      // Canonical E1 institutional zone labels + ZFP% + option strike targets + Blacksmith Orange polyline + E2 day headers
      expect(out.zones).toBeGreaterThan(0);
      expect(out.polylineSegments).toBeGreaterThan(0);
      expect(out.polylineHex).toBe('#E85D04');
      expect(out.text).toContain('color.rgb(232, 93, 4)');
      expect(out.text).toContain('ZFP');
      expect(out.text).toContain('e2dTxt');
      expect(out.text).toContain('e1IpLblX');
      expect(out.text).toContain('e1OptLblX');
      expect(out.fableBoxes).toBeGreaterThan(0);

      // Verify actual option-strike array emission (P8/P3) into e1oTxt (not comment text)
      const dxyCardPath = join(dir, 'e1-card-DXY-2026-07-06.json');
      const rawDxy = JSON.parse(readFileSync(dxyCardPath, 'utf8'));
      const firstZ = rawDxy.card.zones.find((z: { score: number; hi: number; lo: number }) => z.score >= 6 && z.hi > z.lo);
      expect(firstZ).toBeDefined();
      firstZ.members.push({ id: 'P8|EURUSD|2026-07-08|1.1700', pillar: 'P8', kind: 'option', price: (firstZ.lo + firstZ.hi) / 2, label: 'EURUSD 1.1700 EUR2.2bn 07-08', optionTier: 1 });
      const { writeFileSync } = await import('node:fs');
      writeFileSync(dxyCardPath, JSON.stringify(rawDxy));
      const optOut = compose({ write: false, cardDir: dir });
      expect(optOut.opts).toBeGreaterThan(0);
      expect(optOut.text).toMatch(/e1oTxt = array\.from\([^)]*2\.2bn Option Strike Target/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
