'use client';

import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Home, ArrowLeft } from 'lucide-react';
import '@/lib/i18n';

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="max-w-lg w-full text-center">
        <div className="mb-8">
          <h1 className="text-8xl font-bold text-slate-200 font-mono tracking-tighter">404</h1>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-3">{t('errors.page_not_found', 'Page not found')}</h2>
        <p className="text-slate-500 mb-8 max-w-sm mx-auto">
          {t('errors.page_not_found_desc', 'The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.')}
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors shadow-lg shadow-sky-500/20"
          >
            <Home className="w-4 h-4" />
            {t('common.go_dashboard', 'Go to Dashboard')}
          </Link>
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 px-6 py-3 border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 rounded-xl text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.go_back', 'Go Back')}
          </button>
        </div>
      </div>
    </div>
  );
}
