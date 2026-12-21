'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { AlertTriangle, Loader2, Plus, Trash2, X } from 'lucide-react';

interface PrescriptionItem {
  id?: string;
  medication_name: string;
  active_ingredient?: string;
  dosage: string;
  frequency: string;
  duration_days: number | string;
  instructions?: string;
}

interface EditPrescriptionModalProps {
  prescription: any;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function EditPrescriptionModal({ prescription, open, onClose, onSaved }: EditPrescriptionModalProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState<PrescriptionItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // FIXED 2026-12-21 (Phase 0 cycle 2): the API returns prescription_status; checking only
  // status/is_finalized meant finalized prescriptions looked editable even though the
  // backend now rejects edits with 409 (signed records are immutable).
  const isFinalized =
    prescription?.status === 'FINALIZED' ||
    prescription?.prescription_status === 'FINALIZED' ||
    prescription?.is_finalized === true;

  useEffect(() => {
    if (!open || !prescription) return;

    let cancelled = false;
    async function loadPrescription() {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get(`/prescriptions/${prescription.id}`);
        const data = res.data?.data || res.data || res;
        if (cancelled) return;

        const loadedItems: PrescriptionItem[] = (data.items || []).map((item: any) => ({
          id: item.id,
          medication_name: item.medication_name || '',
          active_ingredient: item.active_ingredient || '',
          dosage: item.dosage || '',
          frequency: item.frequency || '',
          duration_days: item.duration_days ?? '',
          instructions: item.instructions || '',
        }));

        setItems(loadedItems.length > 0 ? loadedItems : [{ medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' }]);
      } catch (err: any) {
        if (!cancelled) {
          setError(err.response?.data?.message || t('prescriptions.load_failed', 'Dështoi ngarkimi i recetës'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPrescription();
    return () => { cancelled = true; };
  }, [open, prescription?.id, t]);

  const handleAddItem = () => {
    setItems([...items, { medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' }]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleItemChange = (idx: number, field: keyof PrescriptionItem, value: string) => {
    const newItems = [...items];
    (newItems[idx] as any)[field] = value;
    setItems(newItems);
  };

  const handleSave = async () => {
    if (!prescription?.id) return;
    // Signed records are immutable server-side; fail fast with guidance instead of a 409 round-trip.
    if (isFinalized) {
      setError(t('prescriptions.finalized_readonly', 'Kjo recetë është nënshkruar dhe nuk mund të ndryshohet. Krijoni një recetë të re për korrigjim.'));
      return;
    }

    // Validation
    if (items.some((item) => !item.medication_name.trim() || !item.dosage.trim() || !item.frequency.trim())) {
      toast.error(t('prescriptions.fill_medication_names_error', 'Plotësoni emrin, dozën dhe frekuencën e çdo medikamenti'));
      return;
    }
    if (items.some((item) => !item.duration_days || Number(item.duration_days) < 1)) {
      toast.error(t('prescriptions.duration_required_error', 'Jepni një kohëzgjatje të vlefshme në ditë'));
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        items: items.map((item) => ({
          id: item.id,
          medication_name: item.medication_name.trim(),
          active_ingredient: item.active_ingredient?.trim() || undefined,
          dosage: item.dosage.trim(),
          frequency: item.frequency.trim(),
          duration_days: parseInt(String(item.duration_days), 10),
          instructions: item.instructions?.trim() || undefined,
        })),
      };

      await apiClient.patch(`/prescriptions/${prescription.id}`, payload);
      toast.success(t('prescriptions.edit_success', 'Recetë u përditësua me sukses'));
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || t('prescriptions.edit_failed', 'Dështoi përditësimi i recetës'));
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('prescriptions.edit_prescription', 'Edito Recetën')}
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Warning for finalized */}
          {isFinalized && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900 p-4 text-sm text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {t('prescriptions.finalized_readonly_notice', 'Kjo recetë është nënshkruar dhe nuk mund të ndryshohet — është regjistrim mjekësor ligjor. Për korrigjime, krijoni një recetë të re; versionet ruhen në audit trail.')}
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-4 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
              <span className="ml-2 text-sm text-slate-500">Po ngarkohet...</span>
            </div>
          ) : (
            <>
              {/* Items list */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {t('prescriptions.medications', 'Medikamentet')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-500"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t('prescriptions.add_medication', 'Shto Medikament')}
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        {t('prescriptions.medication_number', { number: idx + 1 })}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder={t('prescriptions.medication_name_placeholder', 'Emri i medikamentit')}
                        value={item.medication_name}
                        onChange={(e) => handleItemChange(idx, 'medication_name', e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder={t('prescriptions.dosage_placeholder', 'Doza (p.sh. 500mg)')}
                        value={item.dosage}
                        onChange={(e) => handleItemChange(idx, 'dosage', e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder={t('prescriptions.frequency_placeholder', 'Frekuenca (p.sh. 2x/ditë)')}
                        value={item.frequency}
                        onChange={(e) => handleItemChange(idx, 'frequency', e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                      />
                      <input
                        type="number"
                        placeholder={t('prescriptions.duration_placeholder', 'Kohëzgjatja (ditë)')}
                        min={1}
                        value={item.duration_days}
                        onChange={(e) => handleItemChange(idx, 'duration_days', e.target.value)}
                        className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder={t('prescriptions.instructions_placeholder', 'Udhëzime (opsionale)')}
                      value={item.instructions || ''}
                      onChange={(e) => handleItemChange(idx, 'instructions', e.target.value)}
                      className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-900 dark:text-white"
                    />
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('prescriptions.cancel', 'Anulo')}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || isFinalized}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('prescriptions.save_changes', 'Ruaj Ndryshimet')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
