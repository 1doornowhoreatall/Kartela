'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { ArrowLeft, Calendar, Loader2 } from 'lucide-react';
import '@/lib/i18n';

export default function NewAppointmentPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bookForm, setBookForm] = useState({
    patient_id: '',
    doctor_id: '',
    date: new Date().toISOString().split('T')[0],
    time: '09:00',
    duration_minutes: 30,
    reason: '',
    notes: '',
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [patientsRes, usersRes] = await Promise.all([
          apiClient.get('/patients'),
          apiClient.get('/users'),
        ]);
        setPatients(patientsRes.data?.data || patientsRes.data || []);
        setDoctors((usersRes.data?.data || usersRes.data || []).filter((u: any) => u.role === 'DOCTOR' || u.role === 'CLINIC_OWNER'));
      } catch {
        toast.error(t('appointments.failed_load_people', 'Failed to load patients or doctors'));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setBookForm({ ...bookForm, [name]: name === 'duration_minutes' ? Number(value) : value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const scheduledAt = new Date(`${bookForm.date}T${bookForm.time}:00`).toISOString();
      await apiClient.post('/appointments', {
        patient_id: bookForm.patient_id,
        doctor_id: bookForm.doctor_id,
        scheduled_at: scheduledAt,
        duration_minutes: Number(bookForm.duration_minutes),
        reason: bookForm.reason || undefined,
        notes: bookForm.notes || undefined,
      });
      toast.success(t('appointments.book_success', 'Appointment booked successfully'));
      router.push('/dashboard/calendar');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('appointments.book_failed', 'Failed to book appointment'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center gap-4">
          <Link href="/dashboard/calendar" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
              {t('calendar.book_title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{t('calendar.subtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-sky-50 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-sky-600" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Appointment Details</h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('calendar.patient_label')} *</label>
            <select
              name="patient_id"
              required
              value={bookForm.patient_id}
              onChange={handleChange}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">{t('calendar.select_patient')}</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.national_id || p.phone || 'No ID'})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('calendar.doctor_label')} *</label>
            <select
              name="doctor_id"
              required
              value={bookForm.doctor_id}
              onChange={handleChange}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">{t('calendar.select_doctor')}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">{t('calendar.date')} *</label>
              <input
                type="date"
                name="date"
                required
                value={bookForm.date}
                onChange={handleChange}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">{t('calendar.time')} *</label>
              <input
                type="time"
                name="time"
                required
                value={bookForm.time}
                onChange={handleChange}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5 col-span-1">
              <label className="text-xs font-semibold text-slate-500">{t('calendar.duration')} *</label>
              <input
                type="number"
                name="duration_minutes"
                required
                min={5}
                value={bookForm.duration_minutes}
                onChange={handleChange}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <label className="text-xs font-semibold text-slate-500">{t('calendar.reason')}</label>
              <input
                type="text"
                name="reason"
                value={bookForm.reason}
                onChange={handleChange}
                placeholder={t('calendar.reason_placeholder')}
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('calendar.notes')}</label>
            <textarea
              name="notes"
              rows={3}
              value={bookForm.notes}
              onChange={handleChange}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Link href="/dashboard/calendar" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition">
              {t('common.cancel')}
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition-all shadow-md"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('calendar.book_btn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
