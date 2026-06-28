"use client";

import Link from 'next/link';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <div className="text-center max-w-md px-6">
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-4">Diçka shkoi keq</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-8">
          Na vjenë keq, ndodhi një gabim i papritur. Ju lutemi provoni përsëri.
        </p>
        <div className="flex gap-4 justify-center">
          <button
            onClick={reset}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Provo përsëri
          </button>
          <Link
            href="/"
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Kryefaqja
          </Link>
        </div>
      </div>
    </div>
  );
}
