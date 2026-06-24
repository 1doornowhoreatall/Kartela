'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { 
  ArrowRight, 
  Search,
  ChevronDown,
  BookOpen,
  Video,
  MessageSquare,
  HelpCircle,
  Users,
  Settings,
  CreditCard,
  Shield,
  Zap
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

const CATEGORIES = [
  {
    icon: BookOpen,
    title: 'Getting Started',
    description: 'Learn the basics of using Kartela',
    helpKey: 'getting_started',
    articles: [
      { title: 'Quick Start Guide', description: 'Get up and running in 5 minutes' },
      { title: 'Setting Up Your Clinic', description: 'Configure your clinic profile and settings' },
      { title: 'Adding Team Members', description: 'Invite doctors, nurses, and staff' },
      { title: 'Patient Registration', description: 'Create and manage patient records' },
    ],
  },
  {
    icon: Users,
    title: 'Patient Management',
    description: 'Managing patient records and visits',
    helpKey: 'patient_mgmt',
    articles: [
      { title: 'Creating Patient Records', description: 'Add new patients to your system' },
      { title: 'Scheduling Appointments', description: 'Book and manage appointments' },
      { title: 'Clinical Notes (SOAP)', description: 'Document patient visits effectively' },
      { title: 'Patient History', description: 'View complete patient medical history' },
    ],
  },
  {
    icon: Settings,
    title: 'Clinical Features',
    description: 'Advanced clinical tools and workflows',
    helpKey: 'clinical',
    articles: [
      { title: 'Writing Prescriptions', description: 'Create and manage prescriptions' },
      { title: 'Lab Orders & Results', description: 'Order tests and track results' },
      { title: 'Imaging Integration', description: 'Connect with imaging centers' },
      { title: 'Telemedicine', description: 'Conduct virtual consultations' },
    ],
  },
  {
    icon: CreditCard,
    title: 'Billing & Payments',
    description: 'Invoice management and fiscal compliance',
    helpKey: 'billing',
    articles: [
      { title: 'Creating Invoices', description: 'Generate patient invoices' },
      { title: 'Fiscal Compliance', description: 'Meet Albanian fiscal requirements' },
      { title: 'Payment Processing', description: 'Accept and track payments' },
      { title: 'Financial Reports', description: 'View revenue and financial data' },
    ],
  },
  {
    icon: Shield,
    title: 'Security & Privacy',
    description: 'Data protection and access control',
    helpKey: 'security',
    articles: [
      { title: 'User Roles & Permissions', description: 'Control who can access what' },
      { title: 'Data Encryption', description: 'How we protect your data' },
      { title: 'Audit Trail', description: 'Track all system activity' },
      { title: 'GDPR Compliance', description: 'Meet data protection requirements' },
    ],
  },
  {
    icon: Zap,
    title: 'Integrations',
    description: 'Connect with other systems',
    helpKey: 'integrations',
    articles: [
      { title: 'API Documentation', description: 'Access the Kartela API' },
      { title: 'Fiscal Device Setup', description: 'Connect fiscal printers' },
      { title: 'Lab System Integration', description: 'Connect with laboratory systems' },
      { title: 'Insurance Portal', description: 'Submit claims to insurance providers' },
    ],
  },
];

const FAQS = [
  {
    question: 'How long does it take to get started?',
    answer: 'Most clinics are up and running within 30 minutes. Our quick start guide walks you through clinic setup, adding team members, and registering your first patient.',
  },
  {
    question: 'Is my data secure?',
    answer: 'Yes. We use bank-level encryption, role-based access control, and maintain full audit trails. Your data is backed up daily and stored in secure European data centers.',
  },
  {
    question: 'Can I try Kartela before purchasing?',
    answer: 'Absolutely. We offer a free 14-day trial with full access to all features. No credit card required. You can also use our forever-free plan with limited features.',
  },
  {
    question: 'Do you support Albanian fiscal requirements?',
    answer: 'Yes. Kartela is fully compliant with Albanian fiscal regulations. We integrate with all major fiscal printers and automatically generate the required fiscal documents.',
  },
  {
    question: 'Can I access Kartela on mobile?',
    answer: 'Yes. Kartela works on any device with a web browser - desktop, tablet, or mobile. We also offer a native mobile app for iOS and Android.',
  },
  {
    question: 'What if I need help?',
    answer: 'We offer multiple support channels: live chat during business hours, email support with 24-hour response time, phone support, and comprehensive documentation.',
  },
];

export default function HelpPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="flex-shrink-0">
              <Logo size="md" showText />
            </Link>
            <div className="hidden md:flex items-center gap-6">
              <Link href="/#features" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                {t('landing.nav_features', 'Features')}
              </Link>
              <Link href="/#pricing" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                {t('landing.nav_pricing', 'Pricing')}
              </Link>
              <Link href="/help" className="text-sm font-medium text-sky-600">
                {t('help.nav_help', 'Help')}
              </Link>
              <Link href="/contact" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                {t('landing.nav_contact', 'Contact')}
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                {t('landing.sign_in', 'Sign In')}
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-all"
              >
                {t('landing.get_started', 'Get Started')} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6">
              {t('help.hero_title', 'How can we help?')}
            </h1>
            <p className="text-lg text-slate-600 mb-8 leading-relaxed">
              {t('help.hero_subtitle', 'Search our knowledge base or browse categories to find the answers you need.')}
            </p>

            {/* Search Bar */}
            <div className="relative max-w-xl mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder={t('help.search_placeholder', 'Search for help articles...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-300 bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent text-sm"
              />
            </div>

            {/* Quick Links */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="text-sm text-slate-500">{t('help.popular_label', 'Popular:')}</span>
              {[t('help.quick_links.0', 'Quick Start'), t('help.quick_links.1', 'Patient Records'), t('help.quick_links.2', 'Fiscal Setup'), t('help.quick_links.3', 'API Docs')].map((topic, i) => (
                <button
                  key={i}
                  className="text-sm text-sky-600 hover:text-sky-700 font-medium"
                >
                  {topic}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-slate-900 mb-4">{t('help.browse_title', 'Browse by Topic')}</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              {t('help.browse_subtitle', 'Find detailed guides and tutorials organized by feature')}
            </p>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CATEGORIES.map((category, i) => {
              const Icon = category.icon;
              return (
                <motion.div
                  key={category.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
                >
                  <div className="inline-flex rounded-xl bg-sky-50 p-3 mb-4 group-hover:bg-sky-100 transition-colors">
                    <Icon className="h-6 w-6 text-sky-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">{t('help.categories.' + category.helpKey + '.title', category.title)}</h3>
                  <p className="text-sm text-slate-600 mb-4">{t('help.categories.' + category.helpKey + '.desc', category.description)}</p>
                  <ul className="space-y-2">
                    {category.articles.slice(0, 3).map((article) => (
                      <li key={article.title} className="flex items-center gap-2 text-sm text-slate-600 hover:text-sky-600">
                        <div className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                        {article.title}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-bold text-slate-900 mb-4">{t('help.faq_title', 'Frequently Asked Questions')}</h2>
            <p className="text-slate-600">
              {t('help.faq_subtitle', 'Quick answers to common questions')}
            </p>
          </motion.div>
          <div className="space-y-4">
            {FAQS.map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 text-left"
                >
                  <span className="text-sm font-semibold text-slate-900">{faq.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 text-slate-400 transition-transform ${
                      expandedFaq === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {expandedFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-gradient-to-br from-sky-50 to-emerald-50 rounded-2xl p-8 md:p-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-4">
              {t('help.cta_title', 'Still need help?')}
            </h2>
            <p className="text-slate-600 mb-6 max-w-2xl mx-auto">
              {t('help.cta_subtitle', 'Our support team is ready to assist you with any questions about Kartela.')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white hover:bg-sky-600 transition-all"
              >
                <MessageSquare className="h-4 w-4" />
                {t('help.cta_button', 'Contact Support')}
              </Link>
              <a
                href="mailto:support@kartela.al"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-200 bg-white px-6 py-3 text-sm font-semibold text-sky-700 hover:border-sky-400 transition-all"
              >
                Email Us
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <Logo size="sm" showText className="opacity-80" />
            <p className="text-sm text-slate-400">
              © {new Date().getFullYear()} Kartela.al. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
