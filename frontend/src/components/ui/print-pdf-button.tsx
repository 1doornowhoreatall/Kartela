'use client';

import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';

interface PrintPdfButtonProps {
  pdfUrl: string;
  label?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
}

export default function PrintPdfButton({
  pdfUrl,
  label,
  variant = 'secondary',
  size = 'md',
}: PrintPdfButtonProps) {
  const { t } = useTranslation();

  const handlePrint = () => {
    const printWindow = window.open(pdfUrl, '_blank');
    if (printWindow) {
      printWindow.addEventListener('load', () => {
        printWindow.print();
      });
    }
  };

  const baseClasses = 'inline-flex items-center gap-2 rounded-xl font-semibold transition-all';
  const sizeClasses = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';
  const variantClasses =
    variant === 'primary'
      ? 'bg-sky-500 text-white hover:bg-sky-600 shadow-md'
      : variant === 'ghost'
      ? 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
      : 'border border-slate-200 text-slate-600 hover:bg-slate-50';

  return (
    <button
      onClick={handlePrint}
      className={`${baseClasses} ${sizeClasses} ${variantClasses}`}
      title={t('common.print', 'Print')}
    >
      <Printer className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      {label || t('common.print', 'Print')}
    </button>
  );
}
