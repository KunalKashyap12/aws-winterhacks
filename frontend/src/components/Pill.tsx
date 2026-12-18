import type { BundleStatus } from '@blanket-run/shared';

type PillVariant = BundleStatus | 'ICE';

const VARIANT_STYLES: Record<
  PillVariant,
  { bg: string; text: string; dot: string; label: string }
> = {
  AVAILABLE: { bg: 'bg-green', text: 'text-ink', dot: 'bg-ink', label: 'Available' },
  CLAIMED: { bg: 'bg-yellow', text: 'text-ink', dot: 'bg-ink', label: 'Claimed' },
  AT_RISK: { bg: 'bg-red', text: 'text-surface', dot: 'bg-surface', label: 'At risk' },
  DELIVERED: { bg: 'bg-surface-2', text: 'text-ink', dot: 'bg-ink-dim', label: 'Delivered' },
  ICE: { bg: 'bg-blue', text: 'text-surface', dot: 'bg-surface', label: 'Live' },
};

export interface PillProps {
  variant: PillVariant;
  label?: string;
  className?: string;
}

export function Pill({ variant, label, className = '' }: PillProps): React.ReactElement {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-sm font-bold ${style.bg} ${style.text} ${className}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{label ?? style.label}</span>
    </span>
  );
}
