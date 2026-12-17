import { describe, expect, it } from 'vitest';
import type { Shelter } from '@blanket-run/shared';
import { computeAlternatives } from '../../src/domain/alternatives.js';

function makeShelter(
  shelterId: string,
  lat: number,
  lng: number,
  blanketRemaining: number,
): Shelter {
  return {
    shelterId,
    name: shelterId,
    area: 'Delhi',
    lat,
    lng,
    needs: { blanket: Math.max(0, blanketRemaining), jacket: 10 },
    reserved: { blanket: 0, jacket: 0 },
    remaining: { blanket: blanketRemaining, jacket: 10 },
    delivered: { blanket: 0, jacket: 0 },
    updatedAt: '2026-12-17T10:00:00.000Z',
  };
}

describe('computeAlternatives', () => {
  const origin = { lat: 28.5494, lng: 77.2001 };

  it('filters out excluded shelter and insufficient remaining, sorts by distance, caps at 3', () => {
    const shelters: Shelter[] = [
      makeShelter('s_excluded', 28.55, 77.2, 50),
      makeShelter('s_too_small', 28.55, 77.201, 5),
      makeShelter('s_far', 28.67, 77.23, 30),
      makeShelter('s_near', 28.56, 77.21, 20),
      makeShelter('s_mid_b', 28.59, 77.25, 25),
      makeShelter('s_mid_a', 28.59, 77.25, 25),
    ];

    const result = computeAlternatives({
      bundle: { itemType: 'blanket', qty: 15 },
      point: origin,
      shelters,
      excludeShelterId: 's_excluded',
    });

    expect(result.map((s) => s.shelterId)).toEqual(['s_near', 's_mid_a', 's_mid_b']);
    expect(result[0]?.distanceKm).toBeGreaterThan(0);
  });
});
