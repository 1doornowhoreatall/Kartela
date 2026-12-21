import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register', '/terms', '/privacy', '/gdpr', '/forgot-password', '/reset-password', '/verify-email'];

// Dev/E2E override for the local backend origin allowed in connect-src.
// The local backend is normally http://localhost:4000 (same default as
// frontend/src/lib/api-client.ts). If a dev/E2E run starts the backend on a
// different port, set DEV_API_ORIGIN (e.g. http://localhost:5050) so browser
// API calls are not CSP-blocked. Unset in production, where the CSP stays
// byte-identical to the hardcoded default below. Dev-only: never set in prod.
const LOCAL_API_ORIGIN = process.env.DEV_API_ORIGIN?.trim() || 'http://localhost:4000';

// ── CSP with per-request nonce (audit finding FE-01, cycle 3 hardening) ──────────
// 'unsafe-inline' has been removed from script-src. Next.js 16 reads the nonce from
// the request's Content-Security-Policy header (see next/dist/server/app-render/
// app-render.js → getScriptNonceFromHeader) and automatically applies it to every
// script it injects (flight stream, required scripts, preloads, icon re-insertion).
// style-src intentionally keeps 'unsafe-inline': inline styles are lower risk and
// Next.js/Tailwind rely on them. Third-party script hosts keep their allowlists;
// they are loaded as external <script src> elements, which 'self' + allowlist covers.
function buildCsp(nonce: string): string {
  return (
    "default-src 'self'; " +
    `script-src 'self' 'nonce-${nonce}' https://accounts.google.com https://static.cloudflareinsights.com https://meet.jit.si; ` +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; " +
    "img-src 'self' data: https://*.kartela.al https://*.googleusercontent.com https://accounts.google.com; " +
    `connect-src 'self' ${LOCAL_API_ORIGIN} https://api.kartela.al https://accounts.google.com wss://*.jit.si; ` +
    "font-src 'self' https://fonts.gstatic.com; " +
    "frame-src 'self' https://accounts.google.com https://meet.jit.si; " +
    "object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
}

// Attach the CSP response header so the browser receives it.
function withCspHeader(response: NextResponse, nonce: string): NextResponse {
  response.headers.set('Content-Security-Policy', buildCsp(nonce));
  return response;
}

export function middleware(request: NextRequest) {
  const nonce = crypto.randomUUID();
  const { pathname } = request.nextUrl;

  // Next's server renderer extracts the nonce from the *request* Content-Security-
  // Policy header, so forward the CSP on the request as well as the response.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('content-security-policy', buildCsp(nonce));

  const next = () => withCspHeader(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
  const redirect = (url: URL) => {
    const res = NextResponse.redirect(url);
    res.headers.set('Content-Security-Policy', buildCsp(nonce));
    return res;
  };

  // Skip API routes, static files, and public paths
  if (pathname.startsWith('/api') || pathname.startsWith('/_next')) {
    return next();
  }

  if (['.js', '.css', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff', '.woff2', '.ttf', '.eot', '.ico'].some((ext) => pathname.endsWith(ext))) {
    return next();
  }

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return next();
  }

  // Admin route protection (cookie-based session check only)
  if (pathname.startsWith('/admin')) {
    const adminSession = request.cookies.get('adminSession')?.value;

    if (pathname === '/admin/login') {
      return next();
    }

    if (!adminSession) {
      return redirect(new URL('/admin/login', request.url));
    }

    try {
      const sessionData = JSON.parse(adminSession);
      if (!sessionData.isAuthenticated || !sessionData.platformAdmin) {
        return redirect(new URL('/admin/login', request.url));
      }
    } catch {
      return redirect(new URL('/admin/login', request.url));
    }

    return next();
  }

  // Dashboard route protection: only check token existence (NO role decoding)
  // Role-based authorization is handled by backend guards, not client-side middleware.
  // JWT tokens from the server are signed; decoding in Edge runtime without
  // signature verification would be insecure for authorization decisions.
  if (pathname.startsWith('/dashboard')) {
    const accessToken = request.cookies.get('accessToken')?.value;
    const refreshToken = request.cookies.get('refreshToken')?.value;

    if (!accessToken && !refreshToken) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('returnTo', pathname);
      return redirect(loginUrl);
    }
  }

  return next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};