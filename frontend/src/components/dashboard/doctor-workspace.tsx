'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import {
  Stethoscope, FileText, Pill, FlaskConical, File,
  Loader2, Calendar, User, Heart, Activity, AlertTriangle,
  Download, ChevronDown, ChevronUp, Clock
} from 'lucide-react';

const calculateAge = (dobString?: string) => {
  if (!dobString) return '-';
  const birthDate = new Date(dobString);
  const diff = Date.now() - birthDate.getTime();
  return Math.abs(new Date(diff).getUTCFullYear() - 1970);
};

const formatDate = (d?: string) => {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('sq-AL', { year: 'numeric', month: 'short', day: 'numeric' });
};

type TabKey = 'visit' | 'history' | 'prescriptions' | 'labs' | 'documents';

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: 'visit', label: 'Vizita', icon: Stethoscope },
  { key: 'history', label: 'Historiku', icon: Clock },
  { key: 'prescriptions', label: 'Recetat', icon: Pill },
  { key: 'labs', label: 'Laboratori', icon: FlaskConical },
  { key: 'documents', label: 'Dokumentet', icon: File },
];

export default function DoctorWorkspace({ patientId, originalPatient, originalTimeline }: {
  patientId: string;
  originalPatient: any;
  originalTimeline: any[];
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('visit');
  const [soapHistory, setSoapHistory] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [labOrders, setLabOrders] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [expandedSoap, setExpandedSoap] = useState<string | null>(null);

  const patient = originalPatient;

  useEffect(() => {
    if (activeTab === 'history') loadHistory();
    if (activeTab === 'prescriptions') loadPrescriptions();
    if (activeTab === 'labs') loadLabs();
    if (activeTab === 'documents') loadDocuments();
  }, [activeTab]);

  const loadHistory = async () => {
    setLoading(p => ({ ...p, history: true }));
    try {
      const res = await apiClient.get(`/emr/soap/patient/${patientId}`);
      setSoapHistory(res.data?.data || res.data || []);
    } catch { /* ignore */ }
    finally { setLoading(p => ({ ...p, history: false })); }
  };

  const loadPrescriptions = async () => {
    setLoading(p => ({ ...p, prescriptions: true }));
    try {
      const res = await apiClient.get(`/prescriptions?patient_id=${patientId}`);
      setPrescriptions(res.data?.data || res.data || []);
    } catch { /* ignore */ }
    finally { setLoading(p => ({ ...p, prescriptions: false })); }
  };

  const loadLabs = async () => {
    setLoading(p => ({ ...p, labs: true }));
    try {
      const res = await apiClient.get(`/labs/orders?patientId=${patientId}`);
      setLabOrders(res.data?.data || res.data || []);
    } catch { /* ignore */ }
    finally { setLoading(p => ({ ...p, labs: false })); }
  };

  const loadDocuments = async () => {
    setLoading(p => ({ ...p, documents: true }));
    try {
      const res = await apiClient.get(`/documents?patient_id=${patientId}`);
      setDocuments(res.data?.data || res.data || []);
    } catch { /* ignore */ }
    finally { setLoading(p => ({ ...p, documents: false })); }
  };

  if (!patient) return null;

  return (
    <div className="space-y-6">
      {/* Patient Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center">
              <User className="w-6 h-6 text-sky-600 dark:text-sky-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{patient.full_name}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {patient.national_id || '-'} · {calculateAge(patient.date_of_birth)} vjet · {patient.gender}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {patient.address && (
              <span className="text-slate-500 dark:text-slate-400">
                📍 {patient.address}
              </span>
            )}
            {patient.phone && (
              <span className="text-slate-500 dark:text-slate-400">
                📞 {patient.phone}
              </span>
            )}
            {(patient.allergies?.length > 0 || patient.medical_info?.allergies?.length > 0) && (
              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                {(patient.allergies || patient.medical_info?.allergies || []).join(', ')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 p-1 shadow-sm overflow-x-auto">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm">
        {activeTab === 'visit' && (
          <div className="p-6 text-center py-12">
            <Stethoscope className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">
              Për të krijuar një vizitë të re, shkruani një shënim SOAP
            </p>
            <a
              href={`/dashboard/patients/${patientId}/soap`}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              <FileText className="w-4 h-4" />
              Hap Editorin SOAP
            </a>
            {originalTimeline?.length > 0 && (
              <div className="mt-8 text-left">
                <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3">Vizitat e fundit</h3>
                <div className="space-y-2">
                  {originalTimeline.slice(0, 5).map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs">
                      <Calendar className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <span className="text-slate-600 dark:text-slate-400">{formatDate(item.date || item.created_at)}</span>
                      <span className="text-slate-900 dark:text-slate-200 font-medium">{item.type || 'SOAP'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-sky-500" />
              Historiku i Vizitave
            </h2>
            {loading.history ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-sky-500" /></div>
            ) : soapHistory.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">Nuk ka shënime SOAP të ruajtura.</p>
            ) : (
              <div className="space-y-3">
                {soapHistory.map((note: any) => (
                  <div key={note.id} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setExpandedSoap(expandedSoap === note.id ? null : note.id)}
                      className="w-full flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 text-sm">
                        <span className="text-slate-500 dark:text-slate-400">{formatDate(note.created_at)}</span>
                        <span className="font-medium text-slate-900 dark:text-white truncate max-w-xs">
                          {note.subjective?.substring(0, 60) || 'Shënim SOAP'}...
                        </span>
                      </div>
                      {expandedSoap === note.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </button>
                    {expandedSoap === note.id && (
                      <div className="px-4 pb-4 space-y-3 border-t border-slate-100 dark:border-slate-800">
                        {note.subjective && (
                          <div><span className="text-xs font-bold text-sky-600 uppercase">Subjektive:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.subjective}</p></div>
                        )}
                        {note.objective && (
                          <div><span className="text-xs font-bold text-teal-600 uppercase">Objektive:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.objective}</p></div>
                        )}
                        {note.assessment && (
                          <div><span className="text-xs font-bold text-violet-600 uppercase">Vlerësim:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.assessment}</p></div>
                        )}
                        {note.plan && (
                          <div><span className="text-xs font-bold text-amber-600 uppercase">Plan:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.plan}</p></div>
                        )}
                        <a
                          href={`/api/v1/emr/soap/${note.id}/pdf`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs text-sky-600 hover:underline"
                        >
                          <Download className="w-3 h-3" /> Shkarko PDF
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'prescriptions' && (
          <div className="p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Pill className="w-5 h-5 text-violet-500" />
              Recetat
            </h2>
            {loading.prescriptions ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-violet-500" /></div>
            ) : prescriptions.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">Nuk ka receta.</p>
            ) : (
              <div className="space-y-3">
                {prescriptions.map((rx: any) => (
                  <div key={rx.id} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(rx.created_at)}</span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        rx.prescription_status === 'FINALIZED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                        rx.prescription_status === 'CANCELLED' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                        'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      }`}>
                        {rx.prescription_status || 'DRAFT'}
                      </span>
                    </div>
                    {rx.items?.map((item: any, idx: number) => (
                      <div key={idx} className="text-sm text-slate-700 dark:text-slate-300 py-1">
                        <span className="font-medium">{item.medication_name}</span> — {item.dosage}, {item.frequency}, {item.duration_days} ditë
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'labs' && (
          <div className="p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-rose-500" />
              Laboratori
            </h2>
            {loading.labs ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-rose-500" /></div>
            ) : labOrders.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">Nuk ka urdhëra laboratori.</p>
            ) : (
              <div className="space-y-3">
                {labOrders.map((order: any) => (
                  <div key={order.id} className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(order.created_at)}</span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        order.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                        order.status === 'CANCELLED' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                        'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                      }`}>
                        {order.status}
                      </span>
                    </div>
                    {order.results?.map((r: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between text-sm py-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-slate-700 dark:text-slate-300">{r.test_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{r.value} {r.unit}</span>
                          {r.vleresim && (
                            <span className={`text-xs px-1.5 py-0.5 rounded ${
                              r.vleresim === 'Normal' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                              'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                            }`}>
                              {r.vleresim}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <File className="w-5 h-5 text-indigo-500" />
              Dokumentet
            </h2>
            {loading.documents ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-indigo-500" /></div>
            ) : documents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">Nuk ka dokumente të ngarkuar.</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc: any) => (
                  <div key={doc.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <div className="flex items-center gap-3">
                      <File className="w-4 h-4 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">{doc.file_name}</p>
                        <p className="text-xs text-slate-500">{doc.category} · {formatDate(doc.created_at)}</p>
                      </div>
                    </div>
                    <a
                      href={`/api/v1/documents/${doc.id}/download`}
                      target="_blank"
                      className="text-xs text-sky-600 hover:underline flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> Shkarko
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
