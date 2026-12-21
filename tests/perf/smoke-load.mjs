// Kartela.al — dependency-free smoke load (Phase 0 cycle 6).
//
// A minimal concurrency load generator using Node's built-in fetch, for when k6
// is not available. Hits the public health endpoint and, if login succeeds, the
// authenticated read paths. Produces rough latency numbers (p50/p95/p99) — a
// SMOKE baseline, not a substitute for the k6 run in baseline.js.
//
// Usage:
//   node tests/perf/smoke-load.mjs
// Env:
//   BASE_URL (default http://localhost:4000/api/v1)
//   PERF_EMAIL / PERF_PASSWORD (default clinic_owner@kartela.al / Password123!)
//   SMOKE_VUS (default 5), SMOKE_DURATION_SEC (default 15)
//
const BASE = process.env.BASE_URL || 'http://localhost:4000/api/v1';
const EMAIL = process.env.PERF_EMAIL || 'clinic_owner@kartela.al';
const PASSWORD = process.env.PERF_PASSWORD || 'Password123!';
const VUS = Number(process.env.SMOKE_VUS || 2);
const DURATION_SEC = Number(process.env.SMOKE_DURATION_SEC || 15);
// Inter-iteration delay (ms). The app rate-limits aggressively; without a pause
// the load exceeds the limiter and the run measures 429 rejections, not endpoint
// latency. Tune to stay under the limit for a meaningful baseline.
const DELAY_MS = Number(process.env.SMOKE_DELAY_MS ?? 150);

async function login() {
  try {
    const res = await fetch(BASE + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: EMAIL, password: PASSWORD }),
    });
    // The access token is set as an HttpOnly cookie named `accessToken` and is
    // REMOVED from the JSON body, so read it from the Set-Cookie header.
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const m = /accessToken=([^;]+)/.exec(c);
      if (m) return decodeURIComponent(m[1]);
    }
    // Fallback: some deployments may return it in the body.
    const body = await res.json().catch(() => ({}));
    return body?.data?.accessToken || body?.data?.access_token || body?.accessToken || body?.access_token || null;
  } catch (e) {
    return null;
  }
}

async function hit(path, token) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  const t0 = performance.now();
  try {
    const res = await fetch(BASE + path, { headers });
    const ms = performance.now() - t0;
    return { ok: res.status >= 200 && res.status < 300, ms, status: res.status, path };
  } catch (e) {
    return { ok: false, ms: performance.now() - t0, status: 0, path };
  }
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

// Per-path latency percentiles over 2xx samples. k6's JSON summary does not
// expose p(99) (only p(90)/p(95) are computed), so this loader is the source
// of record for per-endpoint p99 in the documented baseline.
function perPathStats(results) {
  const byPath = new Map();
  for (const r of results) {
    const key = r.path || 'unknown';
    if (!byPath.has(key)) byPath.set(key, []);
    if (r.status >= 200 && r.status < 300) byPath.get(key).push(r.ms);
  }
  const lines = [];
  for (const [key, samples] of byPath) {
    const sorted = samples.sort((a, b) => a - b);
    const n = results.filter((r) => (r.path || 'unknown') === key).length;
    lines.push(
      key.padEnd(26) + ' n=' + String(n).padStart(5) + ' (2xx: ' + sorted.length + ')' +
      '  p50=' + (sorted.length ? pct(sorted, 50).toFixed(1) : '?') + 'ms' +
      '  p95=' + (sorted.length ? pct(sorted, 95).toFixed(1) : '?') + 'ms' +
      '  p99=' + (sorted.length ? pct(sorted, 99).toFixed(1) : '?') + 'ms' +
      '  avg=' + (sorted.length ? (sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(1) : '?') + 'ms',
    );
  }
  return lines;
}

const token = await login();
console.log(token ? 'logged in as ' + EMAIL : 'LOGIN FAILED — health-only smoke');

const paths = token
  ? ['/health/ready', '/patients?limit=20', '/appointments', '/billing/invoices?limit=20']
  : ['/health/ready'];

const results = [];
const end = Date.now() + DURATION_SEC * 1000;
const workers = Array.from({ length: VUS }, async () => {
  while (Date.now() < end) {
    for (const p of paths) {
      results.push(await hit(p, token));
    }
    if (DELAY_MS > 0) await new Promise((r) => setTimeout(r, DELAY_MS));
  }
});
await Promise.all(workers);

// Status-class breakdown: a meaningful baseline separates real 2xx responses
// from rate-limit (429) and other rejections, and measures latency on 2xx only.
const ok = results.filter((r) => r.status >= 200 && r.status < 300);
const rateLimited = results.filter((r) => r.status === 429);
const unauthorized = results.filter((r) => r.status === 401 || r.status === 403);
const other = results.filter((r) => !((r.status >= 200 && r.status < 300) || r.status === 429 || r.status === 401 || r.status === 403));
const okLat = results.filter((r) => r.status >= 200 && r.status < 300).map((r) => r.ms).sort((a, b) => a - b);
console.log('--- Kartela.al smoke load ---');
console.log('requests:      ' + results.length + '  (VUs=' + VUS + ', delay=' + DELAY_MS + 'ms, ' + DURATION_SEC + 's)');
console.log('2xx ok:        ' + ok.length + '  (' + ((ok.length / (results.length || 1)) * 100).toFixed(1) + '%)');
console.log('429 rate-lim:  ' + rateLimited.length + '  (' + ((rateLimited.length / (results.length || 1)) * 100).toFixed(1) + '%)');
console.log('401/403 auth:  ' + unauthorized.length);
console.log('other:         ' + other.length);
console.log('2xx latency p50/p95/p99 (ms): ' + (okLat.length ? pct(okLat, 50).toFixed(1) + ' / ' + pct(okLat, 95).toFixed(1) + ' / ' + pct(okLat, 99).toFixed(1) : 'n/a'));
console.log('per-path (2xx only):');
for (const line of perPathStats(results)) console.log('  ' + line);
console.log('paths:         ' + paths.join(', '));
if (rateLimited.length > ok.length) {
  console.log('NOTE: rate-limiter dominated this run — lower SMOKE_VUS / raise SMOKE_DELAY_MS for a latency baseline.');
}
