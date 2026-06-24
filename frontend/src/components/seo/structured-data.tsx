export function OrganizationSchema() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalOrganization',
    name: 'Kartela EMR',
    alternateName: 'Kartela.al',
    url: 'https://kartela.al',
    logo: 'https://kartela.al/assets/kartela-logo.png',
    description:
      'Platforma SaaS e Regjistrave Elektronike Mjekësore për klinikat shqiptare — menaxhim pacientësh, receta elektronike, faturim dhe Fiskalizim.',
    email: 'info@kartela.al',
    telephone: '+355 69 123 4567',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Rruga e Durrësit',
      addressLocality: 'Tiranë',
      addressRegion: 'Tiranë',
      postalCode: '1001',
      addressCountry: 'AL',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 41.3275,
      longitude: 19.8187,
    },
    areaServed: {
      '@type': 'Country',
      name: 'Albania',
    },
    sameAs: [
      'https://www.facebook.com/kartela.al',
      'https://www.instagram.com/kartela.al',
    ],
    knowsAbout: [
      'Electronic Medical Records',
      'Fiskalizimi',
      'HealthTech Shqipëri',
      'Menaxhim Klinike',
      'Receta Elektronike',
    ],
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
    offers: {
      '@type': 'Offer',
      price: '4990',
      priceCurrency: 'ALL',
      description: 'Abonim mujor me të gjitha veçoritë',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.8',
      ratingCount: '127',
    },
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
        name: 'Çfarë është Kartela EMR?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Kartela EMR është një platformë SaaS e Regjistrave Elektronike Mjekësore e ndërtuar për klinikat shqiptare, me pajtueshmëri të plotë me Fiskalizimin dhe GDPR.',
        },
      },
      {
        '@type': 'Question',
        name: 'A është Kartela në përputhje me Fiskalizimin?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Po, Kartela integron Fiskalizimin Shqiptar (DPT) duke lejuar faturimin elektronik dhe raportimin automatik të taksave sipas legjislacionit shqiptar.',
        },
      },
      {
        '@type': 'Question',
        name: 'Sa kushton abonimi i Kartela EMR?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Abonimi PRO i Kartela EMR kushton 4,990 Lekë në muaj dhe përfshin të gjitha veçoritë: menaxhim pacientësh, receta elektronike, faturim, Fiskalizim, laborator, imazheri dhe më shumë.',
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
