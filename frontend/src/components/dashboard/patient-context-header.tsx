'use client';

import { useParams, usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import apiClient from '@/lib/api-client';
import { 
 User, 
 ChevronRight, 
 FileText, 
 Pill, 
 FlaskConical, 
 Calendar,
 Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSessionStore } from '@/store/use-session-store';

export function PatientContextHeader() {
 const params = useParams();
 const pathname = usePathname();
 const router = useRouter();
 const { t, i18n } = useTranslation();
 const { user } = useSessionStore();
 const canWriteSoap = Boolean(user?.permissions?.includes('clinical.write'));
 const canPrescribe = Boolean(user?.permissions?.includes('prescriptions.write'));
 const canSchedule = Boolean(user?.permissions?.includes('appointments.write'));
 const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
 
 const [patient, setPatient] = useState<any>(null);
 const [loading, setLoading] = useState(false);

 const patientId = params?.id as string;
 const isPatientPage = pathname?.includes('/dashboard/patients/') && patientId;

 useEffect(() => {
 if (isPatientPage && patientId) {
 async function fetchPatient() {
 try {
 setLoading(true);
 const res = await apiClient.get(`/patients/${patientId}`);
 setPatient(res.data);
  } catch (err) {
  } finally {
 setLoading(false);
 }
 }
 fetchPatient();
 } else {
 setPatient(null);
 }
 }, [patientId, isPatientPage]);

 if (!isPatientPage || !patientId) return null;

 return (
 <div className="flex items-center gap-4 animate-kartela-fade-in">
 <div className="h-4 w-px bg-slate-200 hidden md:block" />
 
 <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-100 ">
 {loading ? (
 <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
 ) : (
 <div className="flex items-center gap-2">
 <div className="w-6 h-6 rounded-full bg-sky-50 flex items-center justify-center ">
 <User className="w-3 h-3 text-sky-600 " />
 </div>
 <div className="flex flex-col">
 <span className="text-xs font-bold text-slate-900 leading-tight">
 {patient?.full_name || '...'}
 </span>
 <span className="text-[10px] text-slate-500 font-mono leading-tight">
 ID: {patient?.national_id || patientId.slice(0, 8)}
 </span>
 </div>
 </div>
 )}
 </div>

 <div className="hidden lg:flex items-center gap-1">
 {canWriteSoap && (
 <button 
 onClick={() => router.push(`/dashboard/patients/${patientId}/soap`)}
 className="p-2 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors" title='New SOAP Note'
 >
 <FileText className="w-4 h-4" />
 </button>
 )}
 {canPrescribe && (
 <button 
 onClick={() => router.push(`/dashboard/prescriptions/new?patientId=${patientId}`)}
 className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title='New Prescription'
 >
 <Pill className="w-4 h-4" />
 </button>
 )}
 {canSchedule && (
 <button 
 onClick={() => router.push(`/dashboard/calendar?patientId=${patientId}`)}
 className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors" title='Schedule Appointment'
 >
 <Calendar className="w-4 h-4" />
 </button>
 )}
 </div>
 </div>
 );
}
