import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://kartela.al';
  const now = new Date();

  const staticPages = [
    { url: baseUrl, changeFreq: 'weekly' as const, priority: 1 },
    { url: `${baseUrl}/login`, changeFreq: 'monthly' as const, priority: 0.8 },
    { url: `${baseUrl}/register`, changeFreq: 'monthly' as const, priority: 0.9 },
    { url: `${baseUrl}/blog`, changeFreq: 'weekly' as const, priority: 0.7 },
    { url: `${baseUrl}/help`, changeFreq: 'monthly' as const, priority: 0.6 },
    { url: `${baseUrl}/about`, changeFreq: 'monthly' as const, priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFreq: 'monthly' as const, priority: 0.5 },
    { url: `${baseUrl}/terms`, changeFreq: 'yearly' as const, priority: 0.3 },
    { url: `${baseUrl}/privacy`, changeFreq: 'yearly' as const, priority: 0.3 },
    { url: `${baseUrl}/gdpr`, changeFreq: 'yearly' as const, priority: 0.3 },
    // Albanian language alternates
    { url: `${baseUrl}`, changeFreq: 'weekly' as const, priority: 1 },
    { url: `${baseUrl}/en`, changeFreq: 'weekly' as const, priority: 0.9 },
  ];

  return staticPages.map(({ url, changeFreq, priority }) => ({
    url,
    lastModified: now,
    changeFrequency: changeFreq,
    priority,
  }));
}
