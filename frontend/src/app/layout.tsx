import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { AppProviders } from '@/components/providers/app-providers';
import { OrganizationSchema, SoftwareAppSchema } from '@/components/seo/structured-data';
import '../styles/globals.css';

const BASE_URL = 'https://kartela.al';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),

  title: {
    template: '%s | Kartela EMR',
    default: 'Kartela EMR — Clinic software for Albania',
  },
  description:
    'Patient records, appointments, prescriptions and billing for Albanian clinics. Free plan available. Honest pricing and a clear roadmap — no fake certifications or 14-day trial.',
  keywords: [
    'EMR Shqipëri', 'regjistra mjekësore elektronike', 'software klinike',
    'menaxhim pacientësh', 'receta elektronike', 'faturim klinike',
    'menaxhim klinike', 'EMR software Albania', 'clinic software Albania',
    'electronic health records Albania', 'practice management Albania',
  ],
  authors: [{ name: 'Kartela.al', url: BASE_URL }],
  creator: 'Kartela.al',
  publisher: 'Kartela.al',

  alternates: {
    canonical: BASE_URL,
    languages: {
      'sq': BASE_URL,
      'sq-AL': BASE_URL,
      'x-default': BASE_URL,
    },
  },
  category: 'healthcare',
  classification: 'Healthcare Software',

  openGraph: {
    type: 'website',
    locale: 'sq_AL',
    alternateLocale: ['en_US'],
    url: BASE_URL,
    siteName: 'Kartela EMR',
    title: 'Kartela EMR — Clinic software for Albania',
    description:
      'Patient records, appointments, prescriptions and billing for Albanian clinics. Free plan available; paid plans activated after onboarding.',
    images: [
      {
        url: '/assets/kartela-logo.png',
        width: 512,
        height: 512,
        alt: 'Kartela EMR logo',
      },
    ],
    countryName: 'Albania',
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Kartela EMR — Clinic software for Albania',
    description:
      'Patient records, appointments, prescriptions and billing for Albanian clinics. Free plan, no card required.',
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

  manifest: '/manifest.json',

  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },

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
        {/* Geo tag: country only. We do not publish an office address. */}
        <meta name="geo.region" content="AL" />

        {/* Language alternates */}
        <link rel="alternate" hrefLang="sq" href={BASE_URL} />
        <link rel="alternate" hrefLang="sq-AL" href={BASE_URL} />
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
