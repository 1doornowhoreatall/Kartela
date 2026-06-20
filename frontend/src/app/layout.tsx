import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { AppProviders } from '@/components/providers/app-providers';
import '../styles/globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://kartela.al'),
  title: 'Kartela EMR — Platforma Kombëtare Shëndetësore e Shqipërisë',
  description:
    'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare. Menaxhoni pacientët, shënimet SOAP, recetat, faturimin dhe pajtueshmërinë me Fiskalizimin.',
  keywords: ['EMR', 'shëndetësi', 'Shqipëri', 'klinikë', 'regjistra mjekësore', 'recetë elektronike', 'Fiskalizimi'],
  authors: [{ name: 'Kartela.al', url: 'https://kartela.al' }],
  creator: 'Kartela.al',
  publisher: 'Kartela.al',
  openGraph: {
    type: 'website',
    locale: 'sq_AL',
    url: 'https://kartela.al',
    siteName: 'Kartela EMR',
    title: 'Kartela EMR — Platforma Kombëtare Shëndetësore e Shqipërisë',
    description: 'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare.',
    images: [
      {
        url: '/assets/kartela-logo.png',
        width: 512,
        height: 512,
        alt: 'Logoja e Kartela EMR',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kartela EMR — Platforma Kombëtare Shëndetësore e Shqipërisë',
    description: 'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare.',
    images: ['/assets/kartela-logo.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: '/assets/kartela-logo.png',
    apple: '/assets/kartela-logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0ea5e9',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const langCookie = cookieStore.get('i18nextLng');
  const headersList = await headers();
  const acceptLanguage = headersList.get('accept-language') || '';
  const browserLang = acceptLanguage.startsWith('sq') ? 'sq' : 'en';
  const detectedLang = langCookie?.value?.startsWith('sq') ? 'sq' : browserLang;

  return (
    <html lang={detectedLang} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AppProviders detectedLang={detectedLang}>{children}</AppProviders>
      </body>
    </html>
  );
}
