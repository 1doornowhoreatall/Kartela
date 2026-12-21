'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2, UserCog } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

const ROLE_LABELS: Record<string, string> = {
  CLINIC_OWNER: 'Clinic Owner',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  RECEPTIONIST: 'Receptionist',
  LABORATORY_STAFF: 'Lab Staff',
  ACCOUNTANT: 'Accountant',
};
const ASSIGNABLE_ROLES = Object.keys(ROLE_LABELS);

export default function AdminEditUserPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    tenant_id: '',
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'DOCTOR',
    is_active: true,
    password: '',
  });
  const roleLocked = !ASSIGNABLE_ROLES.includes(formData.role);

  useEffect(() => {
    Promise.all([adminApiClient.get('/admin/users'), adminApiClient.get('/admin/tenants')])
      .then(([usersRes, tenantsRes]) => {
        const user = (usersRes.data || []).find((u: any) => u.id === id);
        if (!user) {
          toast.error(t('admin.users.user_not_found'));
          router.push('/admin/users');
          return;
        }
        setTenants(tenantsRes.data || []);
        setFormData({
          tenant_id: user.tenant_id || '',
          email: user.email || '',
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          phone: user.phone || '',
          role: user.role || 'DOCTOR',
          is_active: user.is_active ?? true,
          password: '',
        });
      })
      .catch(() => toast.error(t('admin.users.failed_load')))
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, type, value } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      // PATIENT and SUPER_ADMIN are not in AdminCreatableRole. Sending their
      // role back would fail DTO validation, so leave role/tenant untouched.
      const payload: any = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        phone: formData.phone || undefined,
        is_active: formData.is_active,
      };
      if (!roleLocked) {
        payload.tenant_id = formData.tenant_id;
        payload.role = formData.role;
      }
      if (formData.password) payload.password = formData.password;

      await adminApiClient.patch(`/admin/users/${id}`, payload);
      toast.success(t('admin.users.user_updated'));
      router.push('/admin/users');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.users.failed_update'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link
          href="/admin/users"
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> {t('admin.users.back')}
        </Link>
        <h1 className="text-2xl font-bold text-white">{t('admin.users.edit_user')}</h1>
      </div>

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
              <UserCog className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('admin.users.user_information')}</h2>
              <p className="text-sm text-slate-400">{t('admin.users.update_details')}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">{t('admin.users.clinic')}</label>
            <select
              name="tenant_id"
              value={formData.tenant_id}
              onChange={handleChange}
              disabled={roleLocked}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {formData.tenant_id && !tenants.some((tenant) => tenant.id === formData.tenant_id) && (
                <option value={formData.tenant_id}>Current clinic</option>
              )}
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
              ))}
            </select>
            {roleLocked && (
              <p className="text-[11px] text-slate-500">
                {formData.role === 'PATIENT'
                  ? 'This portal account stays linked to its patient record and current clinic; clinic and role cannot be changed.'
                  : 'This account\'s role is not managed from the platform panel; clinic and role stay fixed.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.first_name')}</label>
              <input
                type="text"
                name="first_name"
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
                value={formData.last_name}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.email')}</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                disabled
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-400 cursor-not-allowed"
              />
              <p className="text-xs text-slate-500">{t('admin.users.email_cannot_change')}</p>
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
              <label className="text-sm font-medium text-slate-300">{t('admin.users.role')}</label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
              disabled={roleLocked}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {roleLocked && (
                  <option value={formData.role}>{formData.role} — managed by clinic</option>
                )}
                {Object.entries(ROLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.users.new_password')}</label>
              <input
                type="password"
                name="password"
                minLength={12}
                value={formData.password}
                onChange={handleChange}
                placeholder={t('admin.users.leave_blank')}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              name="is_active"
              id="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-sky-500 focus:ring-sky-500"
            />
            <label htmlFor="is_active" className="text-sm font-medium text-slate-300">
              {t('admin.users.active')}
            </label>
          </div>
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
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-600 transition disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('admin.users.save_changes')}
          </button>
        </div>
      </form>
    </div>
  );
}
