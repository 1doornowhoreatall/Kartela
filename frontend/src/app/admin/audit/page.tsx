'use client';

import { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, ScrollText, User, Building2, ChevronLeft, ChevronRight } from 'lucide-react';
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

const PAGE_SIZE = 50;

export default function AdminAuditPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    adminApiClient
      .get('/admin/audit')
      .then((res) => setLogs(res.data || []))
      .catch(() => {
        setLogs([]);
        toast.error(t('admin.audit.failed_load'));
      })
      .finally(() => setLoading(false));
  }, []);

  const totalPages = Math.ceil(logs.length / PAGE_SIZE);
  const paginatedLogs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return logs.slice(start, start + PAGE_SIZE);
  }, [logs, page]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.audit.audit_logs')}</h1>
        <span className="text-sm text-slate-400">{logs.length} {t('admin.audit.recent_events')}</span>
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
                  <th className="px-4 py-3 font-medium">{t('admin.audit.action')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.target')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.user')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.clinic')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.ip_address')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.audit.time')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {paginatedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-900/50 transition">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ScrollText className="h-4 w-4 text-sky-400" />
                        <span className="text-white font-medium">{log.action}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">
                      {log.target_table ? (
                        <span className="text-xs">
                          {log.target_table}
                          {log.target_id && (
                            <span className="text-slate-500 block truncate max-w-[120px]">{log.target_id}</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {log.user ? (
                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 text-slate-500" />
                          <span className="text-slate-300">
                            {log.user.first_name} {log.user.last_name}
                          </span>
                          <span className="text-slate-500 text-xs">{log.user.email}</span>
                        </div>
                      ) : log.platformAdmin ? (
                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 text-sky-500" />
                          <span className="text-sky-300">
                            {log.platformAdmin.first_name} {log.platformAdmin.last_name}
                          </span>
                          <span className="text-xs text-sky-500/80">Platform admin</span>
                          <span className="text-slate-500 text-xs">{log.platformAdmin.email}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">{t('admin.audit.system')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {log.tenant ? (
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3.5 w-3.5 text-slate-500" />
                          <span className="text-slate-300">{log.tenant.name}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">
                          {log.platformAdmin ? 'Platform-wide' : '-'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">{log.ip_address || '-'}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {logs.length === 0 && (
              <div className="px-4 py-10 text-center text-slate-500 text-sm">{t('admin.audit.no_audit_logs_found')}</div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 px-1">
              <p className="text-sm text-slate-400">
                {t('admin.audit.showing')} {(page - 1) * PAGE_SIZE + 1}â€“{Math.min(page * PAGE_SIZE, logs.length)} {t('admin.audit.of')} {logs.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('admin.audit.prev')}
                </button>
                <span className="text-sm text-slate-400">
                  {t('admin.audit.page')} {page} {t('admin.audit.of')} {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t('admin.audit.next')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
