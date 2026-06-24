'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToastStore } from '@/store/use-toast-store';
import { AlertTriangle, Home, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import '@/lib/i18n';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      useToastStore.getState().addToast({
        type: 'error',
        title: t('errors.page_error', 'Page error'),
        message: error.message || t('errors.failed_load', 'Failed to load this page.'),
        duration: 8000,
      });
    }
  }, [error, t]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="w-8 h-8 text-red-500" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">
          {t('errors.page_error', 'Page Error')}
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          {t('errors.something_wrong_loading', 'Something went wrong while loading this page. Please try again or return to the dashboard.')}
        </p>
        {error.digest && (
          <p className="text-xs font-mono text-slate-400 mb-6 bg-slate-50 p-2 rounded-lg">
            {t('errors.error_id', 'Error ID')}: {error.digest}
          </p>
        )}
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.try_again', 'Try again')}
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            <Home className="w-4 h-4" />
            {t('common.dashboard', 'Dashboard')}
          </Link>
        </div>
      </div>
    </div>
  );
}
