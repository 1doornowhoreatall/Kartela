'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { ArrowLeft, FlaskConical, Loader2, Plus, Trash2 } from 'lucide-react';
import '@/lib/i18n';

export default function NewLabOrderPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [notes, setNotes] = useState('');
  const [tests, setTests] = useState<string[]>(['']);

  useEffect(() => {
    async function loadData() {
      try {
        const [pRes, uRes] = await Promise.all([
          apiClient.get('/patients'),
          apiClient.get('/users'),
        ]);
        setPatients(pRes.data?.data || pRes.data || []);
        setDoctors((uRes.data?.data || uRes.data || []).filter((u: any) => u.role === 'DOCTOR' || u.role === 'CLINIC_OWNER'));
      } catch {
        toast.error(t('labs.failed_load_people', 'Failed to load patients or doctors'));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleAddTest = () => setTests([...tests, '']);
  const handleRemoveTest = (idx: number) => setTests(tests.filter((_, i) => i !== idx));
  const handleTestChange = (idx: number, value: string) => {
    const newTests = [...tests];
    newTests[idx] = value;
    setTests(newTests);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !selectedDoctor) {
      toast.error(t('labs.select_patient_doctor_error'));
      return;
    }
    const validTests = tests.filter((t) => t.trim());
    if (validTests.length === 0) {
      toast.error(t('labs.add_at_least_one_test_error'));
      return;
    }

    try {
      setSubmitting(true);
      await apiClient.post('/labs/orders', {
        patient_id: selectedPatient,
        doctor_id: selectedDoctor,
        notes: notes || undefined,
        tests: validTests.map((name) => ({ test_name: name })),
      });
      toast.success(t('labs.create_success'), t('labs.create_success_title'));
      router.push('/dashboard/labs');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('labs.create_failed'));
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
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center gap-4">
          <Link href="/dashboard/labs" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
              {t('labs.new_order')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{t('labs.subtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-sky-50 flex items-center justify-center">
              <FlaskConical className="h-5 w-5 text-sky-600" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Order Details</h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('labs.patient_label')} *</label>
            <select
              required
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">{t('labs.select_patient')}</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.national_id || p.phone || t('labs.no_id')})</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('labs.ordering_doctor_label')} *</label>
            <select
              required
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">{t('labs.select_doctor')}</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('labs.notes_label')}</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('labs.tests_label')}</h3>
              <button
                type="button"
                onClick={handleAddTest}
                className="flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-500"
              >
                <Plus className="w-3.5 h-3.5" /> {t('labs.add_test')}
              </button>
            </div>
            {tests.map((test, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder={t('labs.test_name_placeholder')}
                  value={test}
                  onChange={(e) => handleTestChange(idx, e.target.value)}
                  className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {tests.length > 1 && (
                  <button type="button" onClick={() => handleRemoveTest(idx)} className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Link href="/dashboard/labs" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition">
              {t('labs.cancel')}
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition-all shadow-md"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('labs.create_order')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
