import type { Bundle, Point, Shelter } from '@blanket-run/shared';

export const SEED_POINTS: readonly Point[] = [
  {
    pointId: 'p_hauzkhas',
    name: 'Hauz Khas Community Hall',
    area: 'Hauz Khas',
    lat: 28.5494,
    lng: 77.2001,
  },
  {
    pointId: 'p_saket',
    name: 'Saket Collection Desk',
    area: 'Saket',
    lat: 28.5245,
    lng: 77.2066,
  },
  {
    pointId: 'p_lajpat',
    name: 'Lajpat Nagar Market Office',
    area: 'Lajpat Nagar',
    lat: 28.5677,
    lng: 77.2432,
  },
  {
    pointId: 'p_connaught',
    name: 'Connaught Place Relief Hub',
    area: 'Connaught Place',
    lat: 28.6315,
    lng: 77.2167,
  },
  {
    pointId: 'p_karolbagh',
    name: 'Karol Bagh Winter Desk',
    area: 'Karol Bagh',
    lat: 28.6519,
    lng: 77.1909,
  },
  {
    pointId: 'p_rohini',
    name: 'Rohini Sector 7 Depot',
    area: 'Rohini',
    lat: 28.7041,
    lng: 77.1025,
  },
];

export function buildSeedShelters(now: string): Shelter[] {
  return [
    {
      shelterId: 's_yamuna',
      name: 'Yamuna Bank Night Shelter',
      area: 'Yamuna Bank',
      lat: 28.623,
      lng: 77.267,
      needs: { blanket: 60, jacket: 20 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 60, jacket: 20 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
    {
      shelterId: 's_sarai',
      name: 'Sarai Kale Khan Shelter',
      area: 'Sarai Kale Khan',
      lat: 28.5878,
      lng: 77.259,
      needs: { blanket: 40, jacket: 30 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 40, jacket: 30 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
    {
      shelterId: 's_kashmere',
      name: 'Kashmere Gate Shelter',
      area: 'Kashmere Gate',
      lat: 28.6676,
      lng: 77.2284,
      needs: { blanket: 80, jacket: 10 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 80, jacket: 10 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
    {
      shelterId: 's_nizamuddin',
      name: 'Nizamuddin Shelter',
      area: 'Nizamuddin',
      lat: 28.588,
      lng: 77.25,
      needs: { blanket: 30, jacket: 25 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 30, jacket: 25 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
    {
      shelterId: 's_anandvihar',
      name: 'Anand Vihar ISBT Shelter',
      area: 'Anand Vihar',
      lat: 28.6469,
      lng: 77.316,
      needs: { blanket: 70, jacket: 35 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 70, jacket: 35 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
    {
      shelterId: 's_rkpuram',
      name: 'RK Puram Night Shelter',
      area: 'RK Puram',
      lat: 28.5637,
      lng: 77.1766,
      needs: { blanket: 45, jacket: 20 },
      reserved: { blanket: 0, jacket: 0 },
      remaining: { blanket: 45, jacket: 20 },
      delivered: { blanket: 0, jacket: 0 },
      updatedAt: now,
    },
  ];
}

const RAW_BUNDLES: ReadonlyArray<{
  bundleId: string;
  pointId: string;
  itemType: 'blanket' | 'jacket';
  qty: number;
}> = [
  { bundleId: 'b_hk_01', pointId: 'p_hauzkhas', itemType: 'blanket', qty: 20 },
  { bundleId: 'b_hk_02', pointId: 'p_hauzkhas', itemType: 'blanket', qty: 15 },
  { bundleId: 'b_hk_03', pointId: 'p_hauzkhas', itemType: 'jacket', qty: 10 },
  { bundleId: 'b_hk_04', pointId: 'p_hauzkhas', itemType: 'blanket', qty: 10 },
  { bundleId: 'b_hk_05', pointId: 'p_hauzkhas', itemType: 'jacket', qty: 5 },

  { bundleId: 'b_sk_01', pointId: 'p_saket', itemType: 'blanket', qty: 25 },
  { bundleId: 'b_sk_02', pointId: 'p_saket', itemType: 'jacket', qty: 12 },
  { bundleId: 'b_sk_03', pointId: 'p_saket', itemType: 'blanket', qty: 10 },
  { bundleId: 'b_sk_04', pointId: 'p_saket', itemType: 'jacket', qty: 8 },
  { bundleId: 'b_sk_05', pointId: 'p_saket', itemType: 'blanket', qty: 30 },

  { bundleId: 'b_lj_01', pointId: 'p_lajpat', itemType: 'blanket', qty: 40 },
  { bundleId: 'b_lj_02', pointId: 'p_lajpat', itemType: 'jacket', qty: 15 },
  { bundleId: 'b_lj_03', pointId: 'p_lajpat', itemType: 'blanket', qty: 12 },
  { bundleId: 'b_lj_04', pointId: 'p_lajpat', itemType: 'jacket', qty: 6 },
  { bundleId: 'b_lj_05', pointId: 'p_lajpat', itemType: 'blanket', qty: 8 },

  { bundleId: 'b_cp_01', pointId: 'p_connaught', itemType: 'blanket', qty: 25 },
  { bundleId: 'b_cp_02', pointId: 'p_connaught', itemType: 'jacket', qty: 14 },
  { bundleId: 'b_cp_03', pointId: 'p_connaught', itemType: 'blanket', qty: 18 },

  { bundleId: 'b_kb_01', pointId: 'p_karolbagh', itemType: 'blanket', qty: 22 },
  { bundleId: 'b_kb_02', pointId: 'p_karolbagh', itemType: 'jacket', qty: 10 },
  { bundleId: 'b_kb_03', pointId: 'p_karolbagh', itemType: 'blanket', qty: 15 },

  { bundleId: 'b_rh_01', pointId: 'p_rohini', itemType: 'blanket', qty: 30 },
  { bundleId: 'b_rh_02', pointId: 'p_rohini', itemType: 'jacket', qty: 12 },
  { bundleId: 'b_rh_03', pointId: 'p_rohini', itemType: 'jacket', qty: 8 },
];

export function buildSeedBundles(now: string): Bundle[] {
  return RAW_BUNDLES.map((item) => ({
    ...item,
    status: 'AVAILABLE',
    createdAt: now,
    updatedAt: now,
  }));
}
