import { Link } from 'react-router-dom';
import { Snowflake } from './Snowflake.js';

export interface FooterProps {
  activeClaimsCount: number;
  pointsCount: number;
  sheltersCount: number;
}

export function Footer({
  activeClaimsCount,
  pointsCount,
  sheltersCount,
}: FooterProps): React.ReactElement {
  return (
    <footer className="mt-8 border-t-2 border-ink bg-surface">
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Brand column */}
          <div className="space-y-2 md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border-2 border-ink bg-red text-surface shadow-[2px_2px_0_var(--ink)]">
                <Snowflake size={18} />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-ink">Blanket Run</span>
            </div>
            <p className="text-sm font-medium text-ink-dim">
              Real-time winter relief coordination for Delhi NCR. Connecting {pointsCount}{' '}
              collection points with {sheltersCount} night shelters using atomic DynamoDB
              reservations.
            </p>
          </div>

          {/* Navigation column */}
          <div className="space-y-2 md:col-span-4">
            <div className="text-sm font-extrabold uppercase tracking-wider text-ink">
              Navigation
            </div>
            <ul className="grid grid-cols-2 gap-2 text-sm font-semibold text-ink-dim">
              <li>
                <Link to="/" className="tech-focus hover:text-blue hover:underline">
                  Ops Board
                </Link>
              </li>
              <li>
                <Link to="/runs" className="tech-focus hover:text-blue hover:underline">
                  My Runs ({activeClaimsCount})
                </Link>
              </li>
              <li>
                <Link to="/coverage" className="tech-focus hover:text-blue hover:underline">
                  Shelter Coverage
                </Link>
              </li>
              <li>
                <Link to="/admin" className="tech-focus hover:text-blue hover:underline">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Pilot banner column */}
          <div className="flex flex-col justify-between gap-3 md:col-span-3">
            <div className="rounded-xl border-2 border-ink bg-yellow p-3.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-ink">
                Pilot Status
              </div>
              <div className="mt-1 text-sm font-bold text-ink">
                Demo data · Delhi NCR Winter Relief
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-ink-dim">
                5s live sync · DynamoDB Streams active
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink/15 pt-4 text-sm font-semibold text-ink-dim">
          <span>Blanket Run · Winter Relief Dispatch</span>
          <Link to="/coverage" className="tech-focus font-bold text-blue hover:underline">
            View Shelter Coverage &amp; Priority →
          </Link>
        </div>
      </div>
    </footer>
  );
}
