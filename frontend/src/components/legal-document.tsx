'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { LanguageSwitch } from '@/components/ui/language-switch';

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

type Props = {
  titleSq: string;
  titleEn: string;
  updatedSq: string;
  updatedEn: string;
  sectionsSq: LegalSection[];
  sectionsEn: LegalSection[];
};

export default function LegalDocument({
  titleSq,
  titleEn,
  updatedSq,
  updatedEn,
  sectionsSq,
  sectionsEn,
}: Props) {
  const [lang, setLang] = useState<'sq' | 'en'>('sq');
  const sections = lang === 'sq' ? sectionsSq : sectionsEn;

  return (
    <div className="min-h-screen bg-[#0a0f1a] py-16 text-white sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-sky-400"
            >
              <ArrowLeft className="h-4 w-4" /> Kartela.al
            </Link>
            <h1 className="text-3xl font-bold">{lang === 'sq' ? titleSq : titleEn}</h1>
          </div>
          <LanguageSwitch currentLang={lang} onChange={setLang} />
        </div>

        <p className="mb-3 text-sm text-slate-400">
          {lang === 'sq' ? 'Përditësuar së fundmi:' : 'Last updated:'}{' '}
          {lang === 'sq' ? updatedSq : updatedEn}
        </p>
        <p className="mb-8 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-200">
          {lang === 'sq'
            ? 'Kartela është në akses të hershëm. Ky dokument është një përshkrim i sinqertë i praktikave tona të sotme dhe duhet të rishikohet nga një jurist para përdorimit në shkallë të gjerë. Nuk përbën këshillë juridike.'
            : 'Kartela is in early access. This document is an honest description of our current practices and should be reviewed by a lawyer before wider use. It is not legal advice.'}
        </p>

        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mb-3 text-[15px] leading-relaxed text-slate-300">
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mb-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-slate-300">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-slate-700 bg-slate-900/60 p-5 text-sm leading-relaxed text-slate-300">
          {lang === 'sq' ? (
            <>
              Pyetje për këtë dokument? Përdorni{' '}
              <Link href="/contact?inquiry=privacy" className="font-semibold text-sky-400 hover:underline">
                formularin e kontaktit
              </Link>
              . Nuk kemi ende linjë telefoni apo adresë email mbështetjeje të publikuar.
            </>
          ) : (
            <>
              Questions about this document? Use the{' '}
              <Link href="/contact?inquiry=privacy" className="font-semibold text-sky-400 hover:underline">
                contact form
              </Link>
              . We do not yet have a public phone line or support email address.
            </>
          )}
        </div>
      </div>
    </div>
  );
}
