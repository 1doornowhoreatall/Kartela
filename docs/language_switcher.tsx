"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Globe, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const LANGUAGES = [
  { code: "sq", label: "Shqip", flag: "🇦🇱" },
  { code: "en", label: "English", flag: "🇬🇧" },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();

  const currentLang = LANGUAGES.find((lang) => lang.code === i18n.language) || LANGUAGES[0];

  const handleLanguageChange = (langCode: string) => {
    i18n.changeLanguage(langCode);
    
    // Support URL routing-based language changes if locale prefixes are used (e.g. /sq/dashboard)
    const segments = pathname.split("/");
    if (segments[1] === "sq" || segments[1] === "en") {
      segments[1] = langCode;
      router.push(segments.join("/"));
    } else {
      router.refresh();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="flex items-center gap-2 border-slate-200/80 bg-white/50 backdrop-blur-md hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-900 transition-all duration-200 shadow-sm"
        >
          <Globe className="h-4 w-4 text-slate-500 dark:text-slate-400 animate-pulse" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {currentLang.flag} {currentLang.label}
          </span>
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent 
        align="end" 
        className="w-40 border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 shadow-lg rounded-xl animate-in fade-in slide-in-from-top-2 duration-200"
      >
        {LANGUAGES.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleLanguageChange(lang.code)}
            className="flex items-center justify-between cursor-pointer px-3 py-2 text-sm text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-900/80 rounded-lg transition-colors"
          >
            <span className="flex items-center gap-2 font-medium">
              <span>{lang.flag}</span>
              <span>{lang.label}</span>
            </span>
            {i18n.language === lang.code && (
              <Check className="h-4 w-4 text-emerald-500" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
