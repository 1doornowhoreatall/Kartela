'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { ShieldCheck, Loader2, RefreshCw, Terminal, ChevronDown, ChevronUp } from 'lucide-react';

export default function AuditLogsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Filters state
  const [actionInput, setActionInput] = useState('');
  const [targetTableInput, setTargetTableInput] = useState('');
  const [fromDateInput, setFromDateInput] = useState('');
  const [toDateInput, setToDateInput] = useState('');

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLogs = async (currentPage = page) => {
    try {
      setLoading(true);
      setError('');

      const queryParams = new URLSearchParams();
      queryParams.set('page', currentPage.toString());
      queryParams.set('limit', '50');

      if (actionInput) queryParams.set('action', actionInput.toUpperCase().trim());
      if (targetTableInput) queryParams.set('target_table', targetTableInput.toLowerCase().trim());
      if (fromDateInput) queryParams.set('from', fromDateInput);
      if (toDateInput) queryParams.set('to', toDateInput);

      const res = await apiClient.get(`/audit?${queryParams.toString()}`);
      const data = res.data?.data || res.data || [];
      const meta = res.data?.meta;

      setLogs(data);
      if (meta) {
        setTotalPages(meta.totalPages || 1);
        setPage(meta.page || 1);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
  }, []);

  const toggleExpandLog = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  const handleFilter = () => {
    setPage(1);
    fetchLogs(1);
  };

  const handleReset = () => {
    setActionInput('');
    setTargetTableInput('');
    setFromDateInput('');
    setToDateInput('');
    setPage(1);
    setTimeout(() => {
      const queryParams = new URLSearchParams();
      queryParams.set('page', '1');
      queryParams.set('limit', '50');
      apiClient.get(`/audit?${queryParams.toString()}`).then((res) => {
        setLogs(res.data?.data || res.data || []);
        const meta = res.data?.meta;
        if (meta) {
          setTotalPages(meta.totalPages || 1);
          setPage(meta.page || 1);
        }
      });
    }, 0);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2" style={{ fontFamily: 'var(--font-heading)' }}>
            <ShieldCheck className="w-6 h-6 text-sky-500" />
            {t('audit.title', 'Audit Trail')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t('audit.subtitle', 'GDPR-compliant security logs and activity tracking')}
          </p>
        </div>

        <button
          onClick={() => fetchLogs(page)}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 shadow-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('common.refresh', 'Refresh')}
        </button>
      </div>

      {/* Filter panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/60 shadow-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('audit.filter_action', 'Action')}</label>
          <input
            type="text"
            placeholder="e.g. LOGIN"
            value={actionInput}
            onChange={(e) => setActionInput(e.target.value)}
            className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('audit.filter_table', 'Target Table')}</label>
          <input
            type="text"
            placeholder="e.g. patients"
            value={targetTableInput}
            onChange={(e) => setTargetTableInput(e.target.value)}
            className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('audit.filter_from', 'From Date')}</label>
          <input
            type="date"
            value={fromDateInput}
            onChange={(e) => setFromDateInput(e.target.value)}
            className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">{t('audit.filter_to', 'To Date')}</label>
          <input
            type="date"
            value={toDateInput}
            onChange={(e) => setToDateInput(e.target.value)}
            className="w-full text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 focus:ring-1 focus:ring-sky-500 focus:outline-none"
          />
        </div>
        <div className="flex items-end gap-2">
          <button
            onClick={handleFilter}
            className="flex-1 text-xs font-semibold bg-sky-500 hover:bg-sky-600 text-white rounded-lg p-2.5 shadow-sm transition-colors"
          >
            {t('common.filter', 'Filter')}
          </button>
          <button
            onClick={handleReset}
            className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-400 rounded-lg p-2.5 transition-colors"
          >
            {t('common.reset', 'Reset')}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/60 rounded-2xl p-12 text-center text-slate-400 shadow-sm">
          {t('audit.no_logs', 'No logs found.')}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 text-xs uppercase border-b border-slate-200/60 ">
                <tr>
                  <th className="px-6 py-3.5">{t('audit.timestamp', 'Timestamp')}</th>
                  <th className="px-6 py-3.5">{t('audit.user', 'User')}</th>
                  <th className="px-6 py-3.5">{t('audit.action', 'Action')}</th>
                  <th className="px-6 py-3.5">{t('audit.target_table', 'Target')}</th>
                  <th className="px-6 py-3.5">IP / Client</th>
                  <th className="px-6 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const time = new Date(log.created_at).toLocaleString(lang === 'sq' ? 'sq-AL' : 'en-US');
                  return (
                    <span key={log.id} className="table-row-group">
                      <tr
                        className="hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                        onClick={() => toggleExpandLog(log.id)}
                      >
                        <td className="px-6 py-4 font-mono text-xs text-slate-600 dark:text-slate-400">{time}</td>
                        <td className="px-6 py-4">
                          {log.user ? (
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white ">
                                {log.user.first_name} {log.user.last_name}
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono">{log.user.email}</p>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-xs">{t('audit.system_anonymous', 'System / Anonymous')}</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-sky-50 text-sky-700 border border-sky-200">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {log.target_table ? `${log.target_table} (${log.target_id?.slice(0, 8)}...)` : '-'}
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono">{log.ip_address || 'local'}</p>
                          <p className="text-[9px] text-slate-400 truncate max-w-[120px]" title={log.user_agent}>{log.user_agent || '-'}</p>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            className="p-1 text-slate-400 hover:text-sky-500 transition-colors"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="bg-slate-50 dark:bg-slate-900 px-6 py-4">
                            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 font-mono text-xs space-y-3 border border-white/5 shadow-inner">
                              <div className="flex items-center gap-1.5 text-sky-400 pb-2 border-b border-white/5 font-semibold text-[10px] uppercase tracking-wider">
                                <Terminal className="w-3.5 h-3.5" />
                                {t('audit.details_title', 'JSON State Diff')}
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase tracking-wider font-bold mb-1">Old Value</span>
                                  {log.old_value ? (
                                    <pre className="overflow-x-auto bg-black p-2.5 rounded-lg max-h-48 text-[11px] select-all scrollbar-thin">
                                      {typeof log.old_value === 'string' ? log.old_value : JSON.stringify(log.old_value, null, 2)}
                                    </pre>
                                  ) : (
                                    <p className="text-slate-600 dark:text-slate-400 italic">None</p>
                                  )}
                                </div>
                                <div>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase tracking-wider font-bold mb-1">New Value</span>
                                  {log.new_value ? (
                                    <pre className="overflow-x-auto bg-black p-2.5 rounded-lg max-h-48 text-[11px] select-all scrollbar-thin">
                                      {typeof log.new_value === 'string' ? log.new_value : JSON.stringify(log.new_value, null, 2)}
                                    </pre>
                                  ) : (
                                    <p className="text-slate-600 dark:text-slate-400 italic">None</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </span>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination controls */}
          <div className="bg-slate-50 dark:bg-slate-900 border-t border-slate-200/60 px-6 py-4 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400 text-xs">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1 || loading}
                onClick={() => { const prevPage = page - 1; setPage(prevPage); fetchLogs(prevPage); }}
                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
              >
                {t('common.previous', 'Previous')}
              </button>
              <button
                disabled={page >= totalPages || loading}
                onClick={() => { const nextPage = page + 1; setPage(nextPage); fetchLogs(nextPage); }}
                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
              >
                {t('common.next', 'Next')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
