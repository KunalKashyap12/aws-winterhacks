import type { Bundle, Shelter } from '@blanket-run/shared';
import { AlertTriangle } from 'lucide-react';

export interface AtRiskBannerProps {
  atRiskClaims: readonly Bundle[];
  shelters: readonly Shelter[];
  isPending: boolean;
  onReassign: (bundle: Bundle) => void;
  onRelease: (bundle: Bundle) => void;
}

export function AtRiskBanner({
  atRiskClaims,
  shelters,
  isPending,
  onReassign,
  onRelease,
}: AtRiskBannerProps): React.ReactElement | null {
  if (atRiskClaims.length === 0) return null;

  const shelterMap = new Map(shelters.map((s) => [s.shelterId, s]));

  return (
    <div
      role="alert"
      className="sticky top-[102px] z-20 mx-auto w-full max-w-[1280px] px-4 pt-3 sm:px-6"
    >
      <div className="tech-card flex flex-col gap-2 bg-red px-4 py-3 text-surface">
        {atRiskClaims.map((bundle) => {
          const shelter = bundle.shelterId ? shelterMap.get(bundle.shelterId) : undefined;
          const currentNeed = shelter ? shelter.needs[bundle.itemType] : 0;

          return (
            <div
              key={bundle.bundleId}
              className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {shelter?.name ?? bundle.shelterId} now needs only{' '}
                  <span className="font-mono font-extrabold">{currentNeed}</span>. Your bundle{' '}
                  <span className="font-mono font-extrabold">{bundle.bundleId}</span> ({bundle.qty}{' '}
                  {bundle.itemType}
                  {bundle.qty === 1 ? '' : 's'}) may be undeliverable.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    onReassign(bundle);
                  }}
                  className="tech-btn tech-btn-primary tech-focus min-h-[34px] px-3 text-xs disabled:opacity-50"
                >
                  Reassign
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    onRelease(bundle);
                  }}
                  className="tech-btn tech-btn-secondary tech-focus min-h-[34px] px-3 text-xs disabled:opacity-50"
                >
                  Release
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
