import type { Bundle, Point } from '@blanket-run/shared';
import { MapPin, Package, Shirt } from 'lucide-react';
import { Card } from '../../components/Card.js';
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
  return (
    <section id="collection-points" aria-label="Collection Points" className="space-y-4">
      <h2 className="text-xl font-extrabold tracking-tight text-ink">
        1. Pick up: Collection Points ({points.length})
      </h2>

      {points.length === 0 ? (
        <Card className="py-8 text-center text-base font-medium text-ink-dim">
          No collection points match your filter.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {points.map((point) => {
            const stock = getPointStock(point.pointId, bundles);
            const available = bundles.filter(
              (b) => b.pointId === point.pointId && b.status === 'AVAILABLE',
            );

            return (
              <Card key={point.pointId} interactive className="flex h-full flex-col gap-3.5">
                <div className="flex items-start justify-between gap-2 border-b-2 border-ink/15 pb-3">
                  <h3 className="text-lg font-extrabold leading-snug text-ink">{point.name}</h3>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-ink bg-surface-2 px-3 py-1 text-sm font-bold text-ink">
                    <MapPin className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
                    <span>{point.area}</span>
                  </span>
                </div>

                <div className="border-b-2 border-ink/15 pb-3">
                  <div className="mb-1 text-sm font-extrabold uppercase tracking-wider text-ink-dim">
                    In stock
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                    <div>
                      <span className="font-mono text-3xl font-extrabold tabular-nums text-ink">
                        {stock.blanket}
                      </span>{' '}
                      <span className="text-sm font-semibold text-ink-dim">
                        {stock.blanket === 1 ? 'blanket' : 'blankets'}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-3xl font-extrabold tabular-nums text-ink">
                        {stock.jacket}
                      </span>{' '}
                      <span className="text-sm font-semibold text-ink-dim">
                        {stock.jacket === 1 ? 'jacket' : 'jackets'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2.5">
                  <div className="text-sm font-bold text-ink-dim">
                    Available bundles ({available.length})
                  </div>

                  {available.length === 0 ? (
                    <p className="text-sm font-medium text-ink-dim">
                      All bundles at this point have been claimed.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {available.map((bundle) => {
                        const qtyLabel = formatQty(bundle.qty, bundle.itemType);
                        const bundleName = formatBundleName(bundle.bundleId, point.area);
                        return (
                          <li
                            key={bundle.bundleId}
                            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-2 border-ink bg-bg px-3.5 py-3"
                          >
                            {bundle.itemType === 'jacket' ? (
                              <Shirt className="h-5 w-5 text-green" aria-hidden="true" />
                            ) : (
                              <Package className="h-5 w-5 text-blue" aria-hidden="true" />
                            )}

                            <div className="min-w-0">
                              <div className="truncate text-base font-extrabold text-ink" title={qtyLabel}>
                                {qtyLabel}
                              </div>
                              <div
                                className="truncate text-sm font-semibold text-ink-dim"
                                title={bundle.bundleId}
                              >
                                {bundleName}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onClaimBundle(bundle);
                              }}
                              className="tech-btn tech-btn-primary tech-focus min-w-[84px] px-4 text-sm"
                            >
                              Claim
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
