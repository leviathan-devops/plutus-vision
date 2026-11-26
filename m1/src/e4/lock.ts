// lock.ts - Engine 4 (Spiderwebs & Rockets) Hard Lock & Firewall (Wave W4 / ST-07 / AP-A5).
// Phase 1 locks Engine 4 strictly behind E4_LOCKED_PENDING_E3_MASTERY until R-46 AND R-50 pass mechanically
// across >= 3 benchmark weeks. Engine 3 (m1/src/e3/*) MUST carry ZERO imports from m1/src/e4/*.

export const E4_LOCKED_PENDING_E3_MASTERY = true as const;

export interface E4UnlockProof {
  r46Passed: boolean;
  r50Passed: boolean;
  benchmarkWeeksVerified: number;
  operatorSignoffToken?: string;
}

export interface E4LockRefusal {
  status: 'LOCKED';
  code: 'E4_LOCKED_PENDING_E3_MASTERY';
  feature: 'SPIDERWEB' | 'ROCKET' | 'E4_ENGINE';
  detail: string;
}

/**
 * Hard mechanical gate for any Engine 4 (Spiderweb / Rocket) request.
 * In Phase 1, E4_LOCKED_PENDING_E3_MASTERY is const true and ALWAYS refuses cleanly.
 */
export function assertE4Unlocked(
  feature: E4LockRefusal['feature'] = 'E4_ENGINE',
  proof?: E4UnlockProof,
): E4LockRefusal {
  const proofSummary = proof
    ? `proof(R-46=${proof.r46Passed}, R-50=${proof.r50Passed}, weeks=${proof.benchmarkWeeksVerified})`
    : 'proof(none)';
  return {
    status: 'LOCKED',
    code: 'E4_LOCKED_PENDING_E3_MASTERY',
    feature,
    detail: `E4_LOCKED_PENDING_E3_MASTERY: ${feature} is hard-locked in Phase 1 (lock=${E4_LOCKED_PENDING_E3_MASTERY}, ${proofSummary}) — complete E3 BoM->EoM mastery (R-46 + R-50) before Phase 4 unlock`,
  };
}

export function requestSpiderwebEntry(proof?: E4UnlockProof): E4LockRefusal {
  return assertE4Unlocked('SPIDERWEB', proof);
}

export function requestRocketEntry(proof?: E4UnlockProof): E4LockRefusal {
  return assertE4Unlocked('ROCKET', proof);
}
