'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[400px] flex items-center justify-center p-8">
      <div className="text-center max-w-md">
        <div className="h-12 w-12 rounded-xl bg-red-500/10 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="h-6 w-6 text-red-500" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{t('common.error_occurred', 'Diçka shkoi keq')}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          {error.message || t('common.unexpected_error', 'Ndodhi një gabim i papritur.')}
        </p>
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600 transition"
        >
          <RefreshCw className="h-4 w-4" />
          {t('common.try_again', 'Provo përsëri')}
        </button>
      </div>
    </div>
  );
}
