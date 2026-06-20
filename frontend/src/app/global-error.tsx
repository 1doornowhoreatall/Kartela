'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToastStore } from '@/store/use-toast-store';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import '@/lib/i18n';

export default function GlobalError({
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
        title: t('errors.critical_error', 'A critical error occurred'),
        message: error.message || t('errors.try_again', 'Something went wrong. Please try again.'),
        duration: 10000,
      });
    }
  }, [error, t]);

  return (
    <html>
      <body className="min-h-screen bg-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            {t('errors.something_wrong', 'Something went wrong')}
          </h1>
          <p className="text-sm text-slate-500 mb-6">
            {t('errors.logged_investigate', 'A critical error occurred. We have logged this issue and our team will investigate.')}
          </p>
          {error.digest && (
            <p className="text-xs font-mono text-slate-400 mb-6 bg-slate-50 p-2 rounded-lg">
              {t('errors.error_id', 'Error ID')}: {error.digest}
            </p>
          )}
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-6 py-3 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {t('common.try_again', 'Try again')}
          </button>
        </div>
      </body>
    </html>
  );
}
