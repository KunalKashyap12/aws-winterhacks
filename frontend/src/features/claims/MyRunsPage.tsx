import type { Bundle, Point, Shelter } from '@blanket-run/shared';
import { CheckCircle2, Package } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Pill } from '../../components/Pill.js';
import { formatBundleName, formatRelativeTime } from '../../lib/formatters.js';

export interface MyRunsPageProps {
  activeClaims: readonly Bundle[];
  deliveredCount: number;
  points: readonly Point[];
  shelters: readonly Shelter[];
  isPending: boolean;
  onDeliver: (bundle: Bundle) => void;
  onReassign: (bundle: Bundle) => void;
  onRelease: (bundle: Bundle) => void;
}

export function MyRunsPage({
  activeClaims,
  deliveredCount,
  points,
  shelters,
  isPending,
  onDeliver,
  onReassign,
  onRelease,
}: MyRunsPageProps): React.ReactElement {
  const pointMap = new Map(points.map((p) => [p.pointId, p]));
  const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">My Runs</h1>
          <p className="text-sm font-medium text-ink-dim">
            Manage your active pickups and deliveries.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-green px-4 py-1.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--ink)]">
          <CheckCircle2 className="h-4 w-4 text-ink" aria-hidden="true" />
          <span>Delivered tonight:</span>
          <span className="font-mono font-extrabold tabular-nums">{deliveredCount}</span>
        </div>
      </div>

      {activeClaims.length === 0 ? (
        <Card className="py-10 text-center text-sm font-semibold text-ink-dim">
          Nothing here yet. Pick up an available bundle from the Ops Board.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeClaims.map((bundle) => {
            const point = pointMap.get(bundle.pointId);
            const shelter = bundle.shelterId ? shelterMap.get(bundle.shelterId) : undefined;
            const isAtRisk = bundle.status === 'AT_RISK';

            return (
              <Card
                key={bundle.bundleId}
                interactive
                className={`space-y-3 ${isAtRisk ? 'bg-red/10' : ''}`}
              >
                <div className="flex items-center justify-between gap-2 border-b-2 border-ink/15 pb-2.5">
                  <div className="flex items-center gap-2" title={bundle.bundleId}>
                    <Package className="h-4 w-4 text-blue" aria-hidden="true" />
                    <span className="text-base font-extrabold text-ink">
                      {bundle.qty} {bundle.itemType}
                      {bundle.qty === 1 ? '' : 's'}
                    </span>
                    <span className="text-sm font-semibold text-ink-dim">
                      · {formatBundleName(bundle.bundleId, point?.area)}
                    </span>
                  </div>
                  <Pill variant={bundle.status} />
                </div>

                <div className="space-y-1 text-xs font-medium text-ink-dim">
                  <div>
                    Pickup:{' '}
                    <span className="font-bold text-ink">{point?.name ?? bundle.pointId}</span>
                  </div>
                  <div>
                    Deliver to:{' '}
                    <span className="font-bold text-ink">{shelter?.name ?? bundle.shelterId}</span>
                  </div>
                  {bundle.claimedAt && (
                    <div className="font-mono">Claimed {formatRelativeTime(bundle.claimedAt)}</div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isPending || isAtRisk}
                    title={
                      isAtRisk ? 'Reassign or release AT_RISK bundle before delivery' : undefined
                    }
                    onClick={() => {
                      onDeliver(bundle);
                    }}
                    className="tech-btn tech-btn-blue tech-focus flex-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Deliver
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      onReassign(bundle);
                    }}
                    className="tech-btn tech-btn-primary tech-focus flex-1 px-3 text-xs disabled:opacity-50"
                  >
                    Reassign
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      onRelease(bundle);
                    }}
                    className="tech-btn tech-btn-destructive tech-focus px-3 text-xs disabled:opacity-50"
                  >
                    Release
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
