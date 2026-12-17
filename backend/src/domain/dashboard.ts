import type { Bundle, DashboardStats, Point, Shelter } from '@blanket-run/shared';
import { scanAllBundles, scanAllPoints, scanAllShelters } from './repositories.js';

export function computeDashboardStats(
  shelters: readonly Shelter[],
  bundles: readonly Bundle[],
): DashboardStats {
  const inStock = { blanket: 0, jacket: 0 };
  const claimed = { blanket: 0, jacket: 0 };
  const delivered = { blanket: 0, jacket: 0 };
  const openNeed = { blanket: 0, jacket: 0 };

  for (const b of bundles) {
    if (b.status === 'AVAILABLE') {
      inStock[b.itemType] += b.qty;
    } else if (b.status === 'CLAIMED' || b.status === 'AT_RISK') {
      claimed[b.itemType] += b.qty;
    }
  }

  for (const s of shelters) {
    delivered.blanket += s.delivered.blanket;
    delivered.jacket += s.delivered.jacket;
    openNeed.blanket += Math.max(0, s.remaining.blanket);
    openNeed.jacket += Math.max(0, s.remaining.jacket);
  }

  return { inStock, claimed, delivered, openNeed };
}

export async function getDashboardData(): Promise<{
  points: Point[];
  shelters: Shelter[];
  bundles: Bundle[];
  stats: DashboardStats;
  serverTime: string;
}> {
  const [points, shelters, bundles] = await Promise.all([
    scanAllPoints(),
    scanAllShelters(),
    scanAllBundles(),
  ]);
  return {
    points,
    shelters,
    bundles,
    stats: computeDashboardStats(shelters, bundles),
    serverTime: new Date().toISOString(),
  };
}
