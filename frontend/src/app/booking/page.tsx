'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.kartela.al/api/v1';

interface Doctor {
  id: string;
  full_name: string;
  role: string;
  availability: {
    start_time: string;
    end_time: string;
  };
}

interface TimeSlot {
  time: string;
  available: boolean;
}

interface BookingResult {
  success: boolean;
  appointment_id: string;
  scheduled_at: string;
  doctor_name: string;
  patient_name: string;
  message: string;
  // SEC-09 (Phase 0): stateless HMAC token required to cancel this booking.
  // Not stored server-side — the patient MUST keep it.
  cancellation_token?: string;
  cancellation_note?: string;
}

export default function BookingPage() {
  const [step, setStep] = useState<'doctor' | 'date' | 'time' | 'info' | 'success'>('doctor');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tenantId, setTenantId] = useState<string>('');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  // SEC-09: cancellation-token state (token is not recoverable server-side).
  const [cancelReason, setCancelReason] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelDone, setCancelDone] = useState(false);
  const [copied, setCopied] = useState(false);

  // Patient info
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');

  // Get tenant ID from URL param on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tid = params.get('tenant') || '';
    setTenantId(tid);
    if (tid) {
      loadDoctors(tid);
    }
  }, []);

  const loadDoctors = async (tid: string, date?: string) => {
    setLoading(true);
    setError(null);
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      const res = await axios.get(`${API_URL}/booking/doctors`, {
        params: { tenant_id: tid, date: targetDate },
      });
      setDoctors(res.data?.data || res.data || []);
    } catch (err: any) {
      setError('Nuk mund të ngarkohet lista e mjekëve. Ju lutemi provoni përsëri.');
    } finally {
      setLoading(false);
    }
  };

  const loadSlots = async (doctorId: string, date: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_URL}/booking/slots`, {
        params: { tenant_id: tenantId, doctor_id: doctorId, date },
      });
      setSlots(res.data?.data || res.data || []);
    } catch (err: any) {
      setError('Nuk mund të ngarkohen orët e lira.');
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorSelect = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setStep('date');
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    if (selectedDoctor) {
      loadSlots(selectedDoctor.id, date);
      setStep('time');
    }
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
    setStep('info');
  };

  const handleSubmit = async () => {
    if (!selectedDoctor || !selectedDate || !selectedTime || !fullName || !reason) {
      setError('Ju lutemi plotësoni të gjitha fushat e detyrueshme.');
      return;
    }

    setLoading(true);
    setError(null);

    const scheduledAt = `${selectedDate}T${selectedTime}:00`;

    try {
      const res = await axios.post(`${API_URL}/booking`, {
        doctor_id: selectedDoctor.id,
        scheduled_at: scheduledAt,
        duration_minutes: 30,
        reason,
        patient_full_name: fullName,
        patient_phone: phone,
        patient_email: email,
      }, {
        params: { tenant_id: tenantId },
      });

      const result = res.data?.data || res.data;
      setBookingResult(result);
      // Keep the cancellation token client-side so the patient can return to cancel.
      if (result?.cancellation_token && result?.appointment_id) {
        try {
          localStorage.setItem(`kartela_cancel_${result.appointment_id}`, result.cancellation_token);
        } catch { /* storage unavailable (private mode) — token still shown on screen */ }
      }
      setStep('success');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Rezervimi dështoi. Ju lutemi provoni përsëri.');
    } finally {
      setLoading(false);
    }
  };

  const copyToken = async () => {
    if (!bookingResult?.cancellation_token) return;
    try {
      await navigator.clipboard.writeText(bookingResult.cancellation_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  // SEC-09: cancel a booking using the stateless HMAC token issued at booking time.
  const handleCancel = async () => {
    if (!bookingResult?.appointment_id || !bookingResult?.cancellation_token) return;
    setCancelLoading(true);
    setCancelError(null);
    try {
      await axios.post(
        `${API_URL}/booking/${bookingResult.appointment_id}/cancel`,
        { cancel_token: bookingResult.cancellation_token, reason: cancelReason || undefined },
        { params: { tenant_id: tenantId } },
      );
      setCancelDone(true);
      try { localStorage.removeItem(`kartela_cancel_${bookingResult.appointment_id}`); } catch { /* ignore */ }
    } catch (err: any) {
      const status = err.response?.status;
      setCancelError(
        status === 401
          ? 'Tokeni i anulimit nuk është i vlefshëm. Ju lutemi kontaktoni klinikën.'
          : (err.response?.data?.message || 'Anulimi dështoi. Ju lutemi provoni përsëri.'),
      );
    } finally {
      setCancelLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('sq-AL', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Generate next 7 days
  const getAvailableDates = () => {
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      // Skip Sunday (0)
      if (date.getDay() !== 0) {
        dates.push(date.toISOString().split('T')[0]);
      }
    }
    return dates;
  };

  if (!tenantId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center max-w-md px-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">Rezervim Online</h1>
          <p className="text-slate-600 dark:text-slate-400">Link i pasaktë. Ju lutemi përdornin linkun e dhënga nga klinika juaj.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">Rezervim Online</h1>
          <p className="text-slate-600 dark:text-slate-400">Rezervoni takimin tuaj me mjekun</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {['Mjeku', 'Data', 'Ora', 'Të dhënat'].map((label, i) => {
            const stepNames = ['doctor', 'date', 'time', 'info'];
            const isActive = stepNames.indexOf(step) >= i;
            return (
              <div key={label} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${isActive ? 'bg-blue-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'}`}>
                  {i + 1}
                </div>
                <span className={`text-sm ${isActive ? 'text-slate-900 dark:text-white font-medium' : 'text-slate-400'}`}>{label}</span>
                {i < 3 && <div className={`w-8 h-0.5 ${isActive ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`} />}
              </div>
            );
          })}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Step 1: Select Doctor */}
        {step === 'doctor' && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Zgjidhni Mjekun</h2>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full" />
              </div>
            ) : doctors.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400 text-center py-8">Ka mjekë të lirë për së shpejti.</p>
            ) : (
              <div className="space-y-3">
                {doctors.map((doctor) => (
                  <button
                    key={doctor.id}
                    onClick={() => handleDoctorSelect(doctor)}
                    className="w-full flex items-center gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-600 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/10 transition text-left"
                  >
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <span className="text-blue-600 dark:text-blue-400 font-bold text-lg">
                        {doctor.full_name.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{doctor.full_name}</p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {doctor.role === 'DOCTOR' ? 'Mjek' : 'Infermiere'} • {doctor.availability.start_time} - {doctor.availability.end_time}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Select Date */}
        {step === 'date' && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Zgjidhni Datën</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Mjeku: {selectedDoctor?.full_name}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {getAvailableDates().map((date) => (
                <button
                  key={date}
                  onClick={() => handleDateSelect(date)}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-600 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/10 transition text-center"
                >
                  <p className="font-medium text-slate-900 dark:text-white text-sm">{formatDate(date)}</p>
                </button>
              ))}
            </div>
            <button onClick={() => setStep('doctor')} className="mt-4 text-sm text-blue-600 hover:underline">← Kthehu</button>
          </div>
        )}

        {/* Step 3: Select Time */}
        {step === 'time' && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">Zgjidhni Orën</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{formatDate(selectedDate)}</p>
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full" />
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {slots.map((slot) => (
                  <button
                    key={slot.time}
                    disabled={!slot.available}
                    onClick={() => handleTimeSelect(slot.time)}
                    className={`p-2 rounded-lg text-sm font-medium transition ${
                      slot.available
                        ? 'border border-slate-200 dark:border-slate-600 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/10 text-slate-900 dark:text-white'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed line-through'
                    }`}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => setStep('date')} className="mt-4 text-sm text-blue-600 hover:underline">← Kthehu</button>
          </div>
        )}

        {/* Step 4: Patient Info */}
        {step === 'info' && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Të dhënat Tuaja</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Emri i plotë *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Emri Mbiemri"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Telefoni</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="+355 69 XXX XXXX"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Arsyeja e vizitës *</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Përshkruani shkakun e vizitës..."
                />
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setStep('time')} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900">← Kthehu</button>
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="flex-1 px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
              >
                {loading ? 'Duke rezervuar...' : 'Rezervo Takimin'}
              </button>
            </div>
          </div>
        )}

        {/* Success */}
        {step === 'success' && bookingResult && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Rezervimi u krye me sukses!</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6">{bookingResult.message}</p>
            <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-4 text-left space-y-2 mb-6">
              <p className="text-sm"><span className="font-medium text-slate-700 dark:text-slate-300">Mjeku:</span> <span className="text-slate-900 dark:text-white">{bookingResult.doctor_name}</span></p>
              <p className="text-sm"><span className="font-medium text-slate-700 dark:text-slate-300">Data:</span> <span className="text-slate-900 dark:text-white">{formatDate(bookingResult.scheduled_at)}</span></p>
              <p className="text-sm"><span className="font-medium text-slate-700 dark:text-slate-300">Ora:</span> <span className="text-slate-900 dark:text-white">{new Date(bookingResult.scheduled_at).toLocaleTimeString('sq-AL', { hour: '2-digit', minute: '2-digit' })}</span></p>
              <p className="text-sm"><span className="font-medium text-slate-700 dark:text-slate-300">Pacienti:</span> <span className="text-slate-900 dark:text-white">{bookingResult.patient_name}</span></p>
            </div>

            {/* SEC-09: cancellation token — required to cancel, NOT recoverable server-side */}
            {bookingResult.cancellation_token && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 text-left mb-6">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">🔑 Tokeni i anulimit — ruajeni diku!</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">Pa këtë token nuk mund të anulloni takimin. Ai nuk ruhet në server — humbja do të thotë të kontaktoni klinikën.</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[11px] break-all bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 rounded px-2 py-1.5 text-slate-700 dark:text-slate-300">{bookingResult.cancellation_token}</code>
                  <button onClick={copyToken} className="shrink-0 px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-700 transition">
                    {copied ? 'U kopjua ✓' : 'Kopjo'}
                  </button>
                </div>
              </div>
            )}

            {/* SEC-09: cancel booking with token */}
            {bookingResult.cancellation_token && !cancelDone && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 text-left mb-6">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Anulo takimin (opsional)</p>
                <textarea
                  value={cancelReason}
                  onChange={(e2) => setCancelReason(e2.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 mb-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-sm text-slate-900 dark:text-white"
                  placeholder="Arsyeja e anulimit (opsionale)..."
                />
                {cancelError && <p className="text-xs text-red-600 dark:text-red-400 mb-2">{cancelError}</p>}
                <button
                  onClick={handleCancel}
                  disabled={cancelLoading}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition disabled:opacity-50"
                >
                  {cancelLoading ? 'Duke anuluar...' : 'Anulo takimin'}
                </button>
              </div>
            )}
            {cancelDone && (
              <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-700 rounded-lg p-4 mb-6">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">✓ Takimi u anulua.</p>
              </div>
            )}

            <button
              onClick={() => { setStep('doctor'); setBookingResult(null); setFullName(''); setPhone(''); setEmail(''); setReason(''); }}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Rezervim tjetër
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
