import { useEffect, useState } from 'react';
import type { Bundle, Point, Shelter } from '@blanket-run/shared';
import { MapPin } from 'lucide-react';
import { Drawer } from '../../components/Drawer.js';
import { formatBundleName, formatDistanceKm } from '../../lib/formatters.js';
import { getShelterOptionsForBundle } from '../../lib/selectors.js';

export interface ClaimDrawerProps {
  bundle: Bundle | null;
  points: readonly Point[];
  shelters: readonly Shelter[];
  isPending: boolean;
  onClose: () => void;
  onConfirmClaim: (bundle: Bundle, shelterId: string, requestId: string) => void;
}

export function ClaimDrawer({
  bundle,
  points,
  shelters,
  isPending,
  onClose,
  onConfirmClaim,
}: ClaimDrawerProps): React.ReactElement {
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [attemptRequestId, setAttemptRequestId] = useState<string>('');

  useEffect(() => {
    if (!bundle) return;
    setAttemptRequestId(crypto.randomUUID());
    const point = points.find((p) => p.pointId === bundle.pointId);
    const options = getShelterOptionsForBundle(bundle, point, shelters);
    const firstEligible = options.find((o) => o.eligible);
    setSelectedShelterId(firstEligible?.shelter.shelterId ?? '');
  }, [bundle, points, shelters]);

  const point = bundle ? points.find((p) => p.pointId === bundle.pointId) : undefined;
  const options = bundle ? getShelterOptionsForBundle(bundle, point, shelters) : [];

  return (
    <Drawer
      open={bundle !== null}
      onClose={onClose}
      title="Assign to which shelter?"
      subtitle={
        bundle
          ? `${String(bundle.qty)} ${bundle.itemType}${bundle.qty === 1 ? '' : 's'} · ${formatBundleName(bundle.bundleId, point?.area)}`
          : undefined
      }
    >
      {bundle && (
        <div className="space-y-4">
          <div className="space-y-2.5" role="radiogroup" aria-label="Target shelter">
            {options.map(({ shelter, distanceKm, eligible, reason }) => {
              const checked = selectedShelterId === shelter.shelterId;
              const rem = shelter.remaining[bundle.itemType];
              return (
                <button
                  key={shelter.shelterId}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  disabled={!eligible || isPending}
                  onClick={() => {
                    setSelectedShelterId(shelter.shelterId);
                  }}
                  className={`tech-focus w-full rounded-xl border-2 border-ink p-3 text-left transition-colors ${
                    !eligible
                      ? 'cursor-not-allowed bg-surface-2 opacity-50'
                      : checked
                        ? 'bg-yellow shadow-[3px_3px_0_var(--ink)]'
                        : 'bg-surface hover:bg-surface-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-ink">{shelter.name}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-blue">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDistanceKm(distanceKm)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-semibold text-ink-dim">
                    <span>
                      Still needed: {rem} {bundle.itemType}
                      {rem === 1 ? '' : 's'}
                    </span>
                    {reason && <span className="font-bold text-red">{reason}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!selectedShelterId || isPending}
            onClick={() => {
              if (selectedShelterId) {
                onConfirmClaim(bundle, selectedShelterId, attemptRequestId);
              }
            }}
            className="tech-btn tech-btn-primary tech-focus w-full px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? 'Claiming bundle...' : 'Confirm Claim'}
          </button>
        </div>
      )}
    </Drawer>
  );
}
