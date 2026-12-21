'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  Clock3,
  DollarSign,
  Loader2,
  RefreshCw,
  Stethoscope,
  UserCheck,
  Users,
  WalletCards,
} from 'lucide-react';

interface ClinicMetrics {
  total_patients: number;
  new_patients_this_month: number;
  total_appointments: number;
  completed_appointments: number;
  no_show_rate: number;
  total_revenue: number;
  paid_revenue: number;
  outstanding_revenue: number;
  patient_retention_rate: number;
  top_services: { name: string; count: number; revenue: number }[];
  revenue_by_month: { month: string; revenue: number; appointments: number }[];
  doctor_performance: { name: string; appointments: number; revenue: number }[];
}

type DateRange = '7d' | '30d' | '90d' | '1y';

const RANGE_KEYS: Record<DateRange, string> = {
  '7d': 'analytics.range_7d',
  '30d': 'analytics.range_30d',
  '90d': 'analytics.range_90d',
  '1y': 'analytics.range_1y',
};

const asNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function BusinessIntelligencePage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('sq') ? 'sq-AL' : 'en-US';
  const [metrics, setMetrics] = useState<ClinicMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateRange, setDateRange] = useState<DateRange>('30d');

  const loadMetrics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/reports/clinic', { params: { range: dateRange } });
      setMetrics(res.data?.data || res.data);
    } catch (err: any) {
      setMetrics(null);
      setError(err.response?.data?.message || t('analytics.load_failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMetrics(); }, [dateRange]);

  const formatNumber = (value: unknown, maximumFractionDigits = 0) => asNumber(value).toLocaleString(locale, { maximumFractionDigits });
  const formatCurrency = (value: unknown) => `${formatNumber(value)} ALL`;
  const formatMonth = (value: string) => {
    const match = /^(\d{4})-(\d{2})/.exec(value || '');
    if (!match) return value || '-';
    return new Date(Number(match[1]), Number(match[2]) - 1, 1).toLocaleDateString(locale, { month: 'short', year: 'numeric' });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header className="relative overflow-hidden rounded-3xl border border-sky-100 bg-gradient-to-br from-white via-sky-50/70 to-indigo-50/70 p-5 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30 sm:p-6">
        <div className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-sky-200/40 blur-3xl dark:bg-sky-700/10" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <BarChart3 className="h-3.5 w-3.5" /> {t('analytics.live_data')}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">{t('analytics.title')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">{t('analytics.subtitle')}</p>
          </div>
          <div>
            <div className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white/90 p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900" role="group" aria-label={t('analytics.date_range')}>
              {(Object.keys(RANGE_KEYS) as DateRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={dateRange === range}
                  onClick={() => setDateRange(range)}
                  className={`min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-sky-500 sm:px-4 ${dateRange === range ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
                >
                  {t(RANGE_KEYS[range])}
                </button>
              ))}
            </div>
            <p className="mt-2 text-right text-xs font-medium text-slate-500 dark:text-slate-400">{t('analytics.showing_range', { range: t(RANGE_KEYS[dateRange]).toLocaleLowerCase(locale) })}</p>
          </div>
        </div>
      </header>

      {loading ? (
        <LoadingState label={t('analytics.loading')} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t('common.try_again')} onRetry={loadMetrics} />
      ) : !metrics ? (
        <EmptyState icon={BarChart3} title={t('analytics.no_metrics')} description={t('analytics.no_metrics_desc')} />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('analytics.key_metrics')}>
            <MetricCard title={t('analytics.new_patients')} value={formatNumber(metrics.new_patients_this_month)} subtitle={t('analytics.total_patients_all_time', { count: formatNumber(metrics.total_patients) })} icon={Users} tone="sky" />
            <MetricCard title={t('analytics.appointments')} value={formatNumber(metrics.total_appointments)} subtitle={t('analytics.completed_appointments', { count: formatNumber(metrics.completed_appointments) })} icon={Calendar} tone="indigo" />
            <MetricCard title={t('analytics.collected_revenue')} value={formatCurrency(metrics.paid_revenue)} subtitle={t('analytics.range_revenue_desc')} icon={DollarSign} tone="emerald" />
            <MetricCard title={t('analytics.outstanding_revenue')} value={formatCurrency(metrics.outstanding_revenue)} subtitle={t('analytics.outstanding_desc')} icon={WalletCards} tone="amber" />
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel title={t('analytics.monthly_revenue')} description={t('analytics.monthly_revenue_desc')} icon={BarChart3}>
              <RevenueBars points={metrics.revenue_by_month || []} formatMonth={formatMonth} formatCurrency={formatCurrency} emptyLabel={t('analytics.no_revenue_data')} />
            </Panel>
            <Panel title={t('analytics.doctor_activity')} description={t('analytics.doctor_activity_desc')} icon={Stethoscope}>
              {(metrics.doctor_performance || []).length > 0 ? (
                <div className="space-y-2">
                  {metrics.doctor_performance.map((doctor, index) => (
                    <div key={`${doctor.name}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-slate-950/40">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{doctor.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t('analytics.appointment_count', { count: formatNumber(doctor.appointments) })}</p>
                      </div>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(doctor.revenue)}</span>
                    </div>
                  ))}
                </div>
              ) : <InlineEmpty message={t('analytics.no_doctor_data')} />}
            </Panel>
          </div>

          <Panel title={t('analytics.top_services')} description={t('analytics.top_services_desc')} icon={Activity}>
            {(metrics.top_services || []).length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {metrics.top_services.map((service, index) => (
                  <div key={`${service.name}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/30">
                    <p className="font-semibold text-slate-900 dark:text-white">{service.name}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{t('analytics.service_count', { count: formatNumber(service.count) })}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{formatCurrency(service.revenue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : <InlineEmpty message={t('analytics.no_service_data')} />}
          </Panel>

          <RevenueForecastSection locale={locale} />
          <RetentionSection />
        </>
      )}
    </div>
  );
}

function RevenueForecastSection({ locale }: { locale: string }) {
  const { t } = useTranslation();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/reports/analytics/revenue-forecast?months=6');
      setData(response.data?.data || response.data);
    } catch (err: any) {
      setData(null);
      setError(err.response?.data?.message || t('analytics.forecast_load_failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const formatCurrency = (value: unknown) => `${asNumber(value).toLocaleString(locale, { maximumFractionDigits: 0 })} ALL`;
  const formatMonth = (value: string) => {
    const match = /^(\d{4})-(\d{2})/.exec(value || '');
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, 1).toLocaleDateString(locale, { month: 'short', year: 'numeric' }) : value || '-';
  };

  return (
    <Panel title={t('analytics.revenue_history_forecast')} description={t('analytics.revenue_history_forecast_desc')} icon={Clock3}>
      {loading ? <InlineLoading label={t('analytics.loading')} /> : error ? (
        <ErrorState message={error} retryLabel={t('common.try_again')} onRetry={load} compact />
      ) : !data || (data.historical || []).length === 0 ? (
        <InlineEmpty message={t('analytics.no_revenue_history')} />
      ) : (
        <div className="space-y-5">
          <RevenueBars points={data.historical || []} formatMonth={formatMonth} formatCurrency={formatCurrency} emptyLabel={t('analytics.no_revenue_history')} />
          {(data.forecast || []).length > 0 && (data.historical || []).length >= 2 ? (
            <div className="rounded-2xl border border-sky-100 bg-sky-50/50 p-4 dark:border-sky-900/40 dark:bg-sky-950/20">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t('analytics.estimated_next_months')}</h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('analytics.forecast_disclaimer')}</p>
                </div>
                <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">{t('analytics.estimate')}</span>
              </div>
              <RevenueBars points={data.forecast} formatMonth={formatMonth} formatCurrency={formatCurrency} emptyLabel={t('analytics.no_forecast')} estimated />
            </div>
          ) : (
            <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:bg-slate-950/40 dark:text-slate-400">{t('analytics.insufficient_forecast_data')}</p>
          )}
        </div>
      )}
    </Panel>
  );
}

function RetentionSection() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('sq') ? 'sq-AL' : 'en-US';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/reports/analytics/retention');
      setData(response.data?.data || response.data);
    } catch (err: any) {
      setData(null);
      setError(err.response?.data?.message || t('analytics.retention_load_failed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totalPatients = asNumber(data?.total_patients);
  const averageVisits = asNumber(data?.avg_visits_per_patient);
  const hasRetentionSample = totalPatients >= 10 && averageVisits >= 1.2;
  const reviewPatients = hasRetentionSample
    ? (data?.risk_scores || []).filter((patient: any) => asNumber(patient.total_visits) > 0 && asNumber(patient.days_since_last) < 999).slice(0, 10)
    : [];

  return (
    <Panel title={t('analytics.returning_patients')} description={t('analytics.returning_patients_desc')} icon={UserCheck}>
      {loading ? <InlineLoading label={t('analytics.loading')} /> : error ? (
        <ErrorState message={error} retryLabel={t('common.try_again')} onRetry={load} compact />
      ) : !data ? <InlineEmpty message={t('analytics.no_retention_data')} /> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SmallMetric label={t('analytics.registered_patients')} value={totalPatients.toLocaleString(locale)} />
            <SmallMetric label={t('analytics.new_patients_30d')} value={asNumber(data.new_patients).toLocaleString(locale)} />
            <SmallMetric label={t('analytics.returning_patient_count')} value={asNumber(data.returning_patients).toLocaleString(locale)} />
            <SmallMetric label={t('analytics.retention_rate')} value={hasRetentionSample ? `${asNumber(data.retention_rate).toLocaleString(locale, { maximumFractionDigits: 1 })}%` : '—'} />
          </div>
          {!hasRetentionSample && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">{t('analytics.retention_low_data_title')}</p>
                <p className="mt-1 text-xs leading-5">{t('analytics.retention_low_data_desc')}</p>
              </div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('analytics.average_visits')}</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{averageVisits.toLocaleString(locale, { maximumFractionDigits: 1 })}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('analytics.paid_revenue_per_patient')}</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">{asNumber(data.avg_lifetime_value).toLocaleString(locale, { maximumFractionDigits: 0 })} ALL</p>
            </div>
          </div>
          {reviewPatients.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-200">{t('analytics.follow_up_review', { count: reviewPatients.length })}</h4>
              <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{t('analytics.follow_up_review_desc')}</p>
              <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                {reviewPatients.map((patient: any) => (
                  <div key={patient.patient_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-950/40">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{patient.full_name}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{t('analytics.days_since_visit', { count: asNumber(patient.days_since_last) })}</span>
                      <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t(`analytics.review_priority_${patient.risk}`, { defaultValue: patient.risk })}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

function RevenueBars({ points, formatMonth, formatCurrency, emptyLabel, estimated = false }: {
  points: { month: string; revenue: number }[];
  formatMonth: (value: string) => string;
  formatCurrency: (value: unknown) => string;
  emptyLabel: string;
  estimated?: boolean;
}) {
  if (points.length === 0) return <InlineEmpty message={emptyLabel} />;
  const maxRevenue = Math.max(...points.map((point) => Math.max(0, asNumber(point.revenue))), 1);
  return (
    <div className="space-y-3">
      {points.map((point, index) => (
        <div key={`${point.month}-${index}`} className="grid grid-cols-[5.5rem_1fr] items-center gap-3 sm:grid-cols-[7rem_1fr_8rem]">
          <span className={`text-xs font-medium sm:text-sm ${estimated ? 'italic text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'}`}>{formatMonth(point.month)}</span>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
            <div className={`h-full rounded-full ${estimated ? 'bg-sky-300 dark:bg-sky-700' : 'bg-gradient-to-r from-sky-500 to-teal-500'}`} style={{ width: `${Math.max(0, Math.min(100, (asNumber(point.revenue) / maxRevenue) * 100))}%` }} />
          </div>
          <span className={`col-start-2 text-xs font-semibold sm:col-start-auto sm:text-right sm:text-sm ${estimated ? 'text-sky-600 dark:text-sky-400' : 'text-slate-900 dark:text-white'}`}>{formatCurrency(point.revenue)}</span>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ title, value, subtitle, icon: Icon, tone }: { title: string; value: string | number; subtitle: string; icon: React.ElementType; tone: 'sky' | 'indigo' | 'emerald' | 'amber' }) {
  const tones = {
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300',
  };
  return (
    <article className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl ${tones[tone]}`}><Icon className="h-5 w-5" aria-hidden="true" /></div>
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</p>
      <p className="mt-2 break-words text-2xl font-bold tracking-tight text-slate-950 dark:text-white">{value}</p>
      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{subtitle}</p>
    </article>
  );
}

function Panel({ title, description, icon: Icon, children }: { title: string; description: string; icon: React.ElementType; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Icon className="h-5 w-5" /></span>
        <div>
          <h2 className="font-bold text-slate-950 dark:text-white">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function SmallMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40"><p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 text-xl font-bold text-slate-950 dark:text-white">{value}</p></div>;
}

function LoadingState({ label }: { label: string }) {
  return <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" role="status"><Loader2 className="h-8 w-8 animate-spin text-sky-600" /><p className="text-sm text-slate-500 dark:text-slate-400">{label}</p></div>;
}

function InlineLoading({ label }: { label: string }) {
  return <div className="flex min-h-32 items-center justify-center gap-3" role="status"><Loader2 className="h-5 w-5 animate-spin text-sky-600" /><span className="text-sm text-slate-500 dark:text-slate-400">{label}</span></div>;
}

function ErrorState({ message, retryLabel, onRetry, compact = false }: { message: string; retryLabel: string; onRetry: () => Promise<void>; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 text-center dark:border-red-900/50 dark:bg-red-950/20 ${compact ? 'min-h-32 py-5' : 'min-h-64'}`} role="alert">
      <AlertCircle className="h-6 w-6 text-red-500" />
      <p className="max-w-xl text-sm text-red-700 dark:text-red-300">{message}</p>
      <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-500 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"><RefreshCw className="h-4 w-4" />{retryLabel}</button>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-4 text-center dark:border-slate-700 dark:bg-slate-900"><Icon className="h-9 w-9 text-slate-300 dark:text-slate-600" /><p className="mt-3 font-semibold text-slate-800 dark:text-slate-200">{title}</p><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p></div>;
}

function InlineEmpty({ message }: { message: string }) {
  return <div className="flex min-h-32 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950/30 dark:text-slate-400">{message}</div>;
}
