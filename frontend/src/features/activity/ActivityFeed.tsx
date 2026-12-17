import { useState } from 'react';
import type { ActivityEvent } from '@blanket-run/shared';
import { Activity } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Skeleton } from '../../components/Skeleton.js';
import { formatEventDescription, formatRelativeTime } from '../../lib/formatters.js';

export interface ActivityFeedProps {
  events: readonly ActivityEvent[];
  isLoading: boolean;
  isError: boolean;
}

export function ActivityFeed({
  events,
  isLoading,
  isError,
}: ActivityFeedProps): React.ReactElement {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? events : events.slice(0, 5);

  return (
    <Card className="flex flex-1 flex-col gap-3" aria-live="polite">
      <div className="flex items-center justify-between border-b-2 border-ink/15 pb-2.5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
          <Activity className="h-5 w-5 text-blue" aria-hidden="true" />
          Recent Activity
        </h2>
        <span className="rounded-full border-2 border-ink bg-surface-2 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums text-ink">
          {events.length}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : isError ? (
        <p className="text-sm font-bold text-red">Unable to load activity feed.</p>
      ) : events.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-6 text-center text-sm font-semibold text-ink-dim">
          Nothing here yet. Claim a bundle to start the feed.
        </div>
      ) : (
        <div className="space-y-2">
          <ul className="space-y-2">
            {visible.map((ev) => (
              <li
                key={ev.sk}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border-2 border-ink bg-bg px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-blue">{ev.actorName}</span>{' '}
                  <span className="font-medium text-ink">{formatEventDescription(ev)}</span>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink-dim">
                  {formatRelativeTime(ev.createdAt)}
                </span>
              </li>
            ))}
          </ul>
          {events.length > 5 && !showAll && (
            <button
              type="button"
              onClick={() => {
                setShowAll(true);
              }}
              className="tech-btn tech-btn-secondary tech-focus px-4 text-sm"
            >
              Show all ({events.length})
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
