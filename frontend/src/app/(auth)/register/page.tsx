'use client';

import { useState, FormEvent, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Building2,
  ShieldCheck,
  Users,
  ClipboardCheck,
  Check,
  Loader2,
  ChevronLeft,
  Eye,
  EyeOff,
  AlertCircle,
  X,
  Stethoscope,
  Clock,
  Mail,
} from 'lucide-react';
import apiClient from '@/lib/api-client';
import { Logo } from '@/components/brand/logo';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { useSessionStore } from '@/store/use-session-store';
import '@/lib/i18n';

interface Plan {
  id: string;
  name: string;
  display_name_sq: string;
  display_name_en: string;
  price_monthly: number;
  price_yearly: number;
  max_users: number;
  max_patients: number;
  max_storage_mb: number;
  features: Record<string, boolean>;
}

function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (password.length < 12) errors.push('Password must be at least 12 characters');
  if (!/[a-z]/.test(password)) errors.push('Include at least one lowercase letter');
  if (!/[A-Z]/.test(password)) errors.push('Include at least one uppercase letter');
  if (!/\d/.test(password)) errors.push('Include at least one number');
  if (!/[^A-Za-z0-9]/.test(password)) errors.push('Include at least one special character');
  return { valid: errors.length === 0, errors };
}

const PASSWORD_CHECKS = [
  { key: 'length', label: 'At least 12 characters', test: (p: string) => p.length >= 12 },
  { key: 'lowercase', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { key: 'uppercase', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { key: 'number', label: 'One number', test: (p: string) => /\d/.test(p) },
  { key: 'special', label: 'One special character', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

function formatFeatureKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatStorageMB(mb: number): string {
  if (mb >= 1024 * 1024) return `${(mb / (1024 * 1024)).toFixed(1)} TB`;
  if (mb >= 1024) return `${(mb / 1024).toFixed(0)} GB`;
  return `${mb} MB`;
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

export default function RegisterPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const setUser = useSessionStore((state) => state.setUser);
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const [step, setStep] = useState<'plan' | 'account' | 'verify'>('plan');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [interval, setInterval] = useState<'monthly' | 'yearly'>('monthly');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleCredential = useCallback(async (credential: string) => {
    setGoogleLoading(true);
    setError('');
    try {
      const res = await apiClient.post('/auth/google', { credential });
      if (res.data.mfa_required) {
        setStep('verify');
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  }, [router]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [form, setForm] = useState({
    clinic_name: '',
    fiscal_code: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    accept_terms: false,
  });
  const [registrationResult, setRegistrationResult] = useState<any>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setPlansLoading(true);
    apiClient
      .get('/subscription/plans')
      .then((res) => {
        const activePlans = res.data?.data || res.data || [];
        // Self-registration only supports free plans: the backend intentionally
        // rejects paid plan_id values and requires the PokPay checkout flow.
        setPlans(
          activePlans.filter(
            (p: Plan) => Number(p.price_monthly) === 0 && Number(p.price_yearly) === 0,
          ),
        );
      })
      .catch(() => {
        setError('Failed to load plans');
      })
      .finally(() => {
        setPlansLoading(false);
      });
  }, []);

  useEffect(() => {
    const { errors } = validatePassword(form.password);
    setPasswordErrors(form.password ? errors : []);
  }, [form.password]);

  const planName = (plan: Plan) => {
    return lang === 'sq' ? plan.display_name_sq : plan.display_name_en;
  };

  const handlePlanSelect = (plan: Plan) => {
    setSelectedPlan(plan);
    setStep('account');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const passwordCheck = validatePassword(form.password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.errors.join('. '));
      return;
    }

    if (!form.accept_terms) {
      setError('You must accept the terms and conditions');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/register', {
        ...form,
        plan_id: selectedPlan?.id,
        interval,
      });
      const data = res.data;
      setRegistrationResult(data);

      // When the server has email delivery disabled it auto-verifies the
      // clinic and the session cookies are already set; go straight in.
      if (data?.email_verification_required === false) {
        if (data.user) setUser(data.user);
        router.push('/dashboard');
        return;
      }

      setStep('verify');
    } catch (err: any) {
      const msg = err.response?.data?.message;
      setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setNotice('');
    try {
      await apiClient.post('/auth/resend-verification', { email: form.email });
      setNotice(t('register.verify_resent'));
    } catch (err: any) {
      setError(err.response?.data?.message || t('register.verify_resend_failed'));
    } finally {
      setLoading(false);
    }
  };

  const activePlanFeatures = (plan: Plan) => {
    return Object.entries(plan.features)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key);
  };

  return (
    <main className="min-h-screen bg-sky-50 text-slate-700 lg:grid lg:grid-cols-[minmax(420px,0.92fr)_minmax(520px,1.08fr)]">
      {/* ───── LEFT PANEL ───── */}
      <section className="hidden min-h-screen flex-col justify-between bg-gradient-to-b from-sky-500 to-sky-600 px-10 py-9 text-white lg:flex">
        <Logo size="md" showText className="[&_span:first-child]:text-white" />

        <div className="max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white">
            <ShieldCheck className="h-4 w-4" />
            {t('register.select_plan')}
          </div>
          <h1 className="text-4xl font-bold leading-tight text-white">
            {t('register.title')}
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-sky-100">
            {t('register.subtitle')}
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { label: 'Electronic Health Records', value: 'EMR', icon: Stethoscope },
              { label: 'Patient Portal', value: 'Online access', icon: Users },
              { label: 'Clinic Management', value: 'One workspace', icon: Building2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-sm"
                >
                  <Icon className="mb-5 h-5 w-5 text-sky-200" />
                  <p className="text-xs text-sky-200/80">{item.label}</p>
                  <p className="mt-1 text-sm font-semibold text-white">{item.value}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-sky-200/80">
          <Building2 className="h-4 w-4 text-sky-200" />
          Kartela EMR
        </div>
      </section>

      {/* ───── RIGHT PANEL ───── */}
      <section className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-3xl">
          <div className="mb-6 flex items-center justify-between gap-4 lg:hidden">
            <Logo size="md" showText />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
            {/* ── STEP 1: PLAN SELECTION ── */}
            {step === 'plan' && (
              <div>
                <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">
                      Kartela EMR
                    </p>
                    <h1 className="mt-2 text-2xl font-bold text-slate-900">
                      {t('register.select_plan')}
                    </h1>
                  </div>
                  {plans.length > 1 && (
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setInterval('monthly')}
                      className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                        interval === 'monthly'
                          ? 'bg-sky-500 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t('register.monthly')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setInterval('yearly')}
                      className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                        interval === 'yearly'
                          ? 'bg-sky-500 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t('register.yearly')}
                    </button>
                  </div>
                  )}
                </div>

                {plansLoading && (
                  <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                    <Loader2 className="mb-3 h-8 w-8 animate-spin text-sky-500" />
                    <span className="text-sm">Loading plans...</span>
                  </div>
                )}

                {!plansLoading && plans.length === 0 && !error && (
                  <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                    <ClipboardCheck className="mb-3 h-10 w-10" />
                    <span className="text-sm">{t('register.no_plans')}</span>
                  </div>
                )}

                {error && step === 'plan' && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-4">
                  {plans.map((plan) => {
                    const price =
                      interval === 'yearly' ? plan.price_yearly : plan.price_monthly;
                    const isFree = price === 0;
                    const features = activePlanFeatures(plan);
                    const showFeatures = features.slice(0, 5);
                    const remainingCount = features.length - showFeatures.length;

                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => handlePlanSelect(plan)}
                        className={`group w-full rounded-2xl border bg-white p-5 text-left transition-all hover:shadow-md ${
                          selectedPlan?.id === plan.id
                            ? 'border-sky-500 bg-sky-50'
                            : 'border-slate-200 hover:border-sky-300'
                        }`}
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-base font-semibold text-slate-900">
                                {planName(plan)}
                              </span>
                              {isFree && (
                                <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                  {t('register.plan_free')}
                                </span>
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" />
                                {plan.max_users} users
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                {plan.max_patients.toLocaleString()} patients
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                {formatStorageMB(plan.max_storage_mb)}
                              </span>
                            </div>

                            {showFeatures.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {showFeatures.map((feature) => (
                                  <span
                                    key={feature}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600"
                                  >
                                    <Check className="h-3 w-3 text-sky-500" />
                                    {formatFeatureKey(feature)}
                                  </span>
                                ))}
                                {remainingCount > 0 && (
                                  <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-400">
                                    +{remainingCount} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                            <div className="text-2xl font-bold text-slate-900">
                              {isFree ? '0' : price.toLocaleString()}
                              <span className="text-sm font-normal text-slate-500"> ALL</span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {interval === 'yearly'
                                ? t('register.per_year')
                                : t('register.per_month')}
                            </div>
                            <div className="hidden rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100 sm:block">
                              {t('register.continue')}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {!plansLoading && plans.length > 0 && (
                  <>
                  <p className="mt-6 text-center text-sm leading-relaxed text-slate-500">
                    {t('register.paid_note')}{' '}
                    <Link href="/#pricing" className="font-medium text-sky-600 hover:text-sky-700">
                      {t('landing.nav_pricing')}
                    </Link>
                    {' · '}
                    <Link href="/contact?inquiry=sales" className="font-medium text-sky-600 hover:text-sky-700">
                      {t('landing.nav_contact')}
                    </Link>
                  </p>
                  <p className="mt-6 text-center text-sm text-slate-500">
                    {t('register.have_account')}{' '}
                    <Link
                      href="/login"
                      className="font-medium text-sky-600 hover:text-sky-700"
                    >
                      {t('auth.submit')}
                    </Link>
                  </p>
                  </>
                )}
              </div>
            )}

            {/* ── STEP 2: ACCOUNT FORM ── */}
            {step === 'account' && (
              <div>
                <button
                  type="button"
                  onClick={() => setStep('plan')}
                  className="mb-4 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('register.back')}
                </button>

                <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">
                  Kartela EMR
                </p>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">
                  {t('register.title')}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  {selectedPlan && (
                    <span className="inline-flex items-center gap-2">
                      <span className="rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
                        {planName(selectedPlan)}
                      </span>
                      <span className="text-slate-400">
                        — {interval === 'yearly' ? t('register.yearly') : t('register.monthly')}
                      </span>
                    </span>
                  )}
                </p>

                <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                  {error && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('register.clinic_name')}
                      </label>
                      <input
                        required
                        value={form.clinic_name}
                        onChange={(e) => setForm({ ...form, clinic_name: e.target.value })}
                        placeholder="Health Clinic"
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        NIPT (Fiscal Code)
                      </label>
                      <input
                        value={form.fiscal_code}
                        onChange={(e) => setForm({ ...form, fiscal_code: e.target.value })}
                        placeholder="L12345678X"
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('register.first_name')}
                      </label>
                      <input
                        required
                        value={form.first_name}
                        onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('register.last_name')}
                      </label>
                      <input
                        required
                        value={form.last_name}
                        onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('auth.email')}
                      </label>
                      <input
                        required
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="doctor@clinic.al"
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('register.phone')}
                      </label>
                      <input
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+355691234567"
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-medium text-slate-700">
                        {t('auth.password')}
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showPassword ? 'text' : 'password'}
                          placeholder={t('register.password_hint')}
                          value={form.password}
                          onChange={(e) => setForm({ ...form, password: e.target.value })}
                          className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      {form.password && (
                        <div className="mt-3 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          {PASSWORD_CHECKS.map((check) => {
                            const passed = check.test(form.password);
                            return (
                              <div
                                key={check.key}
                                className={`flex items-center gap-2 text-xs transition ${
                                  passed ? 'text-emerald-600' : 'text-slate-400'
                                }`}
                              >
                                {passed ? (
                                  <Check className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" />
                                ) : (
                                  <X className="h-3.5 w-3.5 flex-shrink-0 text-red-400" />
                                )}
                                {check.label}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {form.password && passwordErrors.length === 0 && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                          <Check className="h-3.5 w-3.5" />
                          Password meets all requirements
                        </div>
                      )}
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      required
                      checked={form.accept_terms}
                      onChange={(e) => setForm({ ...form, accept_terms: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-500 focus:ring-sky-200"
                    />
                    <span>{t('auth.terms_accept')}</span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading || passwordErrors.length > 0}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        {t('register.submit')}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4">
                  <div className="relative mb-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-xs font-medium text-slate-400 uppercase tracking-wider">or</span>
                    </div>
                  </div>
                  {GOOGLE_CLIENT_ID ? (
                    <GoogleSignInButton
                      onCredential={handleGoogleCredential}
                      text="signup_with"
                      locale={lang}
                      disabled={googleLoading}
                    />
                  ) : null}
                </div>

                <p className="mt-5 text-center text-sm text-slate-500">
                  {t('register.have_account')}{' '}
                  <Link
                    href="/login"
                    className="font-medium text-sky-600 hover:text-sky-700"
                  >
                    {t('auth.submit')}
                  </Link>
                </p>
              </div>
            )}

            {/* ── STEP 3: VERIFY ── */}
            {step === 'verify' && (
              <div className="py-4 text-center">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-sky-100">
                  <Check className="h-10 w-10 text-sky-600" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {t('auth.verify_email')}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {registrationResult?.email_delivery_status === 'failed'
                    ? t('register.verify_email_failed')
                    : t('auth.verify_email_desc')}
                </p>

                <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center justify-center gap-2 text-sm font-medium text-slate-700">
                    <Mail className="h-4 w-4 text-sky-500" />
                    {form.email}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {registrationResult?.email_delivery_status === 'failed'
                      ? t('register.verify_email_not_sent')
                      : t('register.verify_email_sent_to', { email: form.email })}
                  </p>
                </div>

                {notice && (
                  <p className="mt-4 text-sm font-medium text-emerald-600">{notice}</p>
                )}
                {error && (
                  <p className="mt-4 text-sm font-medium text-red-600">{error}</p>
                )}

                {registrationResult?.email_delivery_status === 'failed' ? (
                  <Link
                    href="/contact?inquiry=support"
                    className="mt-6 inline-flex text-sm font-medium text-sky-600 transition hover:text-sky-700"
                  >
                    {t('auth.contact_support')}
                  </Link>
                ) : (
                  <button
                    onClick={handleResend}
                    disabled={loading}
                    className="mt-6 text-sm font-medium text-sky-600 transition hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                    ) : (
                      t('auth.resend_verification')
                    )}
                  </button>
                )}

                <div className="mt-8">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-600"
                  >
                    {t('auth.submit')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
