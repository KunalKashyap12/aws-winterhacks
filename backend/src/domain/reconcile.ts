import type { Bundle, ItemType } from '@blanket-run/shared';

export type ReconcileAction =
  { action: 'FLAG'; bundle: Bundle } | { action: 'UNFLAG'; bundle: Bundle };

export interface PlanReconcileInput {
  itemType: ItemType;
  remaining: number;
  bundles: readonly Bundle[];
}

/**
 * Pure planning function for AT_RISK reconciliation.
 * - When `remaining < 0`, `deficit = -remaining` must be covered by AT_RISK bundles.
 * - Flags newest CLAIMED bundles first until `atRiskQty >= deficit`.
 * - Unflags most recently flagged AT_RISK bundles first while `atRiskQty - qty >= deficit`.
 */
export function planReconcile({
  itemType,
  remaining,
  bundles,
}: PlanReconcileInput): ReconcileAction[] {
  const deficit = Math.max(0, -remaining);

  const relevant = bundles.filter(
    (b) => b.itemType === itemType && (b.status === 'CLAIMED' || b.status === 'AT_RISK'),
  );

  const atRiskBundles = relevant
    .filter((b) => b.status === 'AT_RISK')
    .sort((a, b) => {
      const fa = a.flaggedAt ?? '';
      const fb = b.flaggedAt ?? '';
      if (fa !== fb) {
        return fb.localeCompare(fa);
      }
      const ca = a.claimedAt ?? '';
      const cb = b.claimedAt ?? '';
      if (ca !== cb) {
        return cb.localeCompare(ca);
      }
      return a.bundleId.localeCompare(b.bundleId);
    });

  const claimedBundles = relevant
    .filter((b) => b.status === 'CLAIMED')
    .sort((a, b) => {
      const ca = a.claimedAt ?? '';
      const cb = b.claimedAt ?? '';
      if (ca !== cb) {
        return cb.localeCompare(ca);
      }
      return a.bundleId.localeCompare(b.bundleId);
    });

  let atRiskQty = atRiskBundles.reduce((sum, b) => sum + b.qty, 0);
  const actions: ReconcileAction[] = [];

  if (deficit > atRiskQty) {
    for (const bundle of claimedBundles) {
      if (atRiskQty >= deficit) {
        break;
      }
      actions.push({ action: 'FLAG', bundle });
      atRiskQty += bundle.qty;
    }
    return actions;
  }

  if (deficit < atRiskQty) {
    for (const bundle of atRiskBundles) {
      if (atRiskQty - bundle.qty >= deficit) {
        actions.push({ action: 'UNFLAG', bundle });
        atRiskQty -= bundle.qty;
      } else {
        break;
      }
    }
    return actions;
  }

  return actions;
}
