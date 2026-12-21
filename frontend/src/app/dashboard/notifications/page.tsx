'use client';
import { useState, useEffect } from 'react';
import { Bell, Mail, MessageSquare, Calendar, FlaskConical, Pill, CreditCard, Megaphone, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';

interface Prefs {
  enabled: boolean;
  in_app: boolean;
  email: boolean;
  sms: boolean;
  appointment_reminders: boolean;
  lab_results: boolean;
  prescription_updates: boolean;
  billing_alerts: boolean;
  system_announcements: boolean;
}

const CHANNELS = [
  { key: 'in_app' as const, label: 'Në Aplikacion', icon: Bell },
  { key: 'email' as const, label: 'Email', icon: Mail },
  { key: 'sms' as const, label: 'SMS', icon: MessageSquare },
];

const CATEGORIES = [
  { key: 'appointment_reminders' as const, label: 'Kujtesa e Takimeve', icon: Calendar, desc: 'Njoftimet 24h dhe 1h para takimit' },
  { key: 'lab_results' as const, label: 'Rezultatet e Laboratorit', icon: FlaskConical, desc: 'Kur rezultatet e analizave janë gati' },
  { key: 'prescription_updates' as const, label: 'Recetat Mjekësore', icon: Pill, desc: 'Njoftime për receta të reja ose ndryshime' },
  { key: 'billing_alerts' as const, label: 'Faturimi', icon: CreditCard, desc: 'Fatura të reja, kujtesa pagese' },
  { key: 'system_announcements' as const, label: 'Njoftime Sistemi', icon: Megaphone, desc: 'Përditësime platforme, mirëmbajtje' },
];

export default function NotificationPreferencesPage() {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    apiClient.get('/notifications/preferences')
      .then(res => setPrefs(res.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const toggle = async (key: keyof Prefs) => {
    if (!prefs) return;
    setSaving(true);
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try {
      await apiClient.put('/notifications/preferences', updated);
    } catch {
      setPrefs(prefs); // revert optimistic update on failure
      toast.error(t('common.save_error'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center p-10"><Loader2 className="w-6 h-6 animate-spin text-blue-600" /></div>;
  if (error || !prefs) return <p className="p-6 text-red-600">{t('common.load_error')}</p>;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Preferencat e Njoftimeve</h1>
          <p className="text-sm text-slate-500">Zgjidh si dëshironi të merrni njoftimet</p>
        </div>
        {saving && <span className="text-sm text-blue-600">Duke ruajtur...</span>}
      </div>

      {/* Master toggle */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border p-5 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Njoftimet</h3>
            <p className="text-sm text-slate-500">Aktivo ose çaktivo të gjitha njoftimet</p>
          </div>
          <ToggleSwitch checked={prefs.enabled} onChange={() => toggle('enabled')} />
        </div>
      </div>

      {/* Channel preferences */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border p-5 mb-6">
        <h3 className="font-semibold mb-4">Kanalet e Dërgimit</h3>
        <div className="space-y-4">
          {CHANNELS.map(ch => (
            <div key={ch.key} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ch.icon className="w-5 h-5 text-slate-400" />
                <span>{ch.label}</span>
              </div>
              <ToggleSwitch checked={prefs[ch.key] as boolean} onChange={() => toggle(ch.key)} disabled={!prefs.enabled} />
            </div>
          ))}
        </div>
      </div>

      {/* Category preferences */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border p-5">
        <h3 className="font-semibold mb-4">Kategoritë e Njoftimeve</h3>
        <div className="space-y-4">
          {CATEGORIES.map(cat => (
            <div key={cat.key} className="flex items-center justify-between">
              <div className="flex items-start gap-3">
                <cat.icon className="w-5 h-5 text-slate-400 mt-0.5" />
                <div>
                  <span className="font-medium">{cat.label}</span>
                  <p className="text-xs text-slate-500">{cat.desc}</p>
                </div>
              </div>
              <ToggleSwitch checked={prefs[cat.key] as boolean} onChange={() => toggle(cat.key)} disabled={!prefs.enabled} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToggleSwitch({ checked, onChange, disabled }: { checked: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-300'} ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}
