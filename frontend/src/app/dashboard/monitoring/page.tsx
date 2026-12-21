'use client';
import { useState, useEffect } from 'react';
import { Activity, Database, Server, AlertTriangle, Clock, HardDrive, Cpu, MemoryStick } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import apiClient from '@/lib/api-client';

interface Metrics {
  database: { connection_count: number; avg_query_time_ms: number; slow_queries: number; db_size_mb: number; table_counts: Record<string, number>; };
  application: { uptime_seconds: number; memory_mb: number; cpu_usage: number; };
  api: { total_requests_last_hour: number; avg_response_time_ms: number; error_rate: number; endpoint_stats: Array<{ endpoint: string; count: number; avg_ms: number }>; };
}

export default function MonitoringPage() {
  const { t } = useTranslation();
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const load = () => {
      apiClient.get('/monitoring/metrics')
        .then(res => { setMetrics(res.data); setError(false); setLoading(false); })
        .catch(() => { setError(true); setLoading(false); });
    };
    load();
    const interval = setInterval(load, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  if (loading) return <div className="flex justify-center p-10"><Activity className="w-8 h-8 animate-spin text-blue-600" /></div>;
  if (!metrics) return <p className="p-6 text-red-600">{t('common.load_error')}</p>;

  const uptime = formatUptime(metrics.application.uptime_seconds);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Monitorimi i Performancës</h1>
          <p className="text-sm text-slate-500">Përditësohet çdo 30 sekonda</p>
        </div>
        <span className="flex items-center gap-2 text-sm text-green-600"><span className="w-2 h-2 bg-green-600 rounded-full animate-pulse" />Aktiv</span>
      </div>

      {/* Overview cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Clock} label="Uptime" value={uptime} />
        <StatCard icon={Cpu} label="CPU (Heap)" value={`${metrics.application.cpu_usage}%`} color={metrics.application.cpu_usage > 80 ? 'red' : 'blue'} />
        <StatCard icon={MemoryStick} label="Memoria" value={`${metrics.application.memory_mb} MB`} />
        <StatCard icon={HardDrive} label="DB Madhësia" value={`${metrics.database.db_size_mb} MB`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Database */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border p-6">
          <h3 className="font-semibold flex items-center gap-2 mb-4"><Database className="w-5 h-5" /> Baza e Dhënave</h3>
          <div className="space-y-3">
            <MetricRow label="Lidhjet aktive" value={metrics.database.connection_count} />
            <MetricRow label="Koha mes. query" value={`${metrics.database.avg_query_time_ms}ms`} warn={metrics.database.avg_query_time_ms > 100} />
            <MetricRow label="Query të ngadalt" value={metrics.database.slow_queries} warn={metrics.database.slow_queries > 0} />
            <div className="pt-2">
              <p className="text-xs font-medium text-slate-500 mb-2">Tabelat më të mëdha</p>
              {Object.entries(metrics.database.table_counts).map(([table, count]) => (
                <div key={table} className="flex justify-between text-xs py-1">
                  <span className="text-slate-600">{table}</span>
                  <span className="font-mono">{Number(count).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* API Performance */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border p-6">
          <h3 className="font-semibold flex items-center gap-2 mb-4"><Activity className="w-5 h-5" /> API</h3>
          <div className="space-y-3 mb-4">
            <MetricRow label="Kërkesa (1h)" value={metrics.api.total_requests_last_hour} />
            <MetricRow label="Koha mes. përgjigje" value={`${metrics.api.avg_response_time_ms}ms`} warn={metrics.api.avg_response_time_ms > 500} />
            <MetricRow label="Gabim rate" value={`${metrics.api.error_rate}%`} warn={metrics.api.error_rate > 1} />
          </div>
          {metrics.api.endpoint_stats.length > 0 && (
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Endpoint më të përdorur</p>
              <div className="space-y-1.5">
                {metrics.api.endpoint_stats.map(e => (
                  <div key={e.endpoint} className="flex items-center justify-between text-xs bg-slate-50 rounded px-2 py-1.5">
                    <span className="font-mono text-slate-700 truncate mr-2">{e.endpoint}</span>
                    <div className="flex gap-3 shrink-0">
                      <span>{e.count}×</span>
                      <span className={e.avg_ms > 500 ? 'text-red-600 font-medium' : 'text-slate-500'}>{e.avg_ms}ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color = 'blue' }: { icon: any; label: string; value: string; color?: string }) {
  const colorMap: Record<string, string> = { blue: 'bg-blue-100 text-blue-600', red: 'bg-red-100 text-red-600', green: 'bg-green-100 text-green-600' };
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border p-4">
      <div className={`w-9 h-9 rounded-lg ${colorMap[color]} flex items-center justify-center mb-2`}><Icon className="w-4 h-4" /></div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function MetricRow({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`text-sm font-medium ${warn ? 'text-red-600' : 'text-slate-900'}`}>{value}</span>
    </div>
  );
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h < 24) return `${h}h ${m}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}
