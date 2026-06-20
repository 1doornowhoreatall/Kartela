'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { toast } from '@/store/use-toast-store';
import {
  Video,
  Phone,
  PhoneOff,
  MessageSquare,
  X,
  Loader2,
  AlertCircle,
  Send,
  Clock,
  User,
  Calendar,
  ArrowLeft,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';

interface TelemedicineSession {
  id: string;
  appointment_id: string;
  patient_id: string;
  room_name: string;
  status: 'ACTIVE' | 'ENDED';
  started_at: string;
  ended_at: string | null;
  patient?: { id: string; full_name: string };
  appointment?: { id: string; scheduled_at: string; duration_minutes: number };
}

interface ChatMessage {
  id: string;
  session_id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  created_at: string;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

export default function TelemedicinePage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const { user } = useSessionStore();

  const [sessions, setSessions] = useState<TelemedicineSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSession, setActiveSession] = useState<TelemedicineSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [showMessages, setShowMessages] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');

  const jitsiContainerRef = useRef<HTMLDivElement>(null);
  const jitsiApiRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await apiClient.get('/telemedicine');
      setSessions(res.data?.data || res.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('telemedicine.fetch_error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const fetchMessages = useCallback(async (sessionId: string) => {
    try {
      const res = await apiClient.get(`/telemedicine/${sessionId}/messages`);
      setMessages(res.data?.data || res.data || []);
    } catch {
      setMessages([]);
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const loadJitsiScript = useCallback(() => {
    return new Promise<void>((resolve, reject) => {
      if (document.querySelector('script[src="https://meet.jit.si/external_api.js"]')) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://meet.jit.si/external_api.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Jitsi'));
      document.head.appendChild(script);
    });
  }, []);

  const destroyJitsi = useCallback(() => {
    if (jitsiApiRef.current) {
      try {
        jitsiApiRef.current.dispose();
      } catch {}
      jitsiApiRef.current = null;
    }
  }, []);

  const initJitsi = useCallback(
    async (roomName: string) => {
      await loadJitsiScript();
      if (!jitsiContainerRef.current) return;
      destroyJitsi();

      jitsiApiRef.current = new window.JitsiMeetExternalAPI('meet.jit.si', {
        roomName,
        parentNode: jitsiContainerRef.current,
        configOverwrite: {
          startWithAudioMuted: true,
          startWithVideoMuted: true,
          prejoinPageEnabled: false,
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK: false,
          SHOW_BRAND_WATERMARK: false,
          DEFAULT_BACKGROUND: '#0f172a',
        },
      });
    },
    [loadJitsiScript, destroyJitsi],
  );

  const handleJoin = useCallback(
    async (session: TelemedicineSession) => {
      setActiveSession(session);
      await fetchMessages(session.id);
      await initJitsi(session.room_name);
    },
    [fetchMessages, initJitsi],
  );

  const handleEndCall = useCallback(async () => {
    if (!activeSession) return;
    try {
      await apiClient.post(`/telemedicine/${activeSession.id}/end`);
      destroyJitsi();
      setActiveSession(null);
      setMessages([]);
      fetchSessions();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('telemedicine.end_error', 'Failed to end call'));
    }
  }, [activeSession, destroyJitsi, fetchSessions, t]);

  const handleSendMessage = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newMessage.trim() || !activeSession) return;
      try {
        setSending(true);
        await apiClient.post(`/telemedicine/${activeSession.id}/messages`, {
          content: newMessage.trim(),
        });
        setNewMessage('');
        await fetchMessages(activeSession.id);
      } catch (err: any) {
        toast.error(err.response?.data?.message || t('telemedicine.send_error'));
      } finally {
        setSending(false);
      }
    },
    [newMessage, activeSession, fetchMessages, t],
  );

  useEffect(() => {
    return () => destroyJitsi();
  }, [destroyJitsi]);

  const getStatusColor = (status: string) => {
    return status === 'ACTIVE'
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      : 'bg-slate-100 text-slate-500 border border-slate-200';
  };

  if (activeSession) {
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                destroyJitsi();
                setActiveSession(null);
                setMessages([]);
                fetchSessions();
              }}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {t('telemedicine.session_with')} {activeSession.patient?.full_name || '—'}
              </h1>
              <p className="text-xs text-slate-500">
                {t('telemedicine.room')}: {activeSession.room_name}
              </p>
            </div>
          </div>
          <button
            onClick={handleEndCall}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors shadow-md"
          >
            <PhoneOff className="w-4 h-4" />
            {t('telemedicine.end_call')}
          </button>
        </div>

        {/* Video + Chat layout */}
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Video area */}
          <div className="flex-[2] bg-slate-900 rounded-2xl border border-slate-200 overflow-hidden min-h-[400px] lg:min-h-[560px]">
            <div ref={jitsiContainerRef} className="w-full h-full" />
          </div>

          {/* Chat panel */}
          <div className={`flex-1 bg-white rounded-2xl border border-slate-200 flex flex-col ${showMessages ? '' : 'hidden lg:flex'}`}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-sky-600" />
                <span className="text-sm font-semibold text-slate-800">{t('telemedicine.chat')}</span>
              </div>
              <button
                onClick={() => setShowMessages(false)}
                className="lg:hidden p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender_id === user?.id ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] font-medium text-slate-400 mb-1">
                    {msg.sender_name}
                  </span>
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                      msg.sender_id === user?.id
                        ? 'bg-sky-600 text-white rounded-br-md'
                        : 'bg-slate-100 text-slate-800 rounded-bl-md'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-[10px] text-slate-300 mt-1">
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={t('telemedicine.type_message')}
                  className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  disabled={sending || !newMessage.trim()}
                  className="p-2.5 rounded-xl bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Mobile show chat toggle */}
        {!showMessages && (
          <button
            onClick={() => setShowMessages(true)}
            className="lg:hidden fixed bottom-6 right-6 z-40 p-4 rounded-full bg-sky-600 text-white shadow-lg hover:bg-sky-700 transition-colors" style={{ bottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
          >
            <MessageSquare className="w-5 h-5" />
          </button>
        )}

        
      <ConfirmDialog
          isOpen={confirmOpen}
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => { confirmAction?.(); setConfirmOpen(false); }}
          title={confirmTitle}
          message={confirmMessage}
        />
 </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-slate-900"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('telemedicine.title', 'Telemedicine')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('telemedicine.subtitle', 'Manage virtual consultation sessions')}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-800">
              {t('telemedicine.active_sessions', 'Active Sessions')}
            </h2>
          </div>

          {sessions.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Video className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-sm">{t('telemedicine.no_sessions', 'No telemedicine sessions found')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t('telemedicine.patient', 'Patient')}
                    </th>
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t('telemedicine.appointment_date', 'Appointment Date')}
                    </th>
                    <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t('telemedicine.status', 'Status')}
                    </th>
                    <th className="text-right px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t('telemedicine.actions', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((session) => (
                    <tr key={session.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                            <User className="w-4 h-4" />
                          </div>
                          <span className="font-medium text-slate-800">
                            {session.patient?.full_name || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-600">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {session.appointment?.scheduled_at
                              ? new Date(session.appointment.scheduled_at).toLocaleDateString(
                                  lang === 'sq' ? 'sq' : 'en',
                                  { month: 'short', day: 'numeric', year: 'numeric' },
                                )
                              : '—'}
                          </span>
                          <Clock className="w-3.5 h-3.5 text-slate-400 ml-2" />
                          <span>
                            {session.appointment?.scheduled_at
                              ? new Date(session.appointment.scheduled_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                            session.status,
                          )}`}
                        >
                          {session.status === 'ACTIVE'
                            ? t('telemedicine.status_active', 'Active')
                            : t('telemedicine.status_ended', 'Ended')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {session.status === 'ACTIVE' && (
                            <button
                              onClick={() => handleJoin(session)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors border border-sky-200"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              {t('telemedicine.join', 'Join')}
                            </button>
                          )}
                          {session.status === 'ACTIVE' && (
                            <button
                               onClick={() => {
                                 setConfirmTitle(t('telemedicine.end_session', 'End Session'));
                                 setConfirmMessage(t('telemedicine.confirm_end', 'End this session?'));
                                 setConfirmAction(() => async () => {
                                   try {
                                     await apiClient.post(`/telemedicine/${session.id}/end`);
                                     fetchSessions();
                                   } catch (err: any) {
                                     toast.error(err.response?.data?.message || t('telemedicine.end_error'));
                                   }
                                 });
                                 setConfirmOpen(true);
                               }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 transition-colors border border-red-200"
                            >
                              <PhoneOff className="w-3.5 h-3.5" />
                              {t('telemedicine.end', 'End')}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setActiveSession(session);
                              fetchMessages(session.id);
                              setShowMessages(true);
                              // Show messages only, no video
                              destroyJitsi();
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200 transition-colors border border-slate-200"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {t('telemedicine.messages', 'Messages')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
          <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { confirmAction?.(); setConfirmOpen(false); }}
        title={confirmTitle}
        message={confirmMessage}
      />
     </div>
  );
}
