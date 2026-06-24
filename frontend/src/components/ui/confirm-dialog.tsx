'use client';

import { AlertTriangle } from 'lucide-react';
import Modal from './modal';

interface ConfirmDialogProps {
  /** Supports both `isOpen` (standard) and `open` (availability page convention) */
  isOpen?: boolean;
  open?: boolean;
  onClose: () => void;
  onCancel?: () => void;
  onConfirm: () => void;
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
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  destructive,
}: ConfirmDialogProps) {
  const shown = !!(isOpen ?? open);
  const handleClose = onCancel ?? onClose;

  if (!shown) return null;

  const resolvedVariant = destructive ? 'danger' : variant;

  return (
    <Modal isOpen={shown} onClose={handleClose} title={title} maxWidth="max-w-md">
      <div className="p-6">
        {message && (
          <div className="flex items-start gap-4">
            <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
              resolvedVariant === 'danger' ? 'bg-red-100 dark:bg-red-900/30' : 'bg-amber-100 dark:bg-amber-900/30'
            }`}>
              <AlertTriangle className={`w-5 h-5 ${
                resolvedVariant === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
              }`} />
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
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl text-white transition-colors disabled:opacity-50 ${
              resolvedVariant === 'danger'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
