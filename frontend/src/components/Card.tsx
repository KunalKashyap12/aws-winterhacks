import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
}

export function Card({
  children,
  interactive = false,
  className = '',
  ...rest
}: CardProps): React.ReactElement {
  return (
    <div
      className={`tech-card p-4 ${interactive ? 'tech-card-interactive' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
