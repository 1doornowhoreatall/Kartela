'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { Loader2, ArrowRight, Save, CheckCircle } from 'lucide-react';
import '@/lib/i18n';

type SectionKey = 'personal' | 'identification' | 'insurance' | 'emergency';

interface SectionStatus {
  saved: boolean;
  saving: boolean;
  error: string;
}

export default function NewPatientPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [formData, setFormData] = useState({
    full_name: '',
    date_of_birth: '',
    gender: 'Male',
    national_id: '',
    passport_number: '',
    phone: '',
    email: '',
    address: '',
    insurance_provider: '',
    insurance_policy_number: '',
    emergency_name: '',
    emergency_phone: '',
    emergency_relation: '',
  });

  const [patientId, setPatientId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [sectionStatus, setSectionStatus] = useState<Record<SectionKey, SectionStatus>>({
    personal: { saved: false, saving: false, error: '' },
    identification: { saved: false, saving: false, error: '' },
    insurance: { saved: false, saving: false, error: '' },
    emergency: { saved: false, saving: false, error: '' },
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const updateSectionStatus = (section: SectionKey, update: Partial<SectionStatus>) => {
    setSectionStatus(prev => ({ ...prev, [section]: { ...prev[section], ...update } }));
  };

  // Step 1: Create patient with just name (minimal required data)
  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim()) return;
    try {
      setCreating(true);
      setCreateError('');

      const payload = {
        full_name: formData.full_name,
        date_of_birth: formData.date_of_birth || undefined,
        gender: formData.gender,
      };

      const res = await apiClient.post('/patients', payload);
      if (res.data?.id) {
        setPatientId(res.data.id);
        updateSectionStatus('personal', { saved: true });
      }
    } catch (err: any) {
      setCreateError(
        err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message) ? err.response.data.message.join(', ') : '') ||
        'Failed to create patient'
      );
    } finally {
      setCreating(false);
    }
  };

  // Independent section save (for already-created patient)
  const handleSaveSection = async (section: SectionKey) => {
    if (!patientId) return;
    updateSectionStatus(section, { saving: true, error: '' });

    try {
      let payload: any = {};
      switch (section) {
        case 'personal':
          payload = {
            full_name: formData.full_name,
            date_of_birth: formData.date_of_birth || undefined,
            gender: formData.gender,
          };
          break;
        case 'identification':
          payload = {
            national_id: formData.national_id || undefined,
            passport_number: formData.passport_number || undefined,
            phone: formData.phone || undefined,
            email: formData.email || undefined,
            address: formData.address || undefined,
          };
          break;
        case 'insurance':
          payload = {
            insurance_provider: formData.insurance_provider || undefined,
            insurance_policy_number: formData.insurance_policy_number || undefined,
          };
          break;
        case 'emergency':
          payload = {
            emergency_name: formData.emergency_name || undefined,
            emergency_phone: formData.emergency_phone || undefined,
            emergency_relation: formData.emergency_relation || undefined,
          };
          break;
      }

      await apiClient.patch(`/patients/${patientId}`, payload);
      updateSectionStatus(section, { saved: true, saving: false });
    } catch (err: any) {
      const errMsg = err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message) ? err.response.data.message.join(', ') : '') ||
        'Failed to save';
      updateSectionStatus(section, { saving: false, error: errMsg });
    }
  };

  // Finalize: navigate away
  const handleFinish = () => {
    if (patientId) {
      router.push(`/dashboard/patients/${patientId}`);
    } else {
      router.push('/dashboard/patients');
    }
  };

  const renderSectionSaveButton = (section: SectionKey, label: string) => {
    const status = sectionStatus[section];
    return (
      <div className="flex items-center gap-2">
        {status.saved && !status.saving && (
          <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
            <CheckCircle className="h-3.5 w-3.5" />
            {t('common.saved', 'Saved')}
          </span>
        )}
        {status.error && (
          <span className="text-xs text-red-500">{status.error}</span>
        )}
        <button
          type="button"
          onClick={() => handleSaveSection(section)}
          disabled={status.saving || !patientId}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {status.saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {label}
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('patients.register_title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('patients.register_subtitle', 'Register a new patient in the system')}
          </p>
        </div>

        {/* Step 1: Create patient with minimal data */}
        {!patientId ? (
          <form onSubmit={handleCreatePatient} className="space-y-6">
            {createError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
                {createError}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t('patients.personal_details')}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.full_name')} *</label>
                  <input type="text" name="full_name" required value={formData.full_name} onChange={handleChange}
                    placeholder={t('patients.full_name_placeholder')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.date_of_birth')}</label>
                  <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.gender')}</label>
                  <select name="gender" value={formData.gender} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500">
                    <option value="Male">{t('patients.gender_male')}</option>
                    <option value="Female">{t('patients.gender_female')}</option>
                    <option value="Other">{t('patients.gender_other')}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
              <button type="button" onClick={() => router.back()}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={creating}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-sky-600 hover:to-teal-600 disabled:opacity-50">
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  <>{t('patients.create_continue', 'Create & Continue')}<ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* Step 2: Patient created — fill in sections independently */
          <div className="space-y-8">
            {/* Success banner */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
              <p className="text-sm font-medium text-emerald-700">
                {t('patients.created_success', 'Patient created successfully. Fill in additional details below.')}
              </p>
            </div>

            {/* Section: Personal Details (already saved) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('patients.personal_details')}
                </h3>
                {renderSectionSaveButton('personal', t('patients.save_section', 'Save'))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.full_name')}</label>
                  <input type="text" name="full_name" value={formData.full_name} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.date_of_birth')}</label>
                  <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.gender')}</label>
                  <select name="gender" value={formData.gender} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500">
                    <option value="Male">{t('patients.gender_male')}</option>
                    <option value="Female">{t('patients.gender_female')}</option>
                    <option value="Other">{t('patients.gender_other')}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section: Identification & Contact */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('patients.identification_contact')}
                </h3>
                {renderSectionSaveButton('identification', t('patients.save_section', 'Save'))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.national_id')}</label>
                  <input type="text" name="national_id" value={formData.national_id} onChange={handleChange}
                    placeholder="p.sh. I12345678A"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.passport_number')}</label>
                  <input type="text" name="passport_number" value={formData.passport_number} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.phone')}</label>
                  <input type="text" name="phone" value={formData.phone} onChange={handleChange}
                    placeholder="+355..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">Email</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange}
                    placeholder="emri@domain.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
              </div>
              <div className="mt-4 space-y-1.5">
                <label className="text-xs font-medium text-slate-500">{t('patients.address')}</label>
                <textarea name="address" rows={2} value={formData.address} onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" ></textarea>
              </div>
            </div>

            {/* Section: Health Insurance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('patients.health_insurance')}
                </h3>
                {renderSectionSaveButton('insurance', t('patients.save_section', 'Save'))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.insurance_provider')}</label>
                  <input type="text" name="insurance_provider" value={formData.insurance_provider} onChange={handleChange}
                    placeholder="p.sh. FSDKSH, INSIG"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.insurance_policy')}</label>
                  <input type="text" name="insurance_policy_number" value={formData.insurance_policy_number} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
              </div>
            </div>

            {/* Section: Emergency Contact */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {t('patients.emergency_contact')}
                </h3>
                {renderSectionSaveButton('emergency', t('patients.save_section', 'Save'))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.emergency_name')}</label>
                  <input type="text" name="emergency_name" value={formData.emergency_name} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.emergency_relation')}</label>
                  <input type="text" name="emergency_relation" value={formData.emergency_relation} onChange={handleChange}
                    placeholder={t('patients.emergency_relation_placeholder')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-500">{t('patients.emergency_phone')}</label>
                  <input type="text" name="emergency_phone" value={formData.emergency_phone} onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
              <button type="button" onClick={() => router.push('/dashboard/patients')}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                {t('common.cancel', 'Done')}
              </button>
              <button type="button" onClick={handleFinish}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-sky-600 hover:to-teal-600">
                {t('patients.view_patient', 'View Patient')}<ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
