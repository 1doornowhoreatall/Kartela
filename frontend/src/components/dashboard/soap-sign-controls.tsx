'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { toast } from '@/store/use-toast-store';
import Modal from '@/components/ui/modal';
import { PenLine, ShieldCheck, Lock, FilePlus2, Loader2 } from 'lucide-react';

interface SoapSignControlsProps {
  note: any;
  /** Called after a successful sign/amendment so the parent can refetch note state. */
  onChanged?: () => void;
}

const formatDateTime = (d: string | undefined, locale: string) => {
  if (!d) return '';
  return new Date(d).toLocaleString(locale === 'sq' ? 'sq-AL' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

/**
 * Sign / finalize controls for a SOAP note (DRAFT -> SIGNED lifecycle).
 *
 * Mirrors the backend contract in backend/src/modules/emr:
 * - POST /emr/soap/:id/sign (DOCTOR or CLINIC_OWNER only) stamps status='SIGNED',
 *   signed_by, signed_at; the note then becomes immutable (PATCH -> 409, and a DB
 *   trigger rejects modifications at the storage layer).
 * - Corrections go through POST /emr/soap/:id/amendments (append-only), listed via
 *   GET /emr/soap/:id/amendments.
 */
export default function SoapSignControls({ note, onChanged }: SoapSignControlsProps) {
  const { t, i18n } = useTranslation();
  const { user } = useSessionStore();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  // Match the backend role gating for sign/amend (Roles(DOCTOR, CLINIC_OWNER)).
  const canSign = user?.role === 'DOCTOR' || user?.role === 'CLINIC_OWNER';

  const isSigned = note?.status === 'SIGNED';

  const [signOpen, setSignOpen] = useState(false);
  const [signing, setSigning] = useState(false);

  const [amendments, setAmendments] = useState<any[] | null>(null);
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendReason, setAmendReason] = useState('');
  const [amendChanges, setAmendChanges] = useState('');
  const [amendError, setAmendError] = useState('');
  const [amending, setAmending] = useState(false);

  const loadAmendments = useCallback(async () => {
    if (!note?.id) return;
    try {
      const res = await apiClient.get(`/emr/soap/${note.id}/amendments`);
      setAmendments(res.data?.data || res.data || []);
    } catch {
      setAmendments([]);
    }
  }, [note?.id]);

  useEffect(() => {
    if (isSigned && canSign) loadAmendments();
  }, [isSigned, canSign, loadAmendments]);

  if (!canSign || !note) return null;

  const handleSign = async () => {
    setSigning(true);
    try {
      await apiClient.post(`/emr/soap/${note.id}/sign`);
      setSignOpen(false);
      toast.success(t('soap.sign_success'));
      onChanged?.();
    } catch (err: any) {
      const status = err.response?.status;
      const message = err.response?.data?.message;
      if (status === 400 && typeof message === 'string' && message.toLowerCase().includes('already signed')) {
        // Someone else signed it first (or a duplicate request) — refresh to the SIGNED state.
        toast.warning(t('soap.already_signed'));
        setSignOpen(false);
        onChanged?.();
      } else if (status === 403) {
        toast.error(t('soap.sign_forbidden'));
      } else {
        toast.error(message || t('soap.sign_failed'));
      }
    } finally {
      setSigning(false);
    }
  };

  const handleAmend = async () => {
    const reason = amendReason.trim();
    if (!reason) {
      setAmendError(t('soap.amendment_reason_required'));
      return;
    }
    let changes: Record<string, any> = {};
    if (amendChanges.trim()) {
      try {
        const parsed = JSON.parse(amendChanges);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        changes = parsed;
      } catch {
        setAmendError(t('soap.amendment_changes_invalid'));
        return;
      }
    }
    setAmending(true);
    setAmendError('');
    try {
      await apiClient.post(`/emr/soap/${note.id}/amendments`, { reason, changes });
      setAmendOpen(false);
      setAmendReason('');
      setAmendChanges('');
      toast.success(t('soap.amendment_success'));
      await loadAmendments();
      onChanged?.();
    } catch (err: any) {
      setAmendError(err.response?.data?.message || t('soap.amendment_failed'));
    } finally {
      setAmending(false);
    }
  };

  // The sign route stamps signed_by with the signing user id; when the signer is the
  // note's author we can resolve a display name from the included doctor relation.
  const signerName =
    note.signed_by && note.doctor_id === note.signed_by && note.doctor
      ? `Dr. ${note.doctor.first_name ?? ''} ${note.doctor.last_name ?? ''}`.trim()
      : null;

  if (isSigned) {
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-900/10 p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              {t('soap.signed_badge')}
            </span>
            {note.signed_at && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t('soap.signed_at', { date: formatDateTime(note.signed_at, lang) })}
              </span>
            )}
            {signerName && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t('soap.signed_by', { name: signerName })}
              </span>
            )}
          </div>
          <p className="flex items-start gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Lock className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            <span>{t('soap.immutable_notice')}</span>
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {t('soap.amendments_title')}
          </p>
          {amendments === null ? (
            <div className="flex justify-center py-2">
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            </div>
          ) : amendments.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500">{t('soap.amendments_empty')}</p>
          ) : (
            <ul className="space-y-2">
              {amendments.map((a: any) => (
                <li key={a.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{a.amendment_reason}</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                    {formatDateTime(a.created_at, lang)}
                  </p>
                  {a.changes && Object.keys(a.changes).length > 0 && (
                    <details className="mt-1">
                      <summary className="text-[11px] text-sky-600 dark:text-sky-400 cursor-pointer">
                        {t('soap.amendment_changes')}
                      </summary>
                      <pre className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 whitespace-pre-wrap break-all">
                        {JSON.stringify(a.changes, null, 2)}
                      </pre>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={() => { setAmendError(''); setAmendOpen(true); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            {t('soap.file_amendment')}
          </button>
        </div>

        <Modal isOpen={amendOpen} onClose={() => { if (!amending) setAmendOpen(false); }} title={t('soap.file_amendment')}>
          <div className="px-6 py-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t('soap.amendment_reason')}
              </label>
              <textarea
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                rows={3}
                disabled={amending}
                placeholder={t('soap.amendment_reason_placeholder')}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {t('soap.amendment_changes')}
              </label>
              <textarea
                value={amendChanges}
                onChange={(e) => setAmendChanges(e.target.value)}
                rows={4}
                disabled={amending}
                placeholder={t('soap.amendment_changes_hint')}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              />
            </div>
            {amendError && (
              <p className="text-xs text-red-600 dark:text-red-400">{amendError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAmendOpen(false)}
                disabled={amending}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={handleAmend}
                disabled={amending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {amending && <Loader2 className="w-4 h-4 animate-spin" />}
                {t('soap.amendment_submit')}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // DRAFT note — offer the sign action with an immutability confirmation.
  return (
    <div className="space-y-3">
      <button
        onClick={() => setSignOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold transition-colors"
      >
        <PenLine className="w-3.5 h-3.5" />
        {t('soap.sign_note')}
      </button>

      <Modal isOpen={signOpen} onClose={() => { if (!signing) setSignOpen(false); }} title={t('soap.sign_confirm_title')}>
        <div className="px-6 py-4 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('soap.sign_confirm_body')}</p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setSignOpen(false)}
              disabled={signing}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleSign}
              disabled={signing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              {signing ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />}
              {signing ? t('soap.signing') : t('soap.sign_confirm')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
