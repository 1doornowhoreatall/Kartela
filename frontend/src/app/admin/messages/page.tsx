'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Mail, MailOpen, Archive, Inbox, Building2, Clock } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface ContactMessage {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  organization: string | null;
  inquiry_type: string;
  message: string;
  status: 'NEW' | 'READ' | 'ARCHIVED';
  created_at: string;
  read_at: string | null;
}

type Filter = 'ALL' | 'NEW' | 'READ' | 'ARCHIVED';

export default function AdminMessagesPage() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Filter>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const loadMessages = async (nextFilter: Filter = filter) => {
    setLoading(true);
    try {
      const res = await adminApiClient.get('/admin/contact-messages', {
        params: nextFilter === 'ALL' ? undefined : { status: nextFilter },
      });
      const payload = res.data || {};
      setMessages(Array.isArray(payload.data) ? payload.data : []);
      setCounts(payload.counts || {});
    } catch {
      setMessages([]);
      toast.error(t('admin.messages.failed_load'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const openMessage = async (message: ContactMessage) => {
    setOpenId((current) => (current === message.id ? null : message.id));
    if (message.status === 'NEW') {
      setBusyId(message.id);
      try {
        await adminApiClient.patch(`/admin/contact-messages/${message.id}/read`);
        setMessages((prev) =>
          prev.map((m) => (m.id === message.id ? { ...m, status: 'READ', read_at: new Date().toISOString() } : m)),
        );
        setCounts((prev) => ({
          ...prev,
          NEW: Math.max(0, (prev.NEW || 0) - 1),
          READ: (prev.READ || 0) + 1,
        }));
      } catch {
        toast.error(t('admin.messages.failed_action'));
      } finally {
        setBusyId(null);
      }
    }
  };

  const archiveMessage = async (message: ContactMessage) => {
    setBusyId(message.id);
    try {
      await adminApiClient.patch(`/admin/contact-messages/${message.id}/archive`);
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, status: 'ARCHIVED', read_at: m.read_at || new Date().toISOString() } : m)),
      );
      setCounts((prev) => ({
        ...prev,
        [message.status]: Math.max(0, (prev[message.status] || 0) - 1),
        ARCHIVED: (prev.ARCHIVED || 0) + 1,
      }));
    } catch {
      toast.error(t('admin.messages.failed_action'));
    } finally {
      setBusyId(null);
    }
  };

  const filters: { key: Filter; label: string; count?: number }[] = [
    { key: 'ALL', label: t('admin.messages.all'), count: counts.total },
    { key: 'NEW', label: t('admin.messages.new'), count: counts.NEW },
    { key: 'READ', label: t('admin.messages.read'), count: counts.READ },
    { key: 'ARCHIVED', label: t('admin.messages.archived'), count: counts.ARCHIVED },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{t('admin.messages.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('admin.messages.subtitle')}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              filter === f.key
                ? 'bg-sky-500 text-white'
                : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            {f.label}
            {typeof f.count === 'number' && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${filter === f.key ? 'bg-white/20' : 'bg-slate-800'}`}>
                {f.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
        </div>
      ) : messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900 py-20 text-center">
          <Inbox className="mb-3 h-10 w-10 text-slate-600" />
          <p className="text-sm text-slate-400">{t('admin.messages.empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((message) => {
            const isOpen = openId === message.id;
            const fullName = `${message.first_name} ${message.last_name}`.trim();
            return (
              <div
                key={message.id}
                className={`rounded-xl border bg-slate-900 transition-colors ${
                  message.status === 'NEW' ? 'border-sky-700/60' : 'border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openMessage(message)}
                  className="flex w-full items-start gap-3 p-4 text-left"
                >
                  <div className={`mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${
                    message.status === 'NEW' ? 'bg-sky-500/20 text-sky-300' : 'bg-slate-800 text-slate-500'
                  }`}>
                    {busyId === message.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : message.status === 'NEW' ? (
                      <Mail className="h-4 w-4" />
                    ) : (
                      <MailOpen className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">{fullName}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        {message.inquiry_type}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        message.status === 'NEW'
                          ? 'bg-sky-500/20 text-sky-300'
                          : message.status === 'ARCHIVED'
                            ? 'bg-slate-800 text-slate-500'
                            : 'bg-emerald-500/15 text-emerald-300'
                      }`}>
                        {message.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {message.email}
                      </span>
                      {message.organization && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3" /> {message.organization}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {new Date(message.created_at).toLocaleString()}
                      </span>
                    </div>
                    {!isOpen && (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-400">{message.message}</p>
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-800 px-4 py-4">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{message.message}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${message.email}?subject=${encodeURIComponent('Re: your message to Kartela.al')}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600"
                      >
                        <Mail className="h-3.5 w-3.5" /> {t('admin.messages.reply_hint')}
                      </a>
                      {message.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => archiveMessage(message)}
                          disabled={busyId === message.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Archive className="h-3.5 w-3.5" /> {t('admin.messages.archive')}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
