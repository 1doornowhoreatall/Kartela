'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToastStore } from '@/store/use-toast-store';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import '@/lib/i18n';

export default function CalendarError({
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
          {t('errors.something_wrong_loading', 'Something went wrong while loading this page.')}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.try_again', 'Try again')}
          </button>
          <Link
            href="/dashboard/calendar"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            {t('nav.calendar', 'Calendar')}
          </Link>
        </div>
      </div>
    </div>
  );
}
