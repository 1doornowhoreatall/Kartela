'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Loader2, Layers, Plus, Pencil, CheckCircle2, XCircle } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface Plan {
  id: string;
  name: string;
  display_name_en: string;
  display_name_sq: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number;
  max_patients: number;
  max_storage_mb: number;
  is_active: boolean;
  features?: Record<string, boolean>;
}

export default function AdminPlansPage() {
  const { t } = useTranslation();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [planToDeactivate, setPlanToDeactivate] = useState<Plan | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.get('/admin/plans');
      setPlans(res.data || []);
    } catch {
      setPlans([]);
      toast.error(t('admin.plans.failed_load'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleDelete = async () => {
    if (!planToDeactivate) return;
    setDeactivating(true);
    try {
      await adminApiClient.delete(`/admin/plans/${planToDeactivate.id}`);
      toast.success(t('admin.plans.plan_deactivated'));
      setPlanToDeactivate(null);
      loadPlans();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.plans.failed_deactivate'));
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div>
      <ConfirmDialog
        isOpen={Boolean(planToDeactivate)}
        onClose={() => setPlanToDeactivate(null)}
        onConfirm={handleDelete}
        title={t('admin.plans.deactivate')}
        message={`${t('admin.plans.deactivate_plan')} ${planToDeactivate?.name ?? ''}`}
        confirmLabel={t('admin.plans.deactivate')}
        cancelLabel={t('common.cancel')}
        variant="warning"
        loading={deactivating}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.plans.subscription_plans')}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{plans.length} {t('admin.plans.total')}</span>
          <Link
            href="/admin/plans/new"
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 transition"
          >
            <Plus className="h-4 w-4" /> {t('admin.plans.create')}
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-sky-400 animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">{t('admin.plans.name')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.display_names')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.monthly')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.yearly')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.limits')}</th>
                <th className="px-4 py-3 font-medium">Features</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.status')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950">
              {plans.map((plan) => (
                <tr key={plan.id} className="hover:bg-slate-900/50 transition">
                  <td className="px-4 py-3 text-white font-medium">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-slate-500" />
                      {plan.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">
                    <div className="text-xs">{plan.display_name_en}</div>
                    <div className="text-xs text-slate-500">{plan.display_name_sq}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{plan.price_monthly.toLocaleString()} ALL</td>
                  <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{plan.price_yearly.toLocaleString()} ALL</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">
                    {plan.max_users} users · {plan.max_patients} patients · {plan.max_storage_mb} MB
                  </td>
                  <td className="px-4 py-3 text-slate-300 text-xs">
                    {Object.entries(plan.features || {})
                      .filter(([, enabled]) => enabled)
                      .map(([key]) => key)
                      .join(', ') || '—'}
                  </td>
                  <td className="px-4 py-3">
                    {plan.is_active ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {t('admin.plans.active')}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-400 text-xs font-medium">
                        <XCircle className="h-3.5 w-3.5" /> {t('admin.plans.inactive')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/admin/plans/${plan.id}/edit`}
                        className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition"
                      >
                        <Pencil className="h-3.5 w-3.5" /> {t('admin.plans.edit')}
                      </Link>
                      {plan.is_active && (
                        <button
                          onClick={() => setPlanToDeactivate(plan)}
                          className="text-xs font-medium text-red-400 hover:text-red-300 transition"
                        >
                          {t('admin.plans.deactivate')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {plans.length === 0 && (
            <div className="px-4 py-10 text-center text-slate-500 text-sm">{t('admin.plans.no_plans_found')}</div>
          )}
        </div>
      )}
    </div>
  );
}
