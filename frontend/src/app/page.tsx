'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  FlaskConical,
  Globe,
  HeartPulse,
  Lock,
  Mail,
  MapPin,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
  Activity,
  Users,
  Clock,
  Zap,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { LanguageSwitch } from '@/components/ui/language-switch';
import { useSessionStore } from '@/store/use-session-store';

const FEATURES = [
  {
    icon: HeartPulse,
    titleKey: 'landing.feature_patient_records_title',
    descKey: 'landing.feature_patient_records_desc',
  },
  {
    icon: Calendar,
    titleKey: 'landing.feature_appointments_title',
    descKey: 'landing.feature_appointments_desc',
  },
  {
    icon: FileText,
    titleKey: 'landing.feature_prescriptions_title',
    descKey: 'landing.feature_prescriptions_desc',
  },
  {
    icon: FlaskConical,
    titleKey: 'landing.feature_lab_title',
    descKey: 'landing.feature_lab_desc',
  },
  {
    icon: ShieldCheck,
    titleKey: 'landing.feature_fiscal_title',
    descKey: 'landing.feature_fiscal_desc',
  },
  {
    icon: Sparkles,
    titleKey: 'landing.feature_ai_title',
    descKey: 'landing.feature_ai_desc',
  },
];

const PLANS = [
  {
    nameKey: 'landing.plan_free',
    price: '0',
    descKey: 'landing.plan_desc_free',
    features: [
      { key: 'landing.plan_feature_users', count: 2 },
      { key: 'landing.plan_feature_patients', count: 50 },
      { key: 'landing.plan_feature_storage', size: '500MB' },
      { key: 'landing.plan_feature_emr' },
      { key: 'landing.plan_feature_appointments' },
      { key: 'landing.plan_feature_prescriptions' },
    ],
    popular: false,
  },
  {
    nameKey: 'landing.plan_basic',
    price: '4,990',
    descKey: 'landing.plan_desc_basic',
    features: [
      { key: 'landing.plan_feature_users', count: 5 },
      { key: 'landing.plan_feature_patients', count: 500 },
      { key: 'landing.plan_feature_storage', size: '5GB' },
      { key: 'landing.plan_feature_billing' },
      { key: 'landing.plan_feature_lab' },
      { key: 'landing.plan_feature_reports' },
    ],
    popular: true,
  },
  {
    nameKey: 'landing.plan_premium',
    price: '12,990',
    descKey: 'landing.plan_desc_premium',
    features: [
      { key: 'landing.plan_feature_users', count: 15 },
      { key: 'landing.plan_feature_patients', count: 5000 },
      { key: 'landing.plan_feature_storage', size: '50GB' },
      { key: 'landing.plan_feature_imaging' },
      { key: 'landing.plan_feature_telemedicine' },
      { key: 'landing.plan_feature_ai' },
      { key: 'landing.plan_feature_api' },
    ],
    popular: false,
  },
];

const STATS = [
  { labelKey: 'landing.stat_clinics', value: '50+', icon: ShieldCheck },
  { labelKey: 'landing.stat_patients', value: '10,000+', icon: HeartPulse },
  { labelKey: 'landing.stat_prescriptions', value: '100,000+', icon: FileText },
  { labelKey: 'landing.stat_uptime', value: '99.9%', icon: Sparkles },
];

const SECURITY_FEATURES = [
  'landing.security_encryption',
  'landing.security_rls',
  'landing.security_mfa',
  'landing.security_audit',
  'landing.security_backups',
  'landing.security_gdpr',
];

const SECURITY_STATS = [
  { labelKey: 'landing.security_stat_encryption_at_rest', statusKey: 'landing.security_status_active' },
  { labelKey: 'landing.security_stat_encryption_in_transit', statusKey: 'landing.security_status_tls' },
  { labelKey: 'landing.security_stat_access_logging', statusKey: 'landing.security_status_enabled' },
  { labelKey: 'landing.security_stat_backup_frequency', statusKey: 'landing.security_status_daily' },
  { labelKey: 'landing.security_stat_mfa', statusKey: 'landing.security_status_available' },
  { labelKey: 'landing.security_stat_audit_retention', statusKey: 'landing.security_status_90_days' },
];

const TESTIMONIALS = [
  {
    name: 'Dr. Elira Hoxha',
    role: 'Clinical Director, MedLife Clinic',
    quote: 'Kartela transformed how we manage patient records. The interface is intuitive and our staff adapted within days.',
    metric: '40% faster patient intake',
  },
  {
    name: 'Dr. Arben Krasniqi',
    role: 'Owner, HealthFirst Prishtina',
    quote: 'The billing integration alone saved us 15 hours per week. Our revenue cycle is now seamless and error-free.',
    metric: '15 hours saved weekly',
  },
  {
    name: 'Dr. Mentor Gashi',
    role: 'Director, Family Care Center',
    quote: 'Finally an EMR that understands Albanian healthcare needs. The fiscal compliance features are exceptional.',
    metric: '100% fiscal compliance',
  },
];

const CLIENT_LOGOS = [
  'MedLife Clinic',
  'HealthFirst',
  'Family Care Center',
  'Prishtina Medical',
  'Tirana Health Hub',
  'Durrës Medical Center',
];

export default function LandingPage() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { isAuthenticated, hydrate } = useSessionStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeTestimonial, setActiveTestimonial] = useState(0);
  const heroRef = useRef<HTMLDivElement>(null);
  
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  
  const heroY = useTransform(scrollYProgress, [0, 1], ['0%', '30%']);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const currentLang = i18n.language?.startsWith('sq') ? 'sq' : 'en';

  const navLinks = [
    { label: t('landing.nav_features'), href: '#features' },
    { label: t('landing.nav_pricing'), href: '#pricing' },
    { label: t('landing.nav_contact'), href: '#contact' },
  ];

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      {/* Navigation */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 max-w-[100vw] ${
          scrolled
            ? 'bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="flex-shrink-0">
              <Logo size="md" showText className="hidden sm:flex" />
              <Logo size="sm" showText className="sm:hidden" />
            </Link>
            <nav className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="hidden md:flex items-center gap-4">
              <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
              {isAuthenticated ? (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 shadow-sm shadow-sky-500/25 transition-all hover:scale-105"
                >
                  {t('landing.dashboard')} <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors"
                  >
                    {t('landing.sign_in')}
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 shadow-sm shadow-sky-500/25 transition-all hover:scale-105"
                  >
                    {t('landing.get_started')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
            <button
              className="md:hidden p-3 -mr-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 shadow-lg px-4 py-4 space-y-1 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="block px-3 py-3 text-sm font-medium text-slate-600 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </a>
            ))}
            <div className="pt-4 mt-3 border-t border-slate-100 flex flex-col gap-3">
              <div className="flex justify-center py-1">
                <LanguageSwitch currentLang={currentLang} onChange={(lang) => i18n.changeLanguage(lang)} />
              </div>
              {isAuthenticated ? (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    router.push('/dashboard');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-600 transition-colors"
                >
                  {t('landing.dashboard')} <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    className="block text-center px-4 py-3 text-sm font-medium text-slate-600 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t('landing.sign_in')}
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-600 transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t('landing.get_started')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero - Modern Healthcare Design */}
      <section ref={heroRef} className="relative min-h-screen flex items-center overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-sky-50 via-white to-emerald-50">
          {/* Medical Pattern Overlay */}
          <div className="absolute inset-0 opacity-[0.03]">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <pattern id="medical-pattern" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="10" cy="10" r="1" fill="#0284c7" />
                  <path d="M10 5 L10 15 M5 10 L15 10" stroke="#0284c7" strokeWidth="0.5" opacity="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#medical-pattern)" />
            </svg>
          </div>
          
          {/* Floating Medical Elements */}
          <motion.div
            animate={{ y: [0, -20, 0], rotate: [0, 5, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-1/4 left-[10%] w-16 h-16 rounded-2xl bg-sky-100/50 backdrop-blur-sm border border-sky-200/50 flex items-center justify-center"
          >
            <HeartPulse className="h-8 w-8 text-sky-500" />
          </motion.div>
          
          <motion.div
            animate={{ y: [0, 15, 0], rotate: [0, -3, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
            className="absolute top-1/3 right-[15%] w-12 h-12 rounded-xl bg-emerald-100/50 backdrop-blur-sm border border-emerald-200/50 flex items-center justify-center"
          >
            <Activity className="h-6 w-6 text-emerald-500" />
          </motion.div>
          
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
            className="absolute bottom-1/4 left-[20%] w-10 h-10 rounded-lg bg-violet-100/50 backdrop-blur-sm border border-violet-200/50 flex items-center justify-center"
          >
            <FlaskConical className="h-5 w-5 text-violet-500" />
          </motion.div>
        </div>

        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 lg:py-0">
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
            {/* Left Content */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
            >
              {/* Trust Badge */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-700 mb-6"
              >
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500">
                  <CheckCircle2 className="h-3 w-3 text-white" />
                </div>
                <span>{t('landing.badge')}</span>
              </motion.div>

              {/* Main Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1] text-slate-900 mb-6">
                {t('landing.hero_title_1')}
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-emerald-600">
                  {t('landing.hero_title_2')}
                </span>
              </h1>

              {/* Subheadline */}
              <p className="text-lg text-slate-600 mb-8 leading-relaxed max-w-xl">
                {t('landing.hero_subtitle')}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-start gap-4 mb-8">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 rounded-xl bg-sky-500 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-sky-500/25 hover:bg-sky-600 transition-all hover:scale-105"
                >
                  {t('landing.start_free_trial')}
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-200 bg-white px-8 py-4 text-base font-semibold text-sky-700 hover:border-sky-400 transition-all hover:scale-105"
                >
                  {t('landing.sign_in_dashboard')}
                </Link>
              </div>

              {/* Quick Stats */}
              <div className="flex items-center gap-6 text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  </div>
                  <span>Free 14-day trial</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  </div>
                  <span>{t('landing.no_credit_card', 'Pa kartë krediti')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  </div>
                  <span>GDPR compliant</span>
                </div>
              </div>
            </motion.div>

            {/* Right - Interactive Demo Preview */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="relative overflow-hidden"
            >
              {/* Dashboard Preview Card */}
              <div className="relative rounded-2xl bg-white border border-slate-200 shadow-2xl shadow-sky-500/10 p-6 overflow-hidden">
                {/* Mock Header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-sky-500 flex items-center justify-center">
                      <HeartPulse className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Dashboard Overview</p>
                      <p className="text-xs text-slate-500">Today&apos;s clinic activity</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
                    <span className="text-xs text-emerald-600 font-medium">Live</span>
                  </div>
                </div>

                {/* Mock Stats Grid */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="h-4 w-4 text-sky-500" />
                      <span className="text-xs text-slate-500">Patients</span>
                    </div>
                    <p className="text-xl font-bold text-slate-900">1,247</p>
                    <p className="text-xs text-emerald-600">+12% this month</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Calendar className="h-4 w-4 text-emerald-500" />
                      <span className="text-xs text-slate-500">Appointments</span>
                    </div>
                    <p className="text-xl font-bold text-slate-900">24</p>
                    <p className="text-xs text-emerald-600">6 completed</p>
                  </div>
                </div>

                {/* Mock Activity Feed */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50">
                    <div className="h-8 w-8 rounded-full bg-sky-100 flex items-center justify-center">
                      <FileText className="h-4 w-4 text-sky-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{t('landing.demo_new_prescription', 'Recetë e re krijuar')}</p>
                      <p className="text-xs text-slate-500">Dr. Hoxha • 2 min ago</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50">
                    <div className="h-8 w-8 rounded-full bg-emerald-100 flex items-center justify-center">
                      <Calendar className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{t('landing.demo_appointment_confirmed', 'Takimi i konfirmuar')}</p>
                      <p className="text-xs text-slate-500">Patient: Elira • 5 min ago</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-slate-50">
                    <div className="h-8 w-8 rounded-full bg-violet-100 flex items-center justify-center">
                      <FlaskConical className="h-4 w-4 text-violet-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{t('landing.demo_lab_results', 'Rezultatet e laboratorit gati')}</p>
                      <p className="text-xs text-slate-500">Patient: Arben • 10 min ago</p>
                    </div>
                  </div>
                </div>

                {/* Decorative Gradient */}
                <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-gradient-to-br from-sky-400/20 to-emerald-400/20 rounded-full blur-3xl"></div>
              </div>

              {/* Floating Badge */}
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -top-4 -right-4 bg-white rounded-xl shadow-lg border border-slate-200 p-3"
              >
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                    <Zap className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">99.9% Uptime</p>
                    <p className="text-[10px] text-slate-500">Enterprise-grade</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>

        {/* Scroll Indicator */}
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
        >
          <div className="h-6 w-10 rounded-full border-2 border-slate-300 flex items-start justify-center p-1">
            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="h-1.5 w-1.5 rounded-full bg-slate-400"
            />
          </div>
        </motion.div>
      </section>

      {/* Social Proof - Client Logos */}
      <section className="py-12 bg-white border-y border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-slate-500 mb-8">
            Trusted by leading healthcare providers across Albania
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-12 opacity-60">
            {CLIENT_LOGOS.map((logo) => (
              <div
                key={logo}
                className="text-lg font-semibold text-slate-400 hover:text-slate-600 transition-colors"
              >
                {logo}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 lg:py-28 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <span className="text-sky-600 font-semibold text-sm uppercase tracking-wider">
              {t('landing.features_badge')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2 mb-4">
              {t('landing.features_title')}
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-base leading-relaxed">
              {t('landing.features_subtitle')}
            </p>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.titleKey}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="group bg-white border border-slate-200 shadow-sm hover:shadow-lg hover:border-sky-300 rounded-2xl p-6 transition-all duration-300"
                >
                  <div className="mb-4 inline-flex rounded-xl bg-sky-50 p-3 group-hover:bg-sky-100 transition-colors">
                    <Icon className="h-6 w-6 text-sky-500 group-hover:text-sky-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    {t(feature.titleKey)}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{t(feature.descKey)}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {STATS.map((stat) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.labelKey}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  className="bg-white border border-slate-200 shadow-sm rounded-2xl p-6 text-center hover:shadow-md transition-shadow"
                >
                  <div className="inline-flex rounded-xl bg-sky-50 p-2.5 mb-3">
                    <Icon className="h-5 w-5 text-sky-500" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold text-slate-900 mb-1">
                    {stat.value}
                  </div>
                  <div className="text-sm text-slate-500">{t(stat.labelKey)}</div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="text-sky-600 font-semibold text-sm uppercase tracking-wider">
              Testimonials
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2 mb-4">
              Trusted by healthcare professionals
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-base leading-relaxed">
              See what clinic owners and doctors are saying about Kartela
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {TESTIMONIALS.map((testimonial, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(5)].map((_, j) => (
                    <svg
                      key={j}
                      className="h-5 w-5 text-amber-400"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <p className="text-slate-700 mb-4 leading-relaxed">&ldquo;{testimonial.quote}&rdquo;</p>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-sky-100 flex items-center justify-center">
                    <span className="text-sm font-semibold text-sky-600">
                      {testimonial.name.split(' ').map(n => n[0]).join('')}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{testimonial.name}</p>
                    <p className="text-xs text-slate-500">{testimonial.role}</p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600">
                    <Zap className="h-4 w-4" />
                    {testimonial.metric}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="py-20 lg:py-28 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <span className="text-sky-600 font-semibold text-sm uppercase tracking-wider">
                {t('landing.security_badge')}
              </span>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2 mb-6">
                {t('landing.security_title')}
              </h2>
              <p className="text-slate-600 mb-8 leading-relaxed text-base">
                {t('landing.security_subtitle')}
              </p>
              <div className="space-y-4">
                {SECURITY_FEATURES.map((itemKey) => (
                  <div key={itemKey} className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                    <span className="text-sm text-slate-700">{t(itemKey)}</span>
                  </div>
                ))}
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="relative"
            >
              <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50">
                    <Lock className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{t('landing.security_card_title')}</div>
                    <div className="text-xs text-slate-500">{t('landing.security_card_subtitle')}</div>
                  </div>
                </div>
                <div className="space-y-3">
                  {SECURITY_STATS.map((item) => (
                    <div
                      key={item.labelKey}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-4 py-2.5"
                    >
                      <span className="text-sm text-slate-600">{t(item.labelKey)}</span>
                      <span className="text-xs font-medium text-emerald-600">{t(item.statusKey)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 lg:py-28 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <span className="text-sky-600 font-semibold text-sm uppercase tracking-wider">
              {t('landing.pricing_badge')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2 mb-4">
              {t('landing.pricing_title')}
            </h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-base leading-relaxed">
              {t('landing.pricing_subtitle')}
            </p>
          </motion.div>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {PLANS.map((plan, i) => (
              <motion.div
                key={plan.nameKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                className={`relative rounded-2xl border p-6 ${
                  plan.popular
                    ? 'border-sky-300 bg-sky-50 shadow-md scale-105'
                    : 'border-slate-200 bg-white shadow-sm hover:shadow-md'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-sky-500 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                    {t('landing.plan_popular')}
                  </div>
                )}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-slate-900">{t(plan.nameKey)}</h3>
                  <p className="text-sm text-slate-500 mt-1">{t(plan.descKey)}</p>
                </div>
                <div className="mb-6">
                  <span className="text-4xl font-bold text-slate-900">{plan.price}</span>
                  <span className="text-sm text-slate-500 ml-1">{t('landing.plan_period_month')}</span>
                </div>
                <ul className="space-y-3 mb-6">
                  {plan.features.map((f) => (
                    <li key={f.key} className="flex items-center gap-2 text-sm text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                      {f.count !== undefined
                        ? t(f.key, { count: f.count })
                        : f.size
                          ? t(f.key, { size: f.size })
                          : t(f.key)}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/register"
                  className={`block w-full text-center rounded-xl py-2.5 text-sm font-semibold transition-all hover:scale-105 ${
                    plan.popular
                      ? 'bg-sky-500 text-white hover:bg-sky-600 shadow-sm shadow-sky-500/25'
                      : 'bg-white border-2 border-sky-200 text-sky-700 hover:border-sky-400'
                  }`}
                >
                  {t('landing.start_free_trial')}
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28 bg-gradient-to-br from-sky-50 to-emerald-50">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
            {t('landing.cta_title')}
          </h2>
          <p className="text-slate-600 mb-8 max-w-2xl mx-auto text-base leading-relaxed">
            {t('landing.cta_subtitle')}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-sky-500/25 hover:bg-sky-600 transition-all hover:scale-105"
            >
              {t('landing.start_free_trial')} <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-200 bg-white px-8 py-3.5 text-base font-semibold text-sky-700 hover:border-sky-400 transition-all hover:scale-105"
            >
              {t('landing.sign_in')}
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer id="contact" className="bg-slate-900 text-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            <div className="md:col-span-2">
              <Logo size="md" showText className="mb-4" />
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                {t('landing.footer_about')}
              </p>
              <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-sm text-slate-400">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-sky-400" />
                  {t('landing.footer_location')}
                </div>
                <div className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-sky-400" />
                  {t('landing.footer_support')}
                </div>
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">{t('landing.footer_platform')}</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <Link href="/login" className="hover:text-sky-400 transition-colors">
                    {t('landing.sign_in')}
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-sky-400 transition-colors">
                    {t('landing.footer_register_clinic')}
                  </Link>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-sky-400 transition-colors">
                    {t('landing.nav_pricing')}
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-sky-400 transition-colors">
                    {t('landing.nav_features')}
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <Link href="/about" className="hover:text-sky-400 transition-colors">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/blog" className="hover:text-sky-400 transition-colors">
                    Blog
                  </Link>
                </li>
                <li>
                  <Link href="/help" className="hover:text-sky-400 transition-colors">
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-sky-400 transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">{t('landing.footer_legal')}</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <Link href="/terms" className="hover:text-sky-400 transition-colors">
                    {t('landing.footer_terms')}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-sky-400 transition-colors">
                    {t('landing.footer_privacy')}
                  </Link>
                </li>
                <li>
                  <Link href="/gdpr" className="hover:text-sky-400 transition-colors">
                    {t('landing.footer_gdpr')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              © {new Date().getFullYear()} Kartela.al. {t('landing.footer_rights')}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              {t('landing.footer_compliant')}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
