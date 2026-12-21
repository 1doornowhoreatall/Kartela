'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import InlineSoapEditor from './inline-soap-editor';
import PatientTimeline from './patient-timeline';
import OdontogramChart from './odontogram-chart';
import {
  Activity,
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  File,
  FlaskConical,
  Loader2,
  MapPin,
  Phone,
  Pill,
  Smile,
  Stethoscope,
  User,
} from 'lucide-react';

const calculateAge = (dobString?: string) => {
  if (!dobString) return '-';
  const birthDate = new Date(dobString);
  if (Number.isNaN(birthDate.getTime())) return '-';
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDelta = today.getMonth() - birthDate.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) age -= 1;
  return Math.max(0, age);
};

type TabKey = 'visit' | 'history' | 'dental' | 'prescriptions' | 'labs' | 'documents';

const TABS: { key: TabKey; labelKey: string; icon: React.ElementType }[] = [
  { key: 'visit', labelKey: 'doctor_workspace.visit', icon: Stethoscope },
  { key: 'history', labelKey: 'doctor_workspace.history', icon: Clock },
  { key: 'dental', labelKey: 'odontogram.tab', icon: Smile },
  { key: 'prescriptions', labelKey: 'doctor_workspace.prescriptions', icon: Pill },
  { key: 'labs', labelKey: 'doctor_workspace.labs', icon: FlaskConical },
  { key: 'documents', labelKey: 'doctor_workspace.documents', icon: File },
];

type LoadableTab = 'history' | 'prescriptions' | 'labs' | 'documents';

export default function DoctorWorkspace({ patientId, originalPatient, originalTimeline }: {
  patientId: string;
  originalPatient: any;
  originalTimeline: any[];
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('sq') ? 'sq-AL' : 'en-US';
  const [activeTab, setActiveTab] = useState<TabKey>('visit');
  const [soapHistory, setSoapHistory] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [labOrders, setLabOrders] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [expandedSoap, setExpandedSoap] = useState<string | null>(null);

  const patient = originalPatient;

  const formatDate = (value?: string) => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? '-'
      : date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const setTabLoading = (tab: LoadableTab, value: boolean) => {
    setLoading((current) => ({ ...current, [tab]: value }));
  };

  const loadHistory = async () => {
    setTabLoading('history', true);
    setErrors((current) => ({ ...current, history: '' }));
    try {
      const res = await apiClient.get(`/emr/soap/patient/${patientId}`);
      setSoapHistory(res.data?.data || res.data || []);
    } catch (err: any) {
      setErrors((current) => ({ ...current, history: err.response?.data?.message || t('doctor_workspace.load_failed') }));
    } finally {
      setTabLoading('history', false);
    }
  };

  const loadPrescriptions = async () => {
    setTabLoading('prescriptions', true);
    setErrors((current) => ({ ...current, prescriptions: '' }));
    try {
      const res = await apiClient.get(`/prescriptions?patient_id=${patientId}`);
      setPrescriptions(res.data?.data || res.data || []);
    } catch (err: any) {
      setErrors((current) => ({ ...current, prescriptions: err.response?.data?.message || t('doctor_workspace.load_failed') }));
    } finally {
      setTabLoading('prescriptions', false);
    }
  };

  const loadLabs = async () => {
    setTabLoading('labs', true);
    setErrors((current) => ({ ...current, labs: '' }));
    try {
      const res = await apiClient.get(`/labs/orders?patientId=${patientId}`);
      setLabOrders(res.data?.data || res.data || []);
    } catch (err: any) {
      setErrors((current) => ({ ...current, labs: err.response?.data?.message || t('doctor_workspace.load_failed') }));
    } finally {
      setTabLoading('labs', false);
    }
  };

  const loadDocuments = async () => {
    setTabLoading('documents', true);
    setErrors((current) => ({ ...current, documents: '' }));
    try {
      const res = await apiClient.get(`/documents?patient_id=${patientId}`);
      setDocuments(res.data?.data || res.data || []);
    } catch (err: any) {
      setErrors((current) => ({ ...current, documents: err.response?.data?.message || t('doctor_workspace.load_failed') }));
    } finally {
      setTabLoading('documents', false);
    }
  };

  useEffect(() => {
    if (activeTab === 'history') loadHistory();
    if (activeTab === 'prescriptions') loadPrescriptions();
    if (activeTab === 'labs') loadLabs();
    if (activeTab === 'documents') loadDocuments();
  }, [activeTab, patientId]);

  if (!patient) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {t('doctor_workspace.patient_unavailable')}
      </div>
    );
  }

  const renderLoading = (tone: string) => (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3" role="status">
      <Loader2 className={`h-7 w-7 animate-spin ${tone}`} />
      <span className="text-sm text-slate-500 dark:text-slate-400">{t('common.loading')}</span>
    </div>
  );

  const renderError = (tab: LoadableTab, retry: () => Promise<void>) => (
    <div className="flex min-h-48 flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
      <AlertTriangle className="h-7 w-7 text-red-500" />
      <p className="max-w-md text-sm text-red-600 dark:text-red-400">{errors[tab]}</p>
      <button
        type="button"
        onClick={retry}
        className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {t('common.try_again')}
      </button>
    </div>
  );

  const statusLabel = (status?: string) => status ? t(`status.${status}`, { defaultValue: status.replaceAll('_', ' ') }) : t('status.DRAFT');
  const allergies = patient.allergies?.length ? patient.allergies : patient.medical_info?.allergies || [];

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-sky-50/70 to-teal-50/60 p-5 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/30 sm:p-6" aria-label={t('doctor_workspace.patient_summary')}>
        <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full bg-sky-200/30 blur-3xl dark:bg-sky-700/10" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-lg shadow-sky-600/20">
              <User className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">{patient.full_name}</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {patient.national_id || '-'} · {t('doctor_workspace.age', { age: calculateAge(patient.date_of_birth) })} · {t(`patients.gender_${String(patient.gender || '').toLowerCase()}`, { defaultValue: patient.gender || '-' })}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
            {patient.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-400" />{patient.address}</span>}
            {patient.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4 text-slate-400" />{patient.phone}</span>}
            <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4 text-slate-400" />{t('doctor_workspace.timeline_events', { count: originalTimeline.length })}</span>
          </div>
        </div>
        {allergies.length > 0 && (
          <div className="relative mt-5 flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50/90 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span><span className="mr-2 uppercase tracking-wide">{t('patient_file.allergies')}:</span>{allergies.join(', ')}</span>
          </div>
        )}
      </section>

      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900" role="tablist" aria-label={t('doctor_workspace.chart_sections')}>
        <div className="flex min-w-max gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                id={`patient-tab-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`patient-panel-${tab.key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${
                  selected
                    ? 'bg-sky-600 text-white shadow-md shadow-sky-600/15'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      <section
        id={`patient-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`patient-tab-${activeTab}`}
        className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        {activeTab === 'visit' && (
          <div className="p-4 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300"><Stethoscope className="h-5 w-5" /></span>
              <div>
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">{t('doctor_workspace.current_visit')}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('doctor_workspace.current_visit_desc')}</p>
              </div>
            </div>
            <InlineSoapEditor patientId={patientId} onSaved={loadHistory} />
          </div>
        )}

        {activeTab === 'dental' && <OdontogramChart patientId={patientId} canEdit />}

        {activeTab === 'history' && (
          errors.history ? renderError('history', loadHistory) : (
            <PatientTimeline soapHistory={soapHistory} loading={loading.history} expandedSoap={expandedSoap} setExpandedSoap={setExpandedSoap} onNoteChanged={loadHistory} />
          )
        )}

        {activeTab === 'prescriptions' && (
          <div className="p-4 sm:p-6">
            <SectionHeading icon={Pill} tone="violet" title={t('doctor_workspace.prescriptions')} />
            {loading.prescriptions ? renderLoading('text-violet-500') : errors.prescriptions ? renderError('prescriptions', loadPrescriptions) : prescriptions.length === 0 ? (
              <EmptyState icon={Pill} message={t('doctor_workspace.no_prescriptions')} />
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
                {prescriptions.map((rx: any) => (
                  <article key={rx.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700 dark:bg-slate-950/30">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{formatDate(rx.created_at)}</span>
                      <StatusBadge status={rx.prescription_status} label={statusLabel(rx.prescription_status)} />
                    </div>
                    <div className="space-y-2">
                      {rx.items?.map((item: any, idx: number) => (
                        <div key={idx} className="rounded-xl bg-white px-3 py-2 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          <span className="font-semibold text-slate-950 dark:text-white">{item.medication_name}</span>
                          <span className="block pt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.dosage} · {item.frequency} · {t('doctor_workspace.duration_days', { count: item.duration_days })}</span>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'labs' && (
          <div className="p-4 sm:p-6">
            <SectionHeading icon={FlaskConical} tone="rose" title={t('doctor_workspace.labs')} />
            {loading.labs ? renderLoading('text-rose-500') : errors.labs ? renderError('labs', loadLabs) : labOrders.length === 0 ? (
              <EmptyState icon={FlaskConical} message={t('doctor_workspace.no_labs')} />
            ) : (
              <div className="space-y-3">
                {labOrders.map((order: any) => (
                  <article key={order.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{formatDate(order.created_at)}</span>
                      <StatusBadge status={order.status} label={statusLabel(order.status)} />
                    </div>
                    {order.results?.length > 0 ? order.results.map((result: any, idx: number) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-2.5 text-sm dark:border-slate-800">
                        <span className="text-slate-700 dark:text-slate-300">{result.test_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-950 dark:text-white">{result.value} {result.unit}</span>
                          {result.vleresim && (
                            <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${String(result.vleresim).toLowerCase() === 'normal' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                              {String(result.vleresim).toLowerCase() === 'normal' ? t('labs.normal') : t('labs.abnormal')}
                            </span>
                          )}
                        </div>
                      </div>
                    )) : <p className="pt-3 text-sm text-slate-500 dark:text-slate-400">{t('doctor_workspace.no_lab_results')}</p>}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="p-4 sm:p-6">
            <SectionHeading icon={File} tone="indigo" title={t('doctor_workspace.documents')} />
            {loading.documents ? renderLoading('text-indigo-500') : errors.documents ? renderError('documents', loadDocuments) : documents.length === 0 ? (
              <EmptyState icon={File} message={t('doctor_workspace.no_documents')} />
            ) : (
              <div className="space-y-2">
                {documents.map((doc: any) => (
                  <div key={doc.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-3 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300"><File className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">{doc.file_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{doc.category} · {formatDate(doc.created_at)}</p>
                      </div>
                    </div>
                    <a
                      href={`/api/v1/documents/${doc.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${t('doctor_workspace.download')}: ${doc.file_name}`}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-sky-50 px-4 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-sky-950/40 dark:text-sky-300"
                    >
                      <Download className="h-4 w-4" /> {t('doctor_workspace.download')}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function SectionHeading({ icon: Icon, tone, title }: { icon: React.ElementType; tone: 'violet' | 'rose' | 'indigo'; title: string }) {
  const tones = {
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300',
  };
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon className="h-5 w-5" /></span>
      <h2 className="text-lg font-bold text-slate-950 dark:text-white">{title}</h2>
    </div>
  );
}

function EmptyState({ icon: Icon, message }: { icon: React.ElementType; message: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center dark:border-slate-700 dark:bg-slate-950/20">
      <Icon className="h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

function StatusBadge({ status, label }: { status?: string; label: string }) {
  const tone = status === 'FINALIZED' || status === 'COMPLETED'
    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
    : status === 'CANCELLED'
      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
      : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
  return <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${tone}`}>{label}</span>;
}
