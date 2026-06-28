'use client';

import Link from 'next/link';

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="text-center max-w-md px-6">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Gabim i brendshëm</h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          Ndodhi një gabim gjatë ngarkimit të kësaj seksioni. Ju lutemi provoni përsëri.
        </p>
        <div className="flex gap-4 justify-center">
          <button
            onClick={reset}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm"
          >
            Provo përsëri
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition text-sm"
          >
            Paneli kryesor
          </Link>
        </div>
      </div>
    </div>
  );
}
