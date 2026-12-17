import { useState } from 'react';
import {
  BUNDLE_STATUSES,
  type Bundle,
  type BundleStatus,
  type Point,
  type Shelter,
} from '@blanket-run/shared';
import { Package, Shirt } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Pill } from '../../components/Pill.js';
import { formatBundleName } from '../../lib/formatters.js';

export interface ClaimBoardProps {
  bundles: readonly Bundle[];
  points: readonly Point[];
  shelters: readonly Shelter[];
  volunteerId: string | undefined;
  onReassignBundle: (bundle: Bundle) => void;
}

const LANE_TITLES: Record<BundleStatus, string> = {
  AVAILABLE: 'Available',
  CLAIMED: 'Claimed',
  AT_RISK: 'At risk',
  DELIVERED: 'Delivered',
};

function formatQty(qty: number, itemType: 'blanket' | 'jacket'): string {
  return `${String(qty)} ${itemType}${qty === 1 ? '' : 's'}`;
}

export function ClaimBoard({
  bundles,
  points,
  shelters,
  volunteerId,
  onReassignBundle,
}: ClaimBoardProps): React.ReactElement {
  const [expandedLanes, setExpandedLanes] = useState<Record<string, boolean>>({});
  const pointMap = new Map(points.map((p) => [p.pointId, p]));
  const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]));

  const scrollToPoints = (): void => {
    document.getElementById('collection-points')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section aria-label="Claim Board" className="space-y-4">
      <h2 className="text-xl font-extrabold tracking-tight text-ink">
        3. Track: Claim Board ({bundles.length} bundles)
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BUNDLE_STATUSES.map((status) => {
          const laneBundles = bundles.filter((b) => b.status === status);
          const isAvailable = status === 'AVAILABLE';
          const isExpanded = Boolean(expandedLanes[status]);
          const limit = isAvailable ? 6 : 5;
          const visible = isExpanded ? laneBundles : laneBundles.slice(0, limit);
          const remainingCount = laneBundles.length - visible.length;

          return (
            <Card key={status} className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-between border-b-2 border-ink/15 pb-2.5">
                <Pill variant={status} label={LANE_TITLES[status]} />
                <span className="font-mono text-xs font-bold tabular-nums text-ink-dim">
                  {laneBundles.length}
                </span>
              </div>

              {laneBundles.length === 0 ? (
                <div className="flex flex-1 items-center justify-center py-6 text-center text-sm font-semibold text-ink-dim">
                  Nothing here yet
                </div>
              ) : isAvailable ? (
                <div className="flex flex-1 flex-col justify-between gap-2">
                  <ul className="space-y-2">
                    {visible.map((bundle) => {
                      const origin = pointMap.get(bundle.pointId);
                      return (
                        <li
                          key={bundle.bundleId}
                          className="rounded-lg border-2 border-ink bg-bg px-3 py-2 text-sm font-semibold text-ink"
                          title={bundle.bundleId}
                        >
                          <span className="font-bold text-ink">
                            {formatQty(bundle.qty, bundle.itemType)}
                          </span>
                          {' · '}
                          <span className="text-blue">
                            {formatBundleName(bundle.bundleId, origin?.area)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {remainingCount > 0 && (
                    <button
                      type="button"
                      onClick={scrollToPoints}
                      className="tech-focus rounded-lg py-1 text-left text-sm font-extrabold text-blue hover:underline"
                    >
                      + {remainingCount} more (claim above)
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-1 flex-col justify-between gap-2.5">
                  <ul className="space-y-2">
                    {visible.map((bundle) => {
                      const origin = pointMap.get(bundle.pointId);
                      const shelter = bundle.shelterId
                        ? shelterMap.get(bundle.shelterId)
                        : undefined;
                      const isMine = Boolean(volunteerId && bundle.claimedBy === volunteerId);

                      return (
                        <li
                          key={bundle.bundleId}
                          className={`rounded-xl border-2 border-ink p-3 text-sm ${
                            bundle.status === 'AT_RISK' ? 'bg-red/15' : 'bg-bg'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 font-bold text-ink"
                              title={bundle.bundleId}
                            >
                              {bundle.itemType === 'jacket' ? (
                                <Shirt className="h-4 w-4 text-green" aria-hidden="true" />
                              ) : (
                                <Package className="h-4 w-4 text-blue" aria-hidden="true" />
                              )}
                              {formatQty(bundle.qty, bundle.itemType)}
                            </span>
                            <span className="font-mono text-xs font-bold text-ink-dim">
                              {formatBundleName(bundle.bundleId)}
                            </span>
                          </div>

                          <div className="mt-1.5 space-y-0.5 text-sm font-medium text-ink-dim">
                            <div>From: {origin?.area ?? bundle.pointId}</div>
                            {shelter && <div>To: {shelter.name}</div>}
                            {bundle.claimedByName && (
                              <div className="font-mono font-bold text-blue">
                                Runner: {bundle.claimedByName}
                                {isMine ? ' (you)' : ''}
                              </div>
                            )}
                          </div>

                          {bundle.status === 'AT_RISK' && isMine && (
                            <button
                              type="button"
                              onClick={() => {
                                onReassignBundle(bundle);
                              }}
                              className="tech-btn tech-btn-destructive tech-focus mt-2.5 w-full px-3 text-sm"
                            >
                              Reassign
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {remainingCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setExpandedLanes((prev) => ({ ...prev, [status]: true }));
                      }}
                      className="tech-btn tech-btn-secondary tech-focus w-full px-3 text-sm"
                    >
                      Show all ({laneBundles.length})
                    </button>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}
