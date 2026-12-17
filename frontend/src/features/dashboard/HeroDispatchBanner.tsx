import { Link } from 'react-router-dom';
import type { DashboardStats } from '@blanket-run/shared';
import { ArrowRight, Building2, Package, Truck } from 'lucide-react';
import { Snowflake } from '../../components/Snowflake.js';

export interface HeroDispatchBannerProps {
  pointsCount: number;
  sheltersCount: number;
  activeClaimsCount: number;
  stats: DashboardStats;
}

export function HeroDispatchBanner({
  pointsCount,
  sheltersCount,
  activeClaimsCount,
  stats,
}: HeroDispatchBannerProps): React.ReactElement {
  const totalInStock = stats.inStock.blanket + stats.inStock.jacket;
  const totalOnWay = stats.claimed.blanket + stats.claimed.jacket;
  const totalOpen = stats.openNeed.blanket + stats.openNeed.jacket;

  return (
    <section
      aria-label="Delhi NCR Winter Relief Dispatch"
      className="tech-card bg-hero p-5 text-surface sm:p-6"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* Left: Plain-English Mission & CTAs */}
        <div className="space-y-3.5 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-surface bg-red text-surface">
              <Snowflake size={20} />
            </span>
            <span className="rounded-full border-2 border-surface bg-yellow px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-ink">
              Delhi NCR Cold-Wave Relief
            </span>
          </div>

          <h1 className="text-2xl font-extrabold italic leading-tight tracking-tight sm:text-4xl">
            Deliver Blankets &amp; Jackets Where Needed Most
          </h1>

          <p className="text-sm font-medium leading-relaxed text-surface/90 sm:text-base">
            Volunteers pick up donated winter gear from <strong>{pointsCount} local depots</strong>{' '}
            and deliver it directly to <strong>{sheltersCount} night shelters</strong>. Every pickup
            is locked to one volunteer so two people never go for the same bundle.
          </p>

          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full border border-surface/35 bg-surface/10 px-3 py-1">
              {totalInStock} ready to pick up
            </span>
            <span className="rounded-full border border-surface/35 bg-surface/10 px-3 py-1">
              {totalOnWay} on the way
            </span>
            <span className="rounded-full border border-surface/35 bg-surface/10 px-3 py-1">
              {totalOpen} still needed
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/coverage"
              className="tech-btn tech-btn-secondary tech-focus inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              <span>See Shelter Needs</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/runs"
              className="tech-btn tech-btn-primary tech-focus inline-flex items-center gap-2 px-5 py-2 text-sm font-extrabold uppercase tracking-wider"
            >
              <span>My Runs ({activeClaimsCount})</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Right: Clear, Animated 3-Step Volunteer Journey */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border-2 border-surface/30 bg-surface/10 p-4">
            <div className="mb-3 flex items-center justify-between text-xs font-bold text-surface/90">
              <span>How Tonight&apos;s Delivery Works</span>
              <span className="rounded-full border border-yellow/60 bg-yellow/20 px-2.5 py-0.5 font-mono text-xs text-yellow">
                LIVE
              </span>
            </div>

            <div className="flex flex-col items-stretch">
              {/* Step 1 */}
              <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-yellow p-3 text-ink shadow-[3px_3px_0_var(--ink)]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface">
                  <Package className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold">1. Pick a bundle at a Depot</div>
                  <div className="text-xs font-semibold text-ink/80">
                    {totalInStock} blankets &amp; jackets waiting across {pointsCount} points
                  </div>
                </div>
              </div>

              {/* Animated Connector 1 -> 2 */}
              <div className="flex justify-center py-0.5" aria-hidden="true">
                <svg width="24" height="16" viewBox="0 0 24 16">
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="16"
                    stroke="var(--yellow)"
                    strokeWidth="3"
                    strokeDasharray="4 4"
                    className="animate-route-flow"
                  />
                </svg>
              </div>

              {/* Step 2 */}
              <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-blue p-3 text-surface shadow-[3px_3px_0_var(--ink)]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface text-ink">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold">2. Claim &amp; head to a Shelter</div>
                  <div className="text-xs font-semibold text-surface/90">
                    {totalOnWay} items currently on the way · 1 volunteer per bundle
                  </div>
                </div>
              </div>

              {/* Animated Connector 2 -> 3 */}
              <div className="flex justify-center py-0.5" aria-hidden="true">
                <svg width="24" height="16" viewBox="0 0 24 16">
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="16"
                    stroke="var(--green)"
                    strokeWidth="3"
                    strokeDasharray="4 4"
                    className="animate-route-flow"
                  />
                </svg>
              </div>

              {/* Step 3 */}
              <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-green p-3 text-ink shadow-[3px_3px_0_var(--ink)]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface">
                  <Building2 className="h-4 w-4 text-ink" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold">3. Deliver &amp; warm the Shelter</div>
                  <div className="text-xs font-semibold text-ink/80">
                    {totalOpen} items still needed across {sheltersCount} night shelters
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
