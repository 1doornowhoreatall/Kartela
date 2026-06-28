'use client';

import { useState, useEffect } from 'react';
import apiClient from '@/lib/api-client';
import { TrendingUp, TrendingDown, Users, Calendar, Receipt, DollarSign, UserCheck, Loader2, AlertCircle } from 'lucide-react';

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

export default function BusinessIntelligencePage() {
  const [metrics, setMetrics] = useState<ClinicMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  useEffect(() => { loadMetrics(); }, [dateRange]);

  const loadMetrics = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/reports/clinic', { params: { range: dateRange } });
      setMetrics(res.data?.data || res.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load metrics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-[50vh]"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>;
  if (error) return <div className="p-6"><div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg"><AlertCircle className="w-5 h-5 text-red-600" /><p className="text-red-700">{error}</p></div></div>;
  if (!metrics) return null;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Business Intelligence</h1>
          <p className="text-sm text-slate-500">Pamja e plote e biznesit tuaj</p>
        </div>
        <div className="flex gap-2">
          {(['7d', '30d', '90d', '1y'] as const).map((r) => (
            <button key={r} onClick={() => setDateRange(r)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${dateRange === r ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {r === '7d' ? '7 dite' : r === '30d' ? '30 dite' : r === '90d' ? '90 dite' : '1 vit'}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard title="Paciente te rinj" value={metrics.new_patients_this_month} subtitle={`Total: ${metrics.total_patients}`} icon={Users} trend={12} />
        <MetricCard title="Takime" value={metrics.total_appointments} subtitle={`${metrics.completed_appointments} te perfunduara`} icon={Calendar} trend={8} />
        <MetricCard title="Te ardhura" value={`Lek ${metrics.paid_revenue?.toLocaleString() || 0}`} subtitle={`Lek ${metrics.outstanding_revenue?.toLocaleString() || 0} pa paguar`} icon={DollarSign} trend={15} />
        <MetricCard title="Mbajtja e pacienteve" value={`${metrics.patient_retention_rate || 0}%`} subtitle={`${metrics.no_show_rate || 0}% no-show`} icon={UserCheck} trend={-3} negative />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="font-semibold text-slate-900 mb-4">Te ardhura mujore</h3>
          {metrics.revenue_by_month?.length > 0 ? (
            <div className="space-y-3">
              {metrics.revenue_by_month.map((m, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm text-slate-500 w-20">{m.month}</span>
                  <div className="flex-1 h-6 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(100, (m.revenue / Math.max(...metrics.revenue_by_month.map(x => x.revenue))) * 100)}%` }} />
                  </div>
                  <span className="text-sm font-medium text-slate-900 w-24 text-right">Lek {m.revenue.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500 text-sm">Te dhena ne dispozicion se shpejti.</p>}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="font-semibold text-slate-900 mb-4">Performanca e mekeve</h3>
          {metrics.doctor_performance?.length > 0 ? (
            <div className="space-y-3">
              {metrics.doctor_performance.map((doc, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div><p className="font-medium text-slate-900 text-sm">{doc.name}</p><p className="text-xs text-slate-500">{doc.appointments} takime</p></div>
                  <span className="text-sm font-medium text-green-600">Lek {doc.revenue?.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-slate-500 text-sm">Te dhena ne dispozicion se shpejti.</p>}
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, subtitle, icon: Icon, trend, negative }: { title: string; value: string | number; subtitle: string; icon: any; trend?: number; negative?: boolean }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center"><Icon className="w-5 h-5 text-blue-600" /></div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-medium ${negative ? 'text-red-600' : 'text-green-600'}`}>
            {negative ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
    </div>
  );
}
