import type { ShelterProgressBreakdown } from '../lib/selectors.js';

export interface SegmentedBarProps {
  label: string;
  breakdown: ShelterProgressBreakdown;
}

export function SegmentedBar({ label, breakdown }: SegmentedBarProps): React.ReactElement {
  const { delivered, reserved, remaining, oversubscribed, deliveredPct, reservedPct, remainingPct } =
    breakdown;

  const needs = delivered + reserved + remaining;
  const remainingText = oversubscribed
    ? `Over-subscribed by ${String(Math.abs(remaining))}`
    : `${String(remaining)} still needed`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
        <span className="text-ink">{label}</span>
        <span
          className={`font-mono tabular-nums ${
            oversubscribed ? 'text-red' : 'text-blue'
          }`}
        >
          {remainingText}
        </span>
      </div>

      <div
        className={`flex h-3.5 w-full gap-[2px] overflow-hidden rounded-full border-2 border-ink bg-surface-2 p-[1px] ${
          oversubscribed ? 'ring-2 ring-red' : ''
        }`}
        role="img"
        aria-label={`${label}: Needs ${String(needs)}, Delivered ${String(delivered)}, On the way ${String(reserved)}, ${remainingText}`}
      >
        {deliveredPct > 0 && (
          <div
            className="h-full rounded-l-full bg-green transition-all duration-200"
            style={{ width: `${String(deliveredPct)}%` }}
          />
        )}
        {reservedPct > 0 && (
          <div
            className={`h-full transition-all duration-200 ${oversubscribed ? 'bg-red' : 'bg-yellow'}`}
            style={{ width: `${String(reservedPct)}%` }}
          />
        )}
        {remainingPct > 0 && !oversubscribed && (
          <div
            className="h-full rounded-r-full bg-blue/70 transition-all duration-200"
            style={{ width: `${String(remainingPct)}%` }}
          />
        )}
      </div>

      <div className="font-mono text-sm font-medium tabular-nums text-ink-dim">
        Needs {needs} · Delivered {delivered} · On the way {reserved}
      </div>
    </div>
  );
}
