import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';

export interface NextStepBannerProps {
  hasCallsign: boolean;
  activeClaimsCount: number;
  hasAtRisk: boolean;
}

export function NextStepBanner({
  hasCallsign,
  activeClaimsCount,
  hasAtRisk,
}: NextStepBannerProps): React.ReactElement | null {
  if (hasAtRisk) return null;

  return (
    <div className="tech-card flex items-center gap-3 bg-surface-2 px-4 py-2.5 text-sm font-semibold text-ink">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-blue text-surface">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      {!hasCallsign ? (
        <span>Enter your callsign to start.</span>
      ) : activeClaimsCount === 0 ? (
        <span>
          Next step: Pick a bundle below and tap{' '}
          <strong className="rounded border border-ink bg-yellow px-1.5 py-0.5 text-xs">
            Claim
          </strong>
          .
        </span>
      ) : (
        <span>
          Next step: You have{' '}
          <strong className="font-mono text-blue">{activeClaimsCount}</strong> active{' '}
          {activeClaimsCount === 1 ? 'run' : 'runs'}. Deliver{' '}
          {activeClaimsCount === 1 ? 'it' : 'them'} from{' '}
          <Link to="/runs" className="tech-focus font-extrabold text-blue underline">
            My Runs
          </Link>
          .
        </span>
      )}
    </div>
  );
}
