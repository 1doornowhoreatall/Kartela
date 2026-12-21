'use client';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import apiClient from '@/lib/api-client';
import { unwrapList } from '@/lib/api-helpers';
import { toast } from '@/store/use-toast-store';
import { useSessionStore } from '@/store/use-session-store';

const FORM_FIELDS = [
  { key: 'chief_complaint', label: 'Ankesa kryesore', type: 'textarea' },
  { key: 'current_medications', label: 'Barnat aktuale', type: 'textarea' },
  { key: 'allergies', label: 'Alergji', type: 'textarea' },
  { key: 'medical_history', label: 'Historiku mjekësor', type: 'textarea' },
  { key: 'surgical_history', label: 'Historiku kirurgjik', type: 'textarea' },
  { key: 'family_history', label: 'Historiku familjar', type: 'textarea' },
  { key: 'social_history', label: 'Historiku social', type: 'textarea' },
];

export default function IntakePage() {
  const { t } = useTranslation();
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [selectedForm, setSelectedForm] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    apiClient.get('/intake', { params: { status: statusFilter } })
      .then(res => { if (!cancelled) setForms(unwrapList(res)); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [statusFilter]);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Formularë Intake</h1>
      
      <div className="flex gap-2 mb-4">
        {['PENDING', 'COMPLETED', 'REVIEWED'].map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-3 py-1 rounded text-sm ${statusFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
            {s === 'PENDING' ? 'Në pritje' : s === 'COMPLETED' ? 'Plotësuar' : 'Shqyrtuar'}
          </button>
        ))}
      </div>

      {loading ? <div className="text-center py-10">Duke u ngarkuar...</div> : error ? (
        <p className="text-center py-10 text-red-600">{t('common.load_error')}</p>
      ) : (
        <div className="space-y-3">
          {forms.map((f: any) => (
            <div key={f.id} onClick={() => setSelectedForm(f)} className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow border border-gray-200 cursor-pointer hover:border-blue-300">
              <div className="flex justify-between">
                <div>
                  <h3 className="font-medium">{f.patient?.full_name || 'Pa pacient'}</h3>
                  <p className="text-sm text-gray-500">{new Date(f.created_at).toLocaleDateString('sq-AL')}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs ${
                  f.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                  f.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                  'bg-green-100 text-green-700'
                }`}>
                  {f.status === 'PENDING' ? 'Në pritje' : f.status === 'COMPLETED' ? 'Plotësuar' : 'Shqyrtuar'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setSelectedForm(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-4">Formular Intake — {selectedForm.patient?.full_name}</h2>
            <IntakeFormFields formData={selectedForm.form_data} formId={selectedForm.id} status={selectedForm.status} onClose={() => { setSelectedForm(null); window.location.reload(); }} />
          </div>
        </div>
      )}
    </div>
  );
}

function IntakeFormFields({ formData, formId, status, onClose }: { formData: any; formId: string; status: string; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(formData || {});
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const canCreate = Boolean(user?.permissions?.includes('intake.create'));
  const canReview = Boolean(user?.permissions?.includes('intake.review'));

  return (
    <div className="space-y-4">
      {FORM_FIELDS.map(field => (
        <div key={field.key}>
          <label className="block text-sm font-medium mb-1">{field.label}</label>
          <textarea
            value={values[field.key] || ''}
            onChange={e => setValues({...values, [field.key]: e.target.value})}
            disabled={status !== 'PENDING'}
            className="w-full border rounded px-3 py-2 text-sm disabled:bg-gray-50"
            rows={3}
          />
        </div>
      ))}
      {canCreate && status === 'PENDING' && (
        <button onClick={async () => {
          try {
            await apiClient.post(`/intake/${formId}/submit`, { form_data: values });
            onClose();
          } catch {
            toast.error(t('common.action_error'));
          }
        }} className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700">Paraqit</button>
      )}
      {canReview && status === 'COMPLETED' && (
        <button onClick={async () => {
          try {
            await apiClient.post(`/intake/${formId}/review`);
            onClose();
          } catch {
            toast.error(t('common.action_error'));
          }
        }} className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700">Shqyrto</button>
      )}
    </div>
  );
}
