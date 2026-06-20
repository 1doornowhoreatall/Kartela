'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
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
 HelpCircle,
UserCheck,
PlayCircle
} from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import Breadcrumbs from '@/components/ui/breadcrumbs';

export default function CalendarPage() {
 const { t, i18n } = useTranslation();
 const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

 const [loading, setLoading] = useState(true);
 const [appointments, setAppointments] = useState<any[]>([]);
 const [patients, setPatients] = useState<any[]>([]);
 const [doctors, setDoctors] = useState<any[]>([]);
 const [error, setError] = useState('');

 // Calendar view states
 const [view, setView] = useState<'month' | 'day'>('month');
 const [currentDate, setCurrentDate] = useState(new Date());

 // Booking Modal states
 const [isBookModalOpen, setIsBookModalOpen] = useState(false);
 const [submitting, setSubmitting] = useState(false);
 const [submitError, setSubmitError] = useState('');
 const [bookForm, setBookForm] = useState({
 patient_id: '',
 doctor_id: '',
 date: new Date().toISOString().split('T')[0],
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

 // Fetch all initial data
 async function fetchCalendarData() {
 try {
 setLoading(true);
 setError('');

 // Fetch appointments
 const apptsRes = await apiClient.get('/appointments');
 setAppointments(apptsRes.data?.data || apptsRes.data || []);

 // Fetch patients for selectors
 const patientsRes = await apiClient.get('/patients');
 setPatients(patientsRes.data?.data || patientsRes.data || []);

 // Fetch doctors (users with clinic owner or doctor roles)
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
 }

 useEffect(() => {
 fetchCalendarData();
 }, []);

 // Helpers for calendar calculation
 const getDaysInMonth = (date: Date) => {
 return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
 };

 const getFirstDayOfMonth = (date: Date) => {
 return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
 };

 const handlePrevMonth = () => {
 setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
 };

 const handleNextMonth = () => {
 setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
 };

 const handleSelectDay = (day: number) => {
 const selected = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
 setCurrentDate(selected);
 setBookForm({
 ...bookForm,
 date: selected.toISOString().split('T')[0],
 });
 setView('day');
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
 
 // Reset & close
 setIsBookModalOpen(false);
 setBookForm({
 ...bookForm,
 patient_id: '',
 doctor_id: '',
 reason: '',
 notes: '',
 });
 
 // Refresh
 fetchCalendarData();
 } catch (err: any) {
 setSubmitError(
 err.response?.data?.message || 
 (Array.isArray(err.response?.data?.message) ? err.response.data.message.join(', ') : '') ||
 t('calendar.failed_book')
 );
 } finally {
 setSubmitting(false);
 }
 };

 // Change Appointment Status
 const handleUpdateStatus = async (apptId: string, newStatus: string) => {
 try {
 setUpdatingStatus(true);
 await apiClient.patch(`/appointments/${apptId}`, { status: newStatus });
 toast.success(t('calendar.status_updated', 'Appointment status updated'));
 setSelectedAppt(null);
 await fetchCalendarData();
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('calendar.status_update_error', 'Failed to update status'));
 } finally {
 setUpdatingStatus(false);
 }
 };

 const statusWorkflow = [
 { status: 'BOOKED', label: t('calendar.booked', 'Booked'), icon: CalendarIcon },
 { status: 'CHECKED_IN', label: t('calendar.check_in', 'Check in'), icon: UserCheck },
 { status: 'IN_CONSULTATION', label: t('calendar.consultation', 'Consultation'), icon: PlayCircle },
 { status: 'COMPLETED', label: t('calendar.complete', 'Complete'), icon: CheckCircle },
 ];

 const terminalStatuses = new Set(['COMPLETED', 'CANCELLED', 'NO_SHOW']);
 const nextStatus = (status: string) => {
 const index = statusWorkflow.findIndex((step) => step.status === status);
 if (index < 0 || index >= statusWorkflow.length - 1) return null;
 return statusWorkflow[index + 1];
 };

 const QuickStatusButton = ({ appt }: { appt: any }) => {
 const next = nextStatus(appt.status);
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

 // Delete/Cancel Appointment
 const handleDeleteAppointment = async (apptId: string) => {
 setConfirmTitle(t('calendar.delete_title', 'Delete Appointment'));
 setConfirmMessage(t('calendar.delete_confirm', 'Are you sure you want to delete this appointment?'));
 setConfirmAction(() => async () => {
 try {
 setUpdatingStatus(true);
 await apiClient.delete(`/appointments/${apptId}`);
 setSelectedAppt(null);
 fetchCalendarData();
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('calendar.delete_error', 'Failed to delete appointment'));
 } finally {
 setUpdatingStatus(false);
 }
 });
 setConfirmOpen(true);
 };

 // Filter appointments for active date selection
 const filterDateKey = currentDate.toDateString();
 const dailyAppointments = appointments.filter(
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
 const daysInMonth = getDaysInMonth(currentDate);
 const firstDay = getFirstDayOfMonth(currentDate);
 const monthName = currentDate.toLocaleString(lang === 'sq' ? 'sq' : 'en', { month: 'long', year: 'numeric' });

 const calendarDays = [];
 // Empty slots for previous month padding
 for (let i = 0; i < firstDay; i++) {
 calendarDays.push(<div key={`empty-${i}`} className="h-28 bg-slate-50 border border-slate-100 opacity-40"></div>);
 }
 // Days of the month
 for (let day = 1; day <= daysInMonth; day++) {
 const loopDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
 const dateStr = loopDate.toDateString();
 const dayAppts = appointments.filter(a => new Date(a.scheduled_at).toDateString() === dateStr);
 const isToday = new Date().toDateString() === dateStr;
 const isSelected = currentDate.toDateString() === dateStr;

 calendarDays.push(
 <div 
 key={`day-${day}`} 
 onClick={() => handleSelectDay(day)}
 className={`h-28 p-2 border border-slate-100 bg-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer relative group ${
 isSelected ? 'ring-2 ring-indigo-500 z-10' : ''
 }`}
 >
 <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
 isToday ? 'bg-sky-500 text-white shadow-md shadow-indigo-500' : 'text-slate-700'
 }`}>
 {day}
 </span>

 {/* Mini indicators */}
 <div className="mt-2 space-y-1 overflow-y-auto max-h-[70%] scrollbar-none">
 {dayAppts.slice(0, 3).map((appt) => (
 <div 
 key={appt.id} 
 className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium border ${
 appt.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' :
 appt.status === 'CANCELLED' ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800' :
 appt.status === 'CHECKED_IN' ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800' :
 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800'
 }`}
 >
 {new Date(appt.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {appt.patient.full_name}
 </div>
 ))}
 {dayAppts.length > 3 && (
 <div className="text-[9px] text-slate-400 font-bold text-center">
 + {dayAppts.length - 3} {t('calendar.more')}
 </div>
 )}
 </div>
 </div>
 );
 }

 return (
 <div className="space-y-6">
 <Breadcrumbs items={[{label: t('calendar.title', 'Calendar')}]} />
 {/* Top action header */}
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div>
 <h1 className="text-2xl font-bold text-slate-900 " style={{ fontFamily: 'var(--font-heading)' }}>
 {t('calendar.title')}
 </h1>
 <p className="text-sm text-slate-500 mt-1">
 {view === 'month' ? monthName : currentDate.toLocaleDateString(lang === 'sq' ? 'sq' : 'en', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
 </p>
 </div>

 <div className="flex items-center gap-3">
 {/* View Toggle */}
 <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200 ">
 <button
 onClick={() => setView('month')}
 className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
 view === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
 }`}
 >
 {t('calendar.month_view')}
 </button>
 <button
 onClick={() => setView('day')}
 className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
 view === 'day' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
 }`}
 >
 {t('calendar.day_view')}
 </button>
 </div>

  <Link 
  href="/dashboard/appointments/new"
  className="flex items-center gap-2 bg-gradient-to-r from-sky-500 to-teal-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-indigo-500 hover:shadow-indigo-500 transition-all duration-300"
 >
  <Plus className="w-4 h-4" />
  {t('calendar.schedule_btn')}
  </Link>
  <button onClick={() => setIsBookModalOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600">
    {t('calendar.book_appointment')}
  </button>
 </div>
 </div>

 {error && (
 <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
 {error}
 </div>
 )}

 <section className="rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
 <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
 <div>
 <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
 {t('calendar.workflow_title', 'Appointment Workflow')}
 </h2>
 <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
 {t('calendar.workflow_desc', 'Move patients from booking to check-in, consultation, and completion without leaving the schedule.')}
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

 {loading ? (
 <div className="flex h-96 items-center justify-center">
 <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
 </div>
 ) : (
 <div className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden">
 {/* Navigation bar */}
 <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 ">
 <div className="flex items-center gap-2">
 <CalendarIcon className="w-5 h-5 text-sky-600 " />
 <span className="font-bold text-slate-800 ">
 {view === 'month' ? monthName : currentDate.toLocaleDateString(lang === 'sq' ? 'sq' : 'en', { month: 'short', day: 'numeric' })}
 </span>
 </div>

 <div className="flex items-center gap-2">
 <button 
 onClick={handlePrevMonth}
 className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 transition-colors"
 >
 <ChevronLeft className="w-4 h-4" />
 </button>
 <button 
 onClick={() => setCurrentDate(new Date())}
 className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
 >
 {t('common.today')}
 </button>
 <button 
 onClick={handleNextMonth}
 className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 transition-colors"
 >
 <ChevronRight className="w-4 h-4" />
 </button>
 </div>
 </div>

 {/* Month View Grid */}
 {view === 'month' && (
 <div className="flex flex-col">
 {/* Day names */}
 <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
 {[t('calendar.sun'), t('calendar.mon'), t('calendar.tue'), t('calendar.wed'), t('calendar.thu'), t('calendar.fri'), t('calendar.sat')].map((d, i) => (
 <div key={i} className="py-2.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
 {d}
 </div>
 ))}
 </div>
 {/* Days grid */}
 <div className="grid grid-cols-7">
 {calendarDays}
 </div>
 </div>
 )}

 {/* Day View list */}
 {view === 'day' && (
 <div className="p-6 space-y-4">
 <h3 className="text-sm font-bold uppercase text-slate-400 tracking-wider">
 {t('calendar.daily_schedule')}
 </h3>
 
 {dailyAppointments.length === 0 ? (
 <div className="py-16 text-center text-slate-400">
 {t('calendar.no_appointments_day')}
 </div>
 ) : (
 <div className="space-y-3">
 {dailyAppointments.map((appt) => (
 <div 
 key={appt.id}
 onClick={() => setSelectedAppt(appt)}
 className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl hover:border-indigo-500 cursor-pointer transition-all"
 >
 <div className="flex items-center gap-4">
 <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600 ">
 <Stethoscope className="w-5 h-5" />
 </div>
 <div>
 <h4 className="font-semibold text-slate-900 ">{appt.patient.full_name}</h4>
 <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
 <span className="flex items-center gap-1">
 <Clock className="w-3 h-3" />
 {new Date(appt.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({appt.duration_minutes}m)
 </span>
 <span>&middot;</span>
 <span className="flex items-center gap-1">
 <User className="w-3 h-3" />
 Dr. {appt.doctor.first_name} {appt.doctor.last_name}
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

 {/* Book Appointment Modal */}
 {isBookModalOpen && (
 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
 <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-xl shadow-2xl">
 <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 ">
 <h2 className="text-lg font-bold text-slate-900 " style={{ fontFamily: 'var(--font-heading)' }}>
 {t('calendar.book_title')}
 </h2>
 <button onClick={() => setIsBookModalOpen(false)} className="text-slate-400 hover:text-white">
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleBookSubmit} className="p-6 space-y-4">
 {submitError && (
 <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
 {submitError}
 </div>
 )}

 {/* Patient Selector */}
 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.patient_label')}
 </label>
 <select
 required
 name="patient_id"
 value={bookForm.patient_id}
 onChange={(e) => setBookForm({ ...bookForm, patient_id: e.target.value })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 "
 >
 <option value="">{t('calendar.select_patient')}</option>
 {patients.map(p => (
 <option key={p.id} value={p.id}>{p.full_name} ({p.national_id || p.phone || t('calendar.no_id')})</option>
 ))}
 </select>
 </div>

 {/* Doctor Selector */}
 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.doctor_label')}
 </label>
 <select
 required
 name="doctor_id"
 value={bookForm.doctor_id}
 onChange={(e) => setBookForm({ ...bookForm, doctor_id: e.target.value })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 "
 >
 <option value="">{t('calendar.select_doctor')}</option>
 {doctors.map(d => (
 <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>
 ))}
 </select>
 </div>

 {/* Date & Time */}
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.date')}
 </label>
 <input
 type="date"
 required
 value={bookForm.date}
 onChange={(e) => setBookForm({ ...bookForm, date: e.target.value })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 />
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.time')}
 </label>
 <input
 type="time"
 required
 value={bookForm.time}
 onChange={(e) => setBookForm({ ...bookForm, time: e.target.value })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 />
 </div>
 </div>

 {/* Duration & Reason */}
 <div className="grid grid-cols-3 gap-4">
 <div className="space-y-1.5 col-span-1">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.duration')}
 </label>
 <input
 type="number"
 required
 min={5}
 value={bookForm.duration_minutes}
 onChange={(e) => setBookForm({ ...bookForm, duration_minutes: Number(e.target.value) })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 />
 </div>

 <div className="space-y-1.5 col-span-2">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.reason')}
 </label>
 <input
 type="text"
 value={bookForm.reason}
 onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })}
 placeholder={t('calendar.reason_placeholder')}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 />
 </div>
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">
 {t('calendar.notes')}
 </label>
 <textarea
 name="notes"
 rows={2}
 value={bookForm.notes}
 onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
 />
 </div>

 <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 ">
 <button
 type="button"
 onClick={() => setIsBookModalOpen(false)}
 className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
 >
 {t('common.cancel')}
 </button>
 <button
 type="submit"
 disabled={submitting}
 className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
 >
 {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
 {t('calendar.book_btn')}
 </button>
 </div>
 </form>
 </div>
 </div>
 )}

 {/* Appointment Detail & Edit Modal */}
 {selectedAppt && (
 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
 <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
 <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
 <h2 className="text-md font-bold text-slate-900 " style={{ fontFamily: 'var(--font-heading)' }}>
 {t('calendar.details_title')}
 </h2>
 <button onClick={() => setSelectedAppt(null)} className="text-slate-400 hover:text-white">
 <X className="w-5 h-5" />
 </button>
 </div>

 <div className="p-6 space-y-6">
 {/* Patient and Status */}
 <div className="flex items-start justify-between gap-4">
 <div>
 <h3 className="text-lg font-bold text-slate-900 ">{selectedAppt.patient.full_name}</h3>
 <p className="text-xs text-slate-500 mt-1">
 NID: {selectedAppt.patient.national_id || '-'} &middot; DOB: {selectedAppt.patient.date_of_birth?.split('T')[0] || '-'}
 </p>
 </div>
 <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(selectedAppt.status)}`}>
 {selectedAppt.status}
 </span>
 </div>

 {/* Time and Doctor */}
 <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 ">
 <div className="flex items-center gap-3 text-sm text-slate-700">
 <Clock className="w-4 h-4 text-sky-500" />
 <span>
 {new Date(selectedAppt.scheduled_at).toLocaleDateString(lang === 'sq' ? 'sq' : 'en', { weekday: 'short', month: 'short', day: 'numeric' })} @ {new Date(selectedAppt.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({selectedAppt.duration_minutes}m)
 </span>
 </div>
 <div className="flex items-center gap-3 text-sm text-slate-700">
 <Stethoscope className="w-4 h-4 text-sky-500" />
 <span>Dr. {selectedAppt.doctor.first_name} {selectedAppt.doctor.last_name}</span>
 </div>
 {selectedAppt.reason && (
 <div className="flex items-start gap-3 text-sm text-slate-700 border-t border-slate-200 pt-2 mt-2">
 <ClipboardList className="w-4 h-4 text-sky-500 mt-0.5" />
 <div>
 <p className="font-semibold text-xs text-slate-400">{t('calendar.reason_label')}</p>
 <p className="mt-0.5">{selectedAppt.reason}</p>
 </div>
 </div>
 )}
 {selectedAppt.notes && (
 <div className="flex items-start gap-3 text-sm text-slate-700">
 <AlertCircle className="w-4 h-4 text-sky-500 mt-0.5" />
 <div>
 <p className="font-semibold text-xs text-slate-400">{t('calendar.notes_label')}</p>
 <p className="mt-0.5">{selectedAppt.notes}</p>
 </div>
 </div>
 )}
 </div>

 {/* Status transition commands */}
 <div className="space-y-3">
 <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
 {t('calendar.change_status')}
 </h4>
 <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900">
 <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
 {statusWorkflow.slice(1).map((step) => {
 const Icon = step.icon;
 const active = selectedAppt.status === step.status;
 return (
 <button
 key={step.status}
 disabled={updatingStatus || active || terminalStatuses.has(selectedAppt.status)}
 onClick={() => handleUpdateStatus(selectedAppt.id, step.status)}
 className={`min-h-11 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 ${
 active
 ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
 : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
 }`}
 >
 <Icon className="h-4 w-4" />
 {step.label}
 </button>
 );
 })}
 </div>
 <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
 <button
 disabled={updatingStatus || terminalStatuses.has(selectedAppt.status)}
 onClick={() => handleUpdateStatus(selectedAppt.id, 'CANCELLED')}
 className="min-h-11 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:bg-slate-950"
 >
 {t('calendar.cancel_status')}
 </button>
 <button
 disabled={updatingStatus || terminalStatuses.has(selectedAppt.status)}
 onClick={() => handleUpdateStatus(selectedAppt.id, 'NO_SHOW')}
 className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
 >
 {t('calendar.no_show')}
 </button>
 </div>
 </div>
 </div>

 {/* Action buttons footer */}
 <div className="flex items-center justify-between pt-4 border-t border-slate-100 ">
 <button
 disabled={updatingStatus}
 onClick={() => handleDeleteAppointment(selectedAppt.id)}
 className="flex items-center gap-1.5 text-xs text-red-500 hover:text-red-700 dark:hover:text-red-400 font-bold transition-colors"
 >
 <Trash2 className="w-3.5 h-3.5" />
 {t('calendar.delete_title')}
 </button>
 <button
 onClick={() => setSelectedAppt(null)}
 className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors"
 >
 {t('common.close')}
 </button>
 </div>
 </div>
 </div>
 </div>
 )}
  
 <ConfirmDialog
 isOpen={confirmOpen}
 onClose={() => setConfirmOpen(false)}
 onConfirm={() => { confirmAction?.(); setConfirmOpen(false); }}
 title={confirmTitle}
 message={confirmMessage}
 />
  </div>
 );
}
