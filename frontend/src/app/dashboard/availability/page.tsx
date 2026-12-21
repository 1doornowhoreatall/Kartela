'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import {
  CalendarClock,
  Save,
  Plus,
  Trash2,
  Edit2,
  X,
  Loader2,
  Clock,
  Sun,
  ThermometerSun,
  Briefcase,
  Globe,
  Coffee,
  MoreHorizontal,
  AlertTriangle,
} from 'lucide-react';
import { toInputDate } from '@/lib/date-format';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { useSessionStore } from '@/store/use-session-store';

const DAYS_SQ = ['day_mon', 'day_tue', 'day_wed', 'day_thu', 'day_fri', 'day_sat', 'day_sun'];
const DAYS_EN = ['day_mon', 'day_tue', 'day_wed', 'day_thu', 'day_fri', 'day_sat', 'day_sun'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon=1, Sun=0

const BLOCK_TYPES = [
  { value: 'VACATION', label_key: 'availability.timeoff.type_vacation', icon: Sun },
  { value: 'SICK_LEAVE', label_key: 'availability.timeoff.type_sick', icon: ThermometerSun },
  { value: 'PERSONAL_LEAVE', label_key: 'availability.timeoff.type_personal', icon: Briefcase },
  { value: 'CONFERENCE', label_key: 'availability.timeoff.type_conference', icon: Globe },
  { value: 'BREAK', label_key: 'availability.timeoff.type_break', icon: Coffee },
  { value: 'OTHER', label_key: 'availability.timeoff.type_other', icon: MoreHorizontal },
];

interface ScheduleRow {
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

interface TimeOff {
  id: string;
  doctor_id: string;
  block_type: string;
  title: string;
  start_date: string;
  end_date: string;
  reason: string | null;
}

export default function AvailabilityPage() {
  const { t, i18n } = useTranslation();
  const { user: actor } = useSessionStore();
  const canEdit = Boolean(actor?.permissions?.includes('availability.write'));
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  // ── Tab state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'schedule' | 'timeoff'>('schedule');

  // ── Doctor list ────────────────────────────────────────────────────────────
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');

  // ── Schedule ───────────────────────────────────────────────────────────────
  const [scheduleRows, setScheduleRows] = useState<ScheduleRow[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // ── Time-off ───────────────────────────────────────────────────────────────
  const [timeOffs, setTimeOffs] = useState<TimeOff[]>([]);
  const [loadingTimeOff, setLoadingTimeOff] = useState(false);

  // Time-off modal
  const [timeOffModalOpen, setTimeOffModalOpen] = useState(false);
  const [editingTimeOff, setEditingTimeOff] = useState<TimeOff | null>(null);
  const [timeOffForm, setTimeOffForm] = useState({
    block_type: 'VACATION',
    title: '',
    start_date: toInputDate(new Date()),
    end_date: toInputDate(new Date()),
    reason: '',
  });
  const [savingTimeOff, setSavingTimeOff] = useState(false);

  // Confirm delete
  const [deleteTarget, setDeleteTarget] = useState<TimeOff | null>(null);
  const [deleting, setDeleting] = useState(false);

  // ── Load doctors ───────────────────────────────────────────────────────────
  useEffect(() => {
    apiClient.get('/users').then((res) => {
      const all = res.data?.data || res.data || [];
      const docs = all.filter(
        (u: any) => (u.role === 'DOCTOR' || u.role === 'CLINIC_OWNER') && u.is_active,
      );
      // Doctors edit only their own availability; other roles get a read-only view.
      const scoped = actor?.role === 'DOCTOR' ? docs.filter((u: any) => u.id === actor.id) : docs;
      setDoctors(scoped);
      if (scoped.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(scoped[0].id);
      }
    }).catch(() => {});
  }, [actor?.id, actor?.role]);

  // ── Load schedule when doctor changes ─────────────────────────────────────
  useEffect(() => {
    if (!selectedDoctorId) return;
    setLoadingSchedule(true);
    apiClient.get(`/availability/schedule/${selectedDoctorId}`)
      .then((res) => {
        const existing: ScheduleRow[] = res.data?.data || [];
        // Build all 7 days, filling missing days as inactive
        const allDays = DAY_ORDER.map((day) => {
          const found = existing.find((s) => s.day_of_week === day);
          return found
            ? { day_of_week: day, start_time: found.start_time, end_time: found.end_time, is_active: found.is_active }
            : { day_of_week: day, start_time: '09:00', end_time: '17:00', is_active: false };
        });
        setScheduleRows(allDays);
      })
      .catch(() => setScheduleRows(
        DAY_ORDER.map((day) => ({ day_of_week: day, start_time: '09:00', end_time: '17:00', is_active: false })),
      ))
      .finally(() => setLoadingSchedule(false));
  }, [selectedDoctorId]);

  // ── Load time-offs ────────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab !== 'timeoff') return;
    setLoadingTimeOff(true);
    apiClient.get('/availability/time-off')
      .then((res) => setTimeOffs(res.data?.data || []))
      .catch(() => setTimeOffs([]))
      .finally(() => setLoadingTimeOff(false));
  }, [activeTab]);

  // ── Save weekly schedule ───────────────────────────────────────────────────
  async function saveSchedule() {
    if (!selectedDoctorId) return;
    setSavingSchedule(true);
    try {
      const active = scheduleRows.filter((r) => r.is_active);
      if (active.length === 0) {
        toast.error(t('availability.schedule.not_working'));
        return;
      }
      await apiClient.post('/availability/schedule', {
        doctor_id: selectedDoctorId,
        schedules: scheduleRows.map((r) => ({
          day_of_week: r.day_of_week,
          start_time: r.start_time,
          end_time: r.end_time,
          is_active: r.is_active,
        })),
      });
      toast.success(t('availability.schedule.saved'));
    } catch {
      toast.error(t('availability.schedule.failed'));
    } finally {
      setSavingSchedule(false);
    }
  }

  // ── Open new/edit time-off modal ─────────────────────────────────────────
  function openNewTimeOff() {
    setEditingTimeOff(null);
    setTimeOffForm({ block_type: 'VACATION', title: '', start_date: toInputDate(new Date()), end_date: toInputDate(new Date()), reason: '' });
    setTimeOffModalOpen(true);
  }

  function openEditTimeOff(off: TimeOff) {
    setEditingTimeOff(off);
    setTimeOffForm({
      block_type: off.block_type,
      title: off.title,
      start_date: off.start_date ? toInputDate(new Date(off.start_date)) : toInputDate(new Date()),
      end_date: off.end_date ? toInputDate(new Date(off.end_date)) : toInputDate(new Date()),
      reason: off.reason || '',
    });
    setTimeOffModalOpen(true);
  }

  // ── Save time-off ─────────────────────────────────────────────────────────
  async function saveTimeOff() {
    if (!timeOffForm.title.trim()) return;
    setSavingTimeOff(true);
    try {
      const payload = {
        doctor_id: selectedDoctorId,
        block_type: timeOffForm.block_type,
        title: timeOffForm.title,
        start_date: timeOffForm.start_date,
        end_date: timeOffForm.end_date,
        reason: timeOffForm.reason || undefined,
      };
      if (editingTimeOff) {
        await apiClient.patch(`/availability/time-off/${editingTimeOff.id}`, payload);
      } else {
        await apiClient.post('/availability/time-off', payload);
      }
      toast.success(t('availability.timeoff.saved'));
      setTimeOffModalOpen(false);
      // Reload
      const res = await apiClient.get('/availability/time-off');
      setTimeOffs(res.data?.data || []);
    } catch {
      toast.error(t('availability.timeoff.failed'));
    } finally {
      setSavingTimeOff(false);
    }
  }

  // ── Delete time-off ───────────────────────────────────────────────────────
  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/availability/time-off/${deleteTarget.id}`);
      toast.success(t('availability.timeoff.deleted'));
      setTimeOffs((prev) => prev.filter((t) => t.id !== deleteTarget.id));
    } catch {
      toast.error(t('availability.timeoff.failed'));
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function updateRow(day: number, field: keyof ScheduleRow, value: any) {
    setScheduleRows((prev) =>
      prev.map((r) => (r.day_of_week === day ? { ...r, [field]: value } : r)),
    );
  }

  function getDoctorName(id: string) {
    const d = doctors.find((doc) => doc.id === id);
    return d ? `${d.first_name} ${d.last_name}` : id;
  }

  function formatDateLocal(iso: string) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function getBlockBadgeColor(type: string) {
    switch (type) {
      case 'VACATION': return 'bg-blue-100 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300';
      case 'SICK_LEAVE': return 'bg-red-100 text-red-700 dark:bg-red-400/10 dark:text-red-300';
      case 'PERSONAL_LEAVE': return 'bg-purple-100 text-purple-700 dark:bg-purple-400/10 dark:text-purple-300';
      case 'CONFERENCE': return 'bg-green-100 text-green-700 dark:bg-green-400/10 dark:text-green-300';
      case 'BREAK': return 'bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300';
      default: return 'bg-gray-100 text-gray-700 dark:bg-gray-400/10 dark:text-gray-300';
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const dayLabels = DAYS_SQ;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <CalendarClock className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {t('availability.title')}
          </h1>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t('availability.description')}
        </p>
      </div>

      {/* Doctor selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t('availability.schedule.doctor_placeholder')}
        </label>
        <select
          value={selectedDoctorId}
          onChange={(e) => setSelectedDoctorId(e.target.value)}
          className="w-full max-w-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        >
          {doctors.map((doc) => (
            <option key={doc.id} value={doc.id}>
              {doc.first_name} {doc.last_name}
              {doc.role === 'CLINIC_OWNER' ? ' ★' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
        <nav className="-mb-px flex gap-4">
          <button
            onClick={() => setActiveTab('schedule')}
            className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'schedule'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:border-gray-300'
            }`}
          >
            {t('availability.tabs.schedule')}
          </button>
          <button
            onClick={() => setActiveTab('timeoff')}
            className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'timeoff'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:border-gray-300'
            }`}
          >
            {t('availability.tabs.timeoff')}
          </button>
        </nav>
      </div>

      {/* ── Schedule Tab ─────────────────────────────────────────────────── */}
      {activeTab === 'schedule' && (
        <div>
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-[1fr_120px_120px_80px_60px] gap-2 px-4 py-3 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              <span>{t('common.day') }</span>
              <span>{t('availability.schedule.start_time')}</span>
              <span>{t('availability.schedule.end_time')}</span>
              <span className="text-center">{t('availability.schedule.active')}</span>
              <span></span>
            </div>

            {/* Rows */}
            {loadingSchedule ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-700/50">
                {scheduleRows.map((row) => {
                  const dayKey = dayLabels[row.day_of_week] || `day_${row.day_of_week}`;
                  return (
                    <div
                      key={row.day_of_week}
                      className="grid grid-cols-[1fr_120px_120px_80px_60px] gap-2 px-4 py-3 items-center hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                    >
                      {/* Day label */}
                      <span className={`text-sm font-medium ${row.is_active ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>
                        {t(`common.${dayKey}`, t(`availability.schedule.${dayKey}`, dayKey))}
                      </span>

                      {/* Start time */}
                      <input
                        type="time"
                        value={row.start_time}
                        disabled={!row.is_active}
                        onChange={(e) => updateRow(row.day_of_week, 'start_time', e.target.value)}
                        className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white disabled:opacity-50 disabled:bg-gray-100 dark:disabled:bg-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />

                      {/* End time */}
                      <input
                        type="time"
                        value={row.end_time}
                        disabled={!row.is_active}
                        onChange={(e) => updateRow(row.day_of_week, 'end_time', e.target.value)}
                        className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-1.5 text-sm text-gray-900 dark:text-white disabled:opacity-50 disabled:bg-gray-100 dark:disabled:bg-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />

                      {/* Active toggle */}
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => updateRow(row.day_of_week, 'is_active', !row.is_active)}
                          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                            row.is_active ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-600'
                          }`}
                          role="switch"
                          aria-checked={row.is_active}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                              row.is_active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Status indicator */}
                      <div className="flex justify-center">
                        {row.is_active ? (
                          <span className="inline-flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-green-500 inline-block" />
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Save button */}
          {canEdit && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={saveSchedule}
              disabled={savingSchedule || !selectedDoctorId}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t('availability.schedule.save_schedule')}
            </button>
          </div>
          )}
        </div>
      )}

      {/* ── Time-off Tab ───────────────────────────────────────────────────── */}
      {activeTab === 'timeoff' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {t('availability.timeoff.title')}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t('availability.timeoff.description')}
              </p>
            </div>
            {canEdit && (
            <button
              onClick={openNewTimeOff}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
            >
              <Plus className="h-4 w-4" />
              {t('availability.timeoff.new_block')}
            </button>
            )}
          </div>

          {loadingTimeOff ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
          ) : timeOffs.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-700 p-12 text-center">
              <AlertTriangle className="h-10 w-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t('availability.timeoff.no_blocks')}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {t('availability.timeoff.no_blocks_desc')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {timeOffs.map((off) => {
                const blockTypeDef = BLOCK_TYPES.find((b) => b.value === off.block_type);
                const IconComp = blockTypeDef?.icon || MoreHorizontal;
                return (
                  <div
                    key={off.id}
                    className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex items-center gap-4 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
                  >
                    {/* Icon + type badge */}
                    <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${getBlockBadgeColor(off.block_type)}`}>
                      <IconComp className="h-5 w-5" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${getBlockBadgeColor(off.block_type)}`}>
                          {blockTypeDef ? t(blockTypeDef.label_key) : off.block_type}
                        </span>
                        <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                          {off.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDateLocal(off.start_date)} — {formatDateLocal(off.end_date)}
                        </span>
                        <span className="text-gray-300 dark:text-gray-600">•</span>
                        <span>{getDoctorName(off.doctor_id)}</span>
                        {off.reason && (
                          <>
                            <span className="text-gray-300 dark:text-gray-600">•</span>
                            <span className="truncate max-w-[200px]">{off.reason}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {canEdit && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => openEditTimeOff(off)}
                        className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-400/10 transition-colors"
                        title={t('availability.timeoff.edit_block')}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(off)}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-400/10 transition-colors"
                        title={t('availability.timeoff.delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Time-off Modal ─────────────────────────────────────────────────── */}
      {timeOffModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setTimeOffModalOpen(false); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="timeoff-modal-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 id="timeoff-modal-title" className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingTimeOff ? t('availability.timeoff.edit_block') : t('availability.timeoff.new_block')}
              </h2>
              <button
                onClick={() => setTimeOffModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal body */}
            <div className="px-6 py-5 space-y-4">
              {/* Block type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('common.type') }
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {BLOCK_TYPES.map((bt) => {
                    const Icon = bt.icon;
                    return (
                      <button
                        key={bt.value}
                        type="button"
                        onClick={() => setTimeOffForm((f) => ({ ...f, block_type: bt.value }))}
                        className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 text-sm font-medium transition-colors ${
                          timeOffForm.block_type === bt.value
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-400/10 text-blue-700 dark:text-blue-300'
                            : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-500'
                        }`}
                      >
                        <Icon className="h-4 w-4 flex-shrink-0" />
                        <span className="truncate">{t(bt.label_key)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('availability.timeoff.block_title')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={timeOffForm.title}
                  onChange={(e) => setTimeOffForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={t('availability.timeoff.block_title')}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('availability.timeoff.start_date')}
                  </label>
                  <input
                    type="date"
                    value={timeOffForm.start_date}
                    min={toInputDate(new Date())}
                    onChange={(e) => setTimeOffForm((f) => ({ ...f, start_date: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('availability.timeoff.end_date')}
                  </label>
                  <input
                    type="date"
                    value={timeOffForm.end_date}
                    min={timeOffForm.start_date}
                    onChange={(e) => setTimeOffForm((f) => ({ ...f, end_date: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('availability.timeoff.reason')}
                </label>
                <textarea
                  value={timeOffForm.reason}
                  onChange={(e) => setTimeOffForm((f) => ({ ...f, reason: e.target.value }))}
                  rows={2}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setTimeOffModalOpen(false)}
                className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                {t('common.cancel')}
              </button>
              {canEdit && (
              <button
                onClick={saveTimeOff}
                disabled={savingTimeOff || !timeOffForm.title.trim() || !selectedDoctorId}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {savingTimeOff ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {editingTimeOff ? t('availability.timeoff.update') : t('availability.timeoff.create')}
              </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm ─────────────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={t('availability.timeoff.delete')}
        message={t('availability.timeoff.confirm_delete')}
        confirmLabel={t('availability.timeoff.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={deleting}
      />
    </div>
  );
}
