import type { ClaimConflictResponse } from '@blanket-run/shared';
import { AlertTriangle, MapPin } from 'lucide-react';
import { Dialog } from '../../components/Dialog.js';
import { formatDistanceKm } from '../../lib/formatters.js';

export interface ConflictDialogProps {
  conflict: ClaimConflictResponse | null;
  bundleId: string | null;
  isPending: boolean;
  onClose: () => void;
  onSelectAlternative: (bundleId: string, shelterId: string) => void;
}

export function ConflictDialog({
  conflict,
  bundleId,
  isPending,
  onClose,
  onSelectAlternative,
}: ConflictDialogProps): React.ReactElement {
  const headline =
    conflict?.code === 'BUNDLE_UNAVAILABLE'
      ? 'Another volunteer just claimed this bundle'
      : 'This shelter no longer needs that many';

  return (
    <Dialog
      open={conflict !== null}
      onClose={onClose}
      title="Claim Conflict (409)"
      shake={conflict !== null}
    >
      {conflict && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border-2 border-ink bg-red/15 p-3 text-sm text-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red" aria-hidden="true" />
            <div>
              <p className="font-extrabold text-ink">{headline}</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-ink-dim">{conflict.code}</p>
            </div>
          </div>

          {conflict.code === 'SHELTER_NEED_EXCEEDED' && bundleId && (
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink-dim">
                Best Alternative Shelters
              </p>
              {conflict.alternatives.length === 0 ? (
                <p className="text-xs font-medium text-ink-dim">
                  No other shelters currently need this bundle quantity.
                </p>
              ) : (
                <ul className="space-y-2">
                  {conflict.alternatives.map((alt) => (
                    <li
                      key={alt.shelterId}
                      className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-bg p-2.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-ink">{alt.name}</p>
                        <p className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-ink-dim">
                          <MapPin className="h-3 w-3 text-blue" aria-hidden="true" />
                          {formatDistanceKm(alt.distanceKm)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          onSelectAlternative(bundleId, alt.shelterId);
                        }}
                        className="tech-btn tech-btn-primary tech-focus min-h-[34px] px-3 text-xs disabled:opacity-50"
                      >
                        Claim Here
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="tech-btn tech-btn-secondary tech-focus w-full px-4 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}
    </Dialog>
  );
}
