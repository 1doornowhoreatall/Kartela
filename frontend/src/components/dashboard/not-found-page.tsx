'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export default function DashboardNotFound() {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <div className="min-h-[400px] flex items-center justify-center p-8">
      <div className="text-center max-w-md">
        <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
          <FileQuestion className="h-6 w-6 text-amber-500" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{t('common.page_not_found', 'Faqja nuk u gjet')}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          {t('common.not_found_desc', "Faqja që kërkoni nuk ekziston ose është zhvendosur.")}
        </p>
        <button
          onClick={() => router.push('/dashboard')}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('common.back_to_dashboard', 'Kthehu në Panel')}
        </button>
      </div>
    </div>
  );
}
