'use client';

import { useState } from 'react';
import { LanguageSwitch } from '@/components/ui/language-switch';

export default function PrivacyPage() {
  const [lang, setLang] = useState<'sq' | 'en'>('sq');

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold">
            {lang === 'sq' ? 'Politika e Privatësisë' : 'Privacy Policy'}
          </h1>
          <LanguageSwitch currentLang={lang} onChange={setLang} />
        </div>
        <p className="text-slate-400 mb-6">
          {lang === 'sq' ? 'Përditësuar së fundmi:' : 'Last updated:'} 15 qershor 2026
        </p>
        <div className="prose prose-invert prose-slate max-w-none">
          {lang === 'sq' ? (
            <>
              <h2 className="text-xl font-semibold mt-8 mb-4">1. Hyrje</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al është e përkushtuar të mbrojë privatësinë tuaj dhe të pacientëve tuaj. Kjo Politikë
                Privatësie shpjegon se si mbledhim, përdorim, zbulojmë dhe mbrojmë informacionin tuaj.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">2. Informacioni që Mbledhim</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Informacioni i klinikës dhe stafit (emra, të dhëna kontakti, NIPT)</li>
                <li>Regjistrat shëndetësorë të pacientëve (me pëlqimin tuaj të qartë si kontrollues i të dhënave)</li>
                <li>Të dhëna përdorimi dhe regjistra sistemi për mirëmbajtjen e platformës</li>
                <li>Informacion pagese për faturimin e abonimeve</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">3. Si e Përdorim Informacionin tuaj</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Ofruar dhe mirëmbajtur platformën EMR</li>
                <li>Procesuar pagesat dhe menaxhuar abonimet</li>
                <li>Dërguar njoftime shërbimi dhe përditësime</li>
                <li>Siguruar sigurinë dhe parandaluar mashtrimet</li>
                <li>Zbatuar rregulloret shqiptare të kujdesit shëndetësor</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">4. Siguria e të Dhënave</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Enkriptim end-to-end për të dhënat në transmetim (TLS 1.3)</li>
                <li>Siguri nivel-rresht në PostgreSQL</li>
                <li>Mbështetje për autentikim me shumë faktorë</li>
                <li>Backup të automatizuar të rregullt</li>
                <li>Regjistrim auditimi për çdo akses të dhënash</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">5. Të Drejtat tuaja (GDPR)</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Hyni në të dhënat tuaja personale</li>
                <li>Kërkoni korrigjimin e të dhënave të pasakta</li>
                <li>Kërkoni fshirjen e të dhënave tuaja</li>
                <li>Eksportoni të dhënat tuaja në një format të përdorshëm</li>
                <li>Kundërshtoni përpunimin e të dhënave tuaja</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">6. Na Kontaktoni</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Për çështje të privatësisë, kontaktoni Zyrtarin tonë të Mbrojtjes së të Dhënave në privacy@kartela.al.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold mt-8 mb-4">1. Introduction</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al is committed to protecting your privacy and the privacy of your patients.
                This Privacy Policy explains how we collect, use, disclose, and safeguard your information.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">2. Information We Collect</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Clinic and staff information (names, contact details, NIPT)</li>
                <li>Patient health records (with your explicit consent as data controller)</li>
                <li>Usage data and system logs for platform maintenance</li>
                <li>Payment information for subscription billing</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">3. How We Use Your Information</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Provide and maintain the EMR platform</li>
                <li>Process payments and manage subscriptions</li>
                <li>Send service notifications and updates</li>
                <li>Ensure security and prevent fraud</li>
                <li>Comply with Albanian healthcare regulations</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">4. Data Security</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>End-to-end encryption for data in transit (TLS 1.3)</li>
                <li>Row-level security in PostgreSQL</li>
                <li>Multi-factor authentication support</li>
                <li>Regular automated backups</li>
                <li>Audit logging for all data access</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">5. Your Rights (GDPR)</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Access your personal data</li>
                <li>Request correction of inaccurate data</li>
                <li>Request deletion of your data</li>
                <li>Export your data in a portable format</li>
                <li>Object to processing of your data</li>
              </ul>

              <h2 className="text-xl font-semibold mt-8 mb-4">6. Contact Us</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                For privacy-related inquiries, contact our Data Protection Officer at privacy@kartela.al.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
