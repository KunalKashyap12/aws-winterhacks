import { useState } from 'react';
import type { Bundle, Point } from '@blanket-run/shared';
import { ArrowRight, MapPin, Package, Shirt } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Drawer } from '../../components/Drawer.js';
import { formatBundleName } from '../../lib/formatters.js';
import { getPointStock } from '../../lib/selectors.js';

export interface PointsPanelProps {
  points: readonly Point[];
  bundles: readonly Bundle[];
  onClaimBundle: (bundle: Bundle) => void;
}

function formatQty(qty: number, itemType: 'blanket' | 'jacket'): string {
  return `${String(qty)} ${itemType}${qty === 1 ? '' : 's'}`;
}

export function PointsPanel({
  points,
  bundles,
  onClaimBundle,
}: PointsPanelProps): React.ReactElement {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPointId, setSelectedPointId] = useState<string>('ALL');

  const totalBlankets = points.reduce(
    (sum, p) => sum + getPointStock(p.pointId, bundles).blanket,
    0,
  );
  const totalJackets = points.reduce((sum, p) => sum + getPointStock(p.pointId, bundles).jacket, 0);

  const visiblePoints =
    selectedPointId === 'ALL' ? points : points.filter((p) => p.pointId === selectedPointId);

  const openFor = (pointId: string): void => {
    setSelectedPointId(pointId);
    setDrawerOpen(true);
  };

  return (
    <section id="collection-points" aria-label="Pick up locations" className="h-full">
      <Card className="flex h-full flex-col justify-between gap-4">
        {/* Clickable Pick up Header */}
        <button
          type="button"
          onClick={() => {
            openFor('ALL');
          }}
          className="tech-focus flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-ink bg-yellow p-3.5 text-left text-ink shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 sm:flex-nowrap"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface">
              <Package className="h-5 w-5 text-ink" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-ink">
                1. Pick up ({points.length} locations)
              </h2>
              <p className="text-sm font-semibold text-ink/80">
                {totalBlankets} blankets · {totalJackets} jackets ready to claim
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-ink bg-surface px-3 py-1.5 text-xs font-extrabold">
            <span>Show all</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        {/* Quick location pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              openFor('ALL');
            }}
            className="tech-focus rounded-full border-2 border-ink bg-surface-2 px-3 py-1 text-xs font-bold text-ink transition-colors hover:bg-yellow"
          >
            All ({points.length})
          </button>
          {points.map((p) => {
            const count = bundles.filter(
              (b) => b.pointId === p.pointId && b.status === 'AVAILABLE',
            ).length;
            return (
              <button
                key={p.pointId}
                type="button"
                onClick={() => {
                  openFor(p.pointId);
                }}
                className="tech-focus rounded-full border-2 border-ink bg-surface px-3 py-1 text-xs font-bold text-ink transition-colors hover:bg-yellow"
              >
                {p.area} ({count})
              </button>
            );
          })}
        </div>
      </Card>

      {/* Slide-over Drawer (no page stretching) */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
        }}
        title="Pick up Locations"
        subtitle={`${String(totalBlankets)} blankets · ${String(totalJackets)} jackets across ${String(points.length)} depots`}
      >
        <div className="space-y-4">
          <p className="rounded-xl border-2 border-ink bg-surface-2 px-3 py-2 text-xs font-semibold text-ink-dim">
            Each pack is a pre-counted donation batch at that depot — pick any size that fits your
            trip.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedPointId('ALL');
              }}
              className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                selectedPointId === 'ALL'
                  ? 'bg-ink text-surface'
                  : 'bg-surface-2 text-ink hover:bg-yellow'
              }`}
            >
              All ({points.length})
            </button>
            {points.map((p) => {
              const count = bundles.filter(
                (b) => b.pointId === p.pointId && b.status === 'AVAILABLE',
              ).length;
              return (
                <button
                  key={p.pointId}
                  type="button"
                  onClick={() => {
                    setSelectedPointId(p.pointId);
                  }}
                  className={`tech-focus rounded-full border-2 border-ink px-3 py-1 text-xs font-bold transition-colors ${
                    selectedPointId === p.pointId
                      ? 'bg-ink text-surface'
                      : 'bg-surface text-ink hover:bg-yellow'
                  }`}
                >
                  {p.area} ({count})
                </button>
              );
            })}
          </div>

          {visiblePoints.length === 0 ? (
            <p className="py-6 text-center text-sm font-medium text-ink-dim">
              No collection points match your filter.
            </p>
          ) : (
            <div className="space-y-4">
              {visiblePoints.map((point) => {
                const stock = getPointStock(point.pointId, bundles);
                const available = bundles.filter(
                  (b) => b.pointId === point.pointId && b.status === 'AVAILABLE',
                );

                return (
                  <div
                    key={point.pointId}
                    className="space-y-3 rounded-xl border-2 border-ink bg-bg p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2">
                      <h3 className="text-base font-extrabold text-ink">{point.name}</h3>
                      <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-surface px-2.5 py-0.5 text-xs font-bold text-ink">
                        <MapPin className="h-3 w-3 text-blue" aria-hidden="true" />
                        {point.area}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-5 text-sm font-semibold text-ink-dim">
                      <span>
                        <strong className="font-mono text-lg text-ink">{stock.blanket}</strong>{' '}
                        {stock.blanket === 1 ? 'blanket' : 'blankets'}
                      </span>
                      <span>
                        <strong className="font-mono text-lg text-ink">{stock.jacket}</strong>{' '}
                        {stock.jacket === 1 ? 'jacket' : 'jackets'}
                      </span>
                    </div>

                    {available.length === 0 ? (
                      <p className="text-sm text-ink-dim">
                        All bundles at this point have been claimed.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {available.map((bundle) => {
                          const qtyLabel = formatQty(bundle.qty, bundle.itemType);
                          const bundleName = `${formatBundleName(bundle.bundleId)} · Pre-counted batch`;
                          return (
                            <li
                              key={bundle.bundleId}
                              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-2 border-ink bg-surface px-3 py-2"
                            >
                              {bundle.itemType === 'jacket' ? (
                                <Shirt className="h-5 w-5 text-green" aria-hidden="true" />
                              ) : (
                                <Package className="h-5 w-5 text-blue" aria-hidden="true" />
                              )}

                              <div className="min-w-0">
                                <div
                                  className="truncate text-base font-extrabold text-ink"
                                  title={qtyLabel}
                                >
                                  {qtyLabel}
                                </div>
                                <div
                                  className="truncate text-xs font-semibold text-ink-dim"
                                  title={bundle.bundleId}
                                >
                                  {bundleName}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setDrawerOpen(false);
                                  onClaimBundle(bundle);
                                }}
                                className="tech-btn tech-btn-primary tech-focus min-w-[82px] px-3.5 text-sm"
                              >
                                Claim
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Drawer>
    </section>
  );
}
