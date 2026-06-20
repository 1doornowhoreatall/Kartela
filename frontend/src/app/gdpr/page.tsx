'use client';

import { useState } from 'react';
import { LanguageSwitch } from '@/components/ui/language-switch';

export default function GdprPage() {
  const [lang, setLang] = useState<'sq' | 'en'>('sq');

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold">
            {lang === 'sq' ? 'Pajtueshmëria me GDPR' : 'GDPR Compliance'}
          </h1>
          <LanguageSwitch currentLang={lang} onChange={setLang} />
        </div>
        <p className="text-slate-400 mb-6">
          {lang === 'sq' ? 'Përditësuar së fundmi:' : 'Last updated:'} 15 qershor 2026
        </p>
        <div className="prose prose-invert prose-slate max-w-none">
          {lang === 'sq' ? (
            <>
              <p className="text-slate-400 mb-6">
                Kartela.al është e përkushtuar për pajtueshmëri të plotë me GDPR dhe legjislacionin shqiptar
                të mbrojtjes së të dhënave.
              </p>
              <h2 className="text-xl font-semibold mt-8 mb-4">Kontrolluesi dhe Përpunuesi i të Dhënave</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Klinika juaj vepron si Kontrollues i të Dhënave për të dhënat e pacientëve. Kartela.al vepron
                si Përpunues i të Dhënave, duke i përpunuar ato në emrin tuaj sipas marrëveshjes sonë.
              </p>
              <h2 className="text-xl font-semibold mt-8 mb-4">Masa Teknike</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Enkriptim i të dhënave në pushim dhe në transmetim</li>
                <li>Kontroll aksesi bazuar në role (RBAC)</li>
                <li>Gjurma automatike auditimi për çdo akses të dhënash</li>
                <li>Aftësi të sigurta fshirjeje të dhënash</li>
                <li>Vlerësime të rregullta të sigurisë</li>
              </ul>
              <h2 className="text-xl font-semibold mt-8 mb-4">Të Drejtat e Subjekteve të të Dhënave</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Platforma jonë mbështet të gjitha të drejtat e subjekteve të të dhënave sipas GDPR.
                Kontaktoni support@kartela.al për asistencë.
              </p>
            </>
          ) : (
            <>
              <p className="text-slate-400 mb-6">
                Kartela.al is committed to full compliance with the GDPR and Albanian data protection legislation.
              </p>
              <h2 className="text-xl font-semibold mt-8 mb-4">Data Controller & Processor</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Your clinic acts as the Data Controller for patient data. Kartela.al acts as the Data Processor,
                processing data on your behalf under the terms of our Data Processing Agreement.
              </p>
              <h2 className="text-xl font-semibold mt-8 mb-4">Technical Measures</h2>
              <ul className="list-disc list-inside text-slate-300 leading-relaxed mb-4 space-y-2">
                <li>Data encryption at rest and in transit</li>
                <li>Role-based access control (RBAC)</li>
                <li>Automated audit trails for all data access</li>
                <li>Secure data deletion capabilities</li>
                <li>Regular security assessments</li>
              </ul>
              <h2 className="text-xl font-semibold mt-8 mb-4">Data Subject Rights</h2>
              <p className="text-slate-300 leading-relaxed mb-4">
                Our platform supports all GDPR data subject rights including access, rectification,
                erasure, portability, and restriction of processing. Contact support@kartela.al for assistance.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
