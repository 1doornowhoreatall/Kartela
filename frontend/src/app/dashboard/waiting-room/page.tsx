'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import apiClient, { getTenantId } from '@/lib/api-client';

interface QueueItem {
  id: string;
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

export default function WaitingRoomPage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [stats, setStats] = useState<QueueStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterDoctor, setFilterDoctor] = useState<string>('');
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

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([loadQueue(), loadStats()]);
      setLoading(false);
    };
    load();
  }, [loadQueue, loadStats]);

  // Auto-refresh
  useEffect(() => {
    const interval = setInterval(() => {
      loadQueue();
      loadStats();
    }, refreshInterval);
    return () => clearInterval(interval);
  }, [loadQueue, loadStats]);

  const handleStatusUpdate = async (id: string, action: string) => {
    try {
      await apiClient.post(`/queue/${id}/${action}`);
      await Promise.all([loadQueue(), loadStats()]);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Operacioni dështoi');
    }
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' });
  };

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
            onClick={() => { loadQueue(); loadStats(); }}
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
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-4 text-center">
            <p className="text-2xl font-bold text-slate-600">{stats.avg_wait_minutes}m</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Mesatarja</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-blue-200 dark:border-blue-800 p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{stats.cancelled}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Anuluar</p>
          </div>
        </div>
      )}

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
                    Ka takime për këtë ditë.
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
                      <p className="font-medium text-slate-900 dark:text-white text-sm">{item.patient_name}</p>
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
                        {item.status === 'BOOKED' && (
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
                        {item.status === 'CHECKED_IN' && (
                          <button
                            onClick={() => handleStatusUpdate(item.id, 'start')}
                            className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200 transition"
                          >
                            Fillo
                          </button>
                        )}
                        {item.status === 'IN_CONSULTATION' && (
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
