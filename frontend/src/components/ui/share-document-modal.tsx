'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { X, Mail, MessageCircle, Phone, Loader2, Send } from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: 'invoice' | 'soap_note' | 'prescription';
  documentId: string;
  patientName?: string;
  patientEmail?: string;
  patientPhone?: string;
}

type Channel = 'email' | 'sms' | 'whatsapp';

const CHANNELS: { key: Channel; label: string; icon: typeof Mail; color: string; placeholder: string }[] = [
  { key: 'email', label: 'Email', icon: Mail, color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100', placeholder: 'email@example.com' },
  { key: 'sms', label: 'SMS', icon: Phone, color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100', placeholder: '+355...' },
  { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, color: 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100', placeholder: '+355...' },
];

export default function ShareDocumentModal({
  isOpen,
  onClose,
  documentType,
  documentId,
  patientName,
  patientEmail,
  patientPhone,
}: ShareModalProps) {
  const { t } = useTranslation();
  const [channel, setChannel] = useState<Channel>('email');
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const selectedChannel = CHANNELS.find((c) => c.key === channel);

  // Pre-fill recipient based on channel
  const handleChannelChange = (newChannel: Channel) => {
    setChannel(newChannel);
    setError('');
    if (newChannel === 'email' && patientEmail) {
      setRecipient(patientEmail);
    } else if ((newChannel === 'sms' || newChannel === 'whatsapp') && patientPhone) {
      setRecipient(patientPhone);
    } else {
      setRecipient('');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) {
      setError(t('share.recipient_required', 'Recipient is required'));
      return;
    }

    try {
      setSending(true);
      setError('');

      await apiClient.post('/documents/share', {
        document_type: documentType,
        document_id: documentId,
        channel,
        recipient: recipient.trim(),
        message: message.trim() || undefined,
      });

      toast.success(t('share.success', 'Document shared successfully'));
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg || t('share.error', 'Failed to share document'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'var(--font-heading)' }}>
            {t('share.title', 'Share Document')}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-6 space-y-5">
          {patientName && (
            <p className="text-sm text-slate-500">
              {t('share.patient', 'Patient')}: <strong className="text-slate-700">{patientName}</strong>
            </p>
          )}

          {/* Channel selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {t('share.channel', 'Channel')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const isActive = channel === ch.key;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => handleChannelChange(ch.key)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition-all ${
                      isActive
                        ? `${ch.color} ring-2 ring-offset-1 ring-sky-400`
                        : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {ch.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recipient */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">
              {channel === 'email' ? t('share.email_address', 'Email Address') : t('share.phone_number', 'Phone Number')}
            </label>
            <input
              type={channel === 'email' ? 'email' : 'tel'}
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={selectedChannel?.placeholder}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Message */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">
              {t('share.message_optional', 'Message (optional)')}
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('share.message_placeholder', 'Add a personal message...')}
              className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={sending}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t('share.send', 'Send')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
