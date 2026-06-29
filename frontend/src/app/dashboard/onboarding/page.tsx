'use client';
import { useState, useEffect } from 'react';
import { Building2, Users, Calendar, CreditCard, Check, ChevronRight, Loader2 } from 'lucide-react';

const STEPS = [
  { id: 'clinic', title: 'Klinika', icon: Building2 },
  { id: 'doctor', title: 'Mjeku', icon: Users },
  { id: 'schedule', title: 'Orari', icon: Calendar },
  { id: 'billing', title: 'Faturimi', icon: CreditCard },
];

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  // Check if onboarding already completed
  useEffect(() => {
    const progress = localStorage.getItem('kartela_onboarding');
    if (progress) {
      const parsed = JSON.parse(progress);
      setCompleted(parsed.completed || []);
      if (parsed.completed?.length >= 4) {
        setStep(4); // All done
      }
    }
  }, []);

  const markComplete = (stepIdx: number) => {
    const newCompleted = [...new Set([...completed, stepIdx])];
    setCompleted(newCompleted);
    localStorage.setItem('kartela_onboarding', JSON.stringify({ completed: newCompleted }));
    if (stepIdx < 3) setStep(stepIdx + 1);
    else setStep(4);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Progress header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-center mb-2">Mirësevini në Kartela</h1>
          <p className="text-slate-500 text-center mb-6">Konfiguro kliniken tënde në 4 hapa të thjeshtë</p>
          
          <div className="flex items-center justify-between max-w-md mx-auto">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                  completed.includes(i) ? 'bg-green-600 text-white' :
                  i === step ? 'bg-blue-600 text-white' :
                  'bg-slate-200 text-slate-500'
                }`}>
                  {completed.includes(i) ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                {i < 3 && <div className={`w-8 h-0.5 ${completed.includes(i) ? 'bg-green-600' : 'bg-slate-200'}`} />}
              </div>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border p-8">
          {step === 0 && <ClinicStep onComplete={() => markComplete(0)} />}
          {step === 1 && <DoctorStep onComplete={() => markComplete(1)} />}
          {step === 2 && <ScheduleStep onComplete={() => markComplete(2)} />}
          {step === 3 && <BillingStep onComplete={() => markComplete(3)} />}
          {step === 4 && <CompleteStep />}
        </div>

        {/* Skip */}
        {step < 4 && (
          <button onClick={() => {
            localStorage.setItem('kartela_onboarding', JSON.stringify({ completed: [0,1,2,3] }));
            setStep(4);
          }} className="mt-4 text-sm text-slate-400 hover:text-slate-600 block mx-auto">
            Kalo konfigurimin →
          </button>
        )}
      </div>
    </div>
  );
}

function ClinicStep({ onComplete }: { onComplete: () => void }) {
  const [form, setForm] = useState({ name: '', phone: '', address: '', city: '', specialty: 'Përgjithshëm' });
  
  return (
    <div>
      <h2 className="text-lg font-semibold mb-1">Informacioni i Klinikës</h2>
      <p className="text-sm text-slate-500 mb-6">Detajet bazë të klinikës tënd</p>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Emri i Klinikës</label>
          <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="Klinika Shëndeti" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Telefon</label>
            <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="+355 ..." />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Specialitet</label>
            <select value={form.specialty} onChange={e => setForm({...form, specialty: e.target.value})} className="w-full border rounded-lg px-4 py-2.5">
              <option>Përgjithshëm</option>
              <option>Stomatologji</option>
              <option>Dermatologji</option>
              <option>Kardiologji</option>
              <option>Ortopedi</option>
              <option>Pediatri</option>
              <option>Okulistikë</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Adresa</label>
          <input value={form.address} onChange={e => setForm({...form, address: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="Rruga, Nr." />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Qyteti</label>
          <input value={form.city} onChange={e => setForm({...form, city: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="Tiranë" />
        </div>
      </div>
      <button onClick={onComplete} disabled={!form.name} className="mt-6 w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
        Vazhdo <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function DoctorStep({ onComplete }: { onComplete: () => void }) {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  
  return (
    <div>
      <h2 className="text-lg font-semibold mb-1">Mjeku kryesor</h2>
      <p className="text-sm text-slate-500 mb-6">Shto mjekun e parë të klinikës</p>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Emri</label>
            <input value={form.firstName} onChange={e => setForm({...form, firstName: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Mbiemri</label>
            <input value={form.lastName} onChange={e => setForm({...form, lastName: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Telefon</label>
          <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="+355 ..." />
        </div>
      </div>
      <button onClick={onComplete} disabled={!form.firstName || !form.email} className="mt-6 w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
        Vazhdo <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function ScheduleStep({ onComplete }: { onComplete: () => void }) {
  const DAYS = ['E Hënë', 'E Martë', 'E Mërkurë', 'E Enjte', 'E Premte', 'E Shtunë', 'E Dielë'];
  const [days, setDays] = useState<boolean[]>([true, true, true, true, true, false, false]);
  const [hours, setHours] = useState({ start: '08:00', end: '17:00' });

  return (
    <div>
      <h2 className="text-lg font-semibold mb-1">Orari i Punës</h2>
      <p className="text-sm text-slate-500 mb-6">Kur është e hapur klinika?</p>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-2">Ditët e Punës</label>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d, i) => (
              <button key={i} onClick={() => { const n = [...days]; n[i] = !n[i]; setDays(n); }}
                className={`px-3 py-1.5 rounded-lg text-sm ${days[i] ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {d.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Fillon</label>
            <input type="time" value={hours.start} onChange={e => setHours({...hours, start: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Mbaron</label>
            <input type="time" value={hours.end} onChange={e => setHours({...hours, end: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
          </div>
        </div>
      </div>
      <button onClick={onComplete} className="mt-6 w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2">
        Vazhdo <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

function BillingStep({ onComplete }: { onComplete: () => void }) {
  const [form, setForm] = useState({ pricePerVisit: '', currency: 'ALL', invoicePrefix: 'FAT' });

  return (
    <div>
      <h2 className="text-lg font-semibold mb-1">Faturimi</h2>
      <p className="text-sm text-slate-500 mb-6">Çmimet bazë dhe formati i faturave</p>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Çmimi per Vizitë (Lek)</label>
            <input type="number" value={form.pricePerVisit} onChange={e => setForm({...form, pricePerVisit: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" placeholder="5000" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Prefiksi Fatures</label>
            <input value={form.invoicePrefix} onChange={e => setForm({...form, invoicePrefix: e.target.value})} className="w-full border rounded-lg px-4 py-2.5" />
          </div>
        </div>
        <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
          <p className="text-sm text-amber-800">
            💡 FiskalizimiNSLF kërkon certifikatë PKI nga Akshi. Mund ta konfigurosh më vonë në Cilësimet.
          </p>
        </div>
      </div>
      <button onClick={onComplete} className="mt-6 w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2">
        Përfundo <Check className="w-4 h-4" />
      </button>
    </div>
  );
}

function CompleteStep() {
  return (
    <div className="text-center py-6">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <Check className="w-8 h-8 text-green-600" />
      </div>
      <h2 className="text-xl font-bold mb-2">Gati!</h2>
      <p className="text-slate-500 mb-6">Klinika juaj është konfiguruar. Mund ta ndryshoni cilëndo kohë nga Cilësimet.</p>
      <a href="/dashboard" className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700">
        Shko te Paneli <ChevronRight className="w-4 h-4" />
      </a>
    </div>
  );
}
