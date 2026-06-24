'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { PackageSearch, Home } from 'lucide-react';
import '@/lib/i18n';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center mx-auto mb-6">
          <PackageSearch className="w-8 h-8 text-slate-400" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">
          {t('errors.not_found', 'Not Found')}
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          {t('errors.page_not_found', 'The page you are looking for does not exist or has been moved.')}
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
        >
          <Home className="w-4 h-4" />
          {t('common.dashboard', 'Dashboard')}
        </Link>
      </div>
    </div>
  );
}
