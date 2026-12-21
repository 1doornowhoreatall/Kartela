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
            // Valid CSP (audit finding FE-01): the previous value embedded a raw /* TODO */
            // comment inside script-src, which made the directive invalid for browsers.
            // 'unsafe-inline' is intentionally kept in script-src: Next.js dev mode and
            // third-party widgets (e.g. Google Sign-In) rely on inline scripts, and a
            // nonce-based policy requires per-request nonces in middleware + layout,
            // which is tracked as a separate hardening task. Do not remove it without
            // implementing nonces first.
            // connect-src includes http://localhost:4000 because the shared apiClient
            // (NEXT_PUBLIC_API_URL default) calls the backend directly in development.
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com https://static.cloudflareinsights.com https://meet.jit.si; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; img-src 'self' data: https://*.kartela.al https://*.googleusercontent.com https://accounts.google.com; connect-src 'self' http://localhost:4000 https://api.kartela.al https://accounts.google.com wss://*.jit.si; font-src 'self' https://fonts.gstatic.com; frame-src 'self' https://accounts.google.com https://meet.jit.si; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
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
