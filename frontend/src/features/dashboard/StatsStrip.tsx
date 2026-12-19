import type { DashboardStats } from '@blanket-run/shared';
import { ArrowUpRight, CheckCircle2, Flame, Package, Truck } from 'lucide-react';

export interface StatsStripProps {
  stats: DashboardStats;
}

function plural(count: number, word: string): string {
  return `${String(count)} ${word}${count === 1 ? '' : 's'}`;
}

export function StatsStrip({ stats }: StatsStripProps): React.ReactElement {
  const tiles = [
    {
      label: 'In stock',
      total: stats.inStock.blanket + stats.inStock.jacket,
      detail: `${plural(stats.inStock.blanket, 'blanket')} · ${plural(stats.inStock.jacket, 'jacket')}`,
      cardClass: 'bg-yellow text-ink',
      subClass: 'text-ink/80',
      icon: Package,
    },
    {
      label: 'Claimed (on the way)',
      total: stats.claimed.blanket + stats.claimed.jacket,
      detail: `${plural(stats.claimed.blanket, 'blanket')} · ${plural(stats.claimed.jacket, 'jacket')}`,
      cardClass: 'bg-blue text-surface',
      subClass: 'text-surface/90',
      icon: Truck,
    },
    {
      label: 'Delivered',
      total: stats.delivered.blanket + stats.delivered.jacket,
      detail: `${plural(stats.delivered.blanket, 'blanket')} · ${plural(stats.delivered.jacket, 'jacket')}`,
      cardClass: 'bg-green text-ink',
      subClass: 'text-ink/80',
      icon: CheckCircle2,
    },
    {
      label: 'Still needed',
      total: stats.openNeed.blanket + stats.openNeed.jacket,
      detail: `${plural(stats.openNeed.blanket, 'blanket')} · ${plural(stats.openNeed.jacket, 'jacket')}`,
      cardClass: 'bg-red text-surface',
      subClass: 'text-surface/90',
      icon: Flame,
    },
  ];

  return (
    <section
      aria-label="Summary statistics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4"
    >
      {tiles.map((tile) => {
        const Icon = tile.icon;
        return (
          <div
            key={tile.label}
            className={`tech-card tech-card-interactive flex h-full min-w-0 flex-col justify-between overflow-hidden p-4 ${tile.cardClass}`}
          >
            <div className="flex items-center justify-between">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-surface text-ink">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 opacity-80" aria-hidden="true" />
            </div>

            <div className="mt-3 min-w-0">
              <div className="text-sm font-extrabold">{tile.label}</div>
              <div className="font-mono text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                {tile.total}
              </div>
              <div className={`mt-1 text-sm font-semibold ${tile.subClass}`}>{tile.detail}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
