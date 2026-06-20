'use client';

import { cn } from '@/lib/utils';
import { LogoMark } from '@/components/brand/logo-mark';

interface LoadingScreenProps {
  message?: string;
  submessage?: string;
  fullScreen?: boolean;
  className?: string;
}

export function LoadingScreen({
  message = 'Kartela EMR',
  submessage,
  fullScreen = true,
  className,
}: LoadingScreenProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center kartela-mesh',
        fullScreen ? 'fixed inset-0 z-[100]' : 'min-h-[60vh] w-full rounded-2xl',
        className,
      )}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="relative flex flex-col items-center animate-kartela-fade-up">
        {/* Logo with spinning ring */}
        <div className="relative w-36 h-36 flex items-center justify-center mb-8">
          {/* Outer spinning ring */}
          <svg
            className="absolute inset-0 w-full h-full animate-kartela-ring"
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r="46"
              stroke="hsl(var(--primary) / 0.15)"
              strokeWidth="1.5"
            />
            <circle
              cx="50"
              cy="50"
              r="46"
              stroke="hsl(var(--primary))"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="80 200"
              className="origin-center"
              style={{ transformOrigin: '50% 50%' }}
            />
          </svg>

          {/* Logo */}
          <div className="relative w-24 h-24 animate-kartela-glow rounded-full overflow-hidden flex items-center justify-center">
            <LogoMark size={96} />
          </div>
        </div>

        {/* Text */}
        <h2
          className="text-lg font-semibold text-white uppercase"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {message}
        </h2>

        {submessage && (
          <p className="mt-2 text-xs text-slate-400 tracking-wide">{submessage}</p>
        )}

        {/* Bouncing dots */}
        <div className="flex items-center gap-1.5 mt-6" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-primary"
              style={{
                animation: `kartela-dot-bounce 1.2s ease-in-out ${i * 0.15}s infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
