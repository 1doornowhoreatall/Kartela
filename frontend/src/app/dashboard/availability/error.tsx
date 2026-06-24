'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

export default function AvailabilityError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Availability page error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <AlertTriangle className="h-12 w-12 text-destructive" />
      <h2 className="text-xl font-semibold">Something went wrong</h2>
      <p className="text-sm text-muted-foreground max-w-md">
        The availability page encountered an error. Please try again or contact support if the issue persists.
      </p>
      <div className="flex gap-3">
        <button onClick={reset} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90">
          Try again
        </button>
        <Link href="/dashboard/availability" className="flex items-center gap-1 rounded-md border px-4 py-2 text-sm hover:bg-accent">
          <ArrowLeft className="h-4 w-4" /> Reload Availability
        </Link>
      </div>
    </div>
  );
}
