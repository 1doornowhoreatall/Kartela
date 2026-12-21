'use client';

import Link from 'next/link';
import {
  ArrowRight,
  HeartPulse,
  Shield,
  Target,
  Globe,
  CheckCircle2,
  Clock,
  XCircle,
  Server,
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

const VALUES = [
  {
    icon: HeartPulse,
    title: 'Clinical workflow first',
    description:
      'Patient records, SOAP notes, appointments, prescriptions and billing are the core of Kartela. We improve those before adding anything new.',
  },
  {
    icon: Shield,
    title: 'Isolation by default',
    description:
      'Each clinic is a separate tenant. PostgreSQL row-level security, role-based access, MFA, audit logging and immutable finalized records are part of the product, not an add-on.',
  },
  {
    icon: Target,
    title: 'Honest pricing',
    description:
      'The free plan is free, with no time limit and no card. Paid plans are activated after a call while online checkout is being finished. No hidden fees, no fake discounts.',
  },
  {
    icon: Globe,
    title: 'Built for Albania',
    description:
      'The interface is available in Albanian and English, and our roadmap prioritises DPT fiscalization and AKSHI integration. Those integrations are not live yet — we will say so when they are.',
  },
];

export default function AboutPage() {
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
            <Link href="/about" className="text-sm font-medium text-sky-600">About</Link>
            <Link href="/contact" className="text-sm font-medium text-slate-600 hover:text-sky-600">Contact</Link>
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

      <section className="bg-gradient-to-br from-sky-50 to-emerald-50 pb-20 pt-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-3 py-1 text-xs font-semibold text-sky-700">
              About Kartela
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Clinic software, built honestly for Albania
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              Kartela is an early-stage electronic medical record system for Albanian clinics. We
              are building it with the clinics that use it, and we would rather tell you what is
              not ready than pretend it is.
            </p>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.3fr_0.7fr] lg:px-8">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Why we&apos;re building Kartela</h2>
            <div className="mt-5 space-y-4 text-base leading-relaxed text-slate-600">
              <p>
                Albanian clinics often run on paper, spreadsheets, and software designed for other
                countries. That makes routine work slower: finding a patient record, tracking a
                lab order, writing a prescription, or reconciling an invoice.
              </p>
              <p>
                We started with the clinical basics: a structured patient record, SOAP notes,
                appointments, prescriptions, and billing. Those are live today. Around them we
                added the controls a clinic needs: separate roles, tenant isolation, audit logs,
                MFA, and database-level protection for finalized records.
              </p>
              <p>
                We are not claiming to be a finished national platform. Telemedicine, AI
                assistance, DPT fiscalization, AKSHI e-signature, PACS and SMS delivery are not
                live yet. We will describe them as &ldquo;coming&rdquo; until they actually work.
              </p>
            </div>
          </div>
          <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Server className="h-4 w-4 text-sky-600" /> Where the data lives
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Kartela runs on a dedicated virtual server in Istanbul, Turkey (YottaSrc), with
              Cloudflare at the edge. Backups are taken locally every day and restores are tested
              against a throwaway database.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Offsite encrypted backups and a compliance certification programme are not in place
              yet. We do not hold ISO 27001 certification and we are not going to claim it.
            </p>
            <Link
              href="/contact?inquiry=privacy"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 hover:text-sky-700"
            >
              Ask a privacy question <ArrowRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      </section>

      <section className="bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900">What guides our decisions</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Four principles we use when deciding what to build, and what to say no to.
          </p>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <div key={value.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-4 inline-flex rounded-xl bg-sky-50 p-3">
                    <Icon className="h-6 w-6 text-sky-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{value.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{value.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Live today
              </div>
              <ul className="mt-3 space-y-2 text-sm text-emerald-900">
                <li>Patient records, SOAP notes, visit history</li>
                <li>Appointments, calendar, availability, waiting room</li>
                <li>Prescriptions with local signing and locking</li>
                <li>Billing, lab orders and imaging orders (paid plans)</li>
                <li>Roles, MFA, audit log, row-level tenant isolation</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <Clock className="h-4 w-4 text-amber-600" /> In progress
              </div>
              <ul className="mt-3 space-y-2 text-sm text-amber-900">
                <li>DPT fiscalization and AKSHI e-signature</li>
                <li>Telemedicine video visits</li>
                <li>AI assistance</li>
                <li>SMS delivery and PACS integration</li>
                <li>Offsite encrypted backups</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <XCircle className="h-4 w-4 text-slate-500" /> We do not claim
              </div>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li>ISO 27001 certification</li>
                <li>Full GDPR or DPT compliance</li>
                <li>A 99.9% uptime guarantee</li>
                <li>Customer logos or testimonials we do not have</li>
                <li>Native mobile apps</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-gradient-to-br from-sky-50 to-emerald-50 py-16">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold text-slate-900">Start with the free plan</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            No card required, no 14-day countdown. Upgrade only if you need billing, labs or
            imaging.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-600"
            >
              Create free account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-7 py-3 text-sm font-semibold text-sky-700 hover:border-sky-400"
            >
              Talk to us
            </Link>
          </div>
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
