import type { Shelter } from '@blanket-run/shared';
import { AlertTriangle, Building2 } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { SegmentedBar } from '../../components/SegmentedBar.js';
import { getShelterBreakdown } from '../../lib/selectors.js';

export interface SheltersPanelProps {
  shelters: readonly Shelter[];
}

export function SheltersPanel({ shelters }: SheltersPanelProps): React.ReactElement {
  return (
    <section aria-label="Shelters" className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold tracking-tight text-ink">
          2. Drop off: Shelters ({shelters.length})
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold text-ink-dim">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-green" aria-hidden="true" />
            Delivered
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-yellow" aria-hidden="true" />
            On the way
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-blue/70" aria-hidden="true" />
            Still needed
          </span>
        </div>
      </div>

      {shelters.length === 0 ? (
        <Card className="py-8 text-center text-sm font-medium text-ink-dim">
          No shelters match your filter.
        </Card>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
          {shelters.map((shelter) => {
            const blanket = getShelterBreakdown(shelter, 'blanket');
            const jacket = getShelterBreakdown(shelter, 'jacket');
            const deficitBlanket = blanket.oversubscribed ? Math.abs(blanket.remaining) : 0;
            const deficitJacket = jacket.oversubscribed ? Math.abs(jacket.remaining) : 0;
            const totalDeficit = deficitBlanket + deficitJacket;

            return (
              <Card
                key={shelter.shelterId}
                interactive
                className={`flex h-full flex-col justify-between gap-3 ${
                  totalDeficit > 0 ? 'bg-red/10' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-ink/15 pb-2.5">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-base font-extrabold text-ink">
                      <Building2 className="h-4 w-4 shrink-0 text-blue" aria-hidden="true" />
                      <span>{shelter.name}</span>
                    </h3>
                    <p className="text-sm font-semibold text-ink-dim">{shelter.area}</p>
                  </div>

                  {totalDeficit > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-red px-3 py-1 text-sm font-bold text-surface">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Over-subscribed by {totalDeficit}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <SegmentedBar label="Blankets" breakdown={blanket} />
                  <SegmentedBar label="Jackets" breakdown={jacket} />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
