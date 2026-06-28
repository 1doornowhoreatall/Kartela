'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { toast } from '@/store/use-toast-store';
import {
  BellRing,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
  Users,
  CalendarCheck,
  Mail,
  Phone,
  MessageSquare,
} from 'lucide-react';
import { AlertBanner, MetricCard, PageHeader, PageShell, SectionCard } from '@/components/dashboard/pro-shell';

interface RecallPatient {
  patient_id: string;
  patient_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  last_appointment_id: string;
  last_appointment_date: string;
  days_since_last: number;
  doctor_id: string;
  doctor_name: string;
  recall_threshold: number;
}

interface RecallSendResponse {
  results: Array<{
    patient_id: string;
    patient_name: string;
    channel: string;
    status: string;
    error?: string;
  }>;
  total: number;
  sent: number;
  failed: number;
}

export default function RecallPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const [patients, setPatients] = useState<RecallPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [channel, setChannel] = useState<'IN_APP' | 'SMS' | 'BOTH'>('IN_APP');
  const [error, setError] = useState('');
  const [sendResult, setSendResult] = useState<RecallSendResponse | null>(null);

  const fetchDuePatients = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/recall/due');
      setPatients(res.data || []);
    } catch {
      setError(t('recall.fetch_failed', 'Ndodhi një gabim gjatë marrjes së pacientëve.'));
      setPatients([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchDuePatients();
  }, [fetchDuePatients]);

  function toggleSelection(patientId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(patientId)) {
        next.delete(patientId);
      } else {
        next.add(patientId);
      }
      return next;
    });
  }

  function selectAll() {
    if (selected.size === patients.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(patients.map((p) => p.patient_id)));
    }
  }

  async function handleSendReminders() {
    if (selected.size === 0) {
      setError(t('recall.select_at_least', 'Ju lutemi zgjidhni të paktën një pacient.'));
      return;
    }

    try {
      setSending(true);
      setError('');
      setSendResult(null);

      const res = await apiClient.post('/recall/send', {
        patient_ids: Array.from(selected),
        channel,
      });

      const result: RecallSendResponse = res.data;
      setSendResult(result);

      if (result.sent > 0) {
        toast.success(
          t('recall.send_success', '{{count}} rikujtesa u dërgua me sukses.', { count: result.sent })
        );
      }
      if (result.failed > 0) {
        toast.error(
          t('recall.send_partial', '{{count} dështuan.', { count: result.failed })
        );
      }

      // Clear selection after successful send
      setSelected(new Set());
    } catch (err: any) {
      const msg = err.response?.data?.message || t('recall.send_failed', 'Dërgimi i rikujtave dështoi.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  }

  const avgDaysSince = patients.length > 0
    ? Math.round(patients.reduce((sum, p) => sum + p.days_since_last, 0) / patients.length)
    : 0;

  const statCards = [
    {
      key: 'total',
      label: t('recall.total_due', 'Pacientë për rikujtim'),
      value: patients.length,
      icon: Users,
      tone: 'sky' as const,
    },
    {
      key: 'avg_days',
      label: t('recall.avg_days', 'Mesatarja e ditëve'),
      value: avgDaysSince,
      icon: Clock,
      tone: 'amber' as const,
    },
    {
      key: 'selected',
      label: t('recall.selected', 'Të zgjedhur'),
      value: selected.size,
      icon: CheckCircle,
      tone: 'emerald' as const,
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title={t('recall.title', 'Rikujtim Pacientësh')}
        description={t('recall.subtitle', 'Pacientë që kanë kaluar afatin e kontrollit të fundit dhe duhen kujtuar.')}
        eyebrow={t('recall.eyebrow', 'Menaxhimi i rikujtave')}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as 'IN_APP' | 'SMS' | 'BOTH')}
              className="pro-input text-sm"
            >
              <option value="IN_APP">{t('recall.channel_in_app', 'Njoftim në aplikacion')}</option>
              <option value="SMS">{t('recall.channel_sms', 'SMS')}</option>
              <option value="BOTH">{t('recall.channel_both', 'SMS + Njoftim')}</option>
            </select>
            <button
              onClick={handleSendReminders}
              disabled={sending || selected.size === 0}
              className="pro-button-primary disabled:opacity-50"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('recall.sending', 'Duke dërguar...')}
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {t('recall.send_reminders', 'Dërgo Rikujtaret')}
                </>
              )}
            </button>
          </div>
        }
      />

      {error && (
        <AlertBanner>
          <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
        </AlertBanner>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <MetricCard
              key={card.key}
              label={card.label}
              value={loading ? <Loader2 className="h-5 w-5 animate-spin text-slate-300" /> : card.value}
              icon={Icon}
              tone={card.tone}
            />
          );
        })}
      </div>

      {/* Send Result Summary */}
      {sendResult && (
        <SectionCard title={t('recall.last_result', 'Rezultati i fundit')} icon={CheckCircle}>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Users className="h-4 w-4 text-sky-500" />
              {t('recall.total_processed', 'Total: {{n}}', { n: sendResult.total })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-600">
              <CheckCircle className="h-4 w-4" />
              {t('recall.sent_count', 'Të dërguara: {{n}}', { n: sendResult.sent })}
            </span>
            {sendResult.failed > 0 && (
              <span className="inline-flex items-center gap-1.5 text-red-600">
                <AlertCircle className="h-4 w-4" />
                {t('recall.failed_count', 'Të dështuara: {{n}}', { n: sendResult.failed })}
              </span>
            )}
          </div>
        </SectionCard>
      )}

      {/* Patients Table */}
      <SectionCard className="p-0">
        <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900">
            <BellRing className="h-4 w-4 text-sky-600" />
            {t('recall.due_list', 'Lista e pacientëve për rikujtim')}
          </h2>
          {patients.length > 0 && (
            <button
              onClick={selectAll}
              className="text-xs font-medium text-sky-600 hover:text-sky-700 transition"
            >
              {selected.size === patients.length
                ? t('recall.deselect_all', 'Çzgjidh të gjithë')
                : t('recall.select_all', 'Zgjidh të gjithë')}
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
          </div>
        ) : patients.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-sm text-slate-400 gap-2">
            <CalendarCheck className="h-8 w-8 text-slate-300" />
            {t('recall.no_patients', 'Nuk ka pacientë për rikujtim në këtë moment.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selected.size === patients.length && patients.length > 0}
                      onChange={selectAll}
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-5 py-3">{t('recall.col_patient', 'Pacienti')}</th>
                  <th className="px-5 py-3">{t('recall.col_doctor', 'Doktori')}</th>
                  <th className="px-5 py-3">{t('recall.col_last_visit', 'Vizita e fundit')}</th>
                  <th className="px-5 py-3">{t('recall.col_days', 'Ditë nga vizita')}</th>
                  <th className="px-5 py-3">{t('recall.col_contact', 'Kontakti')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((patient) => (
                  <tr
                    key={patient.patient_id}
                    className={`transition hover:bg-slate-50 ${selected.has(patient.patient_id) ? 'bg-sky-50/50' : ''}`}
                  >
                    <td className="px-5 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(patient.patient_id)}
                        onChange={() => toggleSelection(patient.patient_id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-medium text-slate-900">{patient.patient_name}</span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {patient.doctor_name ? `Dr. ${patient.doctor_name}` : '—'}
                    </td>
                    <td className="px-5 py-3 text-slate-600">
                      {new Date(patient.last_appointment_date).toLocaleDateString('sq-AL')}
                    </td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                        patient.days_since_last > patient.recall_threshold * 1.5
                          ? 'bg-red-100 text-red-700'
                          : patient.days_since_last > patient.recall_threshold * 1.2
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-sky-100 text-sky-700'
                      }`}>
                        {patient.days_since_last} {t('recall.days', 'ditë')}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        {patient.patient_phone && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500" title={patient.patient_phone}>
                            <Phone className="h-3 w-3" />
                            <span className="hidden sm:inline">{patient.patient_phone}</span>
                          </span>
                        )}
                        {patient.patient_email && (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500" title={patient.patient_email}>
                            <Mail className="h-3 w-3" />
                            <span className="hidden sm:inline">{patient.patient_email}</span>
                          </span>
                        )}
                        {!patient.patient_phone && !patient.patient_email && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info */}
        {patients.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-500">
              {t('recall.footer_info', 'Pacientët shfaqen kur kanë kaluar më shumë se {{days}} ditë nga vizita e fundit e përfunduar. Pragu mund të konfigurohet në cilësimet e tenantit.', { days: patients[0]?.recall_threshold || 90 })}
            </p>
          </div>
        )}
      </SectionCard>
    </PageShell>
  );
}
