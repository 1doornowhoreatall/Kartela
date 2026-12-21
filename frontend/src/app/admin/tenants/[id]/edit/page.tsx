'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Building2, Loader2 } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

const SUBSCRIPTION_PLANS = ['FREE', 'BASIC', 'PREMIUM'];

export default function AdminEditTenantPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    fiscal_code: '',
    phone: '',
    address: '',
    subscription_plan: 'FREE',
    is_active: true,
  });

  useEffect(() => {
    adminApiClient
      .get('/admin/tenants')
      .then((res) => {
        const tenant = (res.data || []).find((t: any) => t.id === id);
        if (tenant) {
          setFormData({
            name: tenant.name || '',
            email: tenant.email || '',
            fiscal_code: tenant.fiscal_code || '',
            phone: tenant.phone || '',
            address: tenant.address || '',
            subscription_plan: tenant.subscription_plan || 'FREE',
            is_active: tenant.is_active ?? true,
          });
        } else {
          toast.error(t('admin.tenants.clinic_not_found'));
          router.push('/admin/tenants');
        }
      })
      .catch(() => toast.error(t('admin.tenants.failed_load')))
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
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
      await adminApiClient.patch(`/admin/tenants/${id}`, {
        name: formData.name,
        email: formData.email,
        fiscal_code: formData.fiscal_code || undefined,
        phone: formData.phone || undefined,
        address: formData.address || undefined,
        subscription_plan: formData.subscription_plan,
        is_active: formData.is_active,
      });
      toast.success(t('admin.tenants.clinic_updated'));
      router.push('/admin/tenants');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.tenants.failed_update'));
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
          href="/admin/tenants"
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> {t('admin.tenants.back')}
        </Link>
        <h1 className="text-2xl font-bold text-white">{t('admin.tenants.edit_clinic')}</h1>
      </div>

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
              <Building2 className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('admin.tenants.clinic_information')}</h2>
              <p className="text-sm text-slate-400">{t('admin.tenants.update_details')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.tenants.name')}</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.tenants.email')}</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.tenants.fiscal_code')}</label>
              <input
                type="text"
                name="fiscal_code"
                value={formData.fiscal_code}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.tenants.phone')}</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">{t('admin.tenants.address')}</label>
            <textarea
              name="address"
              rows={3}
              value={formData.address}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.tenants.subscription_plan')}</label>
              <select
                name="subscription_plan"
                value={formData.subscription_plan}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {SUBSCRIPTION_PLANS.map((plan) => (
                  <option key={plan} value={plan}>{plan}</option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                Changing this also updates the clinic&apos;s active subscription. Only FREE, BASIC
                and PREMIUM are active plans; FREE includes EMR, appointments and prescriptions.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                name="is_active"
                id="is_active"
                checked={formData.is_active}
                onChange={handleChange}
                className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-sky-500 focus:ring-sky-500"
              />
              <label htmlFor="is_active" className="text-sm font-medium text-slate-300">
                {t('admin.tenants.active')}
              </label>
              <span className="text-[11px] text-slate-500">— unchecked signs everyone out and blocks sign-in</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/tenants"
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            {t('admin.tenants.cancel')}
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-600 transition disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('admin.tenants.save_changes')}
          </button>
        </div>
      </form>
    </div>
  );
}
