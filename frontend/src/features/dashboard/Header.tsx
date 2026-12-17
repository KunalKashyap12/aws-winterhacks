import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Radio, Search, Shield, User } from 'lucide-react';
import { Snowflake } from '../../components/Snowflake.js';
import type { VolunteerIdentity } from '../../lib/identity.js';

export interface HeaderProps {
  identity: VolunteerIdentity | null;
  lastSyncedAt: number | null;
  activeClaimsCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onEditCallsign: () => void;
}

export function Header({
  identity,
  lastSyncedAt,
  activeClaimsCount,
  searchQuery,
  onSearchChange,
  onEditCallsign,
}: HeaderProps): React.ReactElement {
  const location = useLocation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  const syncedSec =
    lastSyncedAt !== null ? Math.max(0, Math.floor((nowMs - lastSyncedAt) / 1000)) : null;

  const tabs = [
    { to: '/', label: 'Ops Board' },
    { to: '/runs', label: `My Runs (${String(activeClaimsCount)})` },
    { to: '/coverage', label: 'Shelter Coverage' },
    { to: '/admin', label: 'Admin' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          <Link to="/" className="tech-focus flex items-center gap-3 rounded-lg text-ink">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-red text-surface shadow-[2px_2px_0_var(--ink)]">
              <Snowflake size={20} />
            </span>
            <div>
              <div className="text-lg font-extrabold leading-none tracking-tight text-ink">
                Blanket Run
              </div>
              <div className="mt-0.5 text-xs font-semibold text-ink-dim">
                Delhi NCR Winter Relief
              </div>
            </div>
          </Link>

          <div className="relative order-3 w-full sm:order-2 sm:max-w-md sm:flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Filter bundles, points, or shelters"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
              }}
              placeholder="Filter bundles, points, or shelters..."
              className="tech-input w-full py-1.5 pl-9 pr-3 text-sm font-medium"
            />
          </div>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-green px-3 py-1 font-mono text-sm font-bold text-ink">
              <Radio className="h-4 w-4" aria-hidden="true" />
              <span>LIVE</span>
              {syncedSec !== null && <span>· {syncedSec}s</span>}
            </span>

            {identity && (
              <button
                type="button"
                onClick={onEditCallsign}
                className="tech-btn tech-btn-primary tech-focus inline-flex min-h-[38px] items-center gap-1.5 px-3.5 font-mono text-sm"
                title="Change callsign"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{identity.callsign}</span>
              </button>
            )}

            <Link
              to="/admin"
              aria-label="Admin Console"
              className="tech-focus flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink bg-surface-2 text-ink hover:bg-yellow"
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <nav
          className="flex flex-wrap items-center gap-2 border-t-2 border-ink/15 py-2"
          aria-label="Primary navigation"
        >
          {tabs.map((tab) => {
            const active = location.pathname === tab.to;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`tech-focus rounded-lg px-4 py-1.5 text-base font-bold transition-colors ${
                  active
                    ? 'border-2 border-ink bg-yellow text-ink shadow-[2px_2px_0_var(--ink)]'
                    : 'border-2 border-transparent text-ink-dim hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
