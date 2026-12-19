import { Link } from 'react-router-dom';
import type { Bundle, DashboardStats, Point, Shelter } from '@blanket-run/shared';
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Flame, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/Card.js';
import { SegmentedBar } from '../../components/SegmentedBar.js';
import { getShelterBreakdown } from '../../lib/selectors.js';

export interface CoveragePageProps {
  shelters: readonly Shelter[];
  points: readonly Point[];
  bundles: readonly Bundle[];
  stats: DashboardStats;
}

export function CoveragePage({
  shelters,
  points,
  bundles,
  stats,
}: CoveragePageProps): React.ReactElement {
  const totalNeed = stats.openNeed.blanket + stats.openNeed.jacket;
  const totalSupply = stats.inStock.blanket + stats.inStock.jacket;
  const totalOnWay = stats.claimed.blanket + stats.claimed.jacket;
  const totalDelivered = stats.delivered.blanket + stats.delivered.jacket;
  const totalDemand = totalNeed + totalOnWay + totalDelivered;
  const coveragePct =
    totalDemand > 0 ? Math.min(100, Math.round(((totalOnWay + totalDelivered) / totalDemand) * 100)) : 100;
  const supplyGap = Math.max(0, totalNeed - totalSupply);

  const sortedShelters = [...shelters].sort((a, b) => {
    const aRem = a.remaining.blanket + a.remaining.jacket;
    const bRem = b.remaining.blanket + b.remaining.jacket;
    return bRem - aRem;
  });

  const availableBundles = bundles.filter((b) => b.status === 'AVAILABLE').length;

  return (
    <div className="space-y-6">
      {/* Summary Header */}
      <section className="tech-card bg-hero p-6 text-surface">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="inline-block rounded-full border-2 border-surface bg-yellow px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-ink">
              Live Gap Analysis
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Shelter Coverage &amp; Priority
            </h1>
            <p className="text-base font-medium text-surface/85">
              Compare available stock across {points.length} depots ({availableBundles} unclaimed
              bundles) against remaining winter demand at {shelters.length} Delhi NCR shelters.
            </p>
          </div>
          <Link
            to="/"
            className="tech-btn tech-btn-primary tech-focus inline-flex items-center gap-2 px-5 py-2.5 text-sm"
          >
            <span>Claim Bundles</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 4 Key Coverage Metrics */}
      <section aria-label="Coverage metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="bg-yellow text-ink">
          <div className="text-sm font-extrabold">Demand Covered</div>
          <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums">{coveragePct}%</div>
          <div className="mt-1 text-sm font-semibold text-ink/80">
            {totalOnWay + totalDelivered} of {totalDemand} items
          </div>
        </Card>

        <Card className="bg-blue text-surface">
          <div className="text-sm font-extrabold">Available Stock</div>
          <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums">{totalSupply}</div>
          <div className="mt-1 text-sm font-semibold text-surface/90">
            {stats.inStock.blanket} blankets · {stats.inStock.jacket} jackets
          </div>
        </Card>

        <Card className="bg-green text-ink">
          <div className="text-sm font-extrabold">Delivered Tonight</div>
          <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums">
            {totalDelivered}
          </div>
          <div className="mt-1 text-sm font-semibold text-ink/80">
            {stats.delivered.blanket} blankets · {stats.delivered.jacket} jackets
          </div>
        </Card>

        <Card className="bg-red text-surface">
          <div className="text-sm font-extrabold">Unmet Supply Gap</div>
          <div className="mt-1 font-mono text-4xl font-extrabold tabular-nums">{supplyGap}</div>
          <div className="mt-1 text-sm font-semibold text-surface/90">
            {supplyGap > 0 ? 'Donations still needed' : 'Stock covers all needs'}
          </div>
        </Card>
      </section>

      {/* Priority Ranked Shelters */}
      <section aria-label="Priority ranked shelters" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold tracking-tight text-ink">
            Shelters Ranked by Remaining Need
          </h2>
          <span className="text-sm font-semibold text-ink-dim">
            Highest unmet need shown first
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sortedShelters.map((shelter, idx) => {
            const blanket = getShelterBreakdown(shelter, 'blanket');
            const jacket = getShelterBreakdown(shelter, 'jacket');
            const remTotal = shelter.remaining.blanket + shelter.remaining.jacket;
            const oversubscribed = blanket.oversubscribed || jacket.oversubscribed;

            const badge = oversubscribed
              ? { label: 'Over-subscribed', cls: 'bg-red text-surface', icon: AlertTriangle }
              : remTotal >= 70
                ? { label: 'Critical Priority', cls: 'bg-red text-surface', icon: Flame }
                : remTotal > 0
                  ? { label: 'Active Need', cls: 'bg-yellow text-ink', icon: Building2 }
                  : { label: 'Fully Covered', cls: 'bg-green text-ink', icon: CheckCircle2 };

            const BadgeIcon = badge.icon;

            return (
              <Card key={shelter.shelterId} interactive className="flex flex-col justify-between gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-ink/15 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border-2 border-ink bg-surface-2 px-2 py-0.5 font-mono text-xs font-extrabold text-ink">
                        #{idx + 1}
                      </span>
                      <h3 className="text-lg font-extrabold text-ink">{shelter.name}</h3>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-ink-dim">{shelter.area}</p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-xs font-extrabold ${badge.cls}`}
                  >
                    <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{badge.label}</span>
                  </span>
                </div>

                <div className="space-y-3">
                  <SegmentedBar label="Blankets" breakdown={blanket} />
                  <SegmentedBar label="Jackets" breakdown={jacket} />
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Operational Guarantees */}
      <Card className="flex flex-wrap items-center justify-between gap-4 bg-surface-2 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-blue" aria-hidden="true" />
          <div>
            <div className="text-base font-extrabold text-ink">
              Atomic Inventory &amp; At-Risk Protection
            </div>
            <p className="text-sm font-medium text-ink-dim">
              Every claim reserves shelter capacity in a single DynamoDB transaction. If an admin
              lowers a shelter&apos;s need mid-route, DynamoDB Streams automatically flags affected
              claims At Risk with one-tap shelter reassignment.
            </p>
          </div>
        </div>
        <Link to="/admin" className="tech-btn tech-btn-secondary tech-focus px-4 text-sm">
          Adjust Needs in Admin
        </Link>
      </Card>
    </div>
  );
}
