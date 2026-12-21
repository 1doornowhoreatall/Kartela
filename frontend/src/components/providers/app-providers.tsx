'use client';

import { ThemeProvider } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { useState } from 'react';
import i18n from '@/lib/i18n';
import { ToastContainer } from '@/components/ui/toast-container';
import { LanguageDetector } from './language-detector';

export function AppProviders({ children, detectedLang, nonce }: { children: React.ReactNode; detectedLang?: string; nonce?: string }) {
  if (detectedLang && i18n.language !== detectedLang) {
    i18n.changeLanguage(detectedLang);
  }

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange nonce={nonce}>
        <QueryClientProvider client={queryClient}>
          <LanguageDetector />
          {children}
          <ToastContainer />
        </QueryClientProvider>
      </ThemeProvider>
    </I18nextProvider>
  );
}
