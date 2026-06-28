'use client';

import { useState, useEffect } from 'react';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { Calendar, FileText, FlaskConical, CreditCard, Pill, Loader2, AlertCircle, Clock, User as UserIcon } from 'lucide-react';

interface PatientProfile {
  id: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  phone?: string;
  email?: string;
  national_id?: string;
  insurance_provider?: string;
  medical_info?: {
    allergies: string[];
    chronic_diseases: string[];
    medications: string[];
    surgeries: string[];
    family_history?: string;
  };
}

interface AppointmentSummary {
  id: string;
  scheduled_at: string;
  status: string;
  doctor_name: string;
  reason?: string;
}

export default function PatientPortalPage() {
  const { user } = useSessionStore();
  const patientId = (user as any)?.patient_id;
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [labResults, setLabResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'appointments' | 'prescriptions' | 'labs' | 'profile'>('overview');

  useEffect(() => {
    loadPatientData();
  }, []);

  const loadPatientData = async () => {
    setLoading(true);
    setError('');
    try {
      // Load patient profile (linked to user account)
      if ((user as any)?.patient_id) {
        const profileRes = await apiClient.get(`/patients/${patientId}`);
        setProfile(profileRes.data?.data || profileRes.data);
      }

      // Load upcoming appointments
      const appointmentsRes = await apiClient.get('/appointments', {
        params: { from: new Date().toISOString().split('T')[0] },
      });
      setAppointments(appointmentsRes.data?.data || appointmentsRes.data || []);

      // Load prescriptions
      const prescriptionsRes = await apiClient.get('/prescriptions');
      setPrescriptions(prescriptionsRes.data?.data || prescriptionsRes.data || []);

      // Load lab results
      const labRes = await apiClient.get('/lab/orders');
      setLabResults(labRes.data?.data || labRes.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load patient data');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('sq-AL', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusColors: Record<string, string> = {
    BOOKED: 'bg-blue-100 text-blue-800',
    CHECKED_IN: 'bg-yellow-100 text-yellow-800',
    COMPLETED: 'bg-green-100 text-green-800',
    CANCELLED: 'bg-red-100 text-red-800',
    NO_SHOW: 'bg-slate-100 text-slate-600',
  };

  const statusLabels: Record<string, string> = {
    BOOKED: 'Rezervuar',
    CHECKED_IN: 'E regjistruar',
    COMPLETED: 'Përfunduar',
    CANCELLED: 'Anuluar',
    NO_SHOW: 'Nuk u paraqit',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <p className="text-red-700 dark:text-red-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Përshëndetje, {profile?.full_name?.split(' ')[0] || 'Pacient'}!
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Portali juaj shëndetësor — shikoni të dhënat tuaja mjekësore
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-100 dark:bg-slate-800 rounded-lg p-1 overflow-x-auto">
        {[
          { key: 'overview', label: 'Përmbledhje', icon: UserIcon },
          { key: 'appointments', label: 'Takimet', icon: Calendar },
          { key: 'prescriptions', label: 'Recetat', icon: Pill },
          { key: 'labs', label: 'Laboratori', icon: FlaskConical },
          { key: 'profile', label: 'Profili', icon: FileText },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition whitespace-nowrap ${
              activeTab === key
                ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{appointments.length}</p>
                  <p className="text-xs text-slate-500">Takimet e ardhshme</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                  <Pill className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{prescriptions.length}</p>
                  <p className="text-xs text-slate-500">Recetat aktive</p>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                  <FlaskConical className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white">{labResults.length}</p>
                  <p className="text-xs text-slate-500">Rezultatet e lab.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Appointment */}
          {appointments.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Takimi i ardhshëm</h3>
              <div className="flex items-center gap-4 p-4 bg-blue-50 dark:bg-blue-900/10 rounded-lg">
                <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{appointments[0].doctor_name}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{formatDate(appointments[0].scheduled_at)}</p>
                  {appointments[0].reason && (
                    <p className="text-xs text-slate-500 mt-1">{appointments[0].reason}</p>
                  )}
                </div>
                <span className={`ml-auto px-3 py-1 rounded-full text-xs font-medium ${statusColors[appointments[0].status] || ''}`}>
                  {statusLabels[appointments[0].status] || appointments[0].status}
                </span>
              </div>
            </div>
          )}

          {/* Medical Alerts */}
          {profile?.medical_info && profile.medical_info.allergies.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-red-200 dark:border-red-800 p-5">
              <h3 className="font-semibold text-red-700 dark:text-red-400 mb-2">⚠️ Alergji</h3>
              <div className="flex flex-wrap gap-2">
                {profile.medical_info.allergies.map((allergy, i) => (
                  <span key={i} className="px-3 py-1 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-full text-sm">
                    {allergy}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Appointments Tab */}
      {activeTab === 'appointments' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {appointments.length === 0 ? (
              <div className="p-8 text-center text-slate-500">Nuk ka takime të rezervuara.</div>
            ) : (
              appointments.map((apt) => (
                <div key={apt.id} className="p-4 flex items-center gap-4 hover:bg-slate-50 dark:hover:bg-slate-700/30">
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white text-sm">{apt.doctor_name}</p>
                    <p className="text-xs text-slate-500">{formatDate(apt.scheduled_at)}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[apt.status] || ''}`}>
                    {statusLabels[apt.status] || apt.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Prescriptions Tab */}
      {activeTab === 'prescriptions' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {prescriptions.length === 0 ? (
              <div className="p-8 text-center text-slate-500">Nuk ka receta aktive.</div>
            ) : (
              prescriptions.map((rx) => (
                <div key={rx.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/30">
                  <div className="flex items-center gap-3 mb-2">
                    <Pill className="w-5 h-5 text-green-600" />
                    <span className="font-medium text-slate-900 dark:text-white text-sm">{rx.doctor_name || 'Mjeku'}</span>
                    <span className="text-xs text-slate-500">{formatDate(rx.created_at)}</span>
                  </div>
                  {rx.items && rx.items.map((item: any, i: number) => (
                    <p key={i} className="text-sm text-slate-600 dark:text-slate-400 ml-8">
                      {item.medication_name} — {item.dosage}, {item.frequency} ({item.duration_days} ditë)
                    </p>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Lab Results Tab */}
      {activeTab === 'labs' && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {labResults.length === 0 ? (
              <div className="p-8 text-center text-slate-500">Nuk ka rezultate laboratori.</div>
            ) : (
              labResults.map((lab) => (
                <div key={lab.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/30">
                  <div className="flex items-center gap-3">
                    <FlaskConical className="w-5 h-5 text-purple-600" />
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white text-sm">{lab.test_name || 'Analiza'}</p>
                      <p className="text-xs text-slate-500">{formatDate(lab.created_at)}</p>
                    </div>
                    {lab.is_abnormal && (
                      <span className="ml-auto px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs">Anormale</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {activeTab === 'profile' && profile && (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-500">Emri i plotë</label>
              <p className="font-medium text-slate-900 dark:text-white">{profile.full_name}</p>
            </div>
            <div>
              <label className="text-xs text-slate-500">Data e lindjes</label>
              <p className="font-medium text-slate-900 dark:text-white">{new Date(profile.date_of_birth).toLocaleDateString('sq-AL')}</p>
            </div>
            <div>
              <label className="text-xs text-slate-500">Gjinia</label>
              <p className="font-medium text-slate-900 dark:text-white">{profile.gender === 'MALE' ? 'Mashkull' : profile.gender === 'FEMALE' ? 'Femër' : profile.gender}</p>
            </div>
            <div>
              <label className="text-xs text-slate-500">Telefoni</label>
              <p className="font-medium text-slate-900 dark:text-white">{profile.phone || '—'}</p>
            </div>
            <div>
              <label className="text-xs text-slate-500">Email</label>
              <p className="font-medium text-slate-900 dark:text-white">{profile.email || '—'}</p>
            </div>
            <div>
              <label className="text-xs text-slate-500">Sigurtari sociale</label>
              <p className="font-medium text-slate-900 dark:text-white">{profile.insurance_provider || 'Private'}</p>
            </div>
          </div>

          {profile.medical_info && (
            <>
              <hr className="border-slate-200 dark:border-slate-700" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500">Alergjitë</label>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {profile.medical_info.allergies.length > 0 ? profile.medical_info.allergies.join(', ') : 'Asnjë'}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Sëmundje kronike</label>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {profile.medical_info.chronic_diseases.length > 0 ? profile.medical_info.chronic_diseases.join(', ') : 'Asnjë'}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-500">Mësimi i vazhdueshëm</label>
                  <p className="font-medium text-slate-900 dark:text-white">
                    {profile.medical_info.medications.length > 0 ? profile.medical_info.medications.join(', ') : 'Asnjë'}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
