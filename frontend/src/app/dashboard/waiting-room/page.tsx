'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import apiClient, { getTenantId } from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, AreaChart, Area,
} from 'recharts';

interface QueueItem {
  id: string;
  patient_id?: string;
  patient_name: string;
  patient_phone?: string;
  doctor_name: string;
  scheduled_at: string;
  status: string;
  reason?: string;
  duration_minutes: number;
  queue_position: number;
  wait_time_minutes: number;
  checked_in_at?: string;
}

interface QueueStats {
  total_appointments: number;
  waiting: number;
  in_consultation: number;
  completed: number;
  no_shows: number;
  cancelled: number;
  avg_wait_minutes: number;
  next_available?: string;
}

interface WaitTimeData {
  hour: string;
  avg_wait_min: number;
  queue_length: number;
}

interface HeatmapData {
  hour: string;
  day: string;
  value: number;
}

const statusLabels: Record<string, string> = {
  BOOKED: 'Rezervuar',
  CHECKED_IN: 'E regjistruar',
  IN_CONSULTATION: 'Në konsultë',
  COMPLETED: 'Përfunduar',
  NO_SHOW: 'Nuk u paraqit',
  CANCELLED: 'Anuluar',
};

const statusColors: Record<string, string> = {
  BOOKED: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  CHECKED_IN: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  IN_CONSULTATION: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  COMPLETED: 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300',
  NO_SHOW: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  CANCELLED: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-500',
};

const ALBANIAN_DAYS = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];

export default function WaitingRoomPage() {
  const router = useRouter();
  const { user } = useSessionStore();
  const canFrontdesk = Boolean(user?.permissions?.includes('queue.frontdesk'));
  const canConsult = Boolean(user?.permissions?.includes('queue.consult'));
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterDoctor, setFilterDoctorId] = useState<string>('');
  const [waitTimeData, setWaitTimeData] = useState<WaitTimeData[]>([]);
  const [heatmapData, setHeatmapData] = useState<HeatmapData[]>([]);
  const [overallAvgWait, setOverallAvgWait] = useState<number>(0);
  const refreshInterval = 30000; // 30 seconds

  const loadQueue = useCallback(async () => {
    try {
      const params: any = { date: selectedDate };
      if (filterDoctor) params.doctor_id = filterDoctor;
      const res = await apiClient.get('/queue', { params });
      setQueue(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to load queue:', err);
    }
  }, [selectedDate, filterDoctor]);

  const loadStats = useCallback(async () => {
    try {
      const res = await apiClient.get('/queue/stats', { params: { date: selectedDate } });
      setStats(res.data?.data || res.data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  }, [selectedDate]);

  // Load analytics data (wait times from appointment_status_history)
  const loadAnalytics = useCallback(async () => {
    try {
      // Fetch analytics from the dedicated endpoint
      const res = await apiClient.get('/queue/analytics', { params: { date: selectedDate } });
      const data = res.data?.data || res.data || {};
      setWaitTimeData(data.waitTimeByHour || []);
      setHeatmapData(data.heatmap || []);
      setOverallAvgWait(data.overallAvgWait || 0);
    } catch (err) {
      // Fallback: compute from queue data if endpoint not available
      console.warn('Analytics endpoint unavailable, computing from queue data');
      computeAnalyticsFromQueue();
    }
  }, [selectedDate]);

  const computeAnalyticsFromQueue = () => {
    // Compute wait time by hour from queue items that have checked_in_at
    const hourMap: Record<number, { total: number; count: number; queueLen: number }> = {};
    for (let h = 7; h <= 20; h++) {
      hourMap[h] = { total: 0, count: 0, queueLen: 0 };
    }

    queue.forEach((item) => {
      if (item.checked_in_at && item.wait_time_minutes > 0) {
        const hour = new Date(item.checked_in_at).getHours();
        if (hourMap[hour]) {
          hourMap[hour].total += item.wait_time_minutes;
          hourMap[hour].count += 1;
        }
      }
      const schedHour = new Date(item.scheduled_at).getHours();
      if (hourMap[schedHour]) {
        hourMap[schedHour].queueLen += 1;
      }
    });

    const chartData: WaitTimeData[] = Object.entries(hourMap).map(([hour, val]) => ({
      hour: `${hour}:00`,
      avg_wait_min: val.count > 0 ? Math.round(val.total / val.count) : 0,
      queue_length: val.queueLen,
    }));
    setWaitTimeData(chartData);

    // Compute overall avg
    const totalWait = queue.reduce((sum, q) => sum + (q.wait_time_minutes || 0), 0);
    const checkedInCount = queue.filter(q => q.checked_in_at).length;
    setOverallAvgWait(checkedInCount > 0 ? Math.round(totalWait / checkedInCount) : 0);
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([loadQueue(), loadStats(), loadAnalytics()]);
      setLoading(false);
    };
    load();
  }, [loadQueue, loadStats, loadAnalytics]);

  // Re-compute analytics when queue changes (fallback mode)
  useEffect(() => {
    if (waitTimeData.length === 0 && queue.length > 0) {
      computeAnalyticsFromQueue();
    }
  }, [queue]);

  // Auto-refresh
  useEffect(() => {
    const interval = setInterval(() => {
      loadQueue();
      loadStats();
    }, refreshInterval);
    return () => clearInterval(interval);
  }, [loadQueue, loadStats]);

  const handleStatusUpdate = async (id: string, action: string, patientId?: string) => {
    try {
      await apiClient.post(`/queue/${id}/${action}`);
      await Promise.all([loadQueue(), loadStats(), loadAnalytics()]);
      // After starting consultation, navigate to the patient's SOAP page
      if (action === 'start' && patientId) {
        router.push(`/dashboard/patients/${patientId}/soap`);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Operacioni dështoi');
    }
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
  };

  // Prepare heatmap matrix for display
  const heatmapMatrix = useMemo(() => {
    const matrix: Record<string, Record<string, number>> = {};
    heatmapData.forEach((d) => {
      if (!matrix[d.day]) matrix[d.day] = {};
      matrix[d.day][d.hour] = d.value;
    });
    return matrix;
  }, [heatmapData]);

  const heatmapHours = useMemo(() => {
    const hours = new Set<string>();
    heatmapData.forEach((d) => hours.add(d.hour));
    return Array.from(hours).sort();
  }, [heatmapData]);

  const heatmapDays = useMemo(() => {
    const days = new Set<string>();
    heatmapData.forEach((d) => days.add(d.day));
    return Array.from(days);
  }, [heatmapData]);

  const getHeatColor = (value: number, max: number) => {
    if (max === 0 || value === 0) return 'bg-slate-100 dark:bg-slate-800';
    const intensity = value / max;
    if (intensity > 0.8) return 'bg-red-500 text-white';
    if (intensity > 0.6) return 'bg-orange-400 text-white';
    if (intensity > 0.4) return 'bg-amber-300 text-slate-800';
    if (intensity > 0.2) return 'bg-yellow-200 text-slate-700';
    return 'bg-green-200 text-slate-700';
  };

  const maxHeatValue = useMemo(() => {
    return Math.max(...heatmapData.map((d) => d.value), 1);
  }, [heatmapData]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dhoma e Pritjes</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Menaxhoni radhën e pacientëve në kohë reale</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white text-sm"
          />
          <button
            onClick={() => { loadQueue(); loadStats(); loadAnalytics(); }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm font-medium"
          >
            Rifresko
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 text-center">
            <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.total_appointments}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Total</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-yellow-200 dark:border-yellow-800 p-4 text-center">
            <p className="text-2xl font-bold text-yellow-600">{stats.waiting}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Në radhë</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-green-200 dark:border-green-800 p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{stats.in_consultation}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Në konsultë</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 text-center">
            <p className="text-2xl font-bold text-slate-600">{stats.completed}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Përfunduar</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-red-200 dark:border-red-800 p-4 text-center">
            <p className="text-2xl font-bold text-red-600">{stats.no_shows}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Nuk u paraqit</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-sky-200 dark:border-sky-800 p-4 text-center">
            <p className="text-2xl font-bold text-sky-600">{overallAvgWait || stats.avg_wait_minutes}m</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Mesatarja e pritjes</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-blue-200 dark:border-blue-800 p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{stats.cancelled}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Anuluar</p>
          </div>
        </div>
      )}

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Average Wait Time Chart */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Koha Mesatare e Pritjes</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">CHECKED_IN → IN_CONSULTATION (minuta sipas orës)</p>
          {waitTimeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={waitTimeData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="waitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" unit=" min" />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(value: number) => [`${value} min`, 'Kohë mesatare']}
                />
                <Area type="monotone" dataKey="avg_wait_min" stroke="#0ea5e9" fill="url(#waitGrad)" strokeWidth={2} name="Kohë mesatare (min)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-400 text-sm">
              Nuk ka të dhëna për këtë ditë
            </div>
          )}
        </div>

        {/* Queue Length by Hour */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Gjatësia e Radhës sipas Orës</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Numri i pacientëve në radhë për çdo orë</p>
          {waitTimeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={waitTimeData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                  formatter={(value: number) => [`${value} pacientë`, 'Gjatësia e radhës']}
                />
                <Bar dataKey="queue_length" fill="#6366f1" radius={[4, 4, 0, 0]} name="Pacientë në radhë" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-400 text-sm">
              Nuk ka të dhëna për këtë ditë
            </div>
          )}
        </div>
      </div>

      {/* Peak Hours Heatmap */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 mb-6">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Harta e Orëve Më të Ngarkuara (Peak Hours)</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Intensiteti i radhës sipas ditës dhe orës — ngjyrë më e fortë = më shumë pacientë</p>

        {heatmapData.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-slate-500 dark:text-slate-400 font-medium">Dita</th>
                  {heatmapHours.map((h) => (
                    <th key={h} className="px-2 py-1 text-center text-slate-500 dark:text-slate-400 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapDays.map((day) => (
                  <tr key={day} className="border-t border-slate-100 dark:border-slate-700">
                    <td className="px-2 py-1.5 font-medium text-slate-700 dark:text-slate-300">{day}</td>
                    {heatmapHours.map((hour) => {
                      const val = heatmapMatrix[day]?.[hour] || 0;
                      return (
                        <td key={hour} className="px-1 py-1">
                          <div className={'rounded-md text-center py-1.5 font-semibold ' + getHeatColor(val, maxHeatValue)}>
                            {val > 0 ? val : '—'}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Legend */}
            <div className="flex items-center gap-2 mt-3 text-[10px] text-slate-500 dark:text-slate-400">
              <span>Ulët:</span>
              <span className="px-2 py-0.5 rounded bg-green-200 text-slate-700">1-20%</span>
              <span className="px-2 py-0.5 rounded bg-yellow-200 text-slate-700">20-40%</span>
              <span className="px-2 py-0.5 rounded bg-amber-300 text-slate-800">40-60%</span>
              <span className="px-2 py-0.5 rounded bg-orange-400 text-white">60-80%</span>
              <span className="px-2 py-0.5 rounded bg-red-500 text-white">80-100%</span>
            </div>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-slate-400 text-sm">
            Nuk ka të dhëna historike për hartën e ngjarjeve. Të dhënat do të shfaqen pas disa ditëve pune.
          </div>
        )}
      </div>

      {/* Queue Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">#</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Pacienti</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Mjeku</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Ora</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Statusi</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Pritje</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Veprim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center">
                    <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto" />
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Nuk ka takime për këtë ditë.
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition">
                    <td className="px-4 py-3">
                      {item.queue_position > 0 ? (
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-bold text-sm">
                          {item.queue_position}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.patient_id ? (
                        <button
                          onClick={() => router.push(`/dashboard/patients/${item.patient_id}`)}
                          className="font-medium text-sky-700 dark:text-sky-400 text-sm hover:underline text-left"
                        >
                          {item.patient_name}
                        </button>
                      ) : (
                        <p className="font-medium text-slate-900 dark:text-white text-sm">{item.patient_name}</p>
                      )}
                      {item.patient_phone && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.patient_phone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{item.doctor_name}</td>
                    <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{formatTime(item.scheduled_at)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${statusColors[item.status] || ''}`}>
                        {statusLabels[item.status] || item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                      {item.wait_time_minutes > 0 ? `${item.wait_time_minutes} min` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        {canFrontdesk && item.status === 'BOOKED' && (
                          <>
                            <button
                              onClick={() => handleStatusUpdate(item.id, 'checkin')}
                              className="px-2 py-1 text-xs bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200 transition"
                            >
                              Check-in
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(item.id, 'noshow')}
                              className="px-2 py-1 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200 transition"
                            >
                              No-show
                            </button>
                          </>
                        )}
                        {canConsult && item.status === 'CHECKED_IN' && (
                          <button
                            onClick={() => handleStatusUpdate(item.id, 'start', item.patient_id)}
                            className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition"
                          >
                            Fillo
                          </button>
                        )}
                        {canConsult && item.status === 'IN_CONSULTATION' && (
                          <button
                            onClick={() => handleStatusUpdate(item.id, 'complete')}
                            className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition"
                          >
                            Përfundo
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
