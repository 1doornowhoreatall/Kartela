'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2, UserPlus } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

const ROLE_LABELS: Record<string, string> = {
  CLINIC_OWNER: 'Clinic Owner',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  RECEPTIONIST: 'Receptionist',
  LABORATORY_STAFF: 'Lab Staff',
  ACCOUNTANT: 'Accountant',
  PATIENT: 'Patient (portal)',
};

export default function AdminCreateUserPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [tenants, setTenants] = useState<any[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [patients, setPatients] = useState<any[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [formData, setFormData] = useState({
    tenant_id: '',
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'DOCTOR',
    patient_id: '',
    password: '',
  });

  useEffect(() => {
    adminApiClient
      .get('/admin/tenants')
      .then((res) => {
        const list = res.data || [];
        setTenants(list);
        const preset = new URLSearchParams(window.location.search).get('tenant');
        if (preset && list.some((x: any) => x.id === preset)) {
          setFormData((prev) => ({ ...prev, tenant_id: preset, role: 'CLINIC_OWNER' }));
        }
      })
      .catch(() => toast.error(t('admin.users.failed_load_clinics')))
      .finally(() => setLoadingTenants(false));
  }, []);

  // Patient picker is only relevant for a PATIENT account. Ignore stale
  // responses when the admin changes clinics quickly.
  useEffect(() => {
    if (formData.role !== 'PATIENT' || !formData.tenant_id) {
      setPatients([]);
      setLoadingPatients(false);
      return;
    }
    let active = true;
    setPatients([]);
    setLoadingPatients(true);
    adminApiClient
      .get(`/admin/tenants/${formData.tenant_id}/patients`)
      .then((res) => {
        if (active) setPatients(res.data || []);
      })
      .catch(() => {
        if (!active) return;
        setPatients([]);
        toast.error('Could not load patients for this clinic');
      })
      .finally(() => {
        if (active) setLoadingPatients(false);
      });
    return () => { active = false; };
  }, [formData.tenant_id, formData.role]);

  const handlePatientPick = (patientId: string) => {
    const patient = patients.find((p) => p.id === patientId);
    setFormData((prev) => ({
      ...prev,
      patient_id: patientId,
      first_name: patient ? String(patient.full_name || '').split(' ')[0] || prev.first_name : prev.first_name,
      last_name: patient
        ? String(patient.full_name || '').split(' ').slice(1).join(' ') || prev.last_name
        : prev.last_name,
      phone: patient?.phone || prev.phone,
      email: patient?.email || prev.email,
    }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const resetsPatient = e.target.name === 'tenant_id' || e.target.name === 'role';
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
      ...(resetsPatient ? { patient_id: '' } : {}),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const { patient_id, ...rest } = formData;
      await adminApiClient.post('/admin/users', {
        ...rest,
        ...(formData.role === 'PATIENT' ? { patient_id } : {}),
      });
      toast.success(t('admin.users.user_created'));
      router.push('/admin/users');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.users.failed_create'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link
          href="/admin/users"
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> {t('admin.users.back')}
        </Link>
        <h1 className="text-2xl font-bold text-white">{t('admin.users.create_user')}</h1>
      </div>

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
              <UserPlus className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('admin.users.user_information')}</h2>
              <p className="text-sm text-slate-400">{t('admin.users.create_across')}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">{t('admin.users.clinic')}</label>
            <select
              name="tenant_id"
              required
              value={formData.tenant_id}
              onChange={handleChange}
              disabled={loadingTenants}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none disabled:opacity-50"
            >
              <option value="">{loadingTenants ? t('admin.dashboard.loading') : t('admin.users.select_clinic')}</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.first_name')}</label>
              <input
                type="text"
                name="first_name"
                required
                value={formData.first_name}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.last_name')}</label>
              <input
                type="text"
                name="last_name"
                required
                value={formData.last_name}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.email_label')}</label>
              <input
                type="email"
                name="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.phone')}</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.role_label')}</label>
              <select
                name="role"
                required
                value={formData.role}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {Object.entries(ROLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.temp_password')}</label>
              <input
                type="password"
                name="password"
                required
                minLength={12}
                value={formData.password}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          {formData.role === 'PATIENT' && (
            <div className="space-y-1.5 rounded-lg border border-sky-900/60 bg-sky-950/30 p-4">
              <label className="text-sm font-medium text-slate-200">
                Linked patient record <span className="text-red-400">*</span>
              </label>
              <select
                name="patient_id"
                required
                value={formData.patient_id}
                onChange={(e) => handlePatientPick(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="">
                  {loadingPatients ? 'Loading patients…' : formData.tenant_id ? 'Select a patient…' : 'Select a clinic first'}
                </option>
                {patients.map((p) => {
                  const linked = (p.linked_users || []).length > 0;
                  return (
                    <option key={p.id} value={p.id} disabled={linked}>
                      {p.full_name}
                      {p.phone ? ` · ${p.phone}` : ''}
                      {linked ? ` · already has portal (${p.linked_users[0].email})` : ''}
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-slate-400">
                The account is linked to this patient record and can only see that patient&apos;s own data.
                No email is sent — share the temporary password securely; the patient signs in at /login.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/users"
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            {t('admin.users.cancel')}
          </Link>
            <button
            type="submit"
            disabled={submitting || (formData.role === 'PATIENT' && (!formData.patient_id || loadingPatients))}
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-600 transition disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('admin.users.create_user')}
          </button>
        </div>
      </form>
    </div>
  );
}
