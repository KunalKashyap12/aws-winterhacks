import type { ActivityEvent } from '@blanket-run/shared';

export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${String(diffSec)}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${String(diffMin)}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${String(diffHr)}h ago`;
  return `${String(Math.floor(diffHr / 24))}d ago`;
}

export function formatDistanceKm(km: number): string {
  return `${km.toFixed(1)} km`;
}

export function formatBundleName(bundleId: string, pointArea?: string): string {
  const parts = bundleId.split('_');
  const suffix = parts.length >= 3 ? parts[parts.length - 1] : bundleId.slice(0, 6);
  const tag = `Bundle #${(suffix ?? bundleId).toUpperCase()}`;
  return pointArea ? `${pointArea} · ${tag}` : tag;
}

function strField(payload: Record<string, unknown>, key: string, fallback = ''): string {
  const val = payload[key];
  return typeof val === 'string' ? val : fallback;
}

function numField(payload: Record<string, unknown>, key: string, fallback = 0): number {
  const val = payload[key];
  return typeof val === 'number' ? val : fallback;
}

export function formatEventDescription(event: ActivityEvent): string {
  const p = event.payload;
  const qty = numField(p, 'qty');
  const itemType = strField(p, 'itemType', 'item');
  const bundleId = strField(p, 'bundleId');
  const shelterName = strField(p, 'shelterName');

  const bundleLabel = bundleId ? formatBundleName(bundleId) : '';
  const itemWord = qty === 1 ? itemType : `${itemType}s`;

  switch (event.type) {
    case 'BUNDLE_ADDED':
      return `added ${String(qty)} ${itemWord} (${bundleLabel}) at ${strField(p, 'pointName', strField(p, 'pointId'))}`;
    case 'BUNDLE_CLAIMED':
      return `claimed ${String(qty)} ${itemWord} (${bundleLabel}) for ${shelterName}`;
    case 'CLAIM_RELEASED':
      return `released ${String(qty)} ${itemWord} (${bundleLabel}) from ${shelterName}`;
    case 'CLAIM_REASSIGNED':
      return `reassigned ${bundleLabel} (${String(qty)} ${itemWord}) from ${strField(p, 'oldShelterName')} to ${strField(p, 'newShelterName')}`;
    case 'BUNDLE_DELIVERED':
      return `delivered ${String(qty)} ${itemWord} (${bundleLabel}) to ${shelterName}`;
    case 'SHELTER_NEEDS_UPDATED':
      return `updated needs for ${shelterName}`;
    case 'CLAIM_FLAGGED_AT_RISK':
      return `flagged ${bundleLabel} (${String(qty)} ${itemWord}) at ${shelterName} as At Risk`;
    case 'CLAIM_UNFLAGGED':
      return `restored ${bundleLabel} at ${shelterName} to Claimed`;
  }
}
