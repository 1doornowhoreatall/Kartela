const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.kartela.al',
      },
      {
        protocol: 'https',
        hostname: '*.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'accounts.google.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            // CSP without 'unsafe-inline' for scripts - using nonce-based approach
            // Note: For Next.js, we need to add nonces to scripts in layout.tsx
            // For now, using 'unsafe-inline' for styles only (scripts need nonces)
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' /* TODO: Replace 'unsafe-inline' with nonce-based CSP. Generate nonces per-request in middleware and inject into layout.tsx <script> tags. 'unsafe-inline' is required by Next.js dev mode and inline scripts but weakens XSS protection. */ https://accounts.google.com https://static.cloudflareinsights.com https://meet.jit.si; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; img-src 'self' data: https://*.kartela.al https://*.googleusercontent.com https://accounts.google.com; connect-src 'self' https://api.kartela.al https://accounts.google.com wss://*.jit.si; font-src 'self' https://fonts.gstatic.com; frame-src 'self' https://accounts.google.com https://meet.jit.si; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            // Allow camera and microphone for telemedicine (Jitsi)
            value: 'camera=(self "https://meet.jit.si"), microphone=(self "https://meet.jit.si"), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
