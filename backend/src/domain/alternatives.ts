import {
  ALTERNATIVES_LIMIT,
  type AlternativeShelter,
  type Bundle,
  type Point,
  type Shelter,
} from '@blanket-run/shared';

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export interface ComputeAlternativesInput {
  bundle: Pick<Bundle, 'itemType' | 'qty'>;
  point: Pick<Point, 'lat' | 'lng'>;
  shelters: readonly Shelter[];
  excludeShelterId?: string | undefined;
  limit?: number;
}

export function computeAlternatives({
  bundle,
  point,
  shelters,
  excludeShelterId,
  limit = ALTERNATIVES_LIMIT,
}: ComputeAlternativesInput): AlternativeShelter[] {
  return shelters
    .filter((shelter) => {
      if (excludeShelterId && shelter.shelterId === excludeShelterId) {
        return false;
      }
      const rem = shelter.remaining[bundle.itemType];
      return rem >= bundle.qty;
    })
    .map((shelter) => ({
      shelterId: shelter.shelterId,
      name: shelter.name,
      area: shelter.area,
      distanceKm: haversineKm(point.lat, point.lng, shelter.lat, shelter.lng),
      remaining: {
        blanket: Math.max(0, shelter.remaining.blanket),
        jacket: Math.max(0, shelter.remaining.jacket),
      },
    }))
    .sort((a, b) => {
      if (a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      return a.shelterId.localeCompare(b.shelterId);
    })
    .slice(0, limit);
}
