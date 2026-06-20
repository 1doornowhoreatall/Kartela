'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { Logo } from '@/components/brand/logo';
import '@/lib/i18n';

export default function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setResetUrl('');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
      if (res.data.reset_url) {
        setResetUrl(res.data.reset_url);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f4f7fb] text-slate-950 lg:grid lg:grid-cols-[minmax(420px,0.92fr)_minmax(520px,1.08fr)]">
      <section className="hidden min-h-screen flex-col justify-between bg-[#07111f] px-10 py-9 text-white lg:flex">
        <Logo size="md" showText className="[&_span:first-child]:text-white" />

        <div className="max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-lg border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs font-semibold text-sky-200">
            <ShieldCheck className="h-4 w-4" />
            {t('forgot_password.hero_badge')}
          </div>
          <h1 className="text-4xl font-bold leading-tight text-white">
            {t('forgot_password.hero_title')}
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-slate-300">
            {t('forgot_password.hero_desc')}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <Mail className="h-4 w-4 text-sky-300" />
          Kartela EMR
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-between gap-4 lg:hidden">
            <Logo size="md" showText />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/70 sm:p-8">
            <p className="text-xs font-semibold uppercase text-sky-700">Kartela EMR</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-950">{t('login.forgot_password')}</h1>
            <p className="mt-2 text-sm text-slate-500">
              {t('forgot_password.subtitle')}
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
              {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
              {resetUrl && (
                <Link href={resetUrl} className="block rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 hover:bg-sky-100 break-all">
                  {t('forgot_password.open_reset_link')}
                </Link>
              )}

              <div>
                <label htmlFor="forgot-email" className="mb-2 block text-sm font-medium text-slate-700">
                  {t('login.email')}
                </label>
                <input
                  id="forgot-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@kartela.al"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? '...' : t('forgot_password.send')}
              </button>
            </form>

            <Link href="/login" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-sky-700 hover:text-sky-900">
              <ArrowLeft className="h-4 w-4" />
              {t('forgot_password.back_to_login')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
