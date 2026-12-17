import { describe, expect, it } from 'vitest';
import type { Bundle, Point, Shelter } from '@blanket-run/shared';
import {
  getPointStock,
  getShelterBreakdown,
  getShelterOptionsForBundle,
} from '../lib/selectors.js';

const point: Point = {
  pointId: 'p_hk',
  name: 'Hauz Khas',
  area: 'Hauz Khas',
  lat: 28.5494,
  lng: 77.2001,
};

const bundles: Bundle[] = [
  {
    bundleId: 'b1',
    pointId: 'p_hk',
    itemType: 'blanket',
    qty: 20,
    status: 'AVAILABLE',
    createdAt: '2026-12-17T10:00:00.000Z',
    updatedAt: '2026-12-17T10:00:00.000Z',
  },
  {
    bundleId: 'b2',
    pointId: 'p_hk',
    itemType: 'jacket',
    qty: 10,
    status: 'CLAIMED',
    claimedBy: 'v1',
    claimedByName: 'Frost',
    shelterId: 's1',
    claimedAt: '2026-12-17T10:05:00.000Z',
    createdAt: '2026-12-17T10:00:00.000Z',
    updatedAt: '2026-12-17T10:05:00.000Z',
  },
];

describe('frontend selectors', () => {
  it('computes available stock per collection point', () => {
    expect(getPointStock('p_hk', bundles)).toEqual({ blanket: 20, jacket: 0 });
  });

  it('computes shelter breakdown and oversubscribed flag', () => {
    const shelter: Shelter = {
      shelterId: 's1',
      name: 'Shelter 1',
      area: 'Delhi',
      lat: 28.6,
      lng: 77.2,
      needs: { blanket: 10, jacket: 10 },
      reserved: { blanket: 20, jacket: 0 },
      remaining: { blanket: -10, jacket: 10 },
      delivered: { blanket: 5, jacket: 0 },
      updatedAt: '2026-12-17T10:00:00.000Z',
    };

    const blanket = getShelterBreakdown(shelter, 'blanket');
    expect(blanket.oversubscribed).toBe(true);
    expect(blanket.remaining).toBe(-10);
  });

  it('sorts eligible shelters before ineligible ones by distance', () => {
    const shelters: Shelter[] = [
      {
        shelterId: 's_ineligible',
        name: 'Small',
        area: 'A',
        lat: 28.55,
        lng: 77.2,
        needs: { blanket: 5, jacket: 0 },
        reserved: { blanket: 0, jacket: 0 },
        remaining: { blanket: 5, jacket: 0 },
        delivered: { blanket: 0, jacket: 0 },
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
      {
        shelterId: 's_eligible',
        name: 'Big',
        area: 'B',
        lat: 28.6,
        lng: 77.25,
        needs: { blanket: 30, jacket: 0 },
        reserved: { blanket: 0, jacket: 0 },
        remaining: { blanket: 30, jacket: 0 },
        delivered: { blanket: 0, jacket: 0 },
        updatedAt: '2026-12-17T10:00:00.000Z',
      },
    ];

    const firstBundle = bundles[0];
    if (!firstBundle) throw new Error('Expected bundle');
    const options = getShelterOptionsForBundle(firstBundle, point, shelters);
    expect(options[0]?.shelter.shelterId).toBe('s_eligible');
    expect(options[0]?.eligible).toBe(true);
    expect(options[1]?.eligible).toBe(false);
    expect(options[1]?.reason).toContain('Needs only 5 blankets');
  });
});
