'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Building2, 
  Users, 
  HeartPulse, 
  CreditCard, 
  TrendingUp,
  Activity,
  BarChart3,
  Server,
  Database,
  Zap,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';

interface Stats {
  tenants: number;
  users: number;
  patients: number;
  activeSubscriptions: number;
  planDistribution: { plan_name: string; count: number }[];
  recentActivity: { action: string; tenant_name: string | null; user_name: string | null; created_at: string }[];
  systemHealth: {
    overall: string;
    items: { name: string; icon: string; status: string }[];
  };
}

export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApiClient
      .get('/admin/dashboard')
      .then((res) => setStats(res.data))
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  const mainStats = [
    { label: t('admin.dashboard.total_clinics'), value: stats?.tenants ?? 0, icon: Building2, color: 'bg-sky-500' },
    { label: t('admin.dashboard.total_users'), value: stats?.users ?? 0, icon: Users, color: 'bg-emerald-500' },
    { label: t('admin.dashboard.total_patients'), value: stats?.patients ?? 0, icon: HeartPulse, color: 'bg-violet-500' },
    { label: t('admin.dashboard.active_subscriptions'), value: stats?.activeSubscriptions ?? 0, icon: CreditCard, color: 'bg-amber-500' },
  ];

  const planColors = ['bg-sky-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500', 'bg-rose-500'];
  const totalPlans = stats?.planDistribution?.reduce((a, b) => a + b.count, 0) || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('admin.dashboard.platform_overview')}</h1>
          <p className="text-sm text-slate-400 mt-1">{t('admin.dashboard.monitor_platform')}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">
            {stats?.systemHealth?.overall === 'operational'
              ? t('admin.dashboard.all_systems_operational')
              : stats?.systemHealth?.overall
                ? t('admin.dashboard.some_systems_degraded')
                : t('admin.dashboard.status_unavailable')}
          </span>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {mainStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-slate-700 transition-all"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className={`h-10 w-10 rounded-lg ${stat.color}/10 flex items-center justify-center`}>
                    <Icon className={`h-5 w-5 ${stat.color.replace('bg-', 'text-')}`} />
                  </div>
                  <span className="text-sm text-slate-400">{stat.label}</span>
                </div>
              </div>
              <div className="text-3xl font-bold text-white">
                {loading ? '—' : stat.value.toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Plan Distribution */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-bold text-white uppercase">{t('admin.dashboard.plan_distribution')}</h2>
              <p className="text-xs text-slate-400 mt-1">{t('admin.dashboard.active_by_plan')}</p>
            </div>
          </div>
          <div className="space-y-4">
            {loading ? (
              <div className="h-48 flex items-center justify-center">
                <p className="text-sm text-slate-500">{t('admin.dashboard.loading')}</p>
              </div>
            ) : stats?.planDistribution?.length ? (
              stats.planDistribution.map((plan, i) => (
                <div key={plan.plan_name}>
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>{plan.plan_name}</span>
                    <span>{plan.count} ({totalPlans ? Math.round(plan.count / totalPlans * 100) : 0}%)</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${planColors[i % planColors.length]}`}
                      style={{ width: totalPlans ? `${(plan.count / totalPlans) * 100}%` : '0%' }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="h-48 flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                <div className="text-center">
                  <CreditCard className="h-12 w-12 text-slate-600 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">{t('admin.dashboard.no_subscription_data')}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* System Health */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold text-white uppercase">{t('admin.dashboard.system_health')}</h2>
            <span className={`flex items-center gap-1.5 text-xs ${
              stats?.systemHealth?.overall === 'operational' ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              <span className={`h-2 w-2 rounded-full ${
                stats?.systemHealth?.overall === 'operational' ? 'bg-emerald-400' : 'bg-amber-400'
              } animate-pulse`} />
              {stats?.systemHealth?.overall === 'operational' ? t('admin.dashboard.all_operational') : t('admin.dashboard.degraded')}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {(stats?.systemHealth?.items || [
              { name: 'API', icon: 'zap', status: 'unknown' },
              { name: 'Database', icon: 'database', status: 'unknown' },
              { name: 'Backend', icon: 'server', status: 'unknown' },
              { name: 'Health Check', icon: 'activity', status: 'unknown' },
            ]).map((item: any) => {
              const icons: Record<string, any> = { zap: Zap, database: Database, server: Server, activity: Activity };
              const Icon = icons[item.icon] || Activity;
              const isHealthy = item.status === 'healthy';
              const isUnknown = !stats || item.status === 'unknown';
              return (
                <div key={item.name} className="rounded-lg bg-slate-800/50 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="h-4 w-4 text-slate-400" />
                    <span className="text-xs text-slate-400">{item.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-bold ${isUnknown ? 'text-slate-400' : isHealthy ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {isUnknown ? t('admin.dashboard.unknown') : isHealthy ? t('admin.dashboard.operational') : t('admin.dashboard.degraded')}
                    </span>
                    {isUnknown ? (
                      <AlertTriangle className="h-4 w-4 text-slate-500" />
                    ) : isHealthy ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-400" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-bold text-white uppercase">{t('admin.dashboard.recent_activity')}</h2>
        </div>
        {loading ? (
          <div className="h-32 flex items-center justify-center">
            <p className="text-sm text-slate-500">{t('admin.dashboard.loading')}</p>
          </div>
        ) : stats?.recentActivity?.length ? (
          <div className="space-y-3">
            {stats.recentActivity.map((log, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/30">
                <Activity className="h-4 w-4 text-slate-500 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-300 truncate">{log.action}</p>
                  <p className="text-xs text-slate-500">
                    {log.user_name ? `${log.user_name} — ` : ''}
                    {log.tenant_name || ''}
                    <span className="ml-2">{new Date(log.created_at).toLocaleString()}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
            <div className="text-center">
              <Activity className="h-8 w-8 text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-400">{t('admin.dashboard.no_recent_activity')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
