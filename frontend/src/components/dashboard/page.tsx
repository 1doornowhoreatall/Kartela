'use client';

import { useTranslation } from 'react-i18next';
import { useSessionStore } from '@/store/use-session-store';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import apiClient from '@/lib/api-client';
import {
  Users,
  CalendarCheck,
  Receipt,
  FlaskConical,
  ArrowRight,
  TrendingUp,
  Activity,
  FileText,
  AlertCircle,
  CheckCircle2,
  Calendar,
  UserPlus,
  Stethoscope,
  Pill,
  CreditCard,
  Video,
  RefreshCw,
  Clock3,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { PageLoader } from '@/components/ui/page-loader';
import { NotificationPanel } from '@/components/dashboard/notification-panel';
import StatsChart from './StatsChart';
import TrendChart from './TrendChart';

const STATUS_STYLES: Record<string, string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  IN_CONSULTATION: 'bg-amber-50 text-amber-700 border-amber-200',
  CHECKED_IN: 'bg-teal-50 text-teal-700 border-teal-200',
  BOOKED: 'bg-sky-50 text-sky-700 border-sky-200',
};

interface DashboardActivity {
  id: string;
  action: string;
  target_table?: string | null;
  created_at: string;
  user_name?: string | null;
}

function timeAgo(dateString: string, locale: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return locale === 'sq' ? 'tani' : 'just now';
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return locale === 'sq' ? `${minutes}m më parë` : `${minutes}m ago`;
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return locale === 'sq' ? `${hours}h më parë` : `${hours}h ago`;
  }
  const days = Math.floor(seconds / 86400);
  return locale === 'sq' ? `${days}d më parë` : `${days}d ago`;
}

function activityIcon(action: string, targetTable?: string | null) {
  const key = `${action} ${targetTable || ''}`.toLowerCase();
  if (key.includes('prescription')) return Pill;
  if (key.includes('appointment')) return CalendarCheck;
  if (key.includes('lab')) return FlaskConical;
  if (key.includes('invoice') || key.includes('payment')) return CreditCard;
  if (key.includes('patient')) return UserPlus;
  return FileText;
}

function activityColor(action: string, targetTable?: string | null) {
  const key = `${action} ${targetTable || ''}`.toLowerCase();
  if (key.includes('prescription')) return 'bg-violet-100 text-violet-600';
  if (key.includes('appointment')) return 'bg-emerald-100 text-emerald-600';
  if (key.includes('lab')) return 'bg-violet-100 text-violet-600';
  if (key.includes('invoice') || key.includes('payment')) return 'bg-amber-100 text-amber-600';
  if (key.includes('patient')) return 'bg-sky-100 text-sky-600';
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400';
}


const ROLE_TONES: Record<string, { accent: string; ring: string; badge: string }> = {
  CLINIC_OWNER: {
    accent: 'from-sky-600 via-cyan-600 to-emerald-500',
    ring: 'shadow-sky-500/20',
    badge: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200',
  },
  SUPER_ADMIN: {
    accent: 'from-slate-900 via-slate-800 to-sky-700',
    ring: 'shadow-slate-900/20',
    badge: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-200',
  },
  DOCTOR: {
    accent: 'from-emerald-600 via-teal-600 to-sky-500',
    ring: 'shadow-emerald-500/20',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200',
  },
  NURSE: {
    accent: 'from-rose-500 via-pink-500 to-sky-500',
    ring: 'shadow-rose-500/20',
    badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200',
  },
  RECEPTIONIST: {
    accent: 'from-amber-500 via-orange-500 to-sky-500',
    ring: 'shadow-amber-500/20',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
  },
  LABORATORY_STAFF: {
    accent: 'from-violet-600 via-purple-600 to-sky-500',
    ring: 'shadow-violet-500/20',
    badge: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200',
  },
  ACCOUNTANT: {
    accent: 'from-amber-600 via-yellow-600 to-emerald-500',
    ring: 'shadow-amber-500/20',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
  },
  PATIENT: {
    accent: 'from-sky-500 via-indigo-500 to-violet-500',
    ring: 'shadow-indigo-500/20',
    badge: 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200',
  },
};

function formatRole(role: string) {
  return role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function DashboardPage() {
  const { t, i18n } = useTranslation();
  const { user, hydrate } = useSessionStore();
  const router = useRouter();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState('');
  const [trendData, setTrendData] = useState<any>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const loadDashboardData = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    try {
      if (mode === 'initial') {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError('');
      const res = await apiClient.get('/reports/dashboard');
      const data = res.data?.data ?? res.data;
      setDashboardData(data);
      setLastUpdated(new Date());

      // Fetch trend data for charts (non-blocking)
      try {
        const trendRes = await apiClient.get('/reports/analytics/trends', { params: { days: 30 } });
        setTrendData(trendRes.data?.data ?? trendRes.data);
      } catch {
        // Trend data is optional — dashboard still works without it
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('dashboard.load_error', 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');
  const honorific = user?.role === 'DOCTOR' ? 'Dr. ' : '';
  const initials = `${user?.first_name?.[0] ?? ''}${user?.last_name?.[0] ?? ''}`;

  const today = new Date().toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (loading) {
    return <PageLoader label={t('common.loading_statistics', 'Loading dashboard statistics...')} />;
  }

  const role = dashboardData?.role || user?.role || 'CLINIC_OWNER';

  // Dynamic quick actions configuration
  const getQuickActions = (roleStr: string) => {
    switch (roleStr) {
      case 'CLINIC_OWNER':
      case 'SUPER_ADMIN':
        return [
          { icon: UserPlus, label: t('dashboard.quick_new_patient', 'New Patient'), href: '/dashboard/patients/new', color: 'bg-emerald-500' },
          { icon: Calendar, label: t('dashboard.quick_new_appointment', 'New Appointment'), href: '/dashboard/appointments/new', color: 'bg-sky-500' },
          { icon: Pill, label: t('dashboard.quick_prescribe', 'Prescribe'), href: '/dashboard/prescriptions/new', color: 'bg-violet-500' },
          { icon: CreditCard, label: t('dashboard.quick_new_invoice', 'New Invoice'), href: '/dashboard/billing', color: 'bg-amber-500' },
        ];
      case 'DOCTOR':
        return [
          { icon: UserPlus, label: t('dashboard.quick_new_patient', 'New Patient'), href: '/dashboard/patients/new', color: 'bg-emerald-500' },
          { icon: FileText, label: t('dashboard.quick_new_soap', 'New SOAP Note'), href: '/dashboard/patients', color: 'bg-indigo-500' },
          { icon: Pill, label: t('dashboard.quick_prescribe', 'New Prescription'), href: '/dashboard/prescriptions/new', color: 'bg-violet-500' },
          { icon: Video, label: t('dashboard.quick_telemedicine', 'Telemedicine'), href: '/dashboard/telemedicine', color: 'bg-sky-500' },
        ];
      case 'NURSE':
        return [
          { icon: Activity, label: t('dashboard.quick_record_vitals', 'Record Vitals'), href: '/dashboard/patients', color: 'bg-rose-500' },
          { icon: CheckCircle2, label: t('dashboard.quick_checkin_patient', 'Check-in Patient'), href: '/dashboard/calendar', color: 'bg-teal-500' },
          { icon: Calendar, label: t('dashboard.quick_appointments', 'View Schedule'), href: '/dashboard/calendar', color: 'bg-sky-500' },
        ];
      case 'RECEPTIONIST':
        return [
          { icon: Calendar, label: t('dashboard.quick_new_appointment', 'New Appointment'), href: '/dashboard/appointments/new', color: 'bg-sky-500' },
          { icon: UserPlus, label: t('dashboard.quick_register_patient', 'Register Patient'), href: '/dashboard/patients/new', color: 'bg-emerald-500' },
          { icon: CreditCard, label: t('dashboard.quick_billing', 'Billing & Payments'), href: '/dashboard/billing', color: 'bg-amber-500' },
        ];
      case 'LABORATORY_STAFF':
        return [
          { icon: FlaskConical, label: t('dashboard.quick_pending_labs', 'Pending Labs'), href: '/dashboard/labs', color: 'bg-violet-500' },
          { icon: FileText, label: t('dashboard.quick_update_results', 'Update Lab Results'), href: '/dashboard/labs', color: 'bg-emerald-500' },
        ];
      case 'ACCOUNTANT':
        return [
          { icon: CreditCard, label: t('dashboard.quick_create_invoice', 'Create Invoice'), href: '/dashboard/billing', color: 'bg-amber-500' },
          { icon: FileText, label: t('dashboard.quick_generate_report', 'Generate Report'), href: '/dashboard/reports', color: 'bg-sky-500' },
        ];
      case 'PATIENT':
        return [
          { icon: Calendar, label: t('dashboard.quick_book_appointment', 'Book Appointment'), href: '/dashboard/calendar', color: 'bg-sky-500' },
          { icon: Pill, label: t('dashboard.quick_my_prescriptions', 'My Prescriptions'), href: '/dashboard/prescriptions', color: 'bg-violet-500' },
          { icon: FlaskConical, label: t('dashboard.quick_my_labs', 'My Lab Results'), href: '/dashboard/labs', color: 'bg-emerald-500' },
        ];
      default:
        return [];
    }
  };

  // Dynamic stats calculation
  const getStats = (roleStr: string, data: any) => {
    switch (roleStr) {
      case 'CLINIC_OWNER':
      case 'SUPER_ADMIN':
        return [
          {
            label: t('dashboard.patients_active', 'Active Patients'),
            value: data?.active_patients ?? 0,
            displayValue: (data?.active_patients ?? 0).toLocaleString(),
            detail: t('dashboard.active_in_clinic', 'Total active records'),
            icon: Users,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.appointments_today', 'Appointments Today'),
            value: data?.appointments_today ?? 0,
            displayValue: (data?.appointments_today ?? 0).toString(),
            detail: t('dashboard.completed_count', 'Completed: {{count}}', { count: data?.completed_appointments_today ?? 0 }),
            icon: CalendarCheck,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
          {
            label: t('dashboard.open_invoices', 'Open Invoices'),
            value: data?.open_invoices_amount ?? 0,
            displayValue: `Lek ${(data?.open_invoices_amount ?? 0).toLocaleString()}`,
            detail: t('dashboard.needs_followup', 'Pending collections'),
            icon: Receipt,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
            color: '#f59e0b',
          },
          {
            label: t('dashboard.pending_labs', 'Pending Labs'),
            value: data?.pending_labs ?? 0,
            displayValue: (data?.pending_labs ?? 0).toString(),
            detail: t('dashboard.pending', 'Awaiting test results'),
            icon: FlaskConical,
            tone: 'bg-violet-50 text-violet-700 border-violet-200',
            color: '#8b5cf6',
          },
        ];
      case 'DOCTOR':
        return [
          {
            label: t('dashboard.my_appointments_today', 'My Appointments Today'),
            value: data?.appointments_today ?? 0,
            displayValue: (data?.appointments_today ?? 0).toString(),
            detail: t('dashboard.completed_count', 'Completed: {{count}}', { count: data?.completed_appointments_today ?? 0 }),
            icon: CalendarCheck,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.my_patients', 'My Patients'),
            value: data?.my_patients ?? 0,
            displayValue: (data?.my_patients ?? 0).toLocaleString(),
            detail: t('dashboard.patients_treated', 'Unique patients treated'),
            icon: Users,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
          {
            label: t('dashboard.pending_soap', 'Pending SOAP Notes'),
            value: data?.pending_soap_notes ?? 0,
            displayValue: (data?.pending_soap_notes ?? 0).toString(),
            detail: t('dashboard.notes_needed', 'Needs documentation'),
            icon: FileText,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
            color: '#f59e0b',
          },
          {
            label: t('dashboard.prescriptions_created', 'Prescriptions Created'),
            value: data?.prescriptions_created ?? 0,
            displayValue: (data?.prescriptions_created ?? 0).toString(),
            detail: t('dashboard.total_prescribed', 'Total prescriptions issued'),
            icon: Pill,
            tone: 'bg-violet-50 text-violet-700 border-violet-200',
            color: '#8b5cf6',
          },
        ];
      case 'NURSE':
        return [
          {
            label: t('dashboard.appointments_today', 'Appointments Today'),
            value: data?.appointments_today ?? 0,
            displayValue: (data?.appointments_today ?? 0).toString(),
            detail: t('dashboard.completed_count', 'Completed: {{count}}', { count: data?.completed_appointments_today ?? 0 }),
            icon: CalendarCheck,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.vitals_pending', 'Vitals Pending'),
            value: data?.vitals_pending ?? 0,
            displayValue: (data?.vitals_pending ?? 0).toString(),
            detail: t('dashboard.vitals_needed', 'Checked-in without vitals'),
            icon: Activity,
            tone: 'bg-rose-50 text-rose-700 border-rose-200',
            color: '#f43f5e',
          },
          {
            label: t('dashboard.active_queue', 'Queue Length'),
            value: data?.patient_queue?.length ?? 0,
            displayValue: (data?.patient_queue?.length ?? 0).toString(),
            detail: t('dashboard.patients_waiting', 'Waiting for triage/consult'),
            icon: Users,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
        ];
      case 'RECEPTIONIST':
        return [
          {
            label: t('dashboard.appointments_today', 'Appointments Today'),
            value: data?.appointments_today ?? 0,
            displayValue: (data?.appointments_today ?? 0).toString(),
            detail: t('dashboard.completed_count', 'Completed: {{count}}', { count: data?.completed_appointments_today ?? 0 }),
            icon: CalendarCheck,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.checkins_today', 'Checked-in Today'),
            value: data?.check_ins ?? 0,
            displayValue: (data?.check_ins ?? 0).toString(),
            detail: t('dashboard.awaiting_care', 'Awaiting doctor'),
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
          {
            label: t('dashboard.upcoming_schedule', 'Upcoming Schedule'),
            value: data?.upcoming_appointments_count ?? 0,
            displayValue: (data?.upcoming_appointments_count ?? 0).toString(),
            detail: t('dashboard.future_bookings', 'Future appointments booked'),
            icon: Calendar,
            tone: 'bg-violet-50 text-violet-700 border-violet-200',
            color: '#8b5cf6',
          },
        ];
      case 'LABORATORY_STAFF':
        return [
          {
            label: t('dashboard.pending_lab_orders', 'Pending Lab Orders'),
            value: data?.pending_labs ?? 0,
            displayValue: (data?.pending_labs ?? 0).toString(),
            detail: t('dashboard.ordered_and_collected', 'Ordered or Sample collected'),
            icon: FlaskConical,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.processing_labs', 'Processing Labs'),
            value: data?.processing_labs ?? 0,
            displayValue: (data?.processing_labs ?? 0).toString(),
            detail: t('dashboard.running_tests', 'Currently analyzing'),
            icon: Activity,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
            color: '#f59e0b',
          },
          {
            label: t('dashboard.completed_today', 'Completed Today'),
            value: data?.completed_today ?? 0,
            displayValue: (data?.completed_today ?? 0).toString(),
            detail: t('dashboard.results_released', 'Released to clinic/patient'),
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
        ];
      case 'ACCOUNTANT':
        return [
          {
            label: t('dashboard.outstanding_balance', 'Outstanding Balance'),
            value: data?.open_invoices_amount ?? 0,
            displayValue: `Lek ${(data?.open_invoices_amount ?? 0).toLocaleString()}`,
            detail: t('dashboard.needs_collection', 'Invoiced amount pending'),
            icon: Receipt,
            tone: 'bg-amber-50 text-amber-700 border-amber-200',
            color: '#f59e0b',
          },
          {
            label: t('dashboard.paid_today', 'Payments Received Today'),
            value: data?.paid_today_amount ?? 0,
            displayValue: `Lek ${(data?.paid_today_amount ?? 0).toLocaleString()}`,
            detail: t('dashboard.cashflow_today', 'Total receipts today'),
            icon: CreditCard,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
          {
            label: t('dashboard.monthly_revenue', 'Monthly Revenue'),
            value: data?.monthly_revenue ?? 0,
            displayValue: `Lek ${(data?.monthly_revenue ?? 0).toLocaleString()}`,
            detail: t('dashboard.revenue_this_month', 'Month-to-date total'),
            icon: TrendingUp,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.overdue_invoices', 'Overdue Invoices'),
            value: data?.overdue_invoices_count ?? 0,
            displayValue: (data?.overdue_invoices_count ?? 0).toString(),
            detail: t('dashboard.past_due_date', 'Invoices past due date'),
            icon: AlertCircle,
            tone: 'bg-rose-50 text-rose-700 border-rose-200',
            color: '#f43f5e',
          },
        ];
      case 'PATIENT':
        return [
          {
            label: t('dashboard.upcoming_appointments', 'Upcoming Appointments'),
            value: data?.upcoming_appointments_count ?? 0,
            displayValue: (data?.upcoming_appointments_count ?? 0).toString(),
            detail: t('dashboard.scheduled_visits', 'My upcoming clinic visits'),
            icon: CalendarCheck,
            tone: 'bg-sky-50 text-sky-700 border-sky-200',
            color: '#0284c7',
          },
          {
            label: t('dashboard.my_active_prescriptions', 'Active Prescriptions'),
            value: data?.active_prescriptions_count ?? 0,
            displayValue: (data?.active_prescriptions_count ?? 0).toString(),
            detail: t('dashboard.medication_plans', 'Current medications'),
            icon: Pill,
            tone: 'bg-violet-50 text-violet-700 border-violet-200',
            color: '#8b5cf6',
          },
          {
            label: t('dashboard.completed_labs', 'My Lab Results'),
            value: data?.completed_labs_count ?? 0,
            displayValue: (data?.completed_labs_count ?? 0).toString(),
            detail: t('dashboard.my_tests', 'Completed laboratory reports'),
            icon: FlaskConical,
            tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            color: '#10b981',
          },
        ];
      default:
        return [];
    }
  };

  const quickActions = getQuickActions(role);
  const stats = getStats(role, dashboardData);
  const roleTone = ROLE_TONES[role] ?? ROLE_TONES.CLINIC_OWNER;
  const roleTitle = formatRole(role);
  const recentActivity = dashboardData?.recent_activity ?? [];
  const priorityItems = dashboardData?.priority_items ?? [];
  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString(lang === 'sq' ? 'sq-AL' : 'en-US', { hour: '2-digit', minute: '2-digit' })
    : t('common.never', 'Never');
  const criticalCount = priorityItems.length || Number(dashboardData?.pending_labs ?? 0) + Number(dashboardData?.vitals_pending ?? 0) + Number(dashboardData?.overdue_invoices_count ?? 0);

  const workspaceHealth = [
    {
      label: t('dashboard.workspace_status', 'Workspace status'),
      value: error ? t('dashboard.needs_attention', 'Needs attention') : t('dashboard.operational', 'Operational'),
      detail: error || t('dashboard.workspace_status_desc', 'API, session and dashboard data are responding.'),
      icon: Wifi,
      tone: error ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    {
      label: t('dashboard.data_freshness', 'Data freshness'),
      value: updatedLabel,
      detail: t('dashboard.data_freshness_desc', 'Last successful dashboard sync.'),
      icon: Clock3,
      tone: 'border-sky-200 bg-sky-50 text-sky-700',
    },
    {
      label: t('dashboard.action_queue', 'Action queue'),
      value: criticalCount.toString(),
      detail: t('dashboard.action_queue_desc', 'Pending labs, vitals or overdue invoices.'),
      icon: AlertCircle,
      tone: criticalCount > 0 ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-700',
    },
    {
      label: t('dashboard.privacy_guard', 'Privacy guard'),
      value: t('dashboard.enabled', 'Enabled'),
      detail: t('dashboard.privacy_guard_desc', 'Role-based navigation and tenant isolation are active.'),
      icon: ShieldCheck,
      tone: 'border-violet-200 bg-violet-50 text-violet-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive header */}
      <section className={`relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br ${roleTone.accent} p-6 text-white shadow-xl ${roleTone.ring}`}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.28),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(15,23,42,0.22),transparent_32%)]" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-2xl font-bold shadow-lg backdrop-blur">
              {initials || 'U'}
            </div>
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-white/90 backdrop-blur">
                  {t('dashboard.role_view', '{{role}} Dashboard', { role: roleTitle })}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white/80">
                  {t('dashboard.secure_workspace', 'Secure clinical workspace')}
                </span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {t('dashboard.welcome', 'Welcome')}, {honorific}{displayName || t('dashboard.team_member', 'Team member')}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/80">
                {t('dashboard.professional_subtitle', 'Your role-based command center for patient care, operations, finance, and follow-up work.')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_auto_auto]">
            <button
              onClick={() => loadDashboardData('refresh')}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-lg shadow-slate-900/10 transition hover:-translate-y-0.5 hover:bg-white/95 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? t('common.refreshing', 'Refreshing...') : t('common.refresh', 'Refresh')}
            </button>
            <div className="rounded-2xl border border-white/20 bg-white/15 px-4 py-3 backdrop-blur">
              <p className="text-xs font-medium text-white/70">{t('common.today', 'Today')}</p>
              <p className="mt-1 text-sm font-bold capitalize text-white">{today}</p>
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/15 p-2 backdrop-blur">
              <NotificationPanel />
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData('refresh')}
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {workspaceHealth.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="group rounded-2xl border border-slate-200/70 bg-white/90 p-4 shadow-sm shadow-slate-200/70 backdrop-blur transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-black/20">
              <div className="flex items-start gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${item.tone} shadow-sm`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{item.label}</p>
                  <p className="mt-1 text-lg font-black text-slate-950 dark:text-white">{item.value}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.detail}</p>
                </div>
              </div>
            </div>
          );
        })}
      </section>


      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[1.5rem] border border-slate-200/70 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                {t('dashboard.today_focus', 'Today\'s focus')}
              </p>
              <h2 className="mt-2 text-xl font-black text-slate-950 dark:text-white">
                {role === 'PATIENT'
                  ? t('dashboard.focus_patient', 'Stay informed and prepared')
                  : role === 'ACCOUNTANT'
                    ? t('dashboard.focus_accountant', 'Protect cash flow')
                    : role === 'LABORATORY_STAFF'
                      ? t('dashboard.focus_lab', 'Keep diagnostics moving')
                      : t('dashboard.focus_clinical', 'Keep care on schedule')}
              </h2>
            </div>
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${roleTone.badge}`}>
              <Activity className="h-6 w-6" />
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
            {t('dashboard.today_focus_desc', 'Prioritize the work queue, review exceptions, and use quick actions to complete the next task without leaving the dashboard.')}
          </p>
        </div>

        <div className="rounded-[1.5rem] border border-slate-200/70 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            {t('dashboard.operational_snapshot', 'Operational snapshot')}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dashboard.open_work', 'Open work')}</p>
              <p className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{criticalCount}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('dashboard.quick_actions', 'Quick Actions')}</p>
              <p className="mt-1 text-2xl font-black text-slate-950 dark:text-white">{quickActions.length}</p>
            </div>
          </div>
        </div>

        <div className="rounded-[1.5rem] border border-slate-200/70 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            {t('dashboard.compliance_posture', 'Compliance posture')}
          </p>
          <div className="mt-4 space-y-3">
            {[
              t('dashboard.compliance_rbac', 'Role-based access active'),
              t('dashboard.compliance_tenant', 'Tenant-scoped workspace'),
              t('dashboard.compliance_audit', 'Audit trail visible'),
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick Actions Panel */}
      {quickActions.length > 0 && (
        <section className="rounded-[1.5rem] border border-slate-200/70 bg-white/95 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">{t('dashboard.quick_actions', 'Quick Actions')}</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.quick_actions_desc', 'High-frequency tasks for your current role.')}</p>
            </div>
            <span className={`hidden rounded-full border px-3 py-1 text-xs font-bold sm:inline-flex ${roleTone.badge}`}>{roleTitle}</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.href}
                  onClick={() => router.push(action.href)}
                  className="group flex min-h-[76px] items-center gap-4 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-lg dark:border-slate-800 dark:from-slate-900 dark:to-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${action.color} shadow-lg shadow-slate-900/10`}>
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200 group-hover:text-sky-700 dark:group-hover:text-sky-300">{action.label}</span>
                  <ArrowRight className="ml-auto h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-500" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Stats row */}
      {stats.length > 0 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="relative overflow-hidden rounded-[1.5rem] border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900">
                <div className="absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full opacity-10" style={{ backgroundColor: stat.color }} />
                <div className="relative mb-4 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{stat.label}</p>
                    <p className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{stat.displayValue}</p>
                  </div>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl border ${stat.tone} shadow-sm`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <p className="relative text-xs font-medium leading-5 text-slate-500 dark:text-slate-400">{stat.detail}</p>
              </div>
            );
          })}
        </section>
      )}

      {/* Dynamic Main Body Content based on role */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Side dynamic widget */}
        <section className="overflow-hidden rounded-[1.5rem] border border-slate-200/70 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {/* Doctor / Nurse / Receptionist / Owner: Today's appointments */}
          {(role === 'CLINIC_OWNER' || role === 'SUPER_ADMIN' || role === 'DOCTOR' || role === 'RECEPTIONIST') && (
            <>
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">
                    {t('dashboard.appointments_list', "Today's Appointments")}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('dashboard.clinic_queue_subtitle', 'Patients scheduled for today')}
                  </p>
                </div>
                <button
                  onClick={() => router.push('/dashboard/calendar')}
                  className="inline-flex min-h-10 items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-3 text-xs font-bold text-sky-700 transition hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
                >
                  {t('dashboard.view_all', 'View Calendar')} <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              <div className="overflow-x-auto">
                {dashboardData?.today_appointments?.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.time', 'Time')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.patient', 'Patient')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.reason', 'Reason')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.status_lbl', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dashboardData.today_appointments.slice(0, 8).map((appt: any, i: number) => {
                        const patientId = appt.patient?.id || appt.patient_id;
                        const time = appt.scheduled_at
                          ? new Date(appt.scheduled_at).toLocaleTimeString(lang === 'sq' ? 'sq-AL' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';

                        return (
                          <tr
                            key={`${patientId}-${appt.scheduled_at}-${i}`}
                            className="cursor-pointer transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
                            onClick={() => patientId && router.push(`/dashboard/patients/${patientId}`)}
                          >
                            <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">{time}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-sky-100 flex items-center justify-center">
                                  <span className="text-xs font-semibold text-sky-600">
                                    {appt.patient?.full_name?.split(' ').map((n: string) => n[0]).join('') || '?'}
                                  </span>
                                </div>
                                <span className="font-medium text-slate-900 dark:text-white">{appt.patient?.full_name}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-slate-600 dark:text-slate-400">{appt.reason || t('dashboard.default_reason', 'Routine Checkup')}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[appt.status] || STATUS_STYLES.BOOKED}`}>
                                {String(t(`status.${appt.status}`, { defaultValue: appt.status }))}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-400">
                      <CalendarCheck className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{t('dashboard.no_appointments', 'No appointments scheduled')}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.no_appointments_desc', 'There are no appointments today.')}</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Nurse: Active Patient Queue */}
          {role === 'NURSE' && (
            <>
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">
                    {t('dashboard.patient_queue', 'Triage & Patient Queue')}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('dashboard.nurse_queue_subtitle', 'Checked-in patients waiting for care')}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                {dashboardData?.patient_queue?.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.time', 'Time')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.patient', 'Patient')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.doctor', 'Assigned Doctor')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.status_lbl', 'Status')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.action', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dashboardData.patient_queue.map((appt: any, i: number) => {
                        const patientId = appt.patient?.id || appt.patient_id;
                        const time = appt.scheduled_at
                          ? new Date(appt.scheduled_at).toLocaleTimeString(lang === 'sq' ? 'sq-AL' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';

                        return (
                          <tr key={`${patientId}-${appt.scheduled_at}-${i}`} className="transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70">
                            <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">{time}</td>
                            <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">{appt.patient?.full_name}</td>
                            <td className="px-6 py-4 text-slate-600 dark:text-slate-400">Dr. {appt.doctor?.first_name} {appt.doctor?.last_name}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[appt.status] || STATUS_STYLES.BOOKED}`}>
                                {appt.status}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => router.push(`/dashboard/patients/${patientId}`)}
                                className="inline-flex min-h-9 items-center rounded-full bg-sky-50 px-3 text-xs font-bold text-sky-700 hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-200"
                              >
                                {t('dashboard.triage', 'Record Vitals')}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-400 mb-3" />
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{t('dashboard.queue_empty', 'Queue is empty')}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.queue_empty_desc', 'All checked-in patients have been seen.')}</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Laboratory Staff: Lab Orders Queue */}
          {role === 'LABORATORY_STAFF' && (
            <>
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">
                    {t('dashboard.lab_orders_queue', 'Pending Lab Orders')}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('dashboard.lab_queue_subtitle', 'Samples waiting to be processed')}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                {dashboardData?.lab_queue?.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.date', 'Ordered Date')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.patient', 'Patient')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.ordered_by', 'Doctor')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.status_lbl', 'Status')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.action', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dashboardData.lab_queue.map((order: any) => (
                        <tr key={order.id} className="transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70">
                          <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">{new Date(order.created_at).toLocaleDateString()}</td>
                          <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">{order.patient?.full_name}</td>
                          <td className="px-6 py-4 text-slate-600 dark:text-slate-400">Dr. {order.ordered_by?.first_name} {order.ordered_by?.last_name}</td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <button
                              onClick={() => router.push(`/dashboard/labs`)}
                              className="inline-flex min-h-9 items-center rounded-full bg-sky-50 px-3 text-xs font-bold text-sky-700 hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-200"
                            >
                              {t('dashboard.update_results', 'Upload Results')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-400 mb-3" />
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{t('dashboard.no_labs', 'No lab orders')}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.no_labs_desc', 'There are no pending lab tests.')}</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Accountant: Invoices Widget */}
          {role === 'ACCOUNTANT' && (
            <>
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">
                    {t('dashboard.recent_invoices', 'Recent Invoices')}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t('dashboard.accountant_invoices_subtitle', 'Latest financial statements generated')}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                {dashboardData?.recent_invoices?.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.date', 'Issued Date')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.patient', 'Patient')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.amount', 'Amount')}</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">{t('dashboard.status_lbl', 'Status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dashboardData.recent_invoices.map((inv: any) => (
                        <tr
                          key={inv.id}
                          className="cursor-pointer transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
                          onClick={() => router.push(`/dashboard/billing`)}
                        >
                          <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">{new Date(inv.created_at).toLocaleDateString()}</td>
                          <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">{inv.patient?.full_name}</td>
                          <td className="px-6 py-4 font-mono font-semibold">Lek {Number(inv.grand_total).toLocaleString()}</td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
                              inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <Receipt className="h-10 w-10 text-slate-300 mb-3" />
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{t('dashboard.no_invoices', 'No invoices created')}</p>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Patient Portal View */}
          {role === 'PATIENT' && (
            <div className="p-6 space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-sky-500" />
                  {t('dashboard.my_upcoming_appointments', 'My Upcoming Appointments')}
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl bg-slate-50 dark:bg-slate-900 overflow-hidden">
                  {dashboardData?.my_upcoming_appointments?.length > 0 ? (
                    dashboardData.my_upcoming_appointments.map((appt: any) => (
                      <div key={appt.id} className="p-4 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">Dr. {appt.doctor?.first_name} {appt.doctor?.last_name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{appt.reason || 'General Consult'}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-xs text-slate-700 dark:text-slate-300">{new Date(appt.scheduled_at).toLocaleString()}</p>
                          <span className="inline-block text-[10px] uppercase font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full mt-1 border border-sky-100">
                            {appt.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">{t('dashboard.no_upcoming_appts', 'No upcoming appointments scheduled')}</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <Pill className="h-5 w-5 text-violet-500" />
                  {t('dashboard.my_prescriptions', 'My Prescriptions')}
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl bg-slate-50 dark:bg-slate-900 overflow-hidden">
                  {dashboardData?.my_prescriptions?.length > 0 ? (
                    dashboardData.my_prescriptions.map((prsc: any) => (
                      <div key={prsc.id} className="p-4 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">Prescription #{prsc.id.substring(0, 8)}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">By Dr. {prsc.doctor?.first_name} {prsc.doctor?.last_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500 dark:text-slate-400">{new Date(prsc.created_at).toLocaleDateString()}</p>
                          <button
                            onClick={() => router.push(`/dashboard/prescriptions`)}
                            className="mt-1 inline-flex min-h-9 items-center rounded-full bg-violet-50 px-3 text-xs font-bold text-violet-700 hover:bg-violet-100 dark:bg-violet-500/10 dark:text-violet-200"
                          >
                            {t('dashboard.view_prescription', 'View Prescription')} &rarr;
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">{t('dashboard.no_prescriptions', 'No active prescription records')}</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                  <FlaskConical className="h-5 w-5 text-emerald-500" />
                  {t('dashboard.my_lab_results', 'My Lab Results')}
                </h3>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl bg-slate-50 dark:bg-slate-900 overflow-hidden">
                  {dashboardData?.my_lab_results?.length > 0 ? (
                    dashboardData.my_lab_results.map((lab: any) => (
                      <div key={lab.id} className="p-4 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">Laboratory Order</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Ordered by Dr. {lab.ordered_by?.first_name} {lab.ordered_by?.last_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500 dark:text-slate-400">{new Date(lab.created_at).toLocaleDateString()}</p>
                          <span className="inline-block text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full mt-1 border border-emerald-100">
                            {lab.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="p-4 text-xs text-slate-500 dark:text-slate-400 text-center">{t('dashboard.no_labs_results', 'No lab test history available')}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Side Priority and Activity panel */}
        {role !== 'PATIENT' ? (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-[1.5rem] border border-slate-200/70 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <div>
                  <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">{t('dashboard.priority_queue', 'Priority Queue')}</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.priority_queue_desc', 'Important items that need attention.')}</p>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs font-black ${priorityItems.length ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200' : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'}`}>
                  {priorityItems.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {priorityItems.length > 0 ? (
                  priorityItems.map((item: any) => {
                    const severityClass = item.severity === 'critical'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                      : item.severity === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                        : 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200';
                    return (
                      <button
                        key={`${item.type}-${item.id}`}
                        onClick={() => router.push(item.href || '/dashboard')}
                        className="group flex w-full items-start gap-3 px-6 py-4 text-left transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70"
                      >
                        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border ${severityClass}`}>
                          <AlertCircle className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-950 dark:text-white">{item.title}</p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{item.detail}</p>
                        </div>
                        <ArrowRight className="mt-2 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-500" />
                      </button>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                    <CheckCircle2 className="mb-3 h-9 w-9 text-emerald-400" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{t('dashboard.priority_empty', 'No urgent items')}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('dashboard.priority_empty_desc', 'Your current queue is clear.')}</p>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-[1.5rem] border border-slate-200/70 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200/70 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/40">
                <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">{t('dashboard.recent_activity', 'Recent Activity')}</h2>
                <button
                  onClick={() => router.push('/dashboard/audit')}
                  className="inline-flex min-h-9 items-center rounded-full border border-sky-200 bg-sky-50 px-3 text-xs font-bold text-sky-700 hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
                >
                  {t('dashboard.view_all', 'View All')}
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentActivity.length > 0 ? (
                  recentActivity.map((activity: any) => {
                    const Icon = activityIcon(activity.action, activity.target_table);
                    return (
                      <div key={activity.id} className="flex items-center gap-3 px-6 py-3 transition-colors hover:bg-sky-50/70 dark:hover:bg-slate-800/70">
                        <div className={`h-8 w-8 rounded-lg ${activityColor(activity.action, activity.target_table)} flex items-center justify-center flex-shrink-0`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {activity.user_name ? `${activity.user_name} · ` : ''}
                            {activity.action.replace(/_/g, ' ')}
                            {activity.target_table ? ` (${activity.target_table})` : ''}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{timeAgo(activity.created_at, lang)}</p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                    <Activity className="h-8 w-8 text-slate-300 mb-3" />
                    <p className="text-sm text-slate-500 dark:text-slate-400">{t('dashboard.no_activity', 'No recent logs.')}</p>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          <section className="flex flex-col items-center justify-center rounded-[1.5rem] border border-slate-200/70 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <Stethoscope className="h-12 w-12 text-sky-500/80 mb-3 animate-pulse" />
            <h3 className="font-bold text-slate-800 text-lg">{t('dashboard.patient_help_title', 'Your Health Record')}</h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-2 max-w-xs">
              {t('dashboard.patient_help_desc', 'Use this portal to review your appointments, prescriptions, and lab tests. For emergencies, please call emergency services directly.')}
            </p>
          </section>
        )}
      </div>

      {/* Analytics Chart section */}
      {role !== 'PATIENT' && stats.length > 0 && (
        <section className="rounded-[1.5rem] border border-slate-200/70 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-black uppercase tracking-[0.14em] text-slate-900 dark:text-white">{t('dashboard.analytics_overview', 'Performance Analytics')}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('dashboard.analytics_subtitle', 'Visual breakdown of metrics and activities')}</p>
            </div>
          </div>
          <div className="min-h-[420px]">
            <StatsChart stats={stats} />
          </div>
        </section>
      )}

      {/* Trend Charts section */}
      {role !== 'PATIENT' && trendData && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {trendData.appointments && trendData.appointments.length > 0 && (
            <TrendChart
              title={t('dashboard.appointments_trend', 'Appointments Trend')}
              subtitle={t('dashboard.last_30_days', 'Last 30 days')}
              data={trendData.appointments}
              color="#0ea5e9"
            />
          )}
          {trendData.revenue && trendData.revenue.length > 0 && (
            <TrendChart
              title={t('dashboard.revenue_trend', 'Revenue Trend')}
              subtitle={t('dashboard.last_30_days', 'Last 30 days')}
              data={trendData.revenue}
              color="#10b981"
              formatValue={(v) => `Lek ${v.toLocaleString()}`}
            />
          )}
          {trendData.new_patients && trendData.new_patients.length > 0 && (
            <TrendChart
              title={t('dashboard.new_patients_trend', 'New Patients')}
              subtitle={t('dashboard.last_30_days', 'Last 30 days')}
              data={trendData.new_patients}
              color="#8b5cf6"
            />
          )}
        </div>
      )}
    </div>
  );
}
