import { describe, expect, it } from 'vitest';
import type { Bundle } from '@blanket-run/shared';
import { planReconcile } from '../../src/domain/reconcile.js';

function makeBundle(overrides: Partial<Bundle> & { bundleId: string; qty: number }): Bundle {
  return {
    pointId: 'p_hauzkhas',
    itemType: 'blanket',
    status: 'CLAIMED',
    shelterId: 's_yamuna',
    claimedBy: '00000000-0000-4000-8000-000000000001',
    claimedByName: 'Alpha',
    claimedAt: '2026-12-17T10:00:00.000Z',
    createdAt: '2026-12-17T09:00:00.000Z',
    updatedAt: '2026-12-17T10:00:00.000Z',
    ...overrides,
  };
}

describe('planReconcile', () => {
  it('flags newest claimed bundles first until deficit is covered', () => {
    const bundles: Bundle[] = [
      makeBundle({ bundleId: 'b1', qty: 10, claimedAt: '2026-12-17T10:00:00.000Z' }),
      makeBundle({ bundleId: 'b2', qty: 15, claimedAt: '2026-12-17T10:05:00.000Z' }),
      makeBundle({ bundleId: 'b3', qty: 20, claimedAt: '2026-12-17T10:10:00.000Z' }),
    ];

    const actions = planReconcile({ itemType: 'blanket', remaining: -25, bundles });
    expect(actions.map((a) => `${a.action}:${a.bundle.bundleId}`)).toEqual([
      'FLAG:b3',
      'FLAG:b2',
    ]);
  });

  it('is idempotent when deficit is already covered by AT_RISK bundles', () => {
    const bundles: Bundle[] = [
      makeBundle({ bundleId: 'b1', qty: 10, claimedAt: '2026-12-17T10:00:00.000Z' }),
      makeBundle({
        bundleId: 'b2',
        qty: 20,
        status: 'AT_RISK',
        claimedAt: '2026-12-17T10:10:00.000Z',
        flaggedAt: '2026-12-17T10:15:00.000Z',
      }),
    ];

    const actions = planReconcile({ itemType: 'blanket', remaining: -20, bundles });
    expect(actions).toEqual([]);
  });

  it('unflags most recently flagged AT_RISK bundles when need is raised again', () => {
    const bundles: Bundle[] = [
      makeBundle({
        bundleId: 'b1',
        qty: 10,
        status: 'AT_RISK',
        flaggedAt: '2026-12-17T10:15:00.000Z',
      }),
      makeBundle({
        bundleId: 'b2',
        qty: 15,
        status: 'AT_RISK',
        flaggedAt: '2026-12-17T10:20:00.000Z',
      }),
    ];

    // deficit = 10, atRiskQty = 25 -> unflagging b2 (15) leaves 10 >= 10
    const actions = planReconcile({ itemType: 'blanket', remaining: -10, bundles });
    expect(actions.map((a) => `${a.action}:${a.bundle.bundleId}`)).toEqual(['UNFLAG:b2']);
  });

  it('unflags all AT_RISK bundles when remaining >= 0', () => {
    const bundles: Bundle[] = [
      makeBundle({
        bundleId: 'b1',
        qty: 10,
        status: 'AT_RISK',
        flaggedAt: '2026-12-17T10:15:00.000Z',
      }),
      makeBundle({
        bundleId: 'b2',
        qty: 15,
        status: 'AT_RISK',
        flaggedAt: '2026-12-17T10:20:00.000Z',
      }),
    ];

    const actions = planReconcile({ itemType: 'blanket', remaining: 0, bundles });
    expect(actions.map((a) => `${a.action}:${a.bundle.bundleId}`)).toEqual([
      'UNFLAG:b2',
      'UNFLAG:b1',
    ]);
  });

  it('ignores bundles of other itemType or AVAILABLE/DELIVERED status', () => {
    const bundles: Bundle[] = [
      makeBundle({ bundleId: 'b1', itemType: 'jacket', qty: 20, status: 'CLAIMED' }),
      makeBundle({ bundleId: 'b2', itemType: 'blanket', qty: 20, status: 'DELIVERED' }),
    ];

    const actions = planReconcile({ itemType: 'blanket', remaining: -10, bundles });
    expect(actions).toEqual([]);
  });
});
