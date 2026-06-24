'use client';

import { AlertTriangle } from 'lucide-react';
import Modal from './modal';

interface ConfirmDialogProps {
  /** Matches the Modal/availability page convention (isOpen alias) */
  isOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
  /** Alias for onClose — used by admin pages */
  onConfirm?: () => void;
  onCancel?: () => void;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  loading?: boolean;
  destructive?: boolean;
}

export default function ConfirmDialog({
  isOpen,
  open,
  onClose,
  onConfirm,
  onCancel,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  destructive,
}: ConfirmDialogProps) {
  const shown = !!(isOpen ?? open);
  const handleClose = onCancel ?? onClose ?? onConfirm;

  if (!shown) return null;

  const resolvedVariant = destructive ? 'danger' : variant;
  const isWarning = resolvedVariant === 'warning';
  const iconColor = isWarning ? 'text-amber-500' : 'text-red-500';
  const iconBg = isWarning ? 'bg-amber-50 dark:bg-amber-950/20' : 'bg-red-50 dark:bg-red-950/20';
  const buttonVariant = isWarning
    ? 'bg-amber-500 hover:bg-amber-600 text-white'
    : 'bg-red-500 hover:bg-red-600 text-white';

  return (
    <Modal isOpen={shown} onClose={() => { handleClose?.(); }} title={title} maxWidth="max-w-md">
      <div className="p-6">
        {message && (
          <div className="flex items-start gap-4">
            <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${iconBg}`}>
              <AlertTriangle className={`w-5 h-5 ${iconColor}`} />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
          </div>
        )}
        <div className="flex items-center justify-end gap-3 mt-6">
          <button
            onClick={handleClose}
            disabled={loading}
            className="min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onClose}
            disabled={loading}
            className={`min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 ${buttonVariant}`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
