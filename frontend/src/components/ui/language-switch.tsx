'use client';

interface LanguageSwitchProps {
  currentLang: 'sq' | 'en';
  onChange: (lang: 'sq' | 'en') => void;
}

export function LanguageSwitch({ currentLang, onChange }: LanguageSwitchProps) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      {(['sq', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => onChange(lang)}
          className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
            currentLang === lang
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
