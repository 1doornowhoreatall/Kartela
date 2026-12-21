'use client';

import { useState, useEffect } from 'react';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import OdontogramChart from '@/components/dashboard/odontogram-chart';
import {
  Calendar,
  FileText,
  FlaskConical,
  CreditCard,
  Pill,
  Loader2,
  AlertCircle,
  Clock,
  User as UserIcon,
  CalendarPlus,
  Phone,
  CheckCircle,
  DollarSign,
  Stethoscope,
} from 'lucide-react';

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

interface VisitRecord {
  id: string;
  date: string;
  doctor_name: string;
  type: string;
}

interface InvoiceSummary {
  id: string;
  status: string;
  grand_total: string | number;
}

export default function PatientPortalPage() {
  const { user } = useSessionStore();
  const patientId = (user as any)?.patient_id;
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [appointments, setAppointments] = useState<AppointmentSummary[]>([]);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadPatientData();
  }, []);

  const loadPatientData = async () => {
    setLoading(true);
    setError('');
    try {
      if (patientId) {
        const profileRes = await apiClient.get(`/patients/${patientId}`);
        setProfile(profileRes.data?.data || profileRes.data);
      }

      const appointmentsRes = await apiClient.get('/appointments', {
        params: { from: new Date().toISOString().split('T')[0], limit: 3 },
      });
      const appointmentsData = appointmentsRes.data?.data || appointmentsRes.data || [];
      setAppointments(Array.isArray(appointmentsData) ? appointmentsData : (appointmentsData.data || []));

      if (patientId) {
        const visitsRes = await apiClient.get(`/patients/${patientId}/visits`);
        setVisits(visitsRes.data?.data || visitsRes.data || []);
      }

      const invoicesRes = await apiClient.get('/billing/invoices', {
        params: { status: 'ISSUED', limit: 20 },
      });
      const invoicesData = invoicesRes.data?.data || invoicesRes.data || [];
      setInvoices(Array.isArray(invoicesData) ? invoicesData : (invoicesRes.data?.data || []));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Dështoi të dhënat e pacientit');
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

  const formatShortDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('sq-AL', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return num.toLocaleString('sq-AL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  const pendingInvoiceCount = invoices.filter(
    (inv) => inv.status === 'ISSUED' || inv.status === 'OVERDUE'
  ).length;
  const pendingInvoiceTotal = invoices
    .filter((inv) => inv.status === 'ISSUED' || inv.status === 'OVERDUE')
    .reduce((sum, inv) => sum + (typeof inv.grand_total === 'string' ? parseFloat(inv.grand_total) : (inv.grand_total || 0)), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-3 text-slate-500">Po ngarkohen të dhënat...</span>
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
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Përshëndetje, {profile?.full_name?.split(' ')[0] || 'Pacient'}!
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Portali juaj shëndetësor — shikoni të dhënat tuaja mjekësore
        </p>
      </div>

      {/* Dashboard Widgets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
        {/* 1. Upcoming Appointments Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Takimet e Ardhshme</h2>
            </div>
            {appointments.length > 0 && (
              <span className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
                {appointments.length} aktive
              </span>
            )}
          </div>

          {appointments.length === 0 ? (
            <div className="text-center py-6">
              <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Nuk ka takime të rezervuara</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Rezervoni një takim me anë të butonit më poshtë</p>
            </div>
          ) : (
            <div className="space-y-3">
              {appointments.slice(0, 3).map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition"
                >
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {apt.doctor_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(apt.scheduled_at)}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${statusColors[apt.status] || ''}`}>
                    {statusLabels[apt.status] || apt.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Recent Visits Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Vizitat e Fundit</h2>
            </div>
            {visits.length > 0 && (
              <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-2 py-1 rounded-full">
                {visits.length} vizita
              </span>
            )}
          </div>

          {visits.length === 0 ? (
            <div className="text-center py-6">
              <Stethoscope className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Nuk ka vizita të regjistruara</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Vizitat e përfunduara do të shfaqen këtu
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visits.slice(0, 5).map((visit) => (
                <div
                  key={visit.id}
                  className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/30 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition"
                >
                  <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center flex-shrink-0">
                    <Stethoscope className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {visit.doctor_name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{visit.type}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {formatShortDate(visit.date)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Pending Invoices Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-amber-600" />
              <h2 className="font-semibold text-slate-900 dark:text-white">Faturat e Papaguara</h2>
            </div>
            {pendingInvoiceCount > 0 && (
              <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-1 rounded-full">
                {pendingInvoiceCount} aktivë
              </span>
            )}
          </div>

          {pendingInvoiceCount === 0 ? (
            <div className="text-center py-6">
              <CreditCard className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Nuk ka fatura të papaguara</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Të gjitha faturat janë paguar</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 p-4 bg-amber-50 dark:bg-amber-900/10 rounded-lg mb-4 border border-amber-200 dark:border-amber-800/30">
                <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                  <CreditCard className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                    {formatCurrency(pendingInvoiceTotal)} ALL
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pendingInvoiceCount} fatura të papaguara
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {invoices
                  .filter((inv) => inv.status === 'ISSUED' || inv.status === 'OVERDUE')
                  .slice(0, 3)
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between p-2 text-sm"
                    >
                      <span className="text-slate-600 dark:text-slate-400">
                        Fatura #{inv.id.slice(0, 8)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">{inv.status}</span>
                      <span className="font-medium text-slate-900 dark:text-white">
                        {formatCurrency(inv.grand_total)} ALL
                      </span>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>

        {/* 4. Quick Actions Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <CalendarPlus className="w-5 h-5 text-purple-600" />
            <h2 className="font-semibold text-slate-900 dark:text-white">Veprime të Shpejta</h2>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={() => (window.location.href = '/dashboard/calendar')}
              className="flex items-center gap-3 p-4 bg-purple-50 dark:bg-purple-900/10 border border-purple-200 dark:border-purple-800/30 rounded-lg hover:bg-purple-100 dark:hover:bg-purple-900/20 transition text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <CalendarPlus className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="font-medium text-sm text-slate-900 dark:text-white">Rezervo Takim</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Caktoni një vizitë të re me mjekun
                </p>
              </div>
            </button>

            <button
              onClick={() => (window.location.href = '/dashboard/lab-results')}
              className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/30 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/20 transition text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <FlaskConical className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="font-medium text-sm text-slate-900 dark:text-white">
                  Shiko Rezultatet e Lab.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rezultatet e analizave të laboratorit
                </p>
              </div>
            </button>

            <button
              onClick={() => (window.location.href = '/dashboard/contact')}
              className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800/30 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/20 transition text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Phone className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="font-medium text-sm text-slate-900 dark:text-white">Kontakto Klinikën</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Telefon ose email për pyetje
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* My dental chart — read-only for the patient */}
      {patientId && user?.role === 'PATIENT' && (
        <div className="mt-6 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <OdontogramChart patientId={patientId} canEdit={false} headingKey="odontogram.my_chart" />
        </div>
      )}

      {/* Medical Alerts Section */}
      {profile?.medical_info && profile.medical_info.allergies && profile.medical_info.allergies.length > 0 && (
        <div className="mt-6 bg-white dark:bg-slate-800 rounded-xl border border-red-200 dark:border-red-800 p-5 shadow-sm">
          <h3 className="font-semibold text-red-700 dark:text-red-400 mb-2">⚠️ Alergji</h3>
          <div className="flex flex-wrap gap-2">
            {profile.medical_info.allergies.map((allergy, i) => (
              <span
                key={i}
                className="px-3 py-1 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-full text-sm"
              >
                {allergy}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
