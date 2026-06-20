'use client';

import { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCard, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface Subscription {
  id: string;
  status: string;
  plan: { id: string; name: string };
  tenant: { id: string; name: string; email: string };
  current_period_start: string;
  current_period_end: string;
  created_at: string;
}

const PAGE_SIZE = 20;

export default function AdminSubscriptionsPage() {
  const { t } = useTranslation();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    adminApiClient
      .get('/admin/subscriptions')
      .then((res) => setSubscriptions(res.data))
      .catch(() => setSubscriptions([]))
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.ceil(subscriptions.length / PAGE_SIZE);
  const paginatedSubscriptions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return subscriptions.slice(start, start + PAGE_SIZE);
  }, [subscriptions, page]);

  const updateStatus = async (id: string, status: string) => {
    const sub = subscriptions.find((s) => s.id === id);
    const confirmed = window.confirm(
      `${t('admin.subscriptions.confirm_change')} "${sub?.tenant.name ?? ''}" ${t('admin.subscriptions.subscription_to')} ${status}?\n\n${
        status === 'CANCELLED' || status === 'EXPIRED'
          ? t('admin.subscriptions.this_will_revoke')
          : status === 'ACTIVE'
            ? t('admin.subscriptions.this_will_grant')
            : ''
      }`
    );
    if (!confirmed) {
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === id ? { ...s } : s)),
      );
      return;
    }

    try {
      await adminApiClient.patch(`/admin/subscriptions/${id}`, { status });
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status } : s)),
      );
      toast.success(t('admin.subscriptions.subscription_updated'));
    } catch {
      toast.error(t('admin.subscriptions.failed_update'));
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.subscriptions.subscriptions')}</h1>
        <span className="text-sm text-slate-400">{subscriptions.length} {t('admin.subscriptions.total')}</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-sky-400 animate-spin" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.clinic')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.plan')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.status')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.period_start')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.period_end')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.subscriptions.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {paginatedSubscriptions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-900/50 transition">
                    <td className="px-4 py-3 text-white font-medium">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-slate-500" />
                        {sub.tenant.name}
                      </div>
                      <div className="text-xs text-slate-500">{sub.tenant.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{sub.plan.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          sub.status === 'ACTIVE'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : sub.status === 'TRIAL'
                              ? 'bg-sky-500/10 text-sky-400'
                              : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(sub.current_period_start).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(sub.current_period_end).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={sub.status}
                        onChange={(e) => updateStatus(sub.id, e.target.value)}
                        className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-white focus:border-sky-500 focus:outline-none"
                      >
                        <option value="TRIAL">TRIAL</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PAST_DUE">PAST_DUE</option>
                        <option value="CANCELLED">CANCELLED</option>
                        <option value="EXPIRED">EXPIRED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {subscriptions.length === 0 && (
              <div className="px-4 py-10 text-center text-slate-500 text-sm">{t('admin.subscriptions.no_subscriptions_found')}</div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 px-1">
              <p className="text-sm text-slate-400">
                {t('admin.subscriptions.showing')} {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, subscriptions.length)} {t('admin.subscriptions.of')} {subscriptions.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('admin.subscriptions.prev')}
                </button>
                <span className="text-sm text-slate-400">
                  {t('admin.subscriptions.page')} {page} {t('admin.subscriptions.of')} {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t('admin.subscriptions.next')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
