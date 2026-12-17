import { useQuery } from '@tanstack/react-query';
import type { Bundle } from '@blanket-run/shared';
import { MapPin } from 'lucide-react';
import { Drawer } from '../../components/Drawer.js';
import { Skeleton } from '../../components/Skeleton.js';
import { api } from '../../lib/api.js';
import { formatDistanceKm } from '../../lib/formatters.js';

export interface ReassignDrawerProps {
  bundle: Bundle | null;
  isPending: boolean;
  onClose: () => void;
  onConfirmReassign: (bundle: Bundle, newShelterId: string) => void;
}

export function ReassignDrawer({
  bundle,
  isPending,
  onClose,
  onConfirmReassign,
}: ReassignDrawerProps): React.ReactElement {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['alternatives', bundle?.bundleId],
    queryFn: () => {
      if (!bundle) throw new Error('No bundle');
      return api.getAlternatives(bundle.bundleId);
    },
    enabled: bundle !== null,
  });

  return (
    <Drawer
      open={bundle !== null}
      onClose={onClose}
      title="Reassign to alternative shelter"
      subtitle={
        bundle
          ? `${bundle.bundleId} · ${String(bundle.qty)} ${bundle.itemType}${bundle.qty === 1 ? '' : 's'}`
          : undefined
      }
    >
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}

      {isError && (
        <p className="rounded-xl border-2 border-ink bg-red/15 p-3 text-sm font-bold text-ink">
          Could not load alternative shelters.
        </p>
      )}

      {data && bundle && (
        <div className="space-y-3">
          {data.alternatives.length === 0 ? (
            <p className="text-sm font-medium text-ink-dim">
              No other shelters currently have enough remaining need for this bundle. You can
              release it back to stock.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {data.alternatives.map((alt) => {
                const rem = alt.remaining[bundle.itemType];
                return (
                  <li
                    key={alt.shelterId}
                    className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-bg p-3"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-ink">{alt.name}</p>
                      <p className="mt-0.5 inline-flex flex-wrap items-center gap-2 font-mono text-xs font-semibold text-ink-dim">
                        <span className="inline-flex items-center gap-1 text-blue">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {formatDistanceKm(alt.distanceKm)}
                        </span>
                        <span>
                          Still needed: {rem} {bundle.itemType}
                          {rem === 1 ? '' : 's'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        onConfirmReassign(bundle, alt.shelterId);
                      }}
                      className="tech-btn tech-btn-primary tech-focus min-h-[34px] px-3 text-xs disabled:opacity-50"
                    >
                      {isPending ? 'Moving...' : 'Assign'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Drawer>
  );
}
