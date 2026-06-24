'use client';

import { useState, FormEvent, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { Logo } from '@/components/brand/logo';
import { LoadingScreen } from '@/components/ui/loading-screen';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import '@/lib/i18n';
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardList,
  Eye,
  EyeOff,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

// Production login — no hardcoded demo accounts

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = useMemo(() => searchParams.get("returnTo") || "/dashboard", [searchParams]);
  const setUser = useSessionStore((s) => s.setUser);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const currentLang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleCredential = useCallback(async (credential: string) => {
    setGoogleLoading(true);
    setError('');
    try {
      const res = await apiClient.post('/auth/google', { credential });
      if (res.data.mfa_required) {
        setMfaRequired(true);
        setTempToken(res.data.temp_token);
      } else {
        const user = res.data?.data?.user || res.data?.user;
        if (user) setUser(user);
        setRedirecting(true);
        router.push(returnTo);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  }, [router, setUser]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', { identifier, password });
      if (res.data.mfa_required) {
        setMfaRequired(true);
        setTempToken(res.data.temp_token);
      } else {
        setUser(res.data.user);
        setRedirecting(true);
        router.push(returnTo);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/mfa/verify', {
        temp_token: tempToken,
        code: mfaCode,
      });
      setUser(res.data.user);
      setRedirecting(true);
      router.push(returnTo);
    } catch (err: any) {
      setError(err.response?.data?.message || t('login.mfa_failed'));
    } finally {
      setLoading(false);
    }
  };

  if (redirecting) {
    return (
      <LoadingScreen
        message="Kartela EMR"
        submessage={t('common.loading_opening')}
      />
    );
  }

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(420px,1fr)_minmax(520px,1.2fr)]">
      <section className="hidden lg:flex min-h-screen flex-col justify-between bg-gradient-to-br from-sky-500 to-sky-600 px-10 py-9 text-white">
        <div className="space-y-4">
          <Logo size="md" showText className="[&_span:first-child]:text-white" />

          <div className="mt-12">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4" />
              {t('login.secure_workspace')}
            </div>
            <h1 className="text-4xl font-bold leading-tight text-white">
              {t('login.login_hero_title')}
            </h1>
            <p className="mt-4 max-w-lg leading-relaxed text-white/80">
              {t('login.login_hero_desc')}
            </p>
          </div>
        </div>

        <div className="space-y-10">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: t('login.login_hero_patients'), value: 'Active', icon: UserRound },
              { label: t('login.login_hero_schedule'), value: 'Today', icon: ClipboardList },
              { label: t('login.login_hero_clinic'), value: 'Online', icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <Icon className="mb-4 h-5 w-5 text-sky-200" />
                  <p className="text-xs text-white/60">{item.label}</p>
                  <p className="mt-1 text-lg font-bold text-white">{item.value}</p>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-sm text-white/60">
            <Building2 className="h-4 w-4 text-sky-200" />
            Kartela EMR &mdash; Healthcare Platform
          </div>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8 sm:px-8">
        <div className="w-full max-w-3xl">
          <div className="mb-8 flex items-center justify-between gap-4 lg:hidden">
            <Logo size="md" showText />
            <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100"> 
              <div className="p-7 sm:p-9">
                <div className="mb-8 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-sky-500">Kartela EMR</p>
                    <h2 className="mt-3 text-2xl font-bold text-slate-900">
                      {mfaRequired ? t('login.mfa_verify') : t('login.signin')}
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      {t('login.login_demo_hint_normal')} 
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
                  </div>
                </div>

                {!mfaRequired ? (
                  <form onSubmit={handleLogin} className="space-y-5">
                    {error && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                      </div>
                    )}

                    <div>
                      <label htmlFor="login-identifier" className="mb-2 block text-sm font-medium text-slate-700">
                        {t('login.email_or_username', 'Email or Username')}
                      </label>
                      <input
                        id="login-identifier"
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={t('login.identifier_placeholder', 'email@example.com or username')}
                        required
                        autoComplete="username"
                        className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>

                    <div>
                      <label htmlFor="login-password" className="mb-2 block text-sm font-medium text-slate-700">
                        {t('login.password')}
                      </label>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={'\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022'}
                          required
                          className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 pr-11 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((value) => !value)}
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                          aria-label={showPassword ? t('login.hide_password') : t('login.show_password')}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                      <Link href="/forgot-password" className="text-sm font-medium text-sky-600 hover:text-sky-700 transition">
                        {t('login.forgot_password')}
                      </Link>
                    </div>

                    <div className="relative">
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
                        text="continue_with"
                        locale={currentLang}
                        disabled={googleLoading}
                      />
                    ) : null}

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? (
                        <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      ) : (
                        <>
                          {t('login.submit')}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleMfaVerify} className="space-y-5">
                    {error && (
                      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                      </div>
                    )}
                    <p className="text-sm text-slate-600">{t('login.mfa_enter_code')}</p>
                    <input
                      id="mfa-code"
                      type="text"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      required
                      className="h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-center font-mono text-2xl tracking-[0.3em] text-slate-900 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                    />
                    <button
                      type="submit"
                      disabled={loading || mfaCode.length !== 6}
                      className="flex h-11 w-full items-center justify-center rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? (
                        <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      ) : (
                        t('login.verify_btn')
                      )}
                    </button>
                  </form>
                )}
              </div>

            </div> 
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            {t('login.login_no_account')}{' '}
            <Link href="/register" className="font-medium text-sky-600 hover:text-sky-700 transition">
              {t('login.login_register_link')}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function LanguageSwitch({
  currentLang,
  onChange,
}: {
  currentLang: 'sq' | 'en';
  onChange: (lang: 'sq' | 'en') => void;
}) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      {(['sq', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
            currentLang === lang
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
