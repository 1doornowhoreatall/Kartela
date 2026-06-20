'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { unwrapList, isUuid } from '@/lib/api-helpers';
import { toast } from '@/store/use-toast-store';
import { ArrowLeft, Loader2, Pill, Plus, Trash2 } from 'lucide-react';
import '@/lib/i18n';

export default function NewPrescriptionPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState('');
  const [items, setItems] = useState<any[]>([
    { medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' },
  ]);

  useEffect(() => {
    async function loadPatients() {
      try {
        const res = await apiClient.get('/patients', { params: { limit: 100 } });
        setPatients(unwrapList(res));
      } catch {
        toast.error(t('prescriptions.failed_load_patients', 'Failed to load patients'));
      } finally {
        setLoading(false);
      }
    }
    loadPatients();
  }, []);

  const handleAddItem = () => {
    setItems([...items, { medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' }]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleItemChange = (idx: number, field: string, value: string) => {
    const newItems = [...items];
    newItems[idx][field] = value;
    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUuid(selectedPatient)) {
      toast.error(t('prescriptions.select_patient_error'));
      return;
    }
    if (items.some((item) => !item.medication_name.trim() || !item.dosage.trim() || !item.frequency.trim())) {
      toast.error(t('prescriptions.fill_medication_names_error'));
      return;
    }
    if (items.some((item) => !item.duration_days || Number(item.duration_days) < 1)) {
      toast.error(t('prescriptions.duration_required_error', 'Enter a valid duration in days for each medication'));
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        patient_id: selectedPatient,
        items: items.map((item) => ({
          medication_name: item.medication_name.trim(),
          dosage: item.dosage.trim(),
          frequency: item.frequency.trim(),
          duration_days: parseInt(String(item.duration_days), 10),
          instructions: item.instructions?.trim() || undefined,
          active_ingredient: item.active_ingredient?.trim() || undefined,
        })),
      };
      await apiClient.post('/prescriptions', payload);
      toast.success(t('prescriptions.create_success'), t('prescriptions.create_success_title'));
      router.push('/dashboard/prescriptions');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('prescriptions.create_failed'));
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
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center gap-4">
          <Link href="/dashboard/prescriptions" className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 transition">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
              {t('prescriptions.new_prescription')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{t('prescriptions.subtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-sky-50 flex items-center justify-center">
              <Pill className="h-5 w-5 text-sky-600" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Prescription Details</h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('prescriptions.patient_label')} *</label>
            <select
              required
              value={selectedPatient}
              onChange={(e) => setSelectedPatient(e.target.value)}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <option value="">{t('prescriptions.select_patient')}</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.national_id || p.phone || t('prescriptions.no_id')})</option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('prescriptions.medications')}</h3>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-500"
              >
                <Plus className="w-3.5 h-3.5" /> {t('prescriptions.add_medication')}
              </button>
            </div>

            {items.map((item, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{t('prescriptions.medication_number', { number: idx + 1 })}</span>
                  {items.length > 1 && (
                    <button type="button" onClick={() => handleRemoveItem(idx)} className="text-red-500 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder={t('prescriptions.medication_name_placeholder')}
                    required
                    value={item.medication_name}
                    onChange={(e) => handleItemChange(idx, 'medication_name', e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="text"
                    placeholder={t('prescriptions.dosage_placeholder')}
                    required
                    value={item.dosage}
                    onChange={(e) => handleItemChange(idx, 'dosage', e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="text"
                    placeholder={t('prescriptions.frequency_placeholder')}
                    required
                    value={item.frequency}
                    onChange={(e) => handleItemChange(idx, 'frequency', e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <input
                    type="number"
                    placeholder={t('prescriptions.duration_placeholder')}
                    required
                    min={1}
                    value={item.duration_days}
                    onChange={(e) => handleItemChange(idx, 'duration_days', e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <input
                  type="text"
                  placeholder={t('prescriptions.instructions_placeholder')}
                  value={item.instructions}
                  onChange={(e) => handleItemChange(idx, 'instructions', e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Link href="/dashboard/prescriptions" className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition">
              {t('prescriptions.cancel')}
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 transition-all shadow-md"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('prescriptions.create_prescription')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
