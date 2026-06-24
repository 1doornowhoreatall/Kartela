import * as React from 'react';
import { cn } from '@/lib/utils';

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:ring-offset-slate-950",
          variant === 'primary' && "bg-indigo-500 text-white shadow-indigo-500/20 hover:bg-indigo-400 focus-visible:ring-indigo-400",
          variant === 'secondary' && "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] focus-visible:ring-slate-400",
          variant === 'danger' && "bg-red-500 text-white shadow-red-500/20 hover:bg-red-400 focus-visible:ring-red-400",
          variant === 'ghost' && "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10",
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
