'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { Loader2, ArrowRight } from 'lucide-react';
import '@/lib/i18n';
import { useSessionStore } from '@/store/use-session-store';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  CLINIC_OWNER: 'Clinic Owner',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  RECEPTIONIST: 'Receptionist',
  LABORATORY_STAFF: 'Lab Staff',
  ACCOUNTANT: 'Accountant',
};

export default function NewUserPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user: actor } = useSessionStore();
  const assignableRoles = Object.entries(ROLE_LABELS).filter(([key]) => {
    if (key === 'SUPER_ADMIN' || key === 'CLINIC_OWNER') return actor?.role === 'SUPER_ADMIN';
    return true;
  });

  const [formData, setFormData] = useState({
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'DOCTOR',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await apiClient.post('/users', formData);
      toast.success(t('users.create_success'), t('common.success'));
      router.push('/dashboard/users');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('users.add_user')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('users.add_user_subtitle')}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">First Name</label>
                <input type="text" required value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">Last Name</label>
                <input type="text" required value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">Email</label>
              <input type="email" required value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">Phone</label>
              <input type="text" value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+355..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">Role</label>
              <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500">
                {assignableRoles.map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">Temporary Password</label>
              <input type="password" required minLength={8} value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
              <p className="text-[10px] text-slate-400">
                Min. 8 characters with uppercase, lowercase, number and symbol. Not forced to change on first sign-in — share it securely.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => router.push('/dashboard/users')}
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={submitting}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-sky-600 hover:to-teal-600 disabled:opacity-50">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                  <>{t('common.create')}<ArrowRight className="h-4 w-4" /></>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
