'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Building2, Loader2, CheckCircle2, XCircle, Plus, Pencil, ChevronLeft, ChevronRight } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface Tenant {
  id: string;
  name: string;
  email: string;
  fiscal_code: string | null;
  phone: string | null;
  is_active: boolean;
  subscription_plan: string;
  created_at: string;
  _count: { users: number; patients: number };
}

const PAGE_SIZE = 20;

export default function AdminTenantsPage() {
  const { t } = useTranslation();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [tenantToToggle, setTenantToToggle] = useState<Tenant | null>(null);
  const [updatingTenant, setUpdatingTenant] = useState(false);

  useEffect(() => {
    adminApiClient
      .get('/admin/tenants')
      .then((res) => setTenants(res.data))
      .catch(() => setTenants([]))
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.ceil(tenants.length / PAGE_SIZE);
  const paginatedTenants = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return tenants.slice(start, start + PAGE_SIZE);
  }, [tenants, page]);

  const toggleActive = async () => {
    if (!tenantToToggle) return;
    const { id, is_active: current } = tenantToToggle;
    setUpdatingTenant(true);
    try {
      await adminApiClient.patch(`/admin/tenants/${id}`, { is_active: !current });
      setTenants((prev) =>
        prev.map((tenant) => (tenant.id === id ? { ...tenant, is_active: !current } : tenant)),
      );
      toast.success(current ? t('admin.tenants.clinic_suspended') : t('admin.tenants.clinic_activated'));
      setTenantToToggle(null);
    } catch {
      toast.error(current ? t('admin.tenants.failed_suspend') : t('admin.tenants.failed_activate'));
    } finally {
      setUpdatingTenant(false);
    }
  };

  return (
    <div>
      <ConfirmDialog
        isOpen={Boolean(tenantToToggle)}
        onClose={() => setTenantToToggle(null)}
        onConfirm={toggleActive}
        title={tenantToToggle?.is_active ? t('admin.tenants.suspend', 'Suspend clinic') : t('admin.tenants.activate', 'Activate clinic')}
        message={`${tenantToToggle?.is_active ? t('admin.tenants.confirm_suspend') : t('admin.tenants.confirm_activate')} "${tenantToToggle?.name ?? ''}"?\n\n${tenantToToggle?.is_active ? t('admin.tenants.this_will_disable') : t('admin.tenants.this_will_restore')}`}
        confirmLabel={tenantToToggle?.is_active ? t('admin.tenants.suspend', 'Suspend') : t('admin.tenants.activate', 'Activate')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant={tenantToToggle?.is_active ? 'danger' : 'warning'}
        loading={updatingTenant}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.tenants.clinics')}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{tenants.length} {t('admin.tenants.total')}</span>
          <Link
            href="/admin/tenants/new"
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 transition"
          >
            <Plus className="h-4 w-4" /> {t('admin.tenants.create')}
          </Link>
        </div>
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
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.name')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.email')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.plan')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.users')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.patients')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.status')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.created')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.tenants.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {paginatedTenants.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-slate-900/50 transition">
                    <td className="px-4 py-3 text-white font-medium">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-slate-500" />
                        {tenant.name}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{tenant.email}</td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{tenant.subscription_plan}</td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{tenant._count.users}</td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{tenant._count.patients}</td>
                    <td className="px-4 py-3">
                      {tenant.is_active ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {t('admin.tenants.active')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-400 text-xs font-medium">
                          <XCircle className="h-3.5 w-3.5" /> {t('admin.tenants.inactive')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {new Date(tenant.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/admin/tenants/${tenant.id}/edit`}
                          className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition"
                        >
                          <Pencil className="h-3.5 w-3.5" /> {t('admin.tenants.edit')}
                        </Link>
                        <button
                          onClick={() => setTenantToToggle(tenant)}
                          className="text-xs font-medium text-sky-400 hover:text-sky-300 transition"
                        >
                          {tenant.is_active ? t('admin.tenants.suspend') : t('admin.tenants.activate')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tenants.length === 0 && (
              <div className="px-4 py-10 text-center text-slate-500 text-sm">{t('admin.tenants.no_clinics_found')}</div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 px-1">
              <p className="text-sm text-slate-400">
                {t('admin.tenants.showing')} {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, tenants.length)} {t('admin.tenants.of')} {tenants.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('admin.tenants.prev')}
                </button>
                <span className="text-sm text-slate-400">
                  {t('admin.tenants.page')} {page} {t('admin.tenants.of')} {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t('admin.tenants.next')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
