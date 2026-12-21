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
const VUS = Number(process.env.SMOKE_VUS || 5);
const DURATION_SEC = Number(process.env.SMOKE_DURATION_SEC || 15);

async function login() {
  try {
    const res = await fetch(BASE + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: EMAIL, password: PASSWORD }),
    });
    const body = await res.json().catch(() => ({}));
    return body?.data?.access_token || body?.access_token || body?.data?.tokens?.access_token || null;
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
    return { ok: res.status >= 200 && res.status < 300, ms, status: res.status };
  } catch (e) {
    return { ok: false, ms: performance.now() - t0, status: 0 };
  }
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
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
  }
});
await Promise.all(workers);

const ok = results.filter((r) => r.ok);
const lat = results.map((r) => r.ms).sort((a, b) => a - b);
console.log('--- Kartela.al smoke load ---');
console.log('requests:      ' + results.length);
console.log('ok / failed:   ' + ok.length + ' / ' + (results.length - ok.length));
console.log('success rate:  ' + ((ok.length / (results.length || 1)) * 100).toFixed(1) + '%');
console.log('latency p50/p95/p99 (ms): ' + pct(lat, 50).toFixed(1) + ' / ' + pct(lat, 95).toFixed(1) + ' / ' + pct(lat, 99).toFixed(1));
console.log('paths:         ' + paths.join(', '));
