import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Radio, Shield, User } from 'lucide-react';
import { Snowflake } from '../../components/Snowflake.js';
import type { UserRole, VolunteerIdentity } from '../../lib/identity.js';

export interface HeaderProps {
  identity: VolunteerIdentity | null;
  role: UserRole;
  lastSyncedAt: number | null;
  onEditCallsign: () => void;
  onOpenAdminLogin: () => void;
}

export function Header({
  identity,
  role,
  lastSyncedAt,
  onEditCallsign,
  onOpenAdminLogin,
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
    { to: '/', label: 'Home' },
    { to: '/runs', label: 'My Runs' },
    { to: '/coverage', label: 'Shelter Coverage' },
    ...(role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-surface">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 py-2">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link to="/" className="tech-focus flex items-center gap-2.5 rounded-lg text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink bg-red text-surface shadow-[2px_2px_0_var(--ink)]">
                <Snowflake size={17} />
              </span>
              <div>
                <div className="text-base font-extrabold leading-none tracking-tight text-ink">
                  SardiShield
                </div>
                <div className="text-[11px] font-semibold leading-tight text-ink-dim">
                  Delhi NCR Winter Relief
                </div>
              </div>
            </Link>

            <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary navigation">
              {tabs.map((tab) => {
                const active = location.pathname === tab.to;
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    className={`tech-focus rounded-lg px-3 py-1 text-sm font-bold transition-colors ${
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-ink bg-green px-3 py-1 font-mono text-xs font-bold text-ink">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LIVE</span>
              {syncedSec !== null && <span>· {syncedSec}s</span>}
            </span>

            <button
              type="button"
              onClick={onEditCallsign}
              className="tech-btn tech-btn-primary tech-focus inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 font-mono text-xs"
              title="Switch role or callsign"
            >
              {role === 'admin' ? (
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <User className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{role === 'admin' ? 'Admin' : (identity?.callsign ?? 'Volunteer')}</span>
            </button>

            {role === 'admin' ? (
              <Link
                to="/admin"
                aria-label="Admin Console"
                className="tech-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-surface-2 text-ink hover:bg-yellow"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminLogin}
                className="tech-focus inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border-2 border-ink bg-surface-2 px-3 py-1 text-xs font-extrabold text-ink transition-colors hover:bg-yellow"
              >
                <Shield className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
                <span>Admin Login</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
