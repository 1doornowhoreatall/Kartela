'use client';

import { useState, useEffect } from 'react';
import { Clock, User, Edit3, CheckCircle, XCircle, Loader2, AlertCircle } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useTranslation } from 'react-i18next';

interface AuditEntry {
  id: string;
  action: string;
  changes: Record<string, { old: any; new: any }>;
  created_at: string;
  user_name?: string;
  user?: { first_name?: string; last_name?: string; email?: string };
}

interface PrescriptionAuditModalProps {
  prescriptionId: string;
  open: boolean;
  onClose: () => void;
}

function actionConfig(action: string) {
  const normalized = action?.toUpperCase() || '';
  if (normalized.includes('CANCEL') || normalized.includes('DELETE'))
    return {
      icon: XCircle,
      label: 'Anulim',
      style: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900',
      dotColor: 'bg-red-500',
    };
  if (normalized.includes('FINAL') || normalized.includes('SIGN') || normalized.includes('COMPLETE'))
    return {
      icon: CheckCircle,
      label: 'Finalizim',
      style: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900',
      dotColor: 'bg-emerald-500',
    };
  return {
    icon: Edit3,
    label: 'Ndryshim',
    style: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900',
    dotColor: 'bg-indigo-500',
  };
}

function getUserName(entry: AuditEntry): string {
  if (entry.user_name) return `${entry.user_name}`;
  const u = entry.user;
  if (u?.first_name || u?.last_name) return `${u.first_name || ''} ${u.last_name || ''}`.trim();
  if (u?.email) return u.email;
  return 'Përdorues i njohur';
}

function formatDateAlbanian(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    return new Intl.DateTimeFormat('sq-AL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateStr));
  } catch {
    return new Date(dateStr).toLocaleString();
  }
}

export default function PrescriptionAuditModal({ prescriptionId, open, onClose }: PrescriptionAuditModalProps) {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !prescriptionId) {
      setEntries([]);
      setError('');
      return;
    }

    let cancelled = false;
    async function loadAudits() {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get(`/prescriptions/${prescriptionId}/audits`);
        const data = res.data?.data || res.data || [];
        if (!cancelled) setEntries(Array.isArray(data) ? data : []);
      } catch (err: any) {
        if (!cancelled) {
          setError(err.response?.data?.message || t('prescriptions.audit_failed', 'Dështoi ngarkimi i historikut'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadAudits();
    return () => { cancelled = true; };
  }, [open, prescriptionId, t]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[85vh] overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Historiku i Ndryshimeve
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors text-sm"
          >
            Mbyll ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
              <span className="ml-2 text-sm text-slate-500">Po ngarkohet historikuu...</span>
            </div>
          )}

          {!loading && error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-4 text-sm text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          {!loading && !error && entries.length === 0 && (
            <div className="text-center py-12 text-sm text-slate-400">
              Nuk ka të dhëna auditore për këtë recetë.
            </div>
          )}

          {!loading && !error && entries.length > 0 && (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-[19px] top-0 bottom-0 w-0.5 bg-slate-200 dark:bg-slate-700" />

              <div className="space-y-6">
                {entries.map((entry) => {
                  const config = actionConfig(entry.action);
                  const Icon = config.icon;
                  const userName = getUserName(entry);
                  const changes = entry.changes || {};
                  const changeKeys = Object.keys(changes);

                  return (
                    <div key={entry.id} className="relative pl-12">
                      {/* Dot */}
                      <div className={`absolute left-2.5 top-1.5 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${config.dotColor}`} />

                      {/* Card */}
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 space-y-3">
                        {/* Meta row */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${config.style}`}>
                            <Icon className="w-3 h-3" />
                            {config.label}
                          </span>
                        </div>

                        {/* Date */}
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Clock className="w-3 h-3" />
                          <span className="font-medium">{t('prescriptions.date', 'Data')}:</span>
                          {formatDateAlbanian(entry.created_at)}
                        </div>

                        {/* User */}
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <User className="w-3 h-3" />
                          <span className="font-medium">{t('prescriptions.changed_by', 'Ndryshuar nga')}:</span>
                          {userName}
                        </div>

                        {/* Changes */}
                        {changeKeys.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {changeKeys.map((key) => {
                              const change = changes[key];
                              return (
                                <div key={key} className="text-xs rounded-lg bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 p-2.5">
                                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">{key}</div>
                                  <div className="flex flex-col gap-0.5">
                                    <div className="flex items-start gap-1.5">
                                      <span className="text-slate-400 font-medium w-12 shrink-0">{t('prescriptions.old_value', 'Vjetër')}:</span>
                                      <span className="text-red-600 dark:text-red-400 line-through">
                                        {change?.old !== undefined && change?.old !== null && change?.old !== '' ? String(change.old) : '—'}
                                      </span>
                                    </div>
                                    <div className="flex items-start gap-1.5">
                                      <span className="text-slate-400 font-medium w-12 shrink-0">{t('prescriptions.new_value', 'E re')}:</span>
                                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                        {change?.new !== undefined && change?.new !== null && change?.new !== '' ? String(change.new) : '—'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
