'use client';

import { useState, useEffect, use } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { useSessionStore } from '@/store/use-session-store';
import DoctorWorkspace from '@/components/dashboard/doctor-workspace';
import apiClient from '@/lib/api-client';
import { VitalsTrendChart } from '@/components/dashboard/vitals-trend-chart';
import OdontogramChart from '@/components/dashboard/odontogram-chart';
import { Heart, Thermometer, Activity, FileText, ArrowLeft, Plus, Loader2, AlertTriangle, Upload, Trash2, Download, File, Calendar, Pill, Receipt, Clock, Edit3, ShieldAlert, Stethoscope, History, FileDown } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import Modal from '@/components/ui/modal';
import ShareButton from '@/components/ui/share-button';
import { toast } from '@/store/use-toast-store';
const calculateAge = (dobString?: string) => {
 if (!dobString) return '-';
 const birthDate = new Date(dobString);
 const difference = Date.now() - birthDate.getTime();
 const ageDate = new Date(difference);
 return Math.abs(ageDate.getUTCFullYear() - 1970);
};

export default function PatientDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
 const params = use(paramsPromise);
 const { t, i18n } = useTranslation();
 const router = useRouter();
 const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

 const [patient, setPatient] = useState<any>(null);
 const [timeline, setTimeline] = useState<any[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');
 const [editOpen, setEditOpen] = useState(false);
 const [vitalsOpen, setVitalsOpen] = useState(false);

  // Get session user BEFORE early returns (Rules of Hooks)
  const { user } = useSessionStore();
  const permissions: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
  const canReadClinical = permissions.includes('clinical.read');
  const canWriteClinical = permissions.includes('clinical.write');
  const canEditPatient = permissions.includes('patients.update');
  const canEditMedical = permissions.includes('patients.medical.write');
  const canRecordVitals = permissions.includes('patients.vitals.write');
  const canManagePortal = permissions.includes('patients.portal.manage');
  const canReadDocuments = permissions.includes('documents.read');
  const canUploadDocuments =
    permissions.includes('documents.write') || permissions.includes('documents.upload.self');
  const canReadBilling = permissions.includes('billing.read');
  const canReadAppointments = permissions.includes('appointments.read');

  const fetchPatient = async () => {
    try {
      setLoading(true);
      setError('');
      const patientRes = await apiClient.get(`/patients/${params.id}`);
      setPatient(patientRes.data?.data || patientRes.data);
      if (canReadClinical) {
        try {
          const timelineRes = await apiClient.get(`/patients/${params.id}/timeline`);
          setTimeline(timelineRes.data?.data || timelineRes.data || []);
        } catch {
          setTimeline([]);
        }
      } else {
        setTimeline([]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('patient_file.fetch_failed'));
 } finally {
 setLoading(false);
 }
 };

  useEffect(() => {
    fetchPatient();
  }, [params.id, user?.id]);

 if (loading) {
 return (
 <div className="flex h-64 flex-col items-center justify-center gap-3" role="status">
 <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
 <p className="text-sm text-slate-500 dark:text-slate-400">{t('patient_file.loading_patient')}</p>
 </div>
 );
 }

 if (error || !patient) {
  return (
     <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-300" role="alert">
      <p>{error || t('patient_file.not_found')}</p>
      <button type="button" onClick={fetchPatient} className="mt-3 min-h-11 rounded-xl border border-red-200 bg-white px-4 font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-300">
        {t('common.try_again')}
      </button>
     </div>
   );
 }

  // Only clinical roles get the full doctor workspace. The clinic owner is a
  // business/admin role and must never receive clinical records in the UI.
  if (user?.role === 'DOCTOR' || user?.role === 'SUPER_ADMIN') {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <Breadcrumbs items={[{ label: t('patient_file.patients'), href: '/dashboard/patients' }, { label: patient.full_name }]} />
        <DoctorWorkspace patientId={params.id} originalPatient={patient} originalTimeline={timeline} />
      </div>
    );
  }

  // Non-clinical staff (owner, reception, accountant, lab) get a demographics +
  // workflow page. No medical history, vitals, SOAP notes or prescriptions are
  // even present in the API response for them.
  if (!canReadClinical) {
    return (
      <PatientDemographicsView
        patient={patient}
        patientId={params.id}
        lang={lang}
        canEdit={canEditPatient}
        canManagePortal={canManagePortal}
        canReadAppointments={canReadAppointments}
        canReadBilling={canReadBilling}
        canReadDocuments={canReadDocuments}
        canUploadDocuments={canUploadDocuments}
        onSaved={fetchPatient}
      />
    );
  }

 const vitalsSigns = patient.vital_signs || [];
 const vitalsData = vitalsSigns.map((v: any) => ({
 date: v.recorded_at ? new Date(v.recorded_at).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US', { month: 'short', day: 'numeric' }) : '',
 systolic: v.systolic_bp || 0,
 diastolic: v.diastolic_bp || 0,
 heart_rate: v.heart_rate || 0,
 body_temp_c: v.body_temp_c || 0,
 })).reverse(); // left-to-right chronological order

 const latestVitals = vitalsSigns[0] || null;
 const maxBP = vitalsData.length > 0 ? Math.max(...vitalsData.map((v: any) => v.systolic), 140) : 140;
 const medicalInfo = patient.medical_info || {};
 const activeMedicationCount = medicalInfo.medications?.length || patient.prescriptions?.filter((p: any) => !p.is_cancelled).length || 0;

 const handleDownloadPatientSummaryPdf = async () => {
 try {
 const response = await apiClient.get(`/patients/${params.id}/summary.pdf`, { responseType: 'blob' });
 const url = URL.createObjectURL(response.data);
 const link = document.createElement('a');
 link.href = url;
 link.download = `kartela-${params.id.slice(0, 8)}.pdf`;
 document.body.appendChild(link);
 link.click();
 link.remove();
 URL.revokeObjectURL(url);
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('patient_file.summary_pdf_failed'));
 }
 };

 const fetchPatientSummaryPdf = async (format: 'a4' | 'thermal' = 'a4') => {
 const response = await apiClient.get(`/patients/${params.id}/summary.pdf`, {
 params: format === 'thermal' ? { format: 'thermal' } : undefined,
 responseType: 'blob',
 });
 return new Blob([response.data], { type: 'application/pdf' });
 };

 const handleDownloadPatientSummaryThermalPdf = async () => {
 try {
 const blob = await fetchPatientSummaryPdf('thermal');
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a');
 link.href = url;
 link.download = `kartela-${params.id.slice(0, 8)}-80mm.pdf`;
 document.body.appendChild(link);
 link.click();
 link.remove();
 URL.revokeObjectURL(url);
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('patient_file.summary_pdf_failed'));
 }
 };

 const handleDownloadSoapPdf = async (note: any) => {
 try {
 const response = await apiClient.get(`/emr/soap/${note.id}/pdf`, { responseType: 'blob' });
 const url = URL.createObjectURL(response.data);
 const link = document.createElement('a');
 link.href = url;
 link.download = `soap-${note.id.slice(0, 8)}.pdf`;
 document.body.appendChild(link);
 link.click();
 link.remove();
 URL.revokeObjectURL(url);
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('patient_file.soap_pdf_failed'));
 }
 };

 return (
 <div className="space-y-6">
 <Breadcrumbs items={[{ label: t('patient_file.patients'), href: '/dashboard/patients' }, { label: t('patient_file.patient_detail') }]} />
 {/* Back button & header */}
 <div className="flex items-center gap-3">
 <button type="button" onClick={() => router.back()} aria-label={t('common.go_back')} className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500">
 <ArrowLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />
 </button>
 <div>
 <h1 className="text-2xl font-bold text-slate-900 dark:text-white " style={{ fontFamily: 'var(--font-heading)' }}>
 {patient.full_name}
 </h1>
 <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{t('patient_file.id')}: {patient.national_id || '-'}</p>
 </div>
 <div className="ml-auto flex items-center gap-2">
  <ShareButton
   fetchPdf={() => fetchPatientSummaryPdf('a4')}
   filename={`kartela-${params.id.slice(0, 8)}.pdf`}
    shareTitle={t('patient_file.share_title', { name: patient.full_name })}
    label={t('patient_file.share_pdf')}
  />
  <button
   type="button"
   onClick={handleDownloadPatientSummaryPdf}
   className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
  >
   <FileDown className="h-4 w-4" />
   A4 PDF
  </button>
  <button
   type="button"
   onClick={handleDownloadPatientSummaryThermalPdf}
   className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
  >
   <FileDown className="h-4 w-4" />
   80mm PDF
  </button>
 </div>
  {canEditPatient && (
  <button
   type="button"
   onClick={() => setEditOpen(true)}
   className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-700 hover:bg-sky-100 transition-colors dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
  >
   <Edit3 className="h-4 w-4" />
   {t('common.edit')}
  </button>
  )}
</div>

{/* Edit Patient Modal */}
{canEditPatient && <EditPatientModal
  patient={patient}
  isOpen={editOpen}
  onClose={() => setEditOpen(false)}
  onSaved={fetchPatient}
/>}

{/* Record Vitals Modal */}
{canRecordVitals && <RecordVitalsModal
  patientId={params.id}
  isOpen={vitalsOpen}
  onClose={() => setVitalsOpen(false)}
  onSaved={fetchPatient}
/>}

 {/* Patient info banner */}
 <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 p-5 shadow-sm">
 <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
 <span className="text-slate-500 dark:text-slate-400">{t('patient_file.gender')}: <strong className="text-slate-900 dark:text-white ">{t(`patients.gender_${String(patient.gender || '').toLowerCase()}`, { defaultValue: patient.gender || '-' })}, {calculateAge(patient.date_of_birth)} {t('patients.age_years')}</strong></span>
 <span className="text-slate-500 dark:text-slate-400">{t('patient_file.allergies')}: <strong className="text-red-500">{(medicalInfo.allergies || []).join(', ') || t('common.none')}</strong></span>
 <span className="text-slate-500 dark:text-slate-400">{t('patient_file.insurance')}: <strong className="text-emerald-600">{patient.insurance_provider || t('patients.no_insurance')}</strong></span>
 <span className="text-slate-500 dark:text-slate-400">{t('patient_file.phone')}: <strong className="text-slate-900 dark:text-white ">{patient.phone || '-'}</strong></span>
 </div>
 </div>

 <MedicalSummary
 patientId={params.id}
 medicalInfo={medicalInfo}
 activeMedicationCount={activeMedicationCount}
 canEdit={canEditMedical}
 onSaved={fetchPatient}
 />

 {/* Odontogram — read-only on this surface; clinical roles record teeth in the workspace. */}
 {(user?.role === 'NURSE' || user?.role === 'PATIENT') && (
 <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
 <OdontogramChart patientId={params.id} canEdit={false} />
 </div>
 )}

 <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
 {/* Vitals chart */}
 <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 p-5 shadow-sm">
 <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-4 flex items-center justify-between">
 {t('patient_file.vitals_chart')}
 <div className="flex items-center gap-2">
 {latestVitals && (latestVitals.systolic_bp > 140 || latestVitals.systolic_bp < 90) && (
 <span className="flex items-center gap-1 text-red-500 text-[10px] bg-red-50 px-2 py-1 rounded-full">
 <AlertTriangle className="w-3 h-3" />
 {t('patients.abnormal_bp')}
 </span>
 )}
  {canRecordVitals && (
   <button
    type="button"
    onClick={() => setVitalsOpen(true)}
   className="inline-flex min-h-9 items-center gap-1 rounded-full bg-sky-50 px-3 text-[10px] font-semibold text-sky-600 transition-colors hover:bg-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
 >
  <Plus className="w-3 h-3" />
   {t('patients.record_vitals')}
  </button>
  )}
 </div>
 </h2>
 {vitalsData.length > 0 ? (
 <VitalsTrendChart data={vitalsData} />
 ) : (
 <div className="flex h-48 items-center justify-center text-xs text-slate-400">
 {t('patients.no_vitals')}
 </div>
 )}
 </div>

 {/* Quick vitals cards */}
 <div className="space-y-3">
 {[
 {
 icon: Heart,
 label: t('patients.blood_pressure'),
 value: latestVitals ? `${latestVitals.systolic_bp}/${latestVitals.diastolic_bp} mmHg` : '-',
 color: (latestVitals?.systolic_bp > 140 || latestVitals?.systolic_bp < 90) ? 'text-red-500' : 'text-slate-500 dark:text-slate-400',
 bg: (latestVitals?.systolic_bp > 140 || latestVitals?.systolic_bp < 90) ? 'bg-red-50' : 'bg-slate-100 dark:bg-slate-800 '
 },
 {
 icon: Activity,
 label: t('patients.heart_rate'),
 value: latestVitals?.heart_rate ? `${latestVitals.heart_rate} bpm` : '-',
 color: (latestVitals?.heart_rate > 100 || latestVitals?.heart_rate < 60) ? 'text-red-500' : 'text-sky-500',
 bg: (latestVitals?.heart_rate > 100 || latestVitals?.heart_rate < 60) ? 'bg-red-50' : 'bg-sky-500'
 },
 {
 icon: Thermometer,
 label: t('patients.temperature'),
 value: latestVitals?.body_temp_c ? `${latestVitals.body_temp_c}°C` : '-',
 color: (latestVitals?.body_temp_c > 38) ? 'text-red-500' : 'text-amber-500',
 bg: (latestVitals?.body_temp_c > 38) ? 'bg-red-50' : 'bg-amber-500'
 },
 {
 icon: Activity,
 label: t('patient_file.spo2'),
 value: latestVitals?.oxygen_saturation ? `${latestVitals.oxygen_saturation}%` : '-',
 color: 'text-emerald-500',
 bg: 'bg-emerald-500'
 },
 ].map((item, i) => {
 const Icon = item.icon;
 return (
 <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 p-4 shadow-sm flex items-center gap-4 relative overflow-hidden">
 {/* Alert indicator if abnormal */}
 {(item.color === 'text-red-500') && (
 <div className="absolute top-2 right-2">
 <AlertTriangle className="w-3 h-3 text-red-500" />
 </div>
 )}
 <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center`}>
 <Icon className={`w-5 h-5 ${item.color}`} />
 </div>
 <div>
 <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">{item.label}</p>
 <p className="text-lg font-bold text-slate-900 dark:text-white ">{item.value}</p>
 </div>
 </div>
 );
 })}
 </div>
 </div>

 {/* {t('patient_file.soap_notes')} history */}
 <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
 <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
 <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
 <FileText className="w-4 h-4 text-sky-500" />
 {t('patient_file.soap_notes')}
 </h2>
  {canWriteClinical && (
   <button
  type="button"
  onClick={() => router.push(`/dashboard/patients/${params.id}/soap`)}
  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-sky-600 transition-colors hover:bg-sky-50 hover:text-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
 >
 <Plus className="w-3.5 h-3.5" />
 {t('patients.new_note')}
 </button>
  )}
 </div>
 <div className="divide-y divide-slate-100">
 {patient.soap_notes && patient.soap_notes.length > 0 ? (
 patient.soap_notes.map((note: any) => (
  <div key={note.id} className={`px-4 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 sm:px-6 ${canWriteClinical ? 'cursor-pointer' : ''}`} onClick={canWriteClinical ? () => router.push(`/dashboard/patients/${params.id}/soap`) : undefined}>
 <div className="flex items-center justify-between gap-3">
 <div>
 <p className="text-sm font-medium text-slate-900 dark:text-white ">{note.assessment || t('patient_file.no_assessment_recorded')}</p>
<p className="text-xs text-slate-400 mt-1">
 {note.doctor ? t('patient_file.doctor_name', { name: `${note.doctor.first_name} ${note.doctor.last_name}` }) : t('patients.unknown_doctor')} &middot; {note.created_at ? new Date(note.created_at).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US') : ''}
</p>
 <span className={`ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${note.status === 'SIGNED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'}`}>
 {note.status === 'SIGNED' ? t('soap.status_signed') : t('soap.status_draft')}
 </span>
</div>
<button
  type="button"
  onClick={(event) => {
  event.stopPropagation();
  handleDownloadSoapPdf(note);
  }}
  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
 >
  <FileDown className="h-3.5 w-3.5" />
  PDF
 </button>
 </div>
 </div>
 ))
          ) : (
            <p className="px-6 py-8 text-center text-xs text-slate-400">
              {t('patients.no_soap_notes')}
            </p>
          )}
        </div>

        {/* Documents upload */}
        <DocumentsSection patientId={params.id} lang={lang} canUpload={canUploadDocuments} />
      </div>

      <PatientTimeline timeline={timeline} lang={lang} />
    </div>
  );
}


const splitList = (value: string) => value.split('\n').map((item) => item.trim()).filter(Boolean);

// ─── Tag Input Component ─────────────────────────────────────────────────
function TagInput({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (items: string[]) => void; placeholder?: string }) {
  const [input, setInput] = useState('');
  const { t } = useTranslation();

  const add = () => {
    const val = input.trim();
    if (val && !items.includes(val)) {
      onChange([...items, val]);
    }
    setInput('');
  };

  const remove = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div>
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
      <div className="mt-1 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
        {items.map((item, i) => (
          <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-xs font-medium text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
            {item}
             <button type="button" onClick={() => remove(i)} aria-label={t('patient_file.remove_item', { item })} className="inline-flex h-6 w-6 items-center justify-center rounded text-sky-400 transition-colors hover:text-red-500 focus:outline-none focus:ring-2 focus:ring-sky-500">
              <Trash2 className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={placeholder || t('common.add_item')}
          className="flex-1 min-w-[80px] bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
        />
         <button type="button" onClick={add} aria-label={t('common.add_item')} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-sky-600 transition-colors hover:bg-sky-50 hover:text-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ─── Edit Patient Modal ──────────────────────────────────────────────────
function EditPatientModal({ patient, isOpen, onClose, onSaved }: { patient: any; isOpen: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    full_name: '', date_of_birth: '', gender: 'Male', national_id: '', passport_number: '',
    phone: '', email: '', address: '', insurance_provider: '', insurance_policy_number: '',
    emergency_name: '', emergency_phone: '', emergency_relation: '',
  });

  useEffect(() => {
    if (patient && isOpen) {
      setForm({
        full_name: patient.full_name || '',
        date_of_birth: patient.date_of_birth ? new Date(patient.date_of_birth).toISOString().split('T')[0] : '',
        gender: patient.gender || 'Male',
        national_id: patient.national_id || '',
        passport_number: patient.passport_number || '',
        phone: patient.phone || '',
        email: patient.email || '',
        address: patient.address || '',
        insurance_provider: patient.insurance_provider || '',
        insurance_policy_number: patient.insurance_policy_number || '',
        emergency_name: patient.emergency_name || '',
        emergency_phone: patient.emergency_phone || '',
        emergency_relation: patient.emergency_relation || '',
      });
    }
  }, [patient, isOpen]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => { if (!(payload as any)[k]) (payload as any)[k] = undefined; });
      await apiClient.patch(`/patients/${patient.id}`, payload);
      await onSaved();
      toast.success(t('patient_file.patient_updated'));
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.update_failed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={() => !saving && onClose()} title={t('patient_file.edit_patient')} maxWidth="max-w-3xl">
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.full_name')}</span>
            <input type="text" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.date_of_birth')}</span>
            <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.gender')}</span>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
              <option value="Male">{t('patients.gender_male')}</option>
              <option value="Female">{t('patients.gender_female')}</option>
              <option value="Other">{t('patients.gender_other')}</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.national_id')}</span>
            <input type="text" value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.passport_number')}</span>
            <input type="text" value={form.passport_number} onChange={(e) => setForm({ ...form, passport_number: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.phone')}</span>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
             <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.email')}</span>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
        </div>
        <label className="block">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.address')}</span>
          <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" ></textarea>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.insurance_provider')}</span>
            <input type="text" value={form.insurance_provider} onChange={(e) => setForm({ ...form, insurance_provider: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.insurance_policy')}</span>
            <input type="text" value={form.insurance_policy_number} onChange={(e) => setForm({ ...form, insurance_policy_number: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.emergency_name')}</span>
            <input type="text" value={form.emergency_name} onChange={(e) => setForm({ ...form, emergency_name: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.emergency_relation')}</span>
            <input type="text" value={form.emergency_relation} onChange={(e) => setForm({ ...form, emergency_relation: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patients.emergency_phone')}</span>
            <input type="text" value={form.emergency_phone} onChange={(e) => setForm({ ...form, emergency_phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
          </label>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <button onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{t('common.cancel')}</button>
          <button onClick={handleSave} disabled={saving} className="min-h-11 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Record Vitals Modal ─────────────────────────────────────────────────
function RecordVitalsModal({ patientId, isOpen, onClose, onSaved }: { patientId: string; isOpen: boolean; onClose: () => void; onSaved: () => Promise<void> }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    systolic_bp: '', diastolic_bp: '', heart_rate: '', body_temp_c: '', oxygen_saturation: '', weight_kg: '', height_cm: '',
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: any = {};
      ['systolic_bp', 'diastolic_bp', 'heart_rate', 'oxygen_saturation'].forEach((k) => {
        if (form[k as keyof typeof form]) payload[k] = parseInt(form[k as keyof typeof form]);
      });
      ['body_temp_c', 'weight_kg', 'height_cm'].forEach((k) => {
        if (form[k as keyof typeof form]) payload[k] = parseFloat(form[k as keyof typeof form]);
      });
      await apiClient.post(`/patients/${patientId}/vitals`, payload);
      await onSaved();
      toast.success(t('patient_file.vitals_recorded'));
      setForm({ systolic_bp: '', diastolic_bp: '', heart_rate: '', body_temp_c: '', oxygen_saturation: '', weight_kg: '', height_cm: '' });
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.vitals_failed'));
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { key: 'systolic_bp', label: t('patients.systolic'), placeholder: '120', min: 40, max: 260, step: 1 },
    { key: 'diastolic_bp', label: t('patients.diastolic'), placeholder: '80', min: 20, max: 180, step: 1 },
    { key: 'heart_rate', label: t('patients.heart_rate'), placeholder: '72', min: 20, max: 240, step: 1 },
    { key: 'body_temp_c', label: t('patients.temperature'), placeholder: '36.6', min: 25, max: 45, step: 0.1 },
    { key: 'oxygen_saturation', label: t('patient_file.spo2'), placeholder: '98', min: 0, max: 100, step: 1 },
    { key: 'weight_kg', label: t('patients.weight'), placeholder: '70', min: 0, max: 500, step: 0.1 },
    { key: 'height_cm', label: t('patients.height'), placeholder: '170', min: 0, max: 300, step: 0.1 },
  ];

  return (
    <Modal isOpen={isOpen} onClose={() => !saving && onClose()} title={t('patient_file.record_vitals')} maxWidth="max-w-2xl">
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {fields.map((f) => (
            <label key={f.key} className="block">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{f.label}</span>
              <input
                type="number"
                min={f.min}
                max={f.max}
                step={f.step}
                value={form[f.key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                placeholder={f.placeholder}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <button onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{t('common.cancel')}</button>
          <button onClick={handleSave} disabled={saving} className="min-h-11 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function MedicalSummary({ patientId, medicalInfo, activeMedicationCount, canEdit, onSaved }: { patientId: string; medicalInfo: any; activeMedicationCount: number; canEdit: boolean; onSaved: () => Promise<void> }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tags, setTags] = useState({
    allergies: [] as string[],
    chronic_diseases: [] as string[],
    medications: [] as string[],
    surgeries: [] as string[],
    vaccinations: [] as string[],
  });
  const [familyHistory, setFamilyHistory] = useState('');

  const openEditor = () => {
    setTags({
      allergies: medicalInfo.allergies || [],
      chronic_diseases: medicalInfo.chronic_diseases || [],
      medications: medicalInfo.medications || [],
      surgeries: medicalInfo.surgeries || [],
      vaccinations: medicalInfo.vaccinations || [],
    });
    setFamilyHistory(medicalInfo.family_history || '');
    setIsOpen(true);
  };

  const saveMedicalInfo = async () => {
    setSaving(true);
    try {
      await apiClient.patch(`/patients/${patientId}/medical-info`, {
        ...tags,
        family_history: familyHistory.trim(),
      });
      await onSaved();
      toast.success(t('patient_file.summary_updated'));
      setIsOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.summary_update_failed'));
    } finally {
      setSaving(false);
    }
  };

  const summaryCards = [
    { icon: ShieldAlert, label: t('patient_file.allergies'), value: (medicalInfo.allergies || []).join(', ') || t('patient_file.none_recorded'), tone: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950/40' },
    { icon: Stethoscope, label: t('patient_file.chronic_conditions'), value: (medicalInfo.chronic_diseases || []).join(', ') || t('patient_file.none_recorded'), tone: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-950/40' },
    { icon: Pill, label: t('patient_file.current_medications'), value: (medicalInfo.medications || []).join(', ') || t('patient_file.active_prescriptions', { count: activeMedicationCount }), tone: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950/40' },
    { icon: History, label: t('patient_file.family_history'), value: medicalInfo.family_history || t('patient_file.not_recorded'), tone: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-950/40' },
  ];

  const tagFields: Array<{ key: keyof typeof tags; label: string; placeholder: string }> = [
    { key: 'allergies', label: t('patient_file.allergies'), placeholder: t('patient_file.allergy_placeholder') },
    { key: 'chronic_diseases', label: t('patient_file.chronic_conditions'), placeholder: t('patient_file.condition_placeholder') },
    { key: 'medications', label: t('patient_file.current_medications'), placeholder: t('patient_file.medication_placeholder') },
    { key: 'surgeries', label: t('patient_file.surgeries'), placeholder: t('patient_file.surgery_placeholder') },
    { key: 'vaccinations', label: t('patient_file.vaccinations'), placeholder: t('patient_file.vaccination_placeholder') },
  ];

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('patient_file.medical_summary')}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('patient_file.medical_summary_desc')}</p>
        </div>
        {canEdit && (
          <button onClick={openEditor} className="min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-900/60 transition-colors">
            <Edit3 className="h-4 w-4" />
            {t('patient_file.edit_summary')}
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-slate-100 dark:border-slate-800 p-4">
              <div className={'h-10 w-10 rounded-xl ' + card.bg + ' ' + card.tone + ' flex items-center justify-center mb-3'}>
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white line-clamp-3">{card.value}</p>
            </div>
          );
        })}
      </div>
      <Modal isOpen={isOpen} onClose={() => !saving && setIsOpen(false)} title={t('patient_file.edit_medical_summary')} maxWidth="max-w-3xl">
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tagFields.map((field) => (
              <TagInput
                key={field.key}
                label={field.label}
                items={tags[field.key]}
                onChange={(items) => setTags({ ...tags, [field.key]: items })}
                placeholder={field.placeholder}
              />
            ))}
          </div>
          <label className="block md:col-span-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patient_file.family_history')}</span>
            <textarea value={familyHistory} onChange={(e) => setFamilyHistory(e.target.value)} placeholder={t('patient_file.family_history_placeholder')} rows={3} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" ></textarea>
          </label>
          <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <button onClick={() => setIsOpen(false)} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{t('common.cancel')}</button>
            <button onClick={saveMedicalInfo} disabled={saving} className="min-h-11 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 inline-flex items-center gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('patient_file.save_summary')}
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function PatientTimeline({ timeline, lang }: { timeline: any[]; lang: string }) {
  const { t } = useTranslation();
  const formatDate = (value: string) => new Date(value).toLocaleString(lang === 'sq' ? 'sq-AL' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const typeConfig: Record<string, { icon: any; label: string; color: string; bg: string }> = {
    appointment: { icon: Calendar, label: t('patient_file.timeline_appointment'), color: 'text-sky-600', bg: 'bg-sky-50 dark:bg-sky-950/40' },
    soap_note: { icon: FileText, label: t('patient_file.timeline_clinical_note'), color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-950/40' },
    prescription: { icon: Pill, label: t('patient_file.timeline_prescription'), color: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-950/40' },
    invoice: { icon: Receipt, label: t('patient_file.timeline_invoice'), color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950/40' },
    document: { icon: File, label: t('patient_file.timeline_document'), color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-950/40' },
  };

  return (
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-500" />
            {t('patient_file.patient_timeline')}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('patient_file.timeline_desc')}</p>
        </div>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('patient_file.events_count', { count: timeline.length })}</span>
      </div>

      {timeline.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Clock className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">{t('patient_file.no_timeline_events')}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('patient_file.timeline_empty_desc')}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {timeline.map((event) => {
            const config = typeConfig[event.type] || typeConfig.document;
            const Icon = config.icon;
            return (
              <div key={event.id} className="px-6 py-4 flex gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors">
                <div className={'mt-1 h-10 w-10 rounded-xl ' + config.bg + ' ' + config.color + ' flex items-center justify-center flex-shrink-0'}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{event.title}</p>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {config.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{event.description}</p>
                  <p className="mt-2 text-xs text-slate-400">{formatDate(event.occurred_at)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function PatientDemographicsView({
  patient,
  patientId,
  lang,
  canEdit,
  canManagePortal,
  canReadAppointments,
  canReadBilling,
  canReadDocuments,
  canUploadDocuments,
  onSaved,
}: {
  patient: any;
  patientId: string;
  lang: string;
  canEdit: boolean;
  canManagePortal: boolean;
  canReadAppointments: boolean;
  canReadBilling: boolean;
  canReadDocuments: boolean;
  canUploadDocuments: boolean;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const appointments = patient.appointments || [];
  const invoices = patient.invoices || [];

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: t('patient_file.patients'), href: '/dashboard/patients' }, { label: patient.full_name }]} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => router.back()} aria-label={t('common.go_back')} className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500">
          <ArrowLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{patient.full_name}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {t('patient_file.id')}: {patient.national_id || patient.passport_number || '-'}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="ml-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
          >
            <Edit3 className="h-4 w-4" /> {t('common.edit')}
          </button>
        )}
      </div>

      {canEdit && (
        <EditPatientModal patient={patient} isOpen={editOpen} onClose={() => setEditOpen(false)} onSaved={onSaved} />
      )}

      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
        {t('patient_file.non_clinical_notice')}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-4">{t('patient_file.patient_details')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3 text-sm">
          <div><span className="text-slate-500 dark:text-slate-400">{t('patients.date_of_birth').replace(' *', '')}:</span> <strong>{patient.date_of_birth ? new Date(patient.date_of_birth).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US') : '-'} ({calculateAge(patient.date_of_birth)})</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patient_file.gender')}:</span> <strong>{t(`patients.gender_${String(patient.gender || '').toLowerCase()}`, { defaultValue: patient.gender || '-' })}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patient_file.phone')}:</span> <strong>{patient.phone || '-'}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patients.email')}:</span> <strong>{patient.email || '-'}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patients.national_id')}:</span> <strong>{patient.national_id || '-'}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patient_file.passport')}:</span> <strong>{patient.passport_number || '-'}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patient_file.insurance')}:</span> <strong>{patient.insurance_provider || t('patients.no_insurance')}</strong></div>
          <div><span className="text-slate-500 dark:text-slate-400">{t('patient_file.policy_number')}:</span> <strong>{patient.insurance_policy_number || '-'}</strong></div>
          <div className="sm:col-span-2 lg:col-span-3"><span className="text-slate-500 dark:text-slate-400">{t('patients.address')}:</span> <strong>{patient.address || '-'}</strong></div>
          <div className="sm:col-span-2 lg:col-span-3">
            <span className="text-slate-500 dark:text-slate-400">{t('patients.emergency_contact')}:</span>{' '}
            <strong>{[patient.emergency_name, patient.emergency_relation, patient.emergency_phone].filter(Boolean).join(' · ') || '-'}</strong>
          </div>
        </div>
      </div>

      {canManagePortal && <PortalAccountSection patient={patient} patientId={patientId} onSaved={onSaved} />}

      {canReadAppointments && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('patient_file.appointments')}</h2>
            <button type="button" onClick={() => router.push('/dashboard/calendar')} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-sky-600 hover:bg-sky-50 hover:text-sky-500">{t('patient_file.open_calendar')}</button>
          </div>
          {appointments.length === 0 ? (
            <p className="px-6 py-6 text-xs text-slate-400">{t('patient_file.no_appointments')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {appointments.map((a: any) => (
                <div key={a.id} className="px-6 py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {new Date(a.scheduled_at).toLocaleString(lang === 'sq' ? 'sq-AL' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                    <p className="text-xs text-slate-400">{a.doctor ? `${a.doctor.first_name || ''} ${a.doctor.last_name || ''}`.trim() : ''}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{t(`status.${a.status}`, { defaultValue: a.status })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {canReadBilling && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('patient_file.invoices')}</h2>
            <button type="button" onClick={() => router.push('/dashboard/billing')} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-sky-600 hover:bg-sky-50 hover:text-sky-500">{t('patient_file.open_billing')}</button>
          </div>
          {invoices.length === 0 ? (
            <p className="px-6 py-6 text-xs text-slate-400">{t('patient_file.no_invoices')}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.map((inv: any) => (
                <div key={inv.id} className="px-6 py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-800 dark:text-slate-200">{inv.invoice_number}</p>
                    <p className="text-xs text-slate-400">{new Date(inv.created_at).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">{Number(inv.grand_total || 0).toLocaleString()} ALL</p>
                    <span className="text-[10px] font-bold uppercase text-slate-500">{t(`status.${inv.status}`, { defaultValue: inv.status })}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {canReadDocuments && <DocumentsSection patientId={patientId} lang={lang} canUpload={canUploadDocuments} />}
    </div>
  );
}

function PortalAccountSection({ patient, patientId, onSaved }: { patient: any; patientId: string; onSaved: () => Promise<void> }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [linked, setLinked] = useState<any[]>(patient.linked_users || []);
  const [email, setEmail] = useState(patient.email || '');
  const [phone, setPhone] = useState(patient.phone || '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { setLinked(patient.linked_users || []); }, [patient.linked_users]);

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let out = '';
    const arr = new Uint32Array(16);
    if (typeof window !== 'undefined' && window.crypto) window.crypto.getRandomValues(arr);
    for (let i = 0; i < 16; i++) out += chars[arr[i] % chars.length];
    setPassword(out + 'aA1!');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await apiClient.post('/users/patient-account', { patient_id: patientId, email, phone: phone || undefined, password });
      toast.success(t('patient_file.portal_created'));
      setPassword('');
      setShowForm(false);
      await onSaved();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.portal_create_failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{t('patient_file.portal_access')}</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">{t('patient_file.portal_access_desc')}</p>
        </div>
        {linked.length === 0 && !showForm && (
          <button
            onClick={() => { setShowForm(true); if (!password) generatePassword(); }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500"
          >
            <Plus className="h-3.5 w-3.5" /> {t('patient_file.create_portal_account')}
          </button>
        )}
      </div>

      {linked.length > 0 ? (
        <div className="px-6 py-4 space-y-2">
          {linked.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-slate-800 dark:text-slate-200">{u.email}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                {u.is_active ? t('patient_file.portal_active') : t('patient_file.portal_disabled')}
              </span>
              <button
                onClick={() => router.push(`/dashboard/users/${u.id}/edit`)}
                className="ml-auto text-xs font-semibold text-sky-600 hover:text-sky-500"
              >
                {t('patient_file.manage_portal_account')}
              </button>
            </div>
          ))}
          <p className="text-[11px] text-slate-500">{t('patient_file.portal_credentials_note')}</p>
        </div>
      ) : showForm ? (
        <form onSubmit={submit} className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">{t('patient_file.portal_email')}</label>
              <input type="email" name="portal-email" autoComplete="off" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500">{t('patient_file.portal_phone')}</label>
              <input type="text" name="portal-phone" value={phone} onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-500">{t('patient_file.portal_password')}</label>
            <div className="flex gap-2">
              <input type="text" name="portal-password" autoComplete="off" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
              <button type="button" onClick={generatePassword}
                className="rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
                {t('patient_file.generate_password')}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">{t('patient_file.portal_password_hint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={submitting}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60">
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {t('patient_file.create_account')}
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <p className="px-6 py-5 text-xs text-slate-400">{t('patient_file.no_portal_account')}</p>
      )}
    </div>
  );
}

function DocumentsSection({ patientId, lang, canUpload = false }: { patientId: string; lang: string; canUpload?: boolean }) {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const canDelete = Boolean(user?.permissions?.includes('documents.delete'));
  const [docs, setDocs] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [documentsError, setDocumentsError] = useState('');

  const loadDocs = async () => {
    setLoadingDocs(true);
    setDocumentsError('');
    try {
      const res = await apiClient.get('/documents', { params: { patient_id: patientId } });
      setDocs(res.data?.data || res.data || []);
    } catch (err: any) {
      setDocumentsError(err.response?.data?.message || t('patient_file.documents_load_failed'));
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => { loadDocs(); }, [patientId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('patient_id', patientId);
      form.append('category', 'OTHER');
      await apiClient.post('/documents', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadDocs();
      toast.success(t('patient_file.document_uploaded'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.document_upload_failed'));
    }
    setUploading(false);
    e.target.value = '';
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/documents/${id}`);
      await loadDocs();
      toast.success(t('patient_file.document_deleted'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('patient_file.document_delete_failed'));
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{t('patient_file.documents')}</h3>
        {canUpload && (
        <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${uploading ? 'bg-slate-100 dark:bg-slate-800 text-slate-400' : 'bg-sky-50 text-sky-600 hover:bg-sky-100'}`}>
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          {t('patient_file.upload')}
          <input type="file" className="hidden" onChange={handleUpload} accept=".jpg,.jpeg,.png,.webp,.pdf" disabled={uploading} />
        </label>
        )}
      </div>
      {loadingDocs ? (
        <div className="flex min-h-32 items-center justify-center gap-2 text-xs text-slate-500" role="status"><Loader2 className="h-4 w-4 animate-spin" />{t('common.loading')}</div>
      ) : documentsError ? (
        <div className="px-6 py-8 text-center" role="alert">
          <p className="text-xs text-red-600 dark:text-red-400">{documentsError}</p>
          <button type="button" onClick={loadDocs} className="mt-3 min-h-11 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300">{t('common.try_again')}</button>
        </div>
      ) : docs.length === 0 ? (
        <p className="px-6 py-8 text-center text-xs text-slate-400">{t('patient_file.no_documents')}</p>
      ) : (
        <div className="divide-y divide-slate-50">
          {docs.map((doc: any) => (
            <div key={doc.id} className="px-6 py-3 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <File className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm text-slate-700 dark:text-slate-300 truncate">{doc.file_name}</p>
                  <p className="text-[10px] text-slate-400">{formatSize(doc.size_bytes)} &middot; {doc.category} &middot; {new Date(doc.created_at).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US')}</p>
                </div>
              </div>
              <div className="flex gap-1 flex-shrink-0">
                <button
                  type="button"
                  aria-label={t('patient_file.download_document', { name: doc.file_name })}
                  onClick={async () => {
                    try {
                      const res = await apiClient.get(`/documents/${doc.id}/download`, { responseType: 'blob' });
                      const url = URL.createObjectURL(res.data);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = doc.file_name;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err: any) {
                      toast.error(err.response?.data?.message || t('patient_file.document_download_failed'));
                    }
                  }}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    aria-label={t('patient_file.delete_document', { name: doc.file_name })}
                    onClick={() => handleDelete(doc.id)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
