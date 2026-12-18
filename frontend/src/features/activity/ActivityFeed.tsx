import { useState } from 'react';
import type { ActivityEvent } from '@blanket-run/shared';
import { Activity, ArrowRight, RotateCcw, Trash2 } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { Drawer } from '../../components/Drawer.js';
import { Skeleton } from '../../components/Skeleton.js';
import { formatEventDescription, formatRelativeTime } from '../../lib/formatters.js';

const CLEARED_AT_KEY = 'blanket_run_activity_cleared_at';

function readClearedAt(): string | null {
  try {
    return window.localStorage.getItem(CLEARED_AT_KEY);
  } catch {
    return null;
  }
}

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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [clearedAt, setClearedAt] = useState<string | null>(() => readClearedAt());

  const filteredEvents = clearedAt ? events.filter((ev) => ev.createdAt > clearedAt) : events;
  const visible = filteredEvents.slice(0, 3);

  const handleClear = (): void => {
    const now = new Date().toISOString();
    setClearedAt(now);
    try {
      window.localStorage.setItem(CLEARED_AT_KEY, now);
    } catch {
      // ignore storage errors
    }
  };

  const handleRestore = (): void => {
    setClearedAt(null);
    try {
      window.localStorage.removeItem(CLEARED_AT_KEY);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <Card className="flex flex-1 flex-col gap-3" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink/15 pb-2.5">
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
          <Activity className="h-5 w-5 text-blue" aria-hidden="true" />
          Recent Activity
        </h2>

        <div className="flex items-center gap-2">
          {clearedAt && events.length > filteredEvents.length && (
            <button
              type="button"
              onClick={handleRestore}
              className="tech-focus inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-surface-2 px-2.5 py-1 text-xs font-bold text-ink hover:bg-yellow"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Restore</span>
            </button>
          )}
          {filteredEvents.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="tech-focus inline-flex items-center gap-1 rounded-lg border-2 border-ink bg-surface-2 px-2.5 py-1 text-xs font-bold text-ink hover:bg-red hover:text-surface"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
          <span className="rounded-full border-2 border-ink bg-surface-2 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums text-ink">
            {filteredEvents.length}
          </span>
        </div>
      </div>

      <div className="flex min-h-[210px] flex-1 flex-col">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : isError ? (
          <p className="text-sm font-bold text-red">Unable to load activity feed.</p>
        ) : filteredEvents.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center text-sm font-semibold text-ink-dim">
            <span>
              {clearedAt
                ? 'Activity feed cleared. New updates will appear here.'
                : 'Nothing here yet. Claim a bundle to start the feed.'}
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            <ul className="space-y-1.5">
              {visible.map((ev) => (
                <li
                  key={ev.sk}
                  className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border-2 border-ink bg-bg px-3 py-2 text-sm"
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

            {filteredEvents.length > 3 && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(true);
                }}
                className="tech-btn tech-btn-secondary tech-focus inline-flex items-center gap-1.5 px-4 text-sm"
              >
                <span>Show all ({filteredEvents.length})</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Slide-over Drawer (no page stretching, scroll locked) */}
      <Drawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
        }}
        title="Recent Activity"
        subtitle={`${String(filteredEvents.length)} recorded events`}
      >
        <div className="space-y-3">
          {filteredEvents.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  handleClear();
                  setDrawerOpen(false);
                }}
                className="tech-btn tech-btn-destructive tech-focus inline-flex min-h-[34px] items-center gap-1.5 px-3 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Feed</span>
              </button>
            </div>
          )}

          <ul className="space-y-2">
            {filteredEvents.map((ev) => (
              <li
                key={ev.sk}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border-2 border-ink bg-bg px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-mono font-bold text-blue">{ev.actorName}</span>{' '}
                  <span className="font-medium text-ink">{formatEventDescription(ev)}</span>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-ink-dim">
                  {formatRelativeTime(ev.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Drawer>
    </Card>
  );
}
