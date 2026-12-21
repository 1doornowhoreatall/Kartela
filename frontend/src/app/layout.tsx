import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { AppProviders } from '@/components/providers/app-providers';
import { OrganizationSchema, SoftwareAppSchema } from '@/components/seo/structured-data';
import '../styles/globals.css';

const BASE_URL = 'https://kartela.al';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),

  // ── Primary Meta ──────────────────────────────────────────────────────
  title: {
    template: '%s | Kartela EMR — Platforma Mjekësore Shqiptare',
    default: 'Kartela EMR — Platforma Kombëtare Shëndetësore e Shqipërisë',
  },
  description:
    'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare. Menaxhoni pacientët, shënimet SOAP, recetat, faturimin dhe pajtueshmërinë me Fiskalizimin — të gjitha në një zgjidhje të sigurt cloud.',
  keywords: [
    'EMR Shqipëri', 'regjistra mjekësore elektronike', 'software klinike',
    'menaxhim pacientësh', 'recetë elektronike Shqipëri', 'Fiskalizimi',
    'faturim klinike', 'SaaS shëndetësi', 'platformë mjekësore',
    'klinika Tiranë', 'GDPR shëndetësi', 'telemedicinë Shqipëri',
    'regjistra elektronike mjekësore', 'EMR software Albania',
    'electronic health records Albania', 'practice management Albania',
  ],
  authors: [{ name: 'Kartela.al', url: BASE_URL }],
  creator: 'Kartela.al',
  publisher: 'Kartela.al',

  // ── Geo Tags ──────────────────────────────────────────────────────────
  alternates: {
    canonical: BASE_URL,
    languages: {
      'sq': BASE_URL,
      'sq-AL': BASE_URL,
      'en': `${BASE_URL}/en`,
    },
  },
  category: 'healthcare',
  classification: 'Healthcare Software',

  // ── Open Graph ────────────────────────────────────────────────────────
  openGraph: {
    type: 'website',
    locale: 'sq_AL',
    alternateLocale: ['en_US'],
    url: BASE_URL,
    siteName: 'Kartela EMR',
    title: 'Kartela EMR — Platforma Kombëtare Shëndetësore e Shqipërisë',
    description:
      'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare — me Fiskalizim të integruar.',
    images: [
      {
        url: '/assets/kartela-logo.png',
        width: 512,
        height: 512,
        alt: 'Logoja e Kartela EMR — Platformë Mjekësore Shqiptare',
      },
    ],
    countryName: 'Albania',
  },

  // ── Twitter Card ──────────────────────────────────────────────────────
  twitter: {
    card: 'summary_large_image',
    site: '@kartela_al',
    creator: '@kartela_al',
    title: 'Kartela EMR — Regjistra Mjekësore Elektronike për Shqipërinë',
    description:
      'Platforma SaaS për klinikat shqiptare me Fiskalizim të integruar. Provë 14-ditore falas.',
    images: ['/assets/kartela-logo.png'],
  },

  // ── Robots ────────────────────────────────────────────────────────────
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

  // ── Icons ─────────────────────────────────────────────────────────────
  icons: {
    icon: '/assets/kartela-logo.png',
    apple: '/assets/kartela-logo.png',
  },

  // ── PWA Manifest ──────────────────────────────────────────────────────
  manifest: '/manifest.json',

  // ── Verification ──────────────────────────────────────────────────────
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },

  // ── Other ─────────────────────────────────────────────────────────────
  applicationName: 'Kartela EMR',
  generator: 'Kartela.al',
  referrer: 'origin-when-cross-origin',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0ea5e9' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1011' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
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

  // Nonce plumbing (audit finding FE-01, cycle 3): middleware sets a nonce-based CSP
  // on the request headers. Extract the nonce so client libraries that inject inline
  // scripts (next-themes) can be allowed by the policy.
  const cspHeader = headersList.get('content-security-policy') || '';
  const cspNonce = cspHeader.match(/script-src[^;]*'nonce-([A-Za-z0-9+/_=-]+)'/)?.[1];

  return (
    <html lang={detectedLang} suppressHydrationWarning>
      <head>
        {/* Geo tags */}
        <meta name="geo.region" content="AL" />
        <meta name="geo.placename" content="Tiranë" />
        <meta name="geo.position" content="41.3275;19.8187" />
        <meta name="ICBM" content="41.3275, 19.8187" />

        {/* Language alternates */}
        <link rel="alternate" hrefLang="sq" href={BASE_URL} />
        <link rel="alternate" hrefLang="sq-AL" href={BASE_URL} />
        <link rel="alternate" hrefLang="en" href={`${BASE_URL}/en`} />
        <link rel="alternate" hrefLang="x-default" href={BASE_URL} />

        {/* Structured data */}
        <OrganizationSchema />
        <SoftwareAppSchema />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AppProviders detectedLang={detectedLang} nonce={cspNonce}>{children}</AppProviders>
      </body>
    </html>
  );
}
