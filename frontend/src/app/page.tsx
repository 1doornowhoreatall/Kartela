'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  FlaskConical,
  Globe,
  HeartPulse,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
  Users,
  Clock,
  Receipt,
  Server,
  UserCog,
  AlertTriangle,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { LanguageSwitch } from '@/components/ui/language-switch';
import { useSessionStore } from '@/store/use-session-store';
import '@/lib/i18n';

const FEATURES = [
  { icon: HeartPulse, titleKey: 'landing.feature_records_title', descKey: 'landing.feature_records_desc' },
  { icon: Calendar, titleKey: 'landing.feature_appointments_title', descKey: 'landing.feature_appointments_desc' },
  { icon: FileText, titleKey: 'landing.feature_prescriptions_title', descKey: 'landing.feature_prescriptions_desc' },
  { icon: Receipt, titleKey: 'landing.feature_billing_title', descKey: 'landing.feature_billing_desc' },
  { icon: FlaskConical, titleKey: 'landing.feature_labs_title', descKey: 'landing.feature_labs_desc' },
  { icon: UserCog, titleKey: 'landing.feature_team_title', descKey: 'landing.feature_team_desc' },
];

const LIVE_KEYS = [
  'landing.status_live_1',
  'landing.status_live_2',
  'landing.status_live_3',
  'landing.status_live_4',
  'landing.status_live_5',
  'landing.status_live_6',
];

const NOT_YET_KEYS = [
  'landing.status_next_1',
  'landing.status_next_2',
  'landing.status_next_3',
  'landing.status_next_4',
];

const SECURITY_KEYS = [
  'landing.security_1',
  'landing.security_2',
  'landing.security_3',
  'landing.security_4',
  'landing.security_5',
  'landing.security_6',
];

const FAQS = [
  { q: 'landing.faq_q1', a: 'landing.faq_a1' },
  { q: 'landing.faq_q2', a: 'landing.faq_a2' },
  { q: 'landing.faq_q3', a: 'landing.faq_a3' },
  { q: 'landing.faq_q4', a: 'landing.faq_a4' },
  { q: 'landing.faq_q5', a: 'landing.faq_a5' },
  { q: 'landing.faq_q6', a: 'landing.faq_a6' },
];

type PlanCard = {
  nameKey: string;
  descKey: string;
  price: string;
  features: { key: string; count?: number; size?: string }[];
  popular?: boolean;
  ctaHref: string;
  ctaKey: string;
};

const PLANS: PlanCard[] = [
  {
    nameKey: 'landing.plan_free',
    descKey: 'landing.plan_desc_free',
    price: '0',
    features: [
      { key: 'landing.plan_feature_users', count: 2 },
      { key: 'landing.plan_feature_patients', count: 50 },
      { key: 'landing.plan_feature_storage', size: '500 MB' },
      { key: 'landing.plan_feature_emr' },
      { key: 'landing.plan_feature_appointments' },
      { key: 'landing.plan_feature_prescriptions' },
    ],
    ctaHref: '/register',
    ctaKey: 'landing.plan_cta_free',
  },
  {
    nameKey: 'landing.plan_basic',
    descKey: 'landing.plan_desc_basic',
    price: '4,990',
    features: [
      { key: 'landing.plan_feature_users', count: 5 },
      { key: 'landing.plan_feature_patients', count: 500 },
      { key: 'landing.plan_feature_storage', size: '5 GB' },
      { key: 'landing.plan_feature_everything_free' },
      { key: 'landing.plan_feature_billing' },
      { key: 'landing.plan_feature_lab' },
    ],
    popular: true,
    ctaHref: '/contact?plan=basic',
    ctaKey: 'landing.plan_cta_paid',
  },
  {
    nameKey: 'landing.plan_premium',
    descKey: 'landing.plan_desc_premium',
    price: '12,990',
    features: [
      { key: 'landing.plan_feature_users', count: 15 },
      { key: 'landing.plan_feature_patients', count: 5000 },
      { key: 'landing.plan_feature_storage', size: '50 GB' },
      { key: 'landing.plan_feature_everything_basic' },
      { key: 'landing.plan_feature_imaging' },
    ],
    ctaHref: '/contact?plan=premium',
    ctaKey: 'landing.plan_cta_paid',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { isAuthenticated, hydrate } = useSessionStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentLang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const navLinks = [
    { label: t('landing.nav_product'), href: '/#product' },
    { label: t('landing.nav_security'), href: '/#security' },
    { label: t('landing.nav_pricing'), href: '/#pricing' },
    { label: t('landing.nav_faq'), href: '/#faq' },
    { label: t('landing.nav_contact'), href: '/contact' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link href="/" className="flex-shrink-0" aria-label="Kartela home">
              <Logo size="md" showText />
            </Link>

            <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-slate-600 transition-colors hover:text-sky-600"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="hidden items-center gap-1.5 lg:flex">
              <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
              <span className="mx-2 h-6 w-px bg-slate-200" aria-hidden="true" />
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => router.push('/dashboard')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  {t('landing.dashboard')} <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-sky-600"
                  >
                    {t('landing.sign_in')}
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-sky-500/20 transition-colors hover:bg-sky-600"
                  >
                    {t('landing.get_started')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
              <div className="flex items-center gap-2">
                <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600" onClick={() => setMobileMenuOpen(false)}>
                  {t('landing.sign_in')}
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-white"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('landing.get_started')}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sky-50 via-white to-white">
        <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-emerald-200/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 lg:px-8 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-10">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {t('landing.badge')}
              </span>
              <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                {t('landing.hero_title_1')}
                <br />
                <span className="bg-gradient-to-r from-sky-600 to-emerald-600 bg-clip-text text-transparent">
                  {t('landing.hero_title_2')}
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
                {t('landing.hero_subtitle')}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-sky-500/20 transition-all hover:bg-sky-600"
                >
                  {t('landing.hero_cta_primary')} <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  href="/#product"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-7 py-3.5 text-base font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700"
                >
                  {t('landing.hero_cta_secondary')}
                </Link>
              </div>
              <p className="mt-4 text-sm text-slate-500">{t('landing.hero_note')}</p>

              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { icon: Globe, key: 'landing.facts_lang' },
                  { icon: Users, key: 'landing.facts_roles' },
                  { icon: ShieldCheck, key: 'landing.facts_rls' },
                  { icon: Sparkles, key: 'landing.facts_free' },
                ].map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div key={fact.key} className="flex items-start gap-2 rounded-xl border border-slate-200/70 bg-white/70 p-3 text-xs font-medium leading-snug text-slate-600">
                      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-sky-600" />
                      {t(fact.key)}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Product preview — explicitly illustrative, not live data */}
            <div className="relative">
              <div className="rounded-3xl border border-slate-200 bg-white p-2 shadow-2xl shadow-sky-900/10">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500">
                        <HeartPulse className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{t('landing.preview_title')}</p>
                        <p className="text-[11px] text-slate-500">{t('landing.preview_today')}</p>
                      </div>
                    </div>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
                      {t('landing.preview_badge')}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {t('landing.preview_schedule')}
                      </p>
                      <div className="space-y-2">
                        {[
                          { time: '09:00', type: 'Follow-up', status: 'BOOKED' },
                          { time: '09:30', type: 'New consultation', status: 'BOOKED' },
                          { time: '10:00', type: 'Waiting room', status: 'CHECKED IN' },
                        ].map((item) => (
                          <div key={item.time} className="flex items-start gap-2 rounded-lg bg-slate-50 p-2">
                            <span className="mt-0.5 font-mono text-[11px] font-semibold text-slate-500">{item.time}</span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-slate-800">{item.type}</p>
                              <p className="text-[10px] text-slate-400">{t('landing.preview_sample_patient')}</p>
                            </div>
                            <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[9px] font-semibold text-sky-700">{item.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {t('landing.preview_soap')}
                        </p>
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                          {t('landing.preview_draft')}
                        </span>
                      </div>
                      <dl className="space-y-2 text-[11px] leading-relaxed">
                        <div>
                          <dt className="font-semibold text-slate-500">{t('landing.preview_subjective')}</dt>
                          <dd className="text-slate-700">{t('landing.preview_subjective_value')}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">{t('landing.preview_assessment')}</dt>
                          <dd className="text-slate-700">{t('landing.preview_assessment_value')}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-slate-500">{t('landing.preview_plan')}</dt>
                          <dd className="text-slate-700">{t('landing.preview_plan_value')}</dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-2 text-[10px] font-semibold text-white">
                        <span>{t('landing.preview_finalize')}</span>
                        <Lock className="h-3 w-3" />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200/70 bg-amber-50/70 px-3 py-2 text-[10px] leading-snug text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                    {t('landing.preview_note')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product */}
      <section id="product" className="scroll-mt-20 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-sm font-semibold uppercase tracking-wider text-sky-600">
              {t('landing.features_badge')}
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t('landing.features_title')}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{t('landing.features_subtitle')}</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.titleKey} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <div className="mb-4 inline-flex rounded-xl bg-sky-50 p-3">
                    <Icon className="h-6 w-6 text-sky-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{t(feature.titleKey)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{t(feature.descKey)}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Honest status */}
      <section id="status" className="scroll-mt-20 bg-slate-50 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-sm font-semibold uppercase tracking-wider text-emerald-600">
              {t('landing.status_badge')}
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t('landing.status_title')}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{t('landing.status_subtitle')}</p>
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-5 w-5" /> {t('landing.status_live_title')}
              </div>
              <ul className="mt-4 space-y-3">
                {LIVE_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                    {t(key)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-700">
                <Clock className="h-5 w-5" /> {t('landing.status_next_title')}
              </div>
              <ul className="mt-4 space-y-3">
                {NOT_YET_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                    <Clock className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" />
                    {t(key)}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                {t('landing.status_note')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="scroll-mt-20 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
            <div>
              <span className="text-sm font-semibold uppercase tracking-wider text-sky-600">
                {t('landing.security_badge')}
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {t('landing.security_title')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">{t('landing.security_subtitle')}</p>
              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-600">
                {t('landing.security_note')}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{t('landing.security_card_title')}</p>
                  <p className="text-xs text-slate-500">{t('landing.security_card_subtitle')}</p>
                </div>
              </div>
              <ul className="space-y-3">
                {SECURITY_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                    {t(key)}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <Server className="h-4 w-4 text-slate-400" />
                {t('landing.security_data_location')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 bg-slate-50 py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-wider text-sky-600">
              {t('landing.pricing_badge')}
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t('landing.pricing_title')}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">{t('landing.pricing_subtitle')}</p>
          </div>

          <div className="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.nameKey}
                className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                  plan.popular ? 'border-sky-300 shadow-md ring-1 ring-sky-200' : 'border-slate-200'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-sky-500 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                    {t('landing.plan_popular')}
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{t(plan.nameKey)}</h3>
                  <p className="mt-1 text-sm text-slate-500">{t(plan.descKey)}</p>
                </div>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-slate-900">{plan.price}</span>
                  <span className="text-sm text-slate-500">{t('landing.plan_period_month')}</span>
                </div>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {plan.features.map((f) => (
                    <li key={f.key} className="flex items-start gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                      <span>
                        {f.count !== undefined
                          ? t(f.key, { count: f.count })
                          : f.size
                            ? t(f.key, { size: f.size })
                            : t(f.key)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={plan.ctaHref}
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-semibold transition-colors ${
                    plan.popular
                      ? 'bg-sky-500 text-white hover:bg-sky-600'
                      : 'border border-sky-200 bg-white text-sky-700 hover:border-sky-400 hover:bg-sky-50'
                  }`}
                >
                  {t(plan.ctaKey)}
                </Link>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-3xl text-center text-sm leading-relaxed text-slate-500">
            {t('landing.pricing_note')}
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-16 lg:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-wider text-sky-600">
              {t('landing.faq_badge')}
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t('landing.faq_title')}
            </h2>
          </div>
          <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group px-5 py-4 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 marker:hidden">
                  {t(faq.q)}
                  <span className="flex-shrink-0 text-slate-400 transition-transform group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{t(faq.a)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-sky-50 to-emerald-50 py-16 lg:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {t('landing.cta_title')}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            {t('landing.cta_subtitle')}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-sky-500/20 transition-colors hover:bg-sky-600"
            >
              {t('landing.hero_cta_primary')} <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-7 py-3.5 text-base font-semibold text-sky-700 transition-colors hover:border-sky-400"
            >
              {t('landing.nav_contact')}
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Logo size="md" showText className="mb-4" />
              <p className="max-w-sm text-sm leading-relaxed text-slate-400">
                {t('landing.footer_about')}
              </p>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">
                {t('landing.footer_early')}
              </p>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-semibold text-white">{t('landing.footer_product')}</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link href="/#product" className="hover:text-sky-400">{t('landing.nav_product')}</Link></li>
                <li><Link href="/#security" className="hover:text-sky-400">{t('landing.nav_security')}</Link></li>
                <li><Link href="/#pricing" className="hover:text-sky-400">{t('landing.nav_pricing')}</Link></li>
                <li><Link href="/#faq" className="hover:text-sky-400">{t('landing.nav_faq')}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-semibold text-white">{t('landing.footer_platform')}</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link href="/login" className="hover:text-sky-400">{t('landing.sign_in')}</Link></li>
                <li><Link href="/register" className="hover:text-sky-400">{t('landing.footer_register_clinic')}</Link></li>
                <li><Link href="/contact" className="hover:text-sky-400">{t('landing.nav_contact')}</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-semibold text-white">{t('landing.footer_legal')}</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><Link href="/terms" className="hover:text-sky-400">{t('landing.footer_terms')}</Link></li>
                <li><Link href="/privacy" className="hover:text-sky-400">{t('landing.footer_privacy')}</Link></li>
                <li><Link href="/gdpr" className="hover:text-sky-400">{t('landing.footer_gdpr')}</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Kartela.al. {t('landing.footer_rights')}</span>
            <span>{t('landing.footer_location')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
