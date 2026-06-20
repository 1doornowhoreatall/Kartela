'use client';

import { useState } from 'react';
import { LanguageSwitch } from '@/components/ui/language-switch';

export default function TermsPage() {
  const [lang, setLang] = useState<'sq' | 'en'>('sq');

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold">
            {lang === 'sq' ? 'Kushtet e Shërbimit' : 'Terms of Service'}
          </h1>
          <LanguageSwitch currentLang={lang} onChange={setLang} />
        </div>
        <p className="text-slate-400 mb-6">
          {lang === 'sq' ? 'Përditësuar së fundmi:' : 'Last updated:'} 15 qershor 2026
        </p>
        <div className="prose prose-invert prose-slate max-w-none">
          {lang === 'sq' ? (
            <>
              <h2 className="text-xl font-semibold mt-8 mb-4">1. Pranimi i Kushteve</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Duke hyrë ose përdorur Kartela.al, ju pranoni të jeni të lidhur nga këto Kushte të Shërbimit.
                Nuk jeni dakord? Ju lutemi mos e përdorni platformën tonë.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">2. Përshkrimi i Shërbimit</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al ofron një platformë regjistrash elektronike mjekësore (EMR) për klinikat shëndetësore
                në Shqipëri. Shërbimet tona përfshijnë menaxhimin e pacientëve, planifikimin e takimeve,
                menaxhimin e recetave, faturimin dhe integrimin laboratorik.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">3. Llogaritë e Përdoruesve</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Ju jeni përgjegjës për ruajtjen e konfidencialitetit të kredencialeve të llogarisë tuaj.
                Ju pranoni të na njoftoni menjëherë për çdo akses të paautorizuar në llogarinë tuaj.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">4. Mbrojtja e të Dhënave</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Ne respektojmë ligjet shqiptare të mbrojtjes së të dhënave dhe rregulloret e GDPR.
                Të dhënat e pacientëve janë të enkriptuara dhe të mbrojtuara me siguri nivel-rresht.
                Ju jeni përgjegjës për të siguruar që përdorimi juaj i platformës është në përputhje me të gjitha
                rregulloret e kujdesit shëndetësor në fuqi.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">5. Abonimet dhe Pagesat</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Abonimet faturohen përpara çdo muaji ose çdo viti. Ju mund të anuloni abonimin tuaj në çdo kohë.
                Rimbursimet jepen në përputhje me ligjet shqiptare të mbrojtjes së konsumatorit.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">6. Kufizimi i Përgjegjësisë</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al ofrohet &quot;as-is&quot; pa garanci të çdo lloji. Nuk jemi përgjegjës për dëme indirekte,
                aksidentale ose pasuese që rrjedhin nga përdorimi juaj i platformës.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">7. Kontakti</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Për pyetje rreth këtyre kushteve, na kontaktoni në support@kartela.al.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xl font-semibold mt-8 mb-4">1. Acceptance of Terms</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                By accessing or using Kartela.al, you agree to be bound by these Terms of Service.
                If you do not agree, please do not use our platform.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">2. Description of Service</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al provides an electronic medical records (EMR) platform for healthcare
                clinics in Albania. Our services include patient management, appointment scheduling,
                prescription management, billing, and laboratory integration.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">3. User Accounts</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                You are responsible for maintaining the confidentiality of your account credentials.
                You agree to notify us immediately of any unauthorized access to your account.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">4. Data Protection</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                We comply with Albanian data protection laws and GDPR regulations. Patient data
                is encrypted and protected by row-level security. You are responsible for ensuring
                your use of the platform complies with all applicable healthcare regulations.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">5. Subscription and Payments</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Subscriptions are billed in advance on a monthly or yearly basis. You may cancel
                your subscription at any time. Refunds are provided in accordance with Albanian
                consumer protection laws.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">6. Limitation of Liability</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Kartela.al is provided &quot;as is&quot; without warranties of any kind. We are not liable
                for any indirect, incidental, or consequential damages arising from your use of the platform.
              </p>

              <h2 className="text-xl font-semibold mt-8 mb-4">7. Contact</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                For questions about these terms, contact us at support@kartela.al.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
