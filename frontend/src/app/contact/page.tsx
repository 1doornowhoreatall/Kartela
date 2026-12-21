'use client';

import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Mail,
  MessageSquare,
  Send,
  CheckCircle2,
  ShieldCheck,
  Clock,
  LifeBuoy,
  Info,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import apiClient from '@/lib/api-client';

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  basic: 'Basic',
  premium: 'Premium',
};

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState('');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    organization: '',
    inquiry_type: 'general',
    message: '',
  });

  // Read ?plan=basic / ?inquiry=sales after mount so the page can stay static
  // and no Suspense boundary is needed. Landing pricing links here for paid plans.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedPlan = (params.get('plan') || '').toLowerCase();
    const requestedInquiry = params.get('inquiry') || '';
    if (requestedPlan && PLAN_LABELS[requestedPlan]) {
      setPlan(requestedPlan);
      setForm((prev) => ({
        ...prev,
        inquiry_type: 'sales',
        message:
          prev.message ||
          `I'm interested in the ${PLAN_LABELS[requestedPlan]} plan for my clinic.`,
      }));
    } else if (['sales', 'support', 'privacy', 'demo'].includes(requestedInquiry)) {
      setForm((prev) => ({ ...prev, inquiry_type: requestedInquiry }));
    }
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiClient.post('/contact', {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        organization: form.organization.trim() || undefined,
        inquiry_type: form.inquiry_type,
        message: form.message.trim(),
      });
      setSubmitted(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(
        (Array.isArray(msg) ? msg.join(', ') : msg) ||
          "We couldn't send your message. Please try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex-shrink-0">
            <Logo size="md" showText />
          </Link>
          <div className="hidden items-center gap-6 md:flex">
            <Link href="/#features" className="text-sm font-medium text-slate-600 hover:text-sky-600">Product</Link>
            <Link href="/#pricing" className="text-sm font-medium text-slate-600 hover:text-sky-600">Pricing</Link>
            <Link href="/about" className="text-sm font-medium text-slate-600 hover:text-sky-600">About</Link>
            <Link href="/contact" className="text-sm font-medium text-sky-600">Contact</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-sky-600">Sign in</Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-600"
            >
              Create free account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-br from-sky-50 to-emerald-50 pb-16 pt-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-sky-700">
              <MessageSquare className="h-3.5 w-3.5" /> Contact
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Talk to the team behind Kartela
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              Questions about the free plan, paid plans, your data, or whether Kartela fits your
              clinic? Send a message — it lands in our admin inbox and we reply by email.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.25fr_0.75fr] lg:px-8">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            {submitted ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                </div>
                <h2 className="mt-5 text-2xl font-bold text-slate-900">Message received</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                  Your message is in the Kartela admin inbox. We&apos;ll reply to the email address
                  you gave us. If it&apos;s urgent, send another message with &ldquo;urgent&rdquo; in
                  the subject line.
                </p>
                <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setForm({
                        first_name: '',
                        last_name: '',
                        email: '',
                        organization: '',
                        inquiry_type: plan ? 'sales' : 'general',
                        message: plan ? `I'm interested in the ${PLAN_LABELS[plan]} plan for my clinic.` : '',
                      });
                    }}
                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Send another message
                  </button>
                  <Link
                    href="/"
                    className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600"
                  >
                    Back to home
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-6 flex items-start gap-3">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-sky-100">
                    <Send className="h-5 w-5 text-sky-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">Send us a message</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      All fields marked * are required. Messages go to the platform admin inbox.
                    </p>
                  </div>
                </div>

                {plan && (
                  <div className="mb-5 flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-800">
                    <Info className="h-4 w-4 flex-shrink-0" />
                    You&apos;re asking about the <strong>{PLAN_LABELS[plan]}</strong> plan. Paid plans
                    are activated after a short onboarding call — no payment is taken on this form.
                  </div>
                )}

                {error && (
                  <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="first_name" className="mb-1.5 block text-sm font-medium text-slate-700">First name *</label>
                      <input
                        id="first_name"
                        required
                        value={form.first_name}
                        onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="last_name" className="mb-1.5 block text-sm font-medium text-slate-700">Last name *</label>
                      <input
                        id="last_name"
                        required
                        value={form.last_name}
                        onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">Email *</label>
                      <input
                        id="email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="you@clinic.al"
                        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="organization" className="mb-1.5 block text-sm font-medium text-slate-700">Clinic / organisation</label>
                      <input
                        id="organization"
                        value={form.organization}
                        onChange={(e) => setForm({ ...form, organization: e.target.value })}
                        placeholder="Optional"
                        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="inquiry_type" className="mb-1.5 block text-sm font-medium text-slate-700">What is this about?</label>
                    <select
                      id="inquiry_type"
                      value={form.inquiry_type}
                      onChange={(e) => setForm({ ...form, inquiry_type: e.target.value })}
                      className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                    >
                      <option value="general">General question</option>
                      <option value="sales">Paid plan / pricing</option>
                      <option value="demo">Product walkthrough</option>
                      <option value="support">Support</option>
                      <option value="privacy">Privacy / data request</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-slate-700">Message *</label>
                    <textarea
                      id="message"
                      required
                      minLength={10}
                      maxLength={5000}
                      rows={6}
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      placeholder="Tell us about your clinic and what you need."
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 text-sm font-semibold text-white hover:bg-sky-600 disabled:opacity-60 sm:w-auto"
                  >
                    {loading ? 'Sending…' : 'Send message'}
                    {!loading && <Send className="h-4 w-4" />}
                  </button>
                </form>
              </>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Mail className="h-4 w-4 text-sky-600" /> Where messages go
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Submissions are stored in the Kartela admin inbox and readable by platform admins.
                We reply to the email address you provide.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-sky-600" /> Response time
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Kartela is a small team. We aim to reply within two business days; paid-plan
                onboarding is scheduled by email.
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> Please don&apos;t send patient data
              </div>
              <p className="mt-2 text-sm leading-relaxed text-emerald-800">
                Do not include patient names, diagnoses, prescriptions, or other medical data in this
                form. This inbox is for general and commercial questions only.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <LifeBuoy className="h-4 w-4 text-sky-600" /> Existing customers
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Sign in to view your plan and usage. For account questions, send a message here
                from your clinic email address. There is no phone support line yet.
              </p>
              <Link
                href="/login"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 hover:text-sky-700"
              >
                Sign in <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <Link href="/" className="hover:text-sky-600">Kartela.al</Link>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-sky-600">Terms</Link>
            <Link href="/privacy" className="hover:text-sky-600">Privacy</Link>
            <Link href="/gdpr" className="hover:text-sky-600">Data protection</Link>
          </div>
          <span>© {new Date().getFullYear()} Kartela.al</span>
        </div>
      </footer>
    </div>
  );
}
