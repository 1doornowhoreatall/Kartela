'use client';

import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import '@/lib/i18n';

export default function PrescriptionsNewNotFound() {
  const { t } = useTranslation();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-6">
        <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
        {t('common.not_found', 'Not found')}
      </h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-8 max-w-sm">
        {t('errors.page_not_found', 'This page does not exist or has been moved.')}
      </p>
      <Link
        href="/dashboard/prescriptions"
        className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('nav.prescriptions', 'PrescriptionsNew')}
      </Link>
    </div>
  );
}
