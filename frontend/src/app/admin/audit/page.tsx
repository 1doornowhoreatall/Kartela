'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, ScrollText, User, Building2, ChevronLeft, ChevronRight, Filter, Shield } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface AuditLog {
  id: string;
  action: string;
  target_table: string | null;
  target_id: string | null;
  ip_address: string | null;
  created_at: string;
  tenant: { id: string; name: string } | null;
  user: { id: string; email: string; first_name: string; last_name: string } | null;
  platformAdmin: { id: string; email: string; first_name: string; last_name: string } | null;
}

interface AuditMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface AuditQuery {
  action: string;
  tenant_id: string;
  user_id: string;
  platform_admin_id: string;
  from: string;
  to: string;
  limit: number;
}

const EMPTY_QUERY: AuditQuery = {
  action: '',
  tenant_id: '',
  user_id: '',
  platform_admin_id: '',
  from: '',
  to: '',
  limit: 50,
};

const EMPTY_META: AuditMeta = { page: 1, limit: 50, total: 0, totalPages: 0 };

export default function AdminAuditPage() {
  const { t, i18n } = useTranslation();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [meta, setMeta] = useState<AuditMeta>(EMPTY_META);
  const [tenants, setTenants] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState<AuditQuery>(EMPTY_QUERY);
  const [draft, setDraft] = useState({
    action: '',
    tenant_id: '',
    actor_type: 'user',
    actor_id: '',
    from: '',
    to: '',
    limit: 50,
  });

  useEffect(() => {
    let active = true;
    adminApiClient.get('/admin/tenants').then((res) => {
      if (active) setTenants(res.data || []);
    }).catch(() => {
      // The audit request reports its own error; tenant names are only options.
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params: Record<string, string | number> = { page, limit: query.limit };
    for (const key of ['action', 'tenant_id', 'user_id', 'platform_admin_id', 'from', 'to'] as const) {
      if (query[key]) params[key] = query[key];
    }

    adminApiClient.get('/admin/audit', { params })
      .then((res) => {
        if (!active) return;
        setLogs(Array.isArray(res.data?.data) ? res.data.data : []);
        setMeta(res.data?.meta || { ...EMPTY_META, page, limit: query.limit });
      })
      .catch(() => {
        if (!active) return;
        setLogs([]);
        setMeta({ ...EMPTY_META, page, limit: query.limit });
        toast.error(t('admin.audit.failed_load'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [page, query]);

  const applyFilters = (event: FormEvent) => {
    event.preventDefault();
    const actorId = draft.actor_id.trim();
    setPage(1);
    setQuery({
      action: draft.action.trim(),
      tenant_id: draft.tenant_id,
      user_id: draft.actor_type === 'user' ? actorId : '',
      platform_admin_id: draft.actor_type === 'platform_admin' ? actorId : '',
      from: draft.from,
      to: draft.to,
      limit: draft.limit,
    });
  };

  const clearFilters = () => {
    setDraft({ action: '', tenant_id: '', actor_type: 'user', actor_id: '', from: '', to: '', limit: 50 });
    setPage(1);
    setQuery({ ...EMPTY_QUERY });
  };

  const hasFilters = Boolean(
    query.action || query.tenant_id || query.user_id || query.platform_admin_id || query.from || query.to,
  );
  const firstResult = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const lastResult = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{t('admin.audit.audit_logs')}</h1>
          <p className="mt-1 text-sm text-slate-400">{t('admin.audit.search_subtitle')}</p>
        </div>
        <span className="text-sm text-slate-400">{t('admin.audit.events_count', { count: meta.total.toLocaleString() })}</span>
      </div>

      <form onSubmit={applyFilters} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium text-slate-300">
            <span>{t('admin.audit.action')}</span>
            <input
              type="text"
              value={draft.action}
              onChange={(event) => setDraft((prev) => ({ ...prev, action: event.target.value }))}
              placeholder="e.g. ADMIN_UPDATE_USER"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-300">
            <span>{t('admin.audit.clinic')}</span>
            <select
              value={draft.tenant_id}
              onChange={(event) => setDraft((prev) => ({ ...prev, tenant_id: event.target.value }))}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="">{t('admin.audit.all_clinics')}</option>
              {tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-[140px_1fr] gap-2">
            <label className="space-y-1.5 text-sm font-medium text-slate-300">
              <span>{t('admin.audit.actor_type')}</span>
              <select
                value={draft.actor_type}
                onChange={(event) => setDraft((prev) => ({ ...prev, actor_type: event.target.value, actor_id: '' }))}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white focus:border-sky-500 focus:outline-none"
              >
                <option value="user">{t('admin.audit.actor_clinic_user')}</option>
                <option value="platform_admin">{t('admin.audit.actor_platform_admin')}</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-slate-300">
              <span>{t('admin.audit.actor_id_optional')}</span>
              <input
                type="text"
                value={draft.actor_id}
                onChange={(event) => setDraft((prev) => ({ ...prev, actor_id: event.target.value }))}
                placeholder="UUID"
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-mono text-xs font-normal text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>
          <label className="space-y-1.5 text-sm font-medium text-slate-300">
            <span>{t('admin.audit.from')}</span>
            <input
              type="date"
              value={draft.from}
              max={draft.to || undefined}
              onChange={(event) => setDraft((prev) => ({ ...prev, from: event.target.value }))}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white [color-scheme:dark] focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-300">
            <span>{t('admin.audit.to_inclusive')}</span>
            <input
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(event) => setDraft((prev) => ({ ...prev, to: event.target.value }))}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white [color-scheme:dark] focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-slate-300">
            <span>{t('admin.audit.events_per_page')}</span>
            <select
              value={draft.limit}
              onChange={(event) => setDraft((prev) => ({ ...prev, limit: Number(event.target.value) }))}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-normal text-white focus:border-sky-500 focus:outline-none"
            >
              {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            {t('admin.audit.clear_filters')}
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-600"
          >
            <Filter className="h-4 w-4" /> {t('admin.audit.apply_filters')}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 px-6 py-16 text-center">
          <ScrollText className="mx-auto h-10 w-10 text-slate-600" />
          <h2 className="mt-4 text-lg font-semibold text-slate-200">
            {hasFilters ? t('admin.audit.no_events_filtered') : t('admin.audit.no_events')}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            {hasFilters ? t('admin.audit.no_events_filtered_desc') : t('admin.audit.no_events_desc')}
          </p>
          {hasFilters && (
            <button onClick={clearFilters} className="mt-5 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">
              {t('admin.audit.clear_filters')}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.action')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.target')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.actor')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.clinic')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.ip_address')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {logs.map((log) => (
                  <tr key={log.id} className="transition hover:bg-slate-900/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ScrollText className="h-4 w-4 shrink-0 text-sky-400" />
                        <span className="font-medium text-white">{log.action}</span>
                      </div>
                    </td>
                    <td className="max-w-[200px] px-4 py-3 text-slate-300">
                      {log.target_table ? (
                        <span className="text-xs">
                          {log.target_table}
                          {log.target_id && <span className="block max-w-[160px] truncate font-mono text-slate-500" title={log.target_id}>{log.target_id}</span>}
                        </span>
                      ) : <span className="text-slate-500">-</span>}
                    </td>
                    <td className="px-4 py-3">
                      {log.user ? (
                        <div className="flex items-start gap-2">
                          <User className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                          <div>
                            <div className="text-slate-300">{log.user.first_name} {log.user.last_name}</div>
                            <div className="text-xs text-slate-500">{log.user.email}</div>
                          </div>
                        </div>
                      ) : log.platformAdmin ? (
                        <div className="flex items-start gap-2" title={`Platform admin ID: ${log.platformAdmin.id}`}>
                          <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-sky-300">
                              {log.platformAdmin.first_name} {log.platformAdmin.last_name}
                              <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-400">{t('admin.audit.platform_admin')}</span>
                            </div>
                            <div className="text-xs text-slate-500">{log.platformAdmin.email}</div>
                          </div>
                        </div>
                      ) : <span className="text-slate-500">{t('admin.audit.system')}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {log.tenant ? (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3.5 w-3.5 text-slate-500" />
                          <span className="text-slate-300">{log.tenant.name}</span>
                        </div>
                      ) : <span className="text-slate-500">{log.platformAdmin ? t('admin.audit.platform_wide') : '-'}</span>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{log.ip_address || '-'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">{new Date(log.created_at).toLocaleString(i18n.language?.startsWith('sq') ? 'sq-AL' : 'en-US')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-400">{t('admin.audit.showing_range', { first: firstResult, last: lastResult, total: meta.total.toLocaleString() })}</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> {t('admin.audit.previous')}
              </button>
              <span className="px-2 text-sm text-slate-400">{t('admin.audit.page_of', { page, total: Math.max(meta.totalPages, 1) })}</span>
              <button
                onClick={() => setPage((current) => Math.min(meta.totalPages, current + 1))}
                disabled={page >= meta.totalPages}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('admin.audit.next')} <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
