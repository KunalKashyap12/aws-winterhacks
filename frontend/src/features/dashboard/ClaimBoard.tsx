import { useState } from 'react';
import {
  BUNDLE_STATUSES,
  type Bundle,
  type BundleStatus,
  type Point,
  type Shelter,
} from '@blanket-run/shared';
import { ArrowRight, Package, Shirt } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Drawer } from '../../components/Drawer.js';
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeLane, setActiveLane] = useState<BundleStatus | 'ALL'>('ALL');

  const pointMap = new Map(points.map((p) => [p.pointId, p]));
  const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]));

  const openLaneDrawer = (lane: BundleStatus | 'ALL'): void => {
    setActiveLane(lane);
    setDrawerOpen(true);
  };

  const drawerBundles =
    activeLane === 'ALL' ? bundles : bundles.filter((b) => b.status === activeLane);

  const renderBundleCard = (bundle: Bundle): React.ReactElement => {
    const origin = pointMap.get(bundle.pointId);
    const shelter = bundle.shelterId ? shelterMap.get(bundle.shelterId) : undefined;
    const isMine = Boolean(volunteerId && bundle.claimedBy === volunteerId);

    if (bundle.status === 'AVAILABLE') {
      return (
        <li
          key={bundle.bundleId}
          className="rounded-lg border-2 border-ink bg-bg px-3 py-2 text-sm font-semibold text-ink"
          title={bundle.bundleId}
        >
          <span className="font-bold text-ink">{formatQty(bundle.qty, bundle.itemType)}</span>
          {' · '}
          <span className="text-blue">{formatBundleName(bundle.bundleId, origin?.area)}</span>
        </li>
      );
    }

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
        </div>

        {bundle.status === 'AT_RISK' && isMine && (
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              onReassignBundle(bundle);
            }}
            className="tech-btn tech-btn-destructive tech-focus mt-2.5 w-full px-3 text-sm"
          >
            Reassign
          </button>
        )}
      </li>
    );
  };

  return (
    <section aria-label="Claim Board" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold tracking-tight text-ink">
          3. Track: Claim Board ({bundles.length} bundles)
        </h2>
        <button
          type="button"
          onClick={() => {
            openLaneDrawer('ALL');
          }}
          className="tech-btn tech-btn-secondary tech-focus inline-flex items-center gap-1.5 px-4 text-sm"
        >
          <span>Show all ({bundles.length})</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BUNDLE_STATUSES.map((status) => {
          const laneBundles = bundles.filter((b) => b.status === status);
          const visible = laneBundles.slice(0, 2);

          return (
            <Card key={status} className="flex h-full flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b-2 border-ink/15 pb-2.5">
                  <Pill variant={status} label={LANE_TITLES[status]} />
                  <span className="font-mono text-sm tabular-nums text-ink-dim">
                    {laneBundles.length}
                  </span>
                </div>

                {laneBundles.length === 0 ? (
                  <div className="py-4 text-center text-sm font-semibold text-ink-dim">
                    Nothing here yet
                  </div>
                ) : (
                  <ul className="space-y-2">{visible.map(renderBundleCard)}</ul>
                )}
              </div>

              {laneBundles.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    openLaneDrawer(status);
                  }}
                  className="tech-btn tech-btn-secondary tech-focus inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 px-3 text-xs"
                >
                  <span>Show all ({laneBundles.length})</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </Card>
          );
        })}
      </div>

      {/* Slide-over Drawer (no page stretching, scroll locked) */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
        }}
        title="Track: Claim Board"
        subtitle={`${String(drawerBundles.length)} bundle${drawerBundles.length === 1 ? '' : 's'} shown`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveLane('ALL');
              }}
              className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                activeLane === 'ALL'
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink hover:bg-yellow'
              }`}
            >
              All ({bundles.length})
            </button>
            {BUNDLE_STATUSES.map((status) => {
              const count = bundles.filter((b) => b.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setActiveLane(status);
                  }}
                  className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                    activeLane === status
                      ? 'bg-ink text-surface'
                      : 'bg-surface text-ink hover:bg-yellow'
                  }`}
                >
                  {LANE_TITLES[status]} ({count})
                </button>
              );
            })}
          </div>

          {drawerBundles.length === 0 ? (
            <p className="py-6 text-center text-sm font-medium text-ink-dim">
              No bundles in this lane yet.
            </p>
          ) : (
            <ul className="space-y-2.5">{drawerBundles.map(renderBundleCard)}</ul>
          )}
        </div>
      </Drawer>
    </section>
  );
}
