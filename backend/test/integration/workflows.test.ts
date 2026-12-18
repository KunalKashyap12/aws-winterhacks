import { randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  claimBundle,
  deliverBundle,
  reassignClaim,
  releaseClaim,
} from '../../src/domain/claims.js';
import { getDashboardData } from '../../src/domain/dashboard.js';
import { reconcileShelter } from '../../src/domain/reconcileService.js';
import { updateShelterNeeds } from '../../src/domain/shelters.js';
import { resetDynamoClients } from '../../src/lib/dynamo.js';
import { resetEnvCache } from '../../src/lib/env.js';
import { seedDemo } from '../../src/seed/seedDemo.js';

async function assertAllInvariants(): Promise<void> {
  const { shelters, bundles } = await getDashboardData();

  for (const shelter of shelters) {
    for (const type of ['blanket', 'jacket'] as const) {
      expect(shelter.remaining[type]).toBe(shelter.needs[type] - shelter.reserved[type]);

      const activeSum = bundles
        .filter(
          (b) =>
            b.shelterId === shelter.shelterId &&
            b.itemType === type &&
            (b.status === 'CLAIMED' || b.status === 'AT_RISK'),
        )
        .reduce((acc, b) => acc + b.qty, 0);
      expect(shelter.reserved[type]).toBe(activeSum);
    }
  }

  for (const bundle of bundles) {
    if (bundle.status === 'CLAIMED' || bundle.status === 'AT_RISK') {
      expect(bundle.claimedBy).toBeTruthy();
      expect(bundle.shelterId).toBeTruthy();
    } else if (bundle.status === 'AVAILABLE') {
      expect(bundle.claimedBy).toBeUndefined();
      expect(bundle.shelterId).toBeUndefined();
    }
  }
}

describe('DynamoDB Local integration workflows', () => {
  beforeAll(() => {
    process.env['DYNAMODB_ENDPOINT'] ??= 'http://localhost:8000';
    process.env['AWS_REGION'] ??= 'ap-south-1';
    resetEnvCache();
    resetDynamoClients();
  });

  beforeEach(async () => {
    await seedDemo();
  });

  it('supports claim -> release and preserves invariants', async () => {
    const volunteerId = randomUUID();
    const claimRes = await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-01',
      requestId: randomUUID(),
    });
    expect(claimRes.ok).toBe(true);
    await assertAllInvariants();

    const releaseRes = await releaseClaim('b_hk_01', {
      volunteerId,
      requestId: randomUUID(),
    });
    expect(releaseRes.bundle.status).toBe('AVAILABLE');
    expect(releaseRes.shelter.reserved.blanket).toBe(0);
    await assertAllInvariants();
  });

  it('supports claim -> deliver and preserves invariants', async () => {
    const volunteerId = randomUUID();
    await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-02',
      requestId: randomUUID(),
    });

    const deliverRes = await deliverBundle('b_hk_01', {
      volunteerId,
      requestId: randomUUID(),
    });
    expect(deliverRes.bundle.status).toBe('DELIVERED');
    expect(deliverRes.shelter.delivered.blanket).toBe(20);
    expect(deliverRes.shelter.needs.blanket).toBe(40);
    expect(deliverRes.shelter.reserved.blanket).toBe(0);
    expect(deliverRes.shelter.remaining.blanket).toBe(40);
    await assertAllInvariants();
  });

  it('flags AT_RISK when need drops, unflags when raised, and supports reassign', async () => {
    const v1 = randomUUID();
    await claimBundle({
      bundleId: 'b_hk_01', // 20 blankets
      shelterId: 's_nizamuddin', // needs 30 blankets
      volunteerId: v1,
      volunteerName: 'Frost-03',
      requestId: randomUUID(),
    });

    // Drop s_nizamuddin blanket need to 10 -> remaining = -10
    const updated = await updateShelterNeeds('s_nizamuddin', { blanket: 10, jacket: 25 });
    expect(updated.remaining.blanket).toBe(-10);

    const flaggedCount = await reconcileShelter('s_nizamuddin', 'blanket');
    expect(flaggedCount).toBe(1);

    // Idempotent re-run
    const secondRun = await reconcileShelter('s_nizamuddin', 'blanket');
    expect(secondRun).toBe(0);

    // Raise need back to 30 -> unflags
    await updateShelterNeeds('s_nizamuddin', { blanket: 30, jacket: 25 });
    const unflaggedCount = await reconcileShelter('s_nizamuddin', 'blanket');
    expect(unflaggedCount).toBe(1);
    await assertAllInvariants();

    // Drop again and reassign to s_yamuna
    await updateShelterNeeds('s_nizamuddin', { blanket: 10, jacket: 25 });
    await reconcileShelter('s_nizamuddin', 'blanket');

    const reassignRes = await reassignClaim('b_hk_01', {
      volunteerId: v1,
      newShelterId: 's_yamuna',
      requestId: randomUUID(),
    });
    expect(reassignRes.bundle.status).toBe('CLAIMED');
    expect(reassignRes.bundle.shelterId).toBe('s_yamuna');
    await assertAllInvariants();
  });

  it('allows exactly one winner under 10 concurrent claims on one bundle', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        claimBundle({
          bundleId: 'b_sk_01',
          shelterId: 's_yamuna',
          volunteerId: randomUUID(),
          volunteerName: `Race-${String(idx)}`,
          requestId: randomUUID(),
        }),
      ),
    );

    const winners = results.filter((r) => r.ok);
    const conflicts = results.filter((r) => !r.ok && r.code === 'BUNDLE_UNAVAILABLE');
    expect(winners).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
    await assertAllInvariants();
  });

  it('returns idempotent success when retrying claimBundle with the same requestId', async () => {
    const volunteerId = randomUUID();
    const requestId = randomUUID();

    const first = await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-Retry',
      requestId,
    });
    expect(first.ok).toBe(true);

    const retry = await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-Retry',
      requestId,
    });
    expect(retry.ok).toBe(true);
    if (retry.ok) {
      expect(retry.shelter.reserved.blanket).toBe(20);
      expect(retry.shelter.remaining.blanket).toBe(40);
    }
    await assertAllInvariants();
  });

  it('returns idempotent success when retrying releaseClaim, reassignClaim, and deliverBundle', async () => {
    const volunteerId = randomUUID();
    await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-Lifecycle',
      requestId: randomUUID(),
    });

    const reassignReqId = randomUUID();
    const reassign1 = await reassignClaim('b_hk_01', {
      volunteerId,
      newShelterId: 's_sarai',
      requestId: reassignReqId,
    });
    const reassign2 = await reassignClaim('b_hk_01', {
      volunteerId,
      newShelterId: 's_sarai',
      requestId: reassignReqId,
    });
    expect(reassign2.bundle.shelterId).toBe('s_sarai');
    expect(reassign2.oldShelter.reserved.blanket).toBe(reassign1.oldShelter.reserved.blanket);
    expect(reassign2.newShelter.reserved.blanket).toBe(20);
    await assertAllInvariants();

    const releaseReqId = randomUUID();
    const release1 = await releaseClaim('b_hk_01', {
      volunteerId,
      requestId: releaseReqId,
    });
    const release2 = await releaseClaim('b_hk_01', {
      volunteerId,
      requestId: releaseReqId,
    });
    expect(release2.bundle.status).toBe('AVAILABLE');
    expect(release2.shelter.reserved.blanket).toBe(release1.shelter.reserved.blanket);
    await assertAllInvariants();

    await claimBundle({
      bundleId: 'b_hk_01',
      shelterId: 's_yamuna',
      volunteerId,
      volunteerName: 'Frost-Lifecycle',
      requestId: randomUUID(),
    });
    const deliverReqId = randomUUID();
    const deliver1 = await deliverBundle('b_hk_01', {
      volunteerId,
      requestId: deliverReqId,
    });
    const deliver2 = await deliverBundle('b_hk_01', {
      volunteerId,
      requestId: deliverReqId,
    });
    expect(deliver2.bundle.status).toBe('DELIVERED');
    expect(deliver2.shelter.delivered.blanket).toBe(deliver1.shelter.delivered.blanket);
    await assertAllInvariants();
  });
});
