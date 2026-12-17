import { describe, expect, it } from 'vitest';
import {
  buildClaimTransaction,
  buildDeliverTransaction,
  buildReassignTransaction,
  buildReleaseTransaction,
  toClientRequestToken,
} from '../../src/domain/transactions.js';

const tables = {
  bundlesTable: 'bundles',
  sheltersTable: 'shelters',
  eventsTable: 'events',
};

describe('transaction builders', () => {
  it('produces deterministic ClientRequestToken of length 36', () => {
    const t1 = toClientRequestToken('claim', 'req-123');
    const t2 = toClientRequestToken('claim', 'req-123');
    const t3 = toClientRequestToken('release', 'req-123');
    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);
    expect(t1).toHaveLength(36);
  });

  it('builds claim transaction with ALL_OLD failure values and availability/remaining conditions', () => {
    const tx = buildClaimTransaction({
      tables,
      bundleId: 'b_hk_01',
      pointId: 'p_hauzkhas',
      itemType: 'blanket',
      qty: 20,
      shelterId: 's_yamuna',
      shelterName: 'Yamuna',
      volunteerId: '00000000-0000-4000-8000-000000000001',
      volunteerName: 'Alpha',
      requestId: 'req-0001',
      now: '2026-12-17T10:00:00.000Z',
    });

    expect(tx.TransactItems).toHaveLength(3);
    expect(tx.TransactItems?.[0]?.Update?.ConditionExpression).toBe('#status = :available');
    expect(tx.TransactItems?.[0]?.Update?.ReturnValuesOnConditionCheckFailure).toBe('ALL_OLD');
    expect(tx.TransactItems?.[1]?.Update?.ConditionExpression).toBe(
      'attribute_exists(shelterId) AND remaining.#t >= :qty',
    );
    expect(tx.TransactItems?.[2]?.Put?.TableName).toBe('events');
  });

  it('builds release, deliver, and reassign transactions with expected conditions', () => {
    const releaseTx = buildReleaseTransaction({
      tables,
      bundleId: 'b_hk_01',
      itemType: 'blanket',
      qty: 20,
      shelterId: 's_yamuna',
      shelterName: 'Yamuna',
      volunteerId: '00000000-0000-4000-8000-000000000001',
      volunteerName: 'Alpha',
      requestId: 'req-0002',
      now: '2026-12-17T10:05:00.000Z',
    });
    expect(releaseTx.TransactItems?.[0]?.Update?.UpdateExpression).toContain('REMOVE shelterId');

    const deliverTx = buildDeliverTransaction({
      tables,
      bundleId: 'b_hk_01',
      itemType: 'blanket',
      qty: 20,
      shelterId: 's_yamuna',
      shelterName: 'Yamuna',
      volunteerId: '00000000-0000-4000-8000-000000000001',
      volunteerName: 'Alpha',
      requestId: 'req-0003',
      now: '2026-12-17T10:10:00.000Z',
    });
    expect(deliverTx.TransactItems?.[0]?.Update?.ConditionExpression).toBe(
      'claimedBy = :vid AND #status = :claimed',
    );

    const reassignTx = buildReassignTransaction({
      tables,
      bundleId: 'b_hk_01',
      itemType: 'blanket',
      qty: 20,
      oldShelterId: 's_yamuna',
      oldShelterName: 'Yamuna',
      newShelterId: 's_sarai',
      newShelterName: 'Sarai',
      volunteerId: '00000000-0000-4000-8000-000000000001',
      volunteerName: 'Alpha',
      requestId: 'req-0004',
      now: '2026-12-17T10:15:00.000Z',
    });
    expect(reassignTx.TransactItems).toHaveLength(4);
  });
});
