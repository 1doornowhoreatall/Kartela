'use client';

import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';

export default function PrescriptionsNewLoading() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center min-h-[60vh]" role="status" aria-live="polite" aria-label={t('common.loading', 'Loading...')}>
      <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
    </div>
  );
}
