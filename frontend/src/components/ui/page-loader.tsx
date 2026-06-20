'use client';

import { cn } from '@/lib/utils';

interface PageLoaderProps {
  label?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: { ring: 'w-8 h-8', text: 'text-xs' },
  md: { ring: 'w-12 h-12', text: 'text-sm' },
  lg: { ring: 'w-16 h-16', text: 'text-base' },
};

export function PageLoader({ label, className, size = 'md' }: PageLoaderProps) {
  const s = SIZE_MAP[size];

  return (
    <div
      className={cn('flex flex-col items-center justify-center gap-4 py-16', className)}
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
    >
      <div className={cn('relative', s.ring)}>
        <svg
          className="w-full h-full animate-kartela-ring"
          viewBox="0 0 100 100"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="50" cy="50" r="42" stroke="hsl(var(--primary) / 0.15)" strokeWidth="3" />
          <circle
            cx="50"
            cy="50"
            r="42"
            stroke="hsl(var(--primary))"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="70 194"
          />
        </svg>
      </div>
      {label && (
        <p className={cn('text-muted-foreground font-medium tracking-wide', s.text)}>
          {label}
        </p>
      )}
    </div>
  );
}
