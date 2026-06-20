'use client';

import { useState } from 'react';
import { LanguageSwitch } from '@/components/ui/language-switch';

interface LegalPageShellProps {
  titleEn: string;
  titleSq: string;
  lastUpdated: string;
  children: (lang: 'sq' | 'en') => React.ReactNode;
}

export function LegalPageShell({ titleEn, titleSq, lastUpdated, children }: LegalPageShellProps) {
  const [lang, setLang] = useState<'sq' | 'en'>('sq');

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold">{lang === 'sq' ? titleSq : titleEn}</h1>
          <LanguageSwitch currentLang={lang} onChange={setLang} />
        </div>
        <p className="text-slate-400 mb-6">
          {lang === 'sq' ? 'Përditësuar së fundmi:' : 'Last updated:'} {lastUpdated}
        </p>
        <div className="prose prose-invert prose-slate max-w-none">
          {children(lang)}
        </div>
      </div>
    </div>
  );
}
