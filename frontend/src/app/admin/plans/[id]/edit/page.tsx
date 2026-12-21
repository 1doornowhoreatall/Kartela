'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2, Layers } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

const FEATURE_LABELS: Record<string, string> = {
  emr: 'EMR / SOAP notes',
  appointments: 'Appointments & calendar',
  prescriptions: 'Prescriptions',
  billing: 'Billing & invoices',
  lab: 'Lab orders',
  imaging: 'Imaging orders',
};

export default function AdminEditPlanPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    display_name_sq: '',
    display_name_en: '',
    price_monthly: '',
    price_yearly: '',
    max_users: '',
    max_patients: '',
    max_storage_mb: '',
    sort_order: '',
    is_active: true,
    features: {
      emr: false,
      appointments: false,
      prescriptions: false,
      billing: false,
      lab: false,
      imaging: false,
    } as Record<string, boolean>,
  });

  useEffect(() => {
    adminApiClient
      .get('/admin/plans')
      .then((res) => {
        const plan = (res.data || []).find((p: any) => p.id === id);
        if (!plan) {
          toast.error(t('admin.plans.plan_not_found'));
          router.push('/admin/plans');
          return;
        }
        setFormData({
          name: plan.name || '',
          display_name_sq: plan.display_name_sq || '',
          display_name_en: plan.display_name_en || '',
          price_monthly: String(plan.price_monthly ?? ''),
          price_yearly: String(plan.price_yearly ?? ''),
          max_users: String(plan.max_users ?? ''),
          max_patients: String(plan.max_patients ?? ''),
          max_storage_mb: String(plan.max_storage_mb ?? ''),
          sort_order: String(plan.sort_order ?? ''),
          is_active: plan.is_active ?? true,
          features: Object.fromEntries(
            Object.keys(FEATURE_LABELS).map((k) => [k, Boolean(plan.features?.[k])]),
          ) as Record<string, boolean>,
        });
      })
      .catch(() => toast.error(t('admin.plans.failed_load')))
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, type, value } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    });
  };

  const toggleFeature = (key: string) => {
    setFormData((prev) => ({
      ...prev,
      features: { ...prev.features, [key]: !prev.features[key] },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await adminApiClient.patch(`/admin/plans/${id}`, {
        name: formData.name,
        display_name_sq: formData.display_name_sq,
        display_name_en: formData.display_name_en,
        price_monthly: Number(formData.price_monthly) || 0,
        price_yearly: Number(formData.price_yearly) || 0,
        max_users: Number(formData.max_users) || 1,
        max_patients: Number(formData.max_patients) || 100,
        max_storage_mb: Number(formData.max_storage_mb) || 500,
        sort_order: Number(formData.sort_order) || 0,
        is_active: formData.is_active,
        features: formData.features,
      });
      toast.success(t('admin.plans.plan_updated'));
      router.push('/admin/plans');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.plans.failed_update'));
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
          href="/admin/plans"
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> {t('admin.plans.back')}
        </Link>
        <h1 className="text-2xl font-bold text-white">{t('admin.plans.edit_plan')}</h1>
      </div>

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
              <Layers className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('admin.plans.plan_details')}</h2>
              <p className="text-sm text-slate-400">{t('admin.plans.update_details')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.system_name')}</label>
              <input
                type="text"
                name="name"
                readOnly
                value={formData.name}
                title="System name is the key used by clinics; it is read-only here."
                className="w-full cursor-not-allowed rounded-lg border border-slate-700 bg-slate-800/50 px-3 py-2 text-sm text-slate-400 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.display_name_en')}</label>
              <input
                type="text"
                name="display_name_en"
                value={formData.display_name_en}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.display_name_sq')}</label>
              <input
                type="text"
                name="display_name_sq"
                value={formData.display_name_sq}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.monthly_price')}</label>
              <input
                type="number"
                name="price_monthly"
                min={0}
                value={formData.price_monthly}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.yearly_price')}</label>
              <input
                type="number"
                name="price_yearly"
                min={0}
                value={formData.price_yearly}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.max_users')}</label>
              <input
                type="number"
                name="max_users"
                min={1}
                value={formData.max_users}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.max_patients')}</label>
              <input
                type="number"
                name="max_patients"
                min={1}
                value={formData.max_patients}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.max_storage')}</label>
              <input
                type="number"
                name="max_storage_mb"
                min={1}
                value={formData.max_storage_mb}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.plans.sort_order')}</label>
              <input
                type="number"
                name="sort_order"
                value={formData.sort_order}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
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
                {t('admin.plans.active')}
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-300">Included features</label>
            <p className="text-xs text-slate-400">
              Only checked features are granted by SubscriptionGuard. Changing these takes effect
              immediately for every clinic on this plan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.entries(FEATURE_LABELS).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.features[key])}
                    onChange={() => toggleFeature(key)}
                    className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-sky-500 focus:ring-sky-500"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/plans"
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            {t('admin.plans.cancel')}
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
