'use client';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import apiClient from '@/lib/api-client';
import { unwrapList } from '@/lib/api-helpers';
import { toast } from '@/store/use-toast-store';
import { useSessionStore } from '@/store/use-session-store';

export default function PaymentPlansPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const canManage = Boolean(user?.permissions?.includes('payment_plans.manage'));
  const [overdue, setOverdue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    apiClient.get('/payment-plans/overdue/list')
      .then(res => setOverdue(unwrapList(res)))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Plani i Pagesës</h1>
        {canManage && (
        <button onClick={() => setShowCreate(!showCreate)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          + Krijo Plan
        </button>
        )}
      </div>

      {canManage && showCreate && <CreatePlanForm onClose={() => setShowCreate(false)} />}

      {/* Overdue section */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-red-500 rounded-full"></span>
          Këste të Vonuar
        </h2>
        {loading ? <div>Duke u ngarkuar...</div> : error ? (
          <p className="text-red-600 text-sm">{t('common.load_error')}</p>
        ) : overdue.length === 0 ? (
          <p className="text-gray-500 text-sm">Nuk ka këste të vonuar</p>
        ) : (
          <div className="space-y-2">
            {overdue.map((inst: any) => (
              <div key={inst.id} className="bg-red-50 dark:bg-red-900/20 rounded p-3 flex justify-between items-center">
                <div>
                  <p className="font-medium text-sm">{inst.payment_plan?.invoice?.patient?.full_name}</p>
                  <p className="text-xs text-gray-500">Kësti {inst.installment_number} · {Number(inst.amount).toLocaleString('sq-AL', { style: 'currency', currency: 'ALL' })}</p>
                  <p className="text-xs text-red-600">Skaduar: {new Date(inst.due_date).toLocaleDateString('sq-AL')}</p>
                </div>
                {canManage && (
                <button onClick={async () => {
                  try {
                    await apiClient.post(`/payment-plans/${inst.payment_plan_id}/pay/${inst.id}`);
                    window.location.reload();
                  } catch {
                    toast.error(t('common.action_error'));
                  }
                }} className="bg-green-600 text-white text-xs px-3 py-1 rounded">Paguaj</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-sm text-gray-400">Për të krijuar plan pagese, shko te faturës dhe zgjidh &quot;Plani i Pagesës&quot;.</p>
    </div>
  );
}

function CreatePlanForm({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ invoice_id: '', installments: 3 });
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-lg mb-6 border">
      <h2 className="text-lg font-semibold mb-4">Krijo Plan Pagese</h2>
      <div className="grid grid-cols-2 gap-4">
        <input placeholder="ID Fatures" value={form.invoice_id} onChange={e => setForm({...form, invoice_id: e.target.value})} className="border rounded px-3 py-2" />
        <input type="number" min={2} max={24} value={form.installments} onChange={e => setForm({...form, installments: +e.target.value})} className="border rounded px-3 py-2" />
      </div>
      <p className="text-xs text-gray-400 mt-2">Numri i kësteve (2-24)</p>
      <div className="flex gap-2 mt-4">
        <button onClick={async () => {
          setSaving(true);
          try {
            await apiClient.post('/payment-plans', form);
            onClose(); window.location.reload();
          } catch {
            toast.error(t('common.action_error'));
            setSaving(false);
          }
        }} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Krijo</button>
        <button onClick={onClose} className="px-4 py-2 rounded border">Anulo</button>
      </div>
    </div>
  );
}
