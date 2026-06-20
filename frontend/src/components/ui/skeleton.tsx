import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
  count?: number;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-slate-200/60 dark:border-white/5 bg-white dark:bg-slate-900 p-5 shadow-sm', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-3 flex-1">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-8 w-16" />
          <div className="skeleton h-3 w-32" />
        </div>
        <div className="skeleton h-10 w-10 rounded-lg" />
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/60 dark:border-white/5 bg-white dark:bg-slate-900 shadow-sm">
      <div className="bg-slate-50 dark:bg-slate-800/40 px-5 py-3">
        <div className="skeleton h-3 w-full" />
      </div>
      <div className="divide-y divide-slate-100 dark:divide-white/5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-5 py-4 flex items-center gap-4">
            <div className="skeleton h-4 w-1/4" />
            <div className="skeleton h-4 w-1/4" />
            <div className="skeleton h-4 w-1/4" />
            <div className="skeleton h-4 w-1/4" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonStats({ count = 4 }: SkeletonProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SkeletonPage() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-8 w-48" />
      <div className="skeleton h-4 w-64" />
      <SkeletonStats count={4} />
      <SkeletonTable rows={5} />
    </div>
  );
}
