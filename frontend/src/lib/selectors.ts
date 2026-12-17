import type { Bundle, ItemCounts, Point, Shelter } from '@blanket-run/shared';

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
  return Math.round(6371 * c * 100) / 100;
}

export function getPointStock(pointId: string, bundles: readonly Bundle[]): ItemCounts {
  const stock: ItemCounts = { blanket: 0, jacket: 0 };
  for (const b of bundles) {
    if (b.pointId === pointId && b.status === 'AVAILABLE') {
      stock[b.itemType] += b.qty;
    }
  }
  return stock;
}

export interface ShelterProgressBreakdown {
  delivered: number;
  reserved: number;
  remaining: number;
  total: number;
  oversubscribed: boolean;
  deliveredPct: number;
  reservedPct: number;
  remainingPct: number;
}

export function getShelterBreakdown(
  shelter: Shelter,
  itemType: 'blanket' | 'jacket',
): ShelterProgressBreakdown {
  const delivered = shelter.delivered[itemType];
  const reserved = shelter.reserved[itemType];
  const remaining = shelter.remaining[itemType];
  const oversubscribed = remaining < 0;
  const total = Math.max(1, delivered + reserved + Math.max(0, remaining));

  return {
    delivered,
    reserved,
    remaining,
    total,
    oversubscribed,
    deliveredPct: Math.round((delivered / total) * 100),
    reservedPct: Math.round((reserved / total) * 100),
    remainingPct: Math.round((Math.max(0, remaining) / total) * 100),
  };
}

export function getVolunteerActiveClaims(
  volunteerId: string | undefined,
  bundles: readonly Bundle[],
): Bundle[] {
  if (!volunteerId) return [];
  return bundles.filter(
    (b) => b.claimedBy === volunteerId && (b.status === 'CLAIMED' || b.status === 'AT_RISK'),
  );
}

export function getVolunteerDeliveredCount(
  volunteerId: string | undefined,
  bundles: readonly Bundle[],
): number {
  if (!volunteerId) return 0;
  return bundles.filter((b) => b.claimedBy === volunteerId && b.status === 'DELIVERED').length;
}

export function getVolunteerAtRiskClaims(
  volunteerId: string | undefined,
  bundles: readonly Bundle[],
): Bundle[] {
  if (!volunteerId) return [];
  return bundles.filter((b) => b.claimedBy === volunteerId && b.status === 'AT_RISK');
}

export interface ShelterOption {
  shelter: Shelter;
  distanceKm: number;
  eligible: boolean;
  reason?: string;
}

export function getShelterOptionsForBundle(
  bundle: Bundle,
  point: Point | undefined,
  shelters: readonly Shelter[],
): ShelterOption[] {
  return shelters
    .map((shelter): ShelterOption => {
      const distanceKm = point ? haversineKm(point.lat, point.lng, shelter.lat, shelter.lng) : 0;
      const rem = shelter.remaining[bundle.itemType];
      const eligible = rem >= bundle.qty;
      return {
        shelter,
        distanceKm,
        eligible,
        ...(eligible
          ? {}
          : {
              reason:
                rem <= 0
                  ? 'No remaining need'
                  : `Needs only ${String(rem)} ${bundle.itemType}${rem === 1 ? '' : 's'}`,
            }),
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      return a.shelter.shelterId.localeCompare(b.shelter.shelterId);
    });
}
