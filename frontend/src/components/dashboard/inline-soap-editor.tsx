'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import {
  Heart, Thermometer, Scale, Activity,
  Plus, Trash2, CheckCircle, AlertTriangle,
  Loader2, Search, Pill, Save
} from 'lucide-react';
import { ICD10_DATABASE } from '@/lib/icd10-database';
import ClinicalTemplatePicker from './clinical-template-picker';
import { templatePayload, type SelectedTemplate } from '@/lib/clinical-templates';

interface InlineSoapEditorProps {
  patientId: string;
  onSaved?: (section: string) => void;
}

export default function InlineSoapEditor({ patientId, onSaved }: InlineSoapEditorProps) {
  const { t } = useTranslation();

  // SOAP fields
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  // Vitals
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [systolicBp, setSystolicBp] = useState('');
  const [diastolicBp, setDiastolicBp] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [bodyTempC, setBodyTempC] = useState('');
  const [oxygenSaturation, setOxygenSaturation] = useState('');

  // Clinical template linkage (attached to the SOAP note on save)
  const [template, setTemplate] = useState<SelectedTemplate | null>(null);

  // ICD-10
  const [icdSearch, setIcdSearch] = useState('');
  const [selectedDiagnoses, setSelectedDiagnoses] = useState<any[]>([]);

  // Prescriptions
  const [prescriptionItems, setPrescriptionItems] = useState<any[]>([
    { medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' }
  ]);

  // Save states
  const [sectionSaving, setSectionSaving] = useState<Record<string, boolean>>({});
  const [sectionSaved, setSectionSaved] = useState<Record<string, boolean>>({});
  const [sectionError, setSectionError] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [latestNoteSigned, setLatestNoteSigned] = useState(false);

  // Load existing SOAP note for this patient
  useEffect(() => {
    async function load() {
      try {
        const res = await apiClient.get(`/emr/soap/patient/${patientId}`);
        const notes = res.data?.data || res.data || [];
        if (notes.length > 0) {
          const latest = notes[0];
          setSubjective(latest.subjective || '');
          setObjective(latest.objective || '');
          setAssessment(latest.assessment || '');
          setPlan(latest.plan || '');
          setLatestNoteSigned(latest.status === 'SIGNED');
        }
      } catch { /* no existing note */ }
      finally { setLoading(false); }
    }
    load();
  }, [patientId]);

  // Independent save: SOAP note
  const saveSoap = async () => {
    setSectionSaving(s => ({ ...s, soap: true }));
    setSectionError(s => ({ ...s, soap: '' }));
    try {
      await apiClient.post('/emr/soap', {
        patient_id: patientId,
        subjective,
        objective,
        assessment,
        plan,
        follow_up_date: followUpDate || null,
        // Template linkage: template_version is omitted so the server snapshots it.
        ...templatePayload(template),
      });
      setSectionSaved(s => ({ ...s, soap: true }));
      onSaved?.('soap');
    } catch (err: any) {
       setSectionError(s => ({ ...s, soap: err.response?.data?.message || t('soap.failed_save') }));
    } finally {
      setSectionSaving(s => ({ ...s, soap: false }));
    }
  };

  // Independent save: Vitals
  const saveVitals = async () => {
    setSectionSaving(s => ({ ...s, vitals: true }));
    setSectionError(s => ({ ...s, vitals: '' }));
    try {
      await apiClient.post(`/patients/${patientId}/vitals`, {
        weight_kg: weightKg ? parseFloat(weightKg) : undefined,
        height_cm: heightCm ? parseFloat(heightCm) : undefined,
        systolic_bp: systolicBp ? parseInt(systolicBp) : undefined,
        diastolic_bp: diastolicBp ? parseInt(diastolicBp) : undefined,
        heart_rate: heartRate ? parseInt(heartRate) : undefined,
        body_temp_c: bodyTempC ? parseFloat(bodyTempC) : undefined,
        oxygen_saturation: oxygenSaturation ? parseInt(oxygenSaturation) : undefined,
      });
      setSectionSaved(s => ({ ...s, vitals: true }));
      onSaved?.('vitals');
    } catch (err: any) {
       setSectionError(s => ({ ...s, vitals: err.response?.data?.message || t('soap.failed_save_vitals') }));
    } finally {
      setSectionSaving(s => ({ ...s, vitals: false }));
    }
  };

  // Independent save: Prescription
  const savePrescription = async () => {
    const validItems = prescriptionItems.filter(i => i.medication_name.trim());
    if (validItems.length === 0) {
       setSectionError(s => ({ ...s, prescriptions: t('soap.one_medication_required') }));
      return;
    }
    setSectionSaving(s => ({ ...s, prescriptions: true }));
    setSectionError(s => ({ ...s, prescriptions: '' }));
    try {
      await apiClient.post('/prescriptions', {
        patient_id: patientId,
        items: validItems,
      });
      setSectionSaved(s => ({ ...s, prescriptions: true }));
      onSaved?.('prescriptions');
    } catch (err: any) {
       setSectionError(s => ({ ...s, prescriptions: err.response?.data?.message || t('soap.failed_save_prescriptions') }));
    } finally {
      setSectionSaving(s => ({ ...s, prescriptions: false }));
    }
  };

  // Prescription item handlers
  const addPrescriptionItem = () => {
    setPrescriptionItems([...prescriptionItems, { medication_name: '', dosage: '', frequency: '', duration_days: '', instructions: '' }]);
  };
  const removePrescriptionItem = (idx: number) => {
    setPrescriptionItems(prescriptionItems.filter((_, i) => i !== idx));
  };
  const updatePrescriptionItem = (idx: number, field: string, value: string) => {
    const updated = [...prescriptionItems];
    updated[idx] = { ...updated[idx], [field]: value };
    setPrescriptionItems(updated);
  };

  // ICD-10 search
  const filteredIcd = icdSearch.trim()
    ? ICD10_DATABASE.filter(c =>
        c.description.toLowerCase().includes(icdSearch.toLowerCase()) ||
        c.code.toLowerCase().includes(icdSearch.toLowerCase())
      ).slice(0, 10)
    : [];

  const addDiagnosis = (code: string, description: string) => {
    if (!selectedDiagnoses.find(d => d.code === code)) {
      setSelectedDiagnoses([...selectedDiagnoses, { code, description }]);
    }
    setIcdSearch('');
  };
  const removeDiagnosis = (code: string) => {
    setSelectedDiagnoses(selectedDiagnoses.filter(d => d.code !== code));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Vitals Section */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4 text-rose-500" />
           {t('soap.vitals_entry')}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.weight_kg')}
            </label>
            <input type="number" value={weightKg} onChange={e => setWeightKg(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              placeholder="70" />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.height_cm')}
            </label>
            <input type="number" value={heightCm} onChange={e => setHeightCm(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              placeholder="175" />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.blood_pressure_systolic')} / {t('soap.blood_pressure_diastolic')}
            </label>
            <div className="flex gap-1">
              <input type="number" value={systolicBp} onChange={e => setSystolicBp(e.target.value)}
                className="w-full px-2 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                placeholder="120" />
              <input type="number" value={diastolicBp} onChange={e => setDiastolicBp(e.target.value)}
                className="w-full px-2 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                placeholder="80" />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.pulse_bpm')}
            </label>
            <input type="number" value={heartRate} onChange={e => setHeartRate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              placeholder="72" />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.temp_c')}
            </label>
            <input type="number" step="0.1" value={bodyTempC} onChange={e => setBodyTempC(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              placeholder="36.6" />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.oxygen_saturation')}
            </label>
            <input type="number" value={oxygenSaturation} onChange={e => setOxygenSaturation(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              placeholder="98" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={saveVitals}
            disabled={sectionSaving.vitals}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
            {sectionSaving.vitals ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
             {t('soap.save_vitals')}
          </button>
          {sectionSaved.vitals && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
               <CheckCircle className="w-3.5 h-3.5" /> {t('common.saved')}
            </span>
          )}
          {sectionError.vitals && (
            <span className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" /> {sectionError.vitals}
            </span>
          )}
        </div>
      </div>

      {/* SOAP Note Section */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-5">
        <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Heart className="w-4 h-4 text-sky-500" />
             {t('soap.editor')}
          </h3>
          <ClinicalTemplatePicker selected={template} onSelect={setTemplate} />
        </div>
        {latestNoteSigned && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{t('soap.signed_latest_notice')}</span>
          </div>
        )}
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-sky-600 dark:text-sky-400 uppercase tracking-wide mb-1 block">
               {t('soap.subjective')}
            </label>
            <textarea value={subjective} onChange={e => setSubjective(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
               placeholder={t('soap.subjective_placeholder')} />
          </div>
          <div>
            <label className="text-xs font-semibold text-teal-600 dark:text-teal-400 uppercase tracking-wide mb-1 block">
               {t('soap.objective')}
            </label>
            <textarea value={objective} onChange={e => setObjective(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
               placeholder={t('soap.objective_placeholder')} />
          </div>
          <div>
            <label className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wide mb-1 block">
               {t('soap.assessment')}
            </label>
            <textarea value={assessment} onChange={e => setAssessment(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
               placeholder={t('soap.assessment_placeholder')} />
          </div>
          {/* ICD-10 Search */}
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.search_icd10')}
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" value={icdSearch} onChange={e => setIcdSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                 placeholder={t('soap.search_icd10')} />
            </div>
            {filteredIcd.length > 0 && (
              <div className="mt-1 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 max-h-40 overflow-y-auto shadow-lg">
                {filteredIcd.map(icd => (
                  <button key={icd.code}
                    onClick={() => addDiagnosis(icd.code, icd.description)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-700 border-b border-slate-100 dark:border-slate-800 last:border-0">
                    <span className="font-mono font-bold text-sky-600">{icd.code}</span> — {icd.description}
                  </button>
                ))}
              </div>
            )}
            {selectedDiagnoses.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedDiagnoses.map(d => (
                  <span key={d.code} className="inline-flex items-center gap-1 px-2 py-1 bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 rounded-md text-xs">
                    {d.code}
                    <button onClick={() => removeDiagnosis(d.code)} className="hover:text-red-500">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide mb-1 block">
               {t('soap.plan')}
            </label>
            <textarea value={plan} onChange={e => setPlan(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent"
               placeholder={t('soap.plan_placeholder')} />
          </div>
          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">
               {t('soap.follow_up_date')}
            </label>
            <input type="date" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent" />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={saveSoap}
            disabled={sectionSaving.soap}
            className="inline-flex items-center gap-2 px-4 py-2 bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
            {sectionSaving.soap ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
             {t('soap.save_soap')}
          </button>
          {sectionSaved.soap && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
               <CheckCircle className="w-3.5 h-3.5" /> {t('common.saved')}
            </span>
          )}
          {sectionError.soap && (
            <span className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" /> {sectionError.soap}
            </span>
          )}
        </div>
      </div>

      {/* Prescriptions Section */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
          <Pill className="w-4 h-4 text-violet-500" />
           {t('soap.prescription_composer')}
        </h3>
        <div className="space-y-3">
          {prescriptionItems.map((item, idx) => (
            <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                 <span className="text-xs font-medium text-slate-500">{t('soap.medication_number', { number: idx + 1 })}</span>
                {prescriptionItems.length > 1 && (
                  <button onClick={() => removePrescriptionItem(idx)} className="text-red-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                <input type="text" value={item.medication_name}
                  onChange={e => updatePrescriptionItem(idx, 'medication_name', e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                   placeholder={t('soap.medication_name')} />
                <input type="text" value={item.dosage}
                  onChange={e => updatePrescriptionItem(idx, 'dosage', e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                   placeholder={t('soap.dosage_placeholder')} />
                <input type="text" value={item.frequency}
                  onChange={e => updatePrescriptionItem(idx, 'frequency', e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                   placeholder={t('soap.frequency_placeholder')} />
                <input type="number" value={item.duration_days}
                  onChange={e => updatePrescriptionItem(idx, 'duration_days', e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                   placeholder={t('soap.duration_days')} />
                <input type="text" value={item.instructions}
                  onChange={e => updatePrescriptionItem(idx, 'instructions', e.target.value)}
                  className="col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                   placeholder={t('soap.instructions_placeholder')} />
              </div>
            </div>
          ))}
          <button onClick={addPrescriptionItem}
            className="inline-flex items-center gap-1 text-sm text-sky-600 hover:text-sky-700 dark:text-sky-400">
             <Plus className="w-4 h-4" /> {t('soap.add_to_prescription')}
          </button>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button onClick={savePrescription}
            disabled={sectionSaving.prescriptions}
            className="inline-flex items-center gap-2 px-4 py-2 bg-violet-500 hover:bg-violet-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
            {sectionSaving.prescriptions ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
             {t('soap.save_prescription')}
          </button>
          {sectionSaved.prescriptions && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
               <CheckCircle className="w-3.5 h-3.5" /> {t('common.saved')}
            </span>
          )}
          {sectionError.prescriptions && (
            <span className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle className="w-3.5 h-3.5" /> {sectionError.prescriptions}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
