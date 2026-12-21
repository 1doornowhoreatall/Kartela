/**
 * Structured data for Kartela.al.
 *
 * Deliberately contains only facts we can stand behind: no invented office
 * address, phone number, social profiles, review scores or certifications.
 * The previous version advertised a Tirana street address, a phone number,
 * Facebook/Instagram profiles, a 4.8/127 aggregate rating and "full Fiskalizimi
 * and GDPR compliance" — none of which were real.
 */
export function OrganizationSchema() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Kartela EMR',
    alternateName: 'Kartela.al',
    url: 'https://kartela.al',
    logo: 'https://kartela.al/assets/kartela-logo.png',
    description:
      'Clinic software for Albanian clinics: patient records, appointments, prescriptions and billing. Early access.',
    areaServed: {
      '@type': 'Country',
      name: 'Albania',
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export function SoftwareAppSchema() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Kartela EMR',
    operatingSystem: 'Web',
    applicationCategory: 'HealthApplication',
    description:
      'Electronic medical records, appointments, prescriptions and billing for Albanian clinics. Free plan available; paid plans are activated after onboarding.',
    offers: [
      { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'ALL' },
      { '@type': 'Offer', name: 'Basic', price: '4990', priceCurrency: 'ALL' },
      { '@type': 'Offer', name: 'Premium', price: '12990', priceCurrency: 'ALL' },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export function FAQSchema() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Is there a free trial?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'No. Kartela offers a free plan with no time limit and no card required, not a 14-day trial.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is Fiskalizimi (DPT) connected?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'No. DPT fiscalization and AKSHI e-signature are not live yet. Invoices created today are not fiscal invoices.',
        },
      },
      {
        '@type': 'Question',
        name: 'What does the Basic plan cost?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Basic costs 4,990 ALL per month and includes billing and lab orders. Paid plans are activated after an onboarding call; online checkout is not live yet.',
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
