'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Mail, Smartphone, MessageSquare, Save, Loader2 } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { PageHeader, PageShell, SectionCard } from '@/components/dashboard/pro-shell';

interface NotificationPrefs {
  email_notifications: boolean;
  push_notifications: boolean;
  sms_notifications: boolean;
  notify_appointments: boolean;
  notify_prescriptions: boolean;
  notify_lab_results: boolean;
  notify_imaging: boolean;
  notify_billing: boolean;
  notify_inventory: boolean;
  notify_messages: boolean;
}

const CHANNELS = [
  { key: 'email_notifications' as const, icon: Mail, label: 'settings.notify_email', desc: 'settings.notify_email_desc' },
  { key: 'push_notifications' as const, icon: Bell, label: 'settings.notify_push', desc: 'settings.notify_push_desc' },
  { key: 'sms_notifications' as const, icon: Smartphone, label: 'settings.notify_sms', desc: 'settings.notify_sms_desc' },
];

const TYPES = [
  { key: 'notify_appointments' as const, icon: '📅', label: 'settings.notify_appointments', desc: 'settings.notify_appointments_desc' },
  { key: 'notify_prescriptions' as const, icon: '💊', label: 'settings.notify_prescriptions', desc: 'settings.notify_prescriptions_desc' },
  { key: 'notify_lab_results' as const, icon: '🧪', label: 'settings.notify_lab', desc: 'settings.notify_lab_desc' },
  { key: 'notify_imaging' as const, icon: '🩻', label: 'settings.notify_imaging', desc: 'settings.notify_imaging_desc' },
  { key: 'notify_billing' as const, icon: '💰', label: 'settings.notify_billing', desc: 'settings.notify_billing_desc' },
  { key: 'notify_inventory' as const, icon: '📦', label: 'settings.notify_inventory', desc: 'settings.notify_inventory_desc' },
  { key: 'notify_messages' as const, icon: '💬', label: 'settings.notify_messages', desc: 'settings.notify_messages_desc' },
];

export default function NotificationSettingsPage() {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    apiClient.get('/notifications/preferences').then(r => {
      setPrefs(r.data);
    }).catch(() => {
      setPrefs({
        email_notifications: true, push_notifications: true, sms_notifications: false,
        notify_appointments: true, notify_prescriptions: true, notify_lab_results: true,
        notify_imaging: true, notify_billing: false, notify_inventory: false, notify_messages: true,
      });
    }).finally(() => setLoading(false));
  }, []);

  const toggle = (key: keyof NotificationPrefs) => {
    if (!prefs) return;
    setPrefs({ ...prefs, [key]: !prefs[key] });
  };

  const handleSave = async () => {
    if (!prefs) return;
    setSaving(true);
    setMsg(null);
    try {
      await apiClient.patch('/notifications/preferences', prefs);
      setMsg({ type: 'success', text: t('settings.notifications_saved', 'Settings saved successfully') });
    } catch {
      setMsg({ type: 'error', text: t('settings.notifications_save_failed', 'Failed to save settings') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: t('nav.settings', 'Settings'), href: '/dashboard/settings' }, { label: t('settings.notifications', 'Notifications') }]} />
      <PageHeader title={t('settings.notifications', 'Notification Preferences')} description={t('settings.notifications_desc', 'Choose which notifications you want to receive')} />

      {msg && (
        <div className={`mb-4 rounded-lg px-4 py-3 text-sm font-medium ${msg.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>
      ) : prefs ? (
        <div className="space-y-6 max-w-2xl">
          {/* Channel preferences */}
          <SectionCard title={t('settings.notification_channels', 'Notification Channels')} description={t('settings.notification_channels_desc', 'How you receive notifications')}>
            <div className="divide-y divide-slate-100">
              {CHANNELS.map(({ key, icon: Icon, label, desc }) => (
                <div key={key} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100">
                      <Icon className="h-4 w-4 text-slate-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-800">{t(label)}</p>
                      <p className="text-xs text-slate-500">{t(desc)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggle(key)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${prefs[key] ? 'bg-sky-500' : 'bg-slate-200'}`}
                    role="switch"
                    aria-checked={prefs[key]}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${prefs[key] ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Event type preferences */}
          <SectionCard title={t('settings.notification_types', 'Notification Types')} description={t('settings.notification_types_desc', 'Choose which events trigger notifications')}>
            <div className="divide-y divide-slate-100">
              {TYPES.map(({ key, icon, label, desc }) => (
                <div key={key} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{icon}</span>
                    <div>
                      <p className="text-sm font-medium text-slate-800">{t(label)}</p>
                      <p className="text-xs text-slate-500">{t(desc)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggle(key)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${prefs[key] ? 'bg-sky-500' : 'bg-slate-200'}`}
                    role="switch"
                    aria-checked={prefs[key]}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${prefs[key] ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-600 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? t('common.saving', 'Saving...') : t('common.save', 'Save')}
          </button>
        </div>
      ) : null}
    </PageShell>
  );
}
