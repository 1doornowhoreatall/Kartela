'use client';

import { useState, FormEvent, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { Logo } from '@/components/brand/logo';
import '@/lib/i18n';

function ResetPasswordForm() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const token = params.get('token') || '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError(t('reset_password.missing_token'));
      return;
    }
    // Validate password strength (same as registration)
    if (password.length < 12) {
      setError('Password must be at least 12 characters');
      return;
    }
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d])/.test(password)) {
      setError('Password must contain uppercase, lowercase, number, and special character');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', { token, password });
      setSuccess(t('reset_password.success'));
      setTimeout(() => router.push('/login'), 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-8 border border-primary/10">
      <h1 className="text-lg font-semibold text-white text-center mb-4">
        {t('reset_password.title')}
      </h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="text-sm text-red-300">{error}</div>}
        {success && <div className="text-sm text-emerald-300">{success}</div>}
        <input required type="password" minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('reset_password.new_password')} className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm text-white" />
        <button type="submit" disabled={loading || !token} className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
          {loading ? '...' : t('reset_password.save')}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-500">
        <Link href="/login" className="text-primary hover:underline">{t('reset_password.back_to_login')}</Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center kartela-mesh px-4">
      <div className="relative z-10 w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <Logo size="lg" glow />
        </div>
        <Suspense fallback={<div className="text-white text-center">Loading...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
