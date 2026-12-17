export function Skeleton({ className = 'h-24 w-full' }: { className?: string }): React.ReactElement {
  return (
    <div
      className={`tech-card animate-pulse bg-surface-2 ${className}`}
      aria-hidden="true"
    />
  );
}
