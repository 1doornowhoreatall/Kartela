'use client';

import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  ArrowRight, 
  HeartPulse, 
  Shield, 
  Users, 
  Globe, 
  Target,
  CheckCircle2,
  Mail,
  MapPin,
  Phone
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

const TEAM = [
  {
    name: 'Dr. Arben Krasniqi',
    role: 'Founder & CEO',
    bio: 'Former clinical director with 15 years of healthcare experience in Albania.',
  },
  {
    name: 'Elira Hoxha',
    role: 'Head of Product',
    bio: 'Product leader specializing in healthcare technology and user experience.',
  },
  {
    name: 'Mentor Gashi',
    role: 'CTO',
    bio: 'Full-stack engineer with expertise in scalable healthcare systems.',
  },
  {
    name: 'Dr. Elira Hoxha',
    role: 'Chief Medical Officer',
    bio: 'Practicing physician ensuring clinical workflows are intuitive and effective.',
  },
];

const VALUES = [
  {
    icon: HeartPulse,
    title: 'Patient-Centered',
    description: 'Every feature we build starts with the question: how does this help patients get better care?',
  },
  {
    icon: Shield,
    title: 'Security First',
    description: 'Healthcare data demands the highest security standards. We never compromise on privacy.',
  },
  {
    icon: Target,
    title: 'Simplicity',
    description: 'Complex healthcare workflows should feel simple. We obsess over intuitive design.',
  },
  {
    icon: Globe,
    title: 'Local Focus',
    description: 'Built specifically for Albanian healthcare regulations and workflows.',
  },
];

export default function AboutPage() {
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
                Features
              </Link>
              <Link href="/#pricing" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Pricing
              </Link>
              <Link href="/about" className="text-sm font-medium text-sky-600">
                About
              </Link>
              <Link href="/contact" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Contact
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-all"
              >
                Get Started <ArrowRight className="h-4 w-4" />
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
            className="max-w-3xl"
          >
            <h1 className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6">
              Modernizing healthcare{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-emerald-600">
                in Albania
              </span>
            </h1>
            <p className="text-lg text-slate-600 mb-8 leading-relaxed">
              We believe every healthcare provider deserves an EMR system that works for them, not against them.
              Founded by clinicians and engineers, Kartela is built to solve the real challenges of running a
              modern medical practice in Albania.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Mission */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-3xl font-bold text-slate-900 mb-6">Our Mission</h2>
              <p className="text-slate-600 leading-relaxed mb-6">
                To provide Albanian healthcare providers with a world-class EMR platform that simplifies clinical
                workflows, ensures fiscal compliance, and ultimately improves patient outcomes.
              </p>
              <p className="text-slate-600 leading-relaxed">
                We started Kartela because we saw clinics struggling with outdated systems, paper records, and
                complex fiscal requirements. Our platform eliminates these pain points while meeting the highest
                standards of security and compliance.
              </p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="grid grid-cols-2 gap-4"
            >
              <div className="bg-sky-50 rounded-2xl p-6 text-center">
                <p className="text-3xl font-bold text-sky-600 mb-2">50+</p>
                <p className="text-sm text-slate-600">Active Clinics</p>
              </div>
              <div className="bg-emerald-50 rounded-2xl p-6 text-center">
                <p className="text-3xl font-bold text-emerald-600 mb-2">10,000+</p>
                <p className="text-sm text-slate-600">Patients Managed</p>
              </div>
              <div className="bg-violet-50 rounded-2xl p-6 text-center">
                <p className="text-3xl font-bold text-violet-600 mb-2">100,000+</p>
                <p className="text-sm text-slate-600">Prescriptions</p>
              </div>
              <div className="bg-amber-50 rounded-2xl p-6 text-center">
                <p className="text-3xl font-bold text-amber-600 mb-2">99.9%</p>
                <p className="text-sm text-slate-600">Uptime</p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Our Values</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              The principles that guide every decision we make
            </p>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {VALUES.map((value, i) => {
              const Icon = value.icon;
              return (
                <motion.div
                  key={value.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200"
                >
                  <div className="inline-flex rounded-xl bg-sky-50 p-3 mb-4">
                    <Icon className="h-6 w-6 text-sky-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">{value.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{value.description}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Our Team</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              Healthcare professionals and engineers working together
            </p>
          </motion.div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {TEAM.map((member, i) => (
              <motion.div
                key={member.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 text-center"
              >
                <div className="h-20 w-20 rounded-full bg-sky-100 flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl font-bold text-sky-600">
                    {member.name.split(' ').map(n => n[0]).join('')}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mb-1">{member.name}</h3>
                <p className="text-sm text-sky-600 font-medium mb-3">{member.role}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{member.bio}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-slate-900 mb-4">
            Join the future of healthcare
          </h2>
          <p className="text-slate-600 mb-8 max-w-2xl mx-auto">
            Experience how Kartela can transform your practice. Start your free trial today.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-8 py-3.5 text-base font-semibold text-white shadow-lg hover:bg-sky-600 transition-all"
            >
              Start Free Trial <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border-2 border-sky-200 bg-white px-8 py-3.5 text-base font-semibold text-sky-700 hover:border-sky-400 transition-all"
            >
              Contact Us
            </Link>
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
