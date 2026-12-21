'use client';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import apiClient from '@/lib/api-client';
import { unwrapList } from '@/lib/api-helpers';
import { toast } from '@/store/use-toast-store';
import { useSessionStore } from '@/store/use-session-store';

const FREQUENCY_LABELS: Record<string, string> = {
  WEEKLY: 'Çdo javë',
  BIWEEKLY: 'Çdo 2 javë',
  MONTHLY: 'Çdo muaj',
  QUARTERLY: 'Çdo 3 muaj',
  YEARLY: 'Çdo vit',
};

export default function RecurringPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const canManage = Boolean(user?.permissions?.includes('recurring.write'));
  const [series, setSeries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    apiClient.get('/recurring')
      .then(res => setSeries(unwrapList(res)))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Takime të Përsëritura</h1>
        {canManage && (
        <button onClick={() => setShowForm(!showForm)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          + Krijo Seri
        </button>
        )}
      </div>

      {canManage && showForm && <CreateRecurringForm onClose={() => setShowForm(false)} />}

      {loading ? (
        <div className="text-center py-10">Duke u ngarkuar...</div>
      ) : error ? (
        <div className="text-center py-10 text-red-600">{t('common.load_error')}</div>
      ) : series.length === 0 ? (
        <div className="text-center py-10 text-gray-500">Nuk ka seri takimesh të përsëritura</div>
      ) : (
        <div className="grid gap-4">
          {series.map((s: any) => (
            <div key={s.id} className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow border border-gray-200 dark:border-gray-700">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold">{s.patient?.full_name} — {s.doctor?.first_name} {s.doctor?.last_name}</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {FREQUENCY_LABELS[s.frequency] || s.frequency} · {s.generated_count}/{s.occurrences} të krijuara
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Fillon: {new Date(s.start_date).toLocaleDateString('sq-AL')}
                    {s.end_date && ` · Mbaron: ${new Date(s.end_date).toLocaleDateString('sq-AL')}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${s.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {s.active ? 'Aktive' : 'Joaktive'}
                  </span>
                  {canManage && s.active && (
                    <button onClick={async () => {
                      try {
                        await apiClient.post(`/recurring/${s.id}/deactivate`);
                        setShowForm(false);
                        window.location.reload();
                      } catch {
                        toast.error(t('common.action_error'));
                      }
                    }} className="text-red-500 text-xs hover:underline">Deaktivo</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateRecurringForm({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ patient_id: '', doctor_id: '', frequency: 'MONTHLY', start_date: '', occurrences: 12, reason: '' });
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-lg mb-6 border border-gray-200">
      <h2 className="text-lg font-semibold mb-4">Krijo Seri Takimesh</h2>
      <div className="grid grid-cols-2 gap-4">
        <input placeholder="ID Pacienti" value={form.patient_id} onChange={e => setForm({...form, patient_id: e.target.value})} className="border rounded px-3 py-2" />
        <input placeholder="ID Mjekut" value={form.doctor_id} onChange={e => setForm({...form, doctor_id: e.target.value})} className="border rounded px-3 py-2" />
        <select value={form.frequency} onChange={e => setForm({...form, frequency: e.target.value})} className="border rounded px-3 py-2">
          <option value="WEEKLY">Çdo javë</option>
          <option value="BIWEEKLY">Çdo 2 javë</option>
          <option value="MONTHLY">Çdo muaj</option>
          <option value="QUARTERLY">Çdo 3 muaj</option>
          <option value="YEARLY">Çdo vit</option>
        </select>
        <input type="date" value={form.start_date} onChange={e => setForm({...form, start_date: e.target.value})} className="border rounded px-3 py-2" />
        <input type="number" placeholder="Numri i takimeve" value={form.occurrences} onChange={e => setForm({...form, occurrences: +e.target.value})} className="border rounded px-3 py-2" />
        <input placeholder="Arsyeja" value={form.reason} onChange={e => setForm({...form, reason: e.target.value})} className="border rounded px-3 py-2" />
      </div>
      <div className="flex gap-2 mt-4">
        <button onClick={async () => {
          setSaving(true);
          try {
            await apiClient.post('/recurring', form);
            onClose();
            window.location.reload();
          } catch {
            toast.error(t('common.action_error'));
            setSaving(false);
          }
        }} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Krijo</button>
        <button onClick={onClose} className="px-4 py-2 rounded border hover:bg-gray-50">Anulo</button>
      </div>
    </div>
  );
}
