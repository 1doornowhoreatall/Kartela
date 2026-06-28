'use client';
import { useState, useEffect } from 'react';

export default function PaymentPlansPage() {
  const [overdue, setOverdue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    fetch('/api/v1/payment-plans/overdue/list', { headers: { 'x-tenant-id': localStorage.getItem('tenant_id') || '' } })
      .then(r => r.json())
      .then(d => { setOverdue(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Plani i Pagesës</h1>
        <button onClick={() => setShowCreate(!showCreate)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          + Krijo Plan
        </button>
      </div>

      {showCreate && <CreatePlanForm onClose={() => setShowCreate(false)} />}

      {/* Overdue section */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <span className="w-2 h-2 bg-red-500 rounded-full"></span>
          Këste të Vonuar
        </h2>
        {loading ? <div>Duke u ngarkuar...</div> : overdue.length === 0 ? (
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
                <button onClick={async () => {
                  await fetch(`/api/v1/payment-plans/${inst.payment_plan_id}/pay/${inst.id}`, {
                    method: 'POST',
                    headers: { 'x-tenant-id': localStorage.getItem('tenant_id') || '' },
                  });
                  window.location.reload();
                }} className="bg-green-600 text-white text-xs px-3 py-1 rounded">Paguaj</button>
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
          await fetch('/api/v1/payment-plans', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-tenant-id': localStorage.getItem('tenant_id') || '' }, body: JSON.stringify(form) });
          onClose(); window.location.reload();
        }} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Krijo</button>
        <button onClick={onClose} className="px-4 py-2 rounded border">Anulo</button>
      </div>
    </div>
  );
}
