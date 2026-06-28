'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  DragStartEvent,
  DragEndEvent,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { formatDate, formatDateTime, formatTime, toInputDate } from '@/lib/date-format';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  User,
  ClipboardList,
  Stethoscope,
  AlertCircle,
  Loader2,
  X,
  Trash2,
  CheckCircle,
  UserCheck,
  PlayCircle,
  CalendarClock,
  GripVertical,
} from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import Breadcrumbs from '@/components/ui/breadcrumbs';

interface Appointment {
  id: string;
  patient_id?: string;
  doctor_id?: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  reason?: string;
  notes?: string;
  patient?: { full_name: string; national_id?: string; date_of_birth?: string };
  doctor?: { first_name: string; last_name: string };
}

/* ------------------------------------------------------------------ */
/*  Draggable appointment pill                                         */
/* ------------------------------------------------------------------ */
function DraggableApptPill({ appt, lang }: { appt: Appointment; lang: string }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: appt.id,
    data: { appt },
  });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 9999 }
    : undefined;

  const colorClass =
    appt.status === 'COMPLETED'
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
      : appt.status === 'CANCELLED'
      ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800'
      : appt.status === 'CHECKED_IN'
      ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800'
      : 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded font-medium border cursor-grab active:cursor-grabbing select-none ${colorClass} ${isDragging ? 'opacity-50' : ''}`}
      {...listeners}
      {...attributes}
      title={`${formatTime(appt.scheduled_at)} - ${appt.patient?.full_name || 'Pacient'} (tërhiqe për riplanifikim)`}
    >
      <GripVertical className="w-2.5 h-2.5 flex-shrink-0 opacity-60" />
      <span className="truncate">{formatTime(appt.scheduled_at)} {appt.patient?.full_name?.split(' ')[0] || ''}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Droppable calendar day cell                                        */
/* ------------------------------------------------------------------ */
function DroppableDayCell({
  day,
  monthYear,
  dayAppts,
  isToday,
  isSelected,
  onSelect,
  lang,
  dragLoading,
}: {
  day: number;
  monthYear: Date;
  dayAppts: Appointment[];
  isToday: boolean;
  isSelected: boolean;
  onSelect: (d: number) => void;
  lang: string;
  dragLoading: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day-${day}` });

  return (
    <div
      ref={setNodeRef}
      onClick={() => onSelect(day)}
      className={`h-36 p-1.5 border border-slate-100 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 transition-all cursor-pointer relative group ${
        isSelected ? 'ring-2 ring-indigo-500 z-10' : ''
      } ${isOver ? 'ring-2 ring-sky-400 bg-sky-50 dark:bg-sky-950/20' : ''} ${dragLoading ? 'pointer-events-none' : ''}`}
    >
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
          isToday ? 'bg-sky-500 text-white shadow-md' : 'text-slate-700 dark:text-slate-300'
        }`}
      >
        {day}
      </span>

      <div className="mt-1 space-y-0.5 overflow-y-auto max-h-[80%] scrollbar-none">
        {dayAppts.slice(0, 4).map((appt) => (
          <DraggableApptPill key={appt.id} appt={appt} lang={lang} />
        ))}
        {dayAppts.length > 4 && (
          <div className="text-[9px] text-slate-400 font-bold text-center">
            + {dayAppts.length - 4} më shumë
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Calendar Component                                            */
/* ------------------------------------------------------------------ */
export default function CalendarPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [dragLoading, setDragLoading] = useState(false);
  const [activeDragAppt, setActiveDragAppt] = useState<Appointment | null>(null);

  // Calendar view states
  const [view, setView] = useState<'month' | 'day'>('month');
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Doctor filter
  const [filterDoctorId, setFilterDoctorId] = useState('');

  // Booking Modal states
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [bookForm, setBookForm] = useState({
    patient_id: '',
    doctor_id: '',
    date: toInputDate(new Date()),
    time: '09:00',
    duration_minutes: 30,
    reason: '',
    notes: '',
  });

  // Details Modal states
  const [selectedAppt, setSelectedAppt] = useState<any | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');

  // Reschedule Modal states
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [rescheduleAppt, setRescheduleAppt] = useState<any | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', time: '', duration_minutes: 30, reason: '' });
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Fetch all initial data
  const fetchCalendarData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const apptsRes = await apiClient.get('/appointments');
      setAppointments(apptsRes.data?.data || apptsRes.data || []);

      const patientsRes = await apiClient.get('/patients');
      setPatients(patientsRes.data?.data || patientsRes.data || []);

      const usersRes = await apiClient.get('/users');
      const filteredDocs = (usersRes.data?.data || usersRes.data || []).filter(
        (u: any) => u.role === 'DOCTOR' || u.role === 'CLINIC_OWNER'
      );
      setDoctors(filteredDocs);
    } catch (err: any) {
      setError(err.response?.data?.message || t('calendar.failed_load_scheduling'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  // Helpers for calendar calculation
  const getDaysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const getFirstDayOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

  const handlePrevMonth = () => {
    setDisplayedMonth(new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setDisplayedMonth(new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1));
  };

  const handleSelectDay = (day: number) => {
    const selected = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), day);
    setSelectedDate(selected);
    setBookForm({ ...bookForm, date: toInputDate(selected) });
    setView('day');
  };

  const handleToday = () => {
    const today = new Date();
    setSelectedDate(today);
    setDisplayedMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  // Drag handlers
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const appt = appointments.find((a) => a.id === active.id);
    if (appt) setActiveDragAppt(appt);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragAppt(null);

    if (!over) return;

    const apptId = active.id as string;
    const targetDay = over.id as string;

    if (!targetDay.startsWith('day-')) return;

    const dayNum = parseInt(targetDay.replace('day-', ''), 10);
    if (isNaN(dayNum)) return;

    const appt = appointments.find((a) => a.id === apptId);
    if (!appt) return;

    // Build new scheduled_at: same time, new date
    const oldDate = new Date(appt.scheduled_at);
    const newDate = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), dayNum,
      oldDate.getHours(), oldDate.getMinutes(), 0, 0);

    // Don't reschedule if same day
    const oldDay = new Date(oldDate.getFullYear(), oldDate.getMonth(), oldDate.getDate()).toDateString();
    const newDay = newDate.toDateString();
    if (oldDay === newDay) return;

    try {
      setDragLoading(true);
      await apiClient.post(`/appointments/${apptId}/reschedule`, {
        scheduled_at: newDate.toISOString(),
        duration_minutes: appt.duration_minutes,
      });
      toast.success(t('calendar.reschedule_success', 'Takimi u riplanifikua me sukses'));
      await fetchCalendarData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('calendar.reschedule_error', 'Dështoi riplanifikimi'));
    } finally {
      setDragLoading(false);
    }
  };

  // Create Appointment
  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setSubmitError('');

      const scheduledAt = new Date(`${bookForm.date}T${bookForm.time}:00`).toISOString();
      const payload = {
        patient_id: bookForm.patient_id,
        doctor_id: bookForm.doctor_id,
        scheduled_at: scheduledAt,
        duration_minutes: Number(bookForm.duration_minutes),
        reason: bookForm.reason || undefined,
        notes: bookForm.notes || undefined,
      };

      await apiClient.post('/appointments', payload);

      setIsBookModalOpen(false);
      setBookForm({ ...bookForm, patient_id: '', doctor_id: '', reason: '', notes: '' });
      fetchCalendarData();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setSubmitError(Array.isArray(msg) ? msg.join(', ') : msg || t('calendar.failed_book'));
    } finally {
      setSubmitting(false);
    }
  };

  // Change Appointment Status
  const handleUpdateStatus = async (apptId: string, newStatus: string) => {
    try {
      setUpdatingStatus(true);
      await apiClient.post(`/appointments/${apptId}/status`, { status: newStatus });
      toast.success(t('calendar.status_updated', 'Statusi i takimit u përditësua'));
      setSelectedAppt(null);
      await fetchCalendarData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('calendar.status_update_error', 'Dështoi përditësimi i statusit'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const statusWorkflow = [
    { status: 'BOOKED', label: t('calendar.booked', 'Rezervuar'), icon: CalendarIcon },
    { status: 'CHECKED_IN', label: t('calendar.check_in', 'Regjistrim'), icon: UserCheck },
    { status: 'IN_CONSULTATION', label: t('calendar.consultation', 'Konsultim'), icon: PlayCircle },
    { status: 'COMPLETED', label: t('calendar.complete', 'Kryer'), icon: CheckCircle },
  ];

  const terminalStatuses = new Set(['COMPLETED', 'CANCELLED', 'NO_SHOW']);

  const QuickStatusButton = ({ appt }: { appt: any }) => {
    const index = statusWorkflow.findIndex((step) => step.status === appt.status);
    const next = index >= 0 && index < statusWorkflow.length - 1 ? statusWorkflow[index + 1] : null;
    if (!next || terminalStatuses.has(appt.status)) return null;
    const Icon = next.icon;
    return (
      <button
        type="button"
        disabled={updatingStatus}
        onClick={(e) => {
          e.stopPropagation();
          handleUpdateStatus(appt.id, next.status);
        }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-sky-950/40"
      >
        <Icon className="h-3.5 w-3.5" />
        {next.label}
      </button>
    );
  };

  // Reschedule Appointment
  const openReschedule = (appt: any) => {
    setRescheduleAppt(appt);
    const d = new Date(appt.scheduled_at);
    setRescheduleForm({
      date: toInputDate(d),
      time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      duration_minutes: appt.duration_minutes ?? 30,
      reason: '',
    });
    setRescheduleError('');
    setIsRescheduleOpen(true);
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt) return;
    try {
      setRescheduleSubmitting(true);
      setRescheduleError('');

      const scheduledAt = new Date(`${rescheduleForm.date}T${rescheduleForm.time}:00`).toISOString();
      await apiClient.post(`/appointments/${rescheduleAppt.id}/reschedule`, {
        scheduled_at: scheduledAt,
        duration_minutes: Number(rescheduleForm.duration_minutes),
        reason: rescheduleForm.reason || undefined,
      });

      toast.success(t('calendar.reschedule_success', 'Takimi u riplanifikua me sukses'));
      setIsRescheduleOpen(false);
      setSelectedAppt(null);
      fetchCalendarData();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setRescheduleError(Array.isArray(msg) ? msg.join(', ') : msg || t('calendar.reschedule_error', 'Dështoi riplanifikimi'));
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  // Delete/Cancel Appointment
  const handleDeleteAppointment = async (apptId: string) => {
    setConfirmTitle(t('calendar.delete_title', 'Fshi Takimin'));
    setConfirmMessage(t('calendar.delete_confirm', 'A jeni i sigurt që dëshironi të fshini këtë takim?'));
    setConfirmAction(() => async () => {
      try {
        setUpdatingStatus(true);
        await apiClient.delete(`/appointments/${apptId}`);
        setSelectedAppt(null);
        fetchCalendarData();
      } catch (err: any) {
        toast.error(err.response?.data?.message || t('calendar.delete_error', 'Dështoi fshirja e takimit'));
      } finally {
        setUpdatingStatus(false);
      }
    });
    setConfirmOpen(true);
  };

  // Filter appointments by doctor if filter is set
  const filteredAppointments = useMemo(() => {
    if (!filterDoctorId) return appointments;
    return appointments.filter((a) => a.doctor_id === filterDoctorId);
  }, [appointments, filterDoctorId]);

  // Appointments for the selected day
  const filterDateKey = selectedDate.toDateString();
  const dailyAppointments = filteredAppointments.filter(
    (a) => new Date(a.scheduled_at).toDateString() === filterDateKey
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'BOOKED':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border border-blue-200 dark:border-blue-800';
      case 'CHECKED_IN':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
      case 'IN_CONSULTATION':
        return 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 border border-sky-200 dark:border-sky-800';
      case 'COMPLETED':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
      case 'CANCELLED':
        return 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 border border-red-200 dark:border-red-800';
      case 'NO_SHOW':
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800/30 dark:text-slate-400 border border-slate-200 dark:border-slate-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  };

  // Render Month Grid
  const daysInMonth = getDaysInMonth(displayedMonth);
  const firstDay = getFirstDayOfMonth(displayedMonth);
  const monthName = displayedMonth.toLocaleString(lang === 'sq' ? 'sq' : 'en', { month: 'long', year: 'numeric' });

  const dayNames = [t('calendar.sun', 'Die'), t('calendar.mon', 'Hën'), t('calendar.tue', 'Mar'), t('calendar.wed', 'Mër'), t('calendar.thu', 'Enj'), t('calendar.fri', 'Pre'), t('calendar.sat', 'Sht')];

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: t('calendar.title', 'Kalendari') }]} />

      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('calendar.title', 'Kalendari i Takimeve')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {view === 'month' ? monthName : formatDate(selectedDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterDoctorId}
            onChange={(e) => setFilterDoctorId(e.target.value)}
            className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">{t('calendar.all_doctors', 'Të gjithë mjekët')}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                Dr. {d.first_name} {d.last_name}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setView('month')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                view === 'month' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('calendar.month_view', 'Muaji')}
            </button>
            <button
              onClick={() => setView('day')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                view === 'day' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('calendar.day_view', 'Dita')}
            </button>
          </div>

          <button
            onClick={() => setIsBookModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
          >
            <Plus className="w-4 h-4" />
            {t('calendar.book_appointment', '+ Rezervo Takim')}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {/* Workflow legend */}
      <section className="rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              {t('calendar.workflow_title', 'Rrjedha e Takimeve')}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('calendar.workflow_desc', 'Lëvizni pacientët nga rezervimi te check-in, konsultimi dhe përfundimi.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {statusWorkflow.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.status} className="flex items-center gap-2">
                  <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor(step.status)}`}>
                    <Icon className="h-3.5 w-3.5" />
                    {step.label}
                  </span>
                  {index < statusWorkflow.length - 1 && <ChevronRight className="h-4 w-4 text-slate-300" />}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Drag-and-drop hint */}
      <div className="bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl px-4 py-2.5 text-xs text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
        <GripVertical className="w-4 h-4 flex-shrink-0" />
        <span><strong>Tërhiqni një takim dhe lëreni në një ditë tjetër</strong> për ta riplanifikuar menjëherë. Koha e takitive mbahet e njëjtë.</span>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {loading ? (
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-slate-700 shadow-sm overflow-hidden">
            {/* Navigation bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-sky-600" />
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {view === 'month' ? monthName : formatDate(selectedDate)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={view === 'month' ? handlePrevMonth : () => setSelectedDate(new Date(selectedDate.getTime() - 86400000))}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
                  aria-label={t('calendar.prev_month', 'Muaji i mëparshëm')}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={handleToday}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('common.today', 'Sot')}
                </button>
                <button
                  onClick={view === 'month' ? handleNextMonth : () => setSelectedDate(new Date(selectedDate.getTime() + 86400000))}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
                  aria-label={t('calendar.next_month', 'Muaji i ardhshëm')}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Month View Grid with Drag & Drop */}
            {view === 'month' && (
              <div className="flex flex-col">
                <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800">
                  {dayNames.map((d, i) => (
                    <div key={i} className="py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {/* Empty cells for days before month start */}
                  {Array.from({ length: firstDay }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-36 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 opacity-40"></div>
                  ))}
                  {/* Day cells with droppable areas */}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const loopDate = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), day);
                    const dateStr = loopDate.toDateString();
                    const dayAppts = filteredAppointments.filter(
                      (a) => {
                        const aDate = new Date(a.scheduled_at);
                        return aDate.getFullYear() === loopDate.getFullYear() &&
                          aDate.getMonth() === loopDate.getMonth() &&
                          aDate.getDate() === loopDate.getDate();
                      }
                    );
                    const isToday = new Date().toDateString() === dateStr;
                    const isSelected = selectedDate.toDateString() === dateStr;

                    return (
                      <DroppableDayCell
                        key={`day-${day}`}
                        day={day}
                        monthYear={displayedMonth}
                        dayAppts={dayAppts}
                        isToday={isToday}
                        isSelected={isSelected}
                        onSelect={handleSelectDay}
                        lang={lang}
                        dragLoading={dragLoading}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Day View list */}
            {view === 'day' && (
              <div className="p-6 space-y-4">
                <h3 className="text-sm font-bold uppercase text-slate-400 tracking-wider">
                  {t('calendar.daily_schedule', 'Takimet e ditës')}
                </h3>

                {dailyAppointments.length === 0 ? (
                  <div className="py-16 text-center text-slate-400">
                    {t('calendar.no_appointments_day', 'Nuk ka takime të planifikuara për këtë ditë.')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dailyAppointments.map((appt) => (
                      <div
                        key={appt.id}
                        onClick={() => setSelectedAppt(appt)}
                        className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-indigo-500 cursor-pointer transition-all"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-900/20 flex items-center justify-center text-sky-600">
                            <Stethoscope className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-slate-900 dark:text-white">{appt.patient?.full_name}</h4>
                            <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatTime(appt.scheduled_at)} ({appt.duration_minutes}m)
                              </span>
                              <span>·</span>
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3" />
                                Dr. {appt.doctor?.first_name} {appt.doctor?.last_name}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <QuickStatusButton appt={appt} />
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(appt.status)}`}>
                            {appt.status.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Drag Overlay */}
        <DragOverlay dropAnimation={null}>
          {activeDragAppt ? (
            <div className="bg-sky-600 text-white text-xs font-semibold px-3 py-2 rounded-lg shadow-xl flex items-center gap-2 cursor-grabbing">
              <GripVertical className="w-3.5 h-3.5" />
              {formatTime(activeDragAppt.scheduled_at)} {activeDragAppt.patient?.full_name}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Book Appointment Modal */}
      {isBookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-heading)' }}>
                {t('calendar.book_title', 'Rezervo Takim të Ri')}
              </h2>
              <button onClick={() => setIsBookModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBookSubmit} className="p-6 space-y-4">
              {submitError && (
                <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
                  {submitError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.patient_label', 'Pacienti *')}</label>
                <select
                  required
                  name="patient_id"
                  value={bookForm.patient_id}
                  onChange={(e) => setBookForm({ ...bookForm, patient_id: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                >
                  <option value="">{t('calendar.select_patient', '-- Zgjidh Pacientin --')}</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.national_id || p.phone || t('calendar.no_id')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.doctor_label', 'Mjeku *')}</label>
                <select
                  required
                  name="doctor_id"
                  value={bookForm.doctor_id}
                  onChange={(e) => setBookForm({ ...bookForm, doctor_id: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                >
                  <option value="">{t('calendar.select_doctor', '-- Zgjidh Mjekun --')}</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      Dr. {d.first_name} {d.last_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.date', 'Data *')}</label>
                  <input
                    type="date"
                    required
                    value={bookForm.date}
                    onChange={(e) => setBookForm({ ...bookForm, date: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.time', 'Koha *')}</label>
                  <input
                    type="time"
                    required
                    value={bookForm.time}
                    onChange={(e) => setBookForm({ ...bookForm, time: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1.5 col-span-1">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.duration', 'Kohëzgjatja *')}</label>
                  <input
                    type="number"
                    required
                    min={5}
                    value={bookForm.duration_minutes}
                    onChange={(e) => setBookForm({ ...bookForm, duration_minutes: Number(e.target.value) })}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.reason', 'Arsyeja')}</label>
                  <input
                    type="text"
                    value={bookForm.reason}
                    onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })}
                    placeholder={t('calendar.reason_placeholder')}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.notes', 'Shënime Shtesë')}</label>
                <textarea
                  name="notes"
                  rows={2}
                  value={bookForm.notes}
                  onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsBookModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('common.cancel', 'Anulo')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('calendar.book_btn', 'Rezervo')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Appointment Detail Modal */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-md font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-heading)' }}>
                {t('calendar.details_title', 'Detajet e Takimit')}
              </h2>
              <button onClick={() => setSelectedAppt(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedAppt.patient?.full_name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    NID: {selectedAppt.patient?.national_id || '-'} · DOB: {formatDate(selectedAppt.patient?.date_of_birth)}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(selectedAppt.status)}`}>
                  {selectedAppt.status}
                </span>
              </div>

              <div className="space-y-3 bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <Clock className="w-4 h-4 text-sky-500" />
                  <span>{formatDateTime(selectedAppt.scheduled_at)} ({selectedAppt.duration_minutes}m)</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <Stethoscope className="w-4 h-4 text-sky-500" />
                  <span>Dr. {selectedAppt.doctor?.first_name} {selectedAppt.doctor?.last_name}</span>
                </div>
                {selectedAppt.reason && (
                  <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
                    <ClipboardList className="w-4 h-4 text-sky-500 mt-0.5" />
                    <div>
                      <p className="font-semibold text-xs text-slate-400">{t('calendar.reason_label', 'ARSYEJA')}</p>
                      <p className="mt-0.5">{selectedAppt.reason}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  disabled={updatingStatus}
                  onClick={() => handleDeleteAppointment(selectedAppt.id)}
                  className="flex items-center gap-1.5 text-xs text-red-500 hover:text-red-700 font-bold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('calendar.delete_title', 'Fshi')}
                </button>

                {!terminalStatuses.has(selectedAppt.status) && (
                  <button
                    onClick={() => openReschedule(selectedAppt)}
                    className="flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-800 font-bold transition-colors"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    {t('calendar.reschedule', 'Riplanifiko')}
                  </button>
                )}

                <button
                  onClick={() => setSelectedAppt(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-400 hover:bg-slate-200 transition-colors"
                >
                  {t('common.close', 'Mbyll')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {isRescheduleOpen && rescheduleAppt && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-heading)' }}>
                {t('calendar.reschedule_title', 'Riplanifiko Takimin')}
              </h2>
              <button onClick={() => setIsRescheduleOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="p-6 space-y-4">
              {rescheduleError && (
                <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
                  {rescheduleError}
                </div>
              )}

              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pacienti: <strong>{rescheduleAppt.patient?.full_name}</strong>
              </p>
              <p className="text-xs text-slate-400">
                Aktualisht: {formatDateTime(rescheduleAppt.scheduled_at)}
              </p>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.date', 'Data')}</label>
                  <input
                    type="date"
                    required
                    value={rescheduleForm.date}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, date: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('calendar.time', 'Koha')}</label>
                  <input
                    type="time"
                    required
                    value={rescheduleForm.time}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, time: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRescheduleOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('common.cancel', 'Anulo')}
                </button>
                <button
                  type="submit"
                  disabled={rescheduleSubmitting}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
                >
                  {rescheduleSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('calendar.reschedule_btn', 'Riplanifiko')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          confirmAction?.();
          setConfirmOpen(false);
        }}
        title={confirmTitle}
        message={confirmMessage}
      />
    </div>
  );
}
