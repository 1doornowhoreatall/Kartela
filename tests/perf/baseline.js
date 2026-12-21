// Kartela.al — k6 performance baseline (Phase 0 cycle 6).
//
// Measures the highest-traffic READ paths against a LOCAL stack. Baseline only:
// low VU count, short duration. Run via scripts/perf-baseline.sh (brings up the
// stack + seed + k6) or manually once the backend is running:
//
//   k6 run tests/perf/baseline.js
//
// Env:
//   BASE_URL   API base (default http://localhost:4000/api/v1)
//   PERF_EMAIL / PERF_PASSWORD  seeded demo credentials
//   PERF_VUS / PERF_DURATION    load shape (default 5 VUs / 30s)
//
// RELEASE GATE: the thresholds below are derived from the measured baseline in
// docs/PERFORMANCE_BASELINE.md (~30% headroom over measured p95/p99). k6 exits
// non-zero when any threshold is breached - that non-zero exit is the release
// gate (scripts/perf-baseline.sh propagates it). Read the "Release gate"
// section of docs/PERFORMANCE_BASELINE.md before re-baselining.
//
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:4000/api/v1';
const EMAIL = __ENV.PERF_EMAIL || 'clinic_owner@kartela.al';
const PASSWORD = __ENV.PERF_PASSWORD || 'Password123!';

// Per-endpoint latency trends + request counters so the summary can report
// p50/p95/p99 and n per path, not just an aggregate. These Trends are the
// first-class per-endpoint breakdown; the RELEASE GATE itself is enforced via
// tag-keyed http_req_duration thresholds (tag `endpoint`, set in get()).
const ENDPOINTS = [
  { path: '/health/ready', dur: new Trend('dur_health_ready'), cnt: new Counter('cnt_health_ready') },
  { path: '/patients', dur: new Trend('dur_patients'), cnt: new Counter('cnt_patients') },
  { path: '/appointments', dur: new Trend('dur_appointments'), cnt: new Counter('cnt_appointments') },
  { path: '/billing/invoices', dur: new Trend('dur_billing_invoices'), cnt: new Counter('cnt_billing_invoices') },
];

function metricFor(path) {
  return ENDPOINTS.find((e) => path.startsWith(e.path)) || null;
}

export const options = {
  scenarios: {
    baseline: {
      executor: 'constant-vus',
      vus: Number(__ENV.PERF_VUS || 5),
      duration: __ENV.PERF_DURATION || '30s',
      exec: 'baseline',
    },
  },
  thresholds: {
    // --- Release gate (docs/PERFORMANCE_BASELINE.md, "Release gate") ---
    // Zero-failure expectation: every measured baseline run had 0 rejections.
    http_req_failed: ['count==0'],
    // Aggregate backstop (Run 1 aggregate p95 124.2 ms; Run 2 aggregate p99
    // 199.3 ms). The tight per-endpoint gates below are the actual gate; this
    // only catches shape-wide degradation the per-endpoint gates could miss.
    http_req_duration: ['p(95)<300', 'p(99)<500'],
    // Per-endpoint p95: Run 1 (k6 v2.4.0, 10 VUs / 30s) measured p95
    // x ~1.3 (30% headroom), rounded up to the nearest 5 ms.
    'http_req_duration{endpoint:/health/ready}': ['p(95)<35', 'p(99)<95'],
    'http_req_duration{endpoint:/patients}': ['p(95)<145', 'p(99)<165'],
    'http_req_duration{endpoint:/appointments}': ['p(95)<175', 'p(99)<235'],
    'http_req_duration{endpoint:/billing/invoices}': ['p(95)<195', 'p(99)<275'],
    // Note: p95 gates derive from Run 1 (k6) measured p95 x ~1.3 (30%
    // headroom, rounded up to the nearest 5 ms). p99 gates derive from Run 2
    // (Node smoke loader, ~2.6x higher sustained rate) measured p99 x ~1.3 -
    // deliberately conservative for the lower-rate k6 shape, since k6 2.4's
    // summary does not expose p99 and the gate run's p99 was never recorded.
  },
};

export function setup() {
  // Authenticate as a seeded demo user to obtain a JWT. Tenant is carried in the
  // JWT (TenantHeaderGuard falls back to it), so no X-Tenant-ID header is needed.
  const res = http.post(
    BASE + '/auth/login',
    JSON.stringify({ identifier: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  // k6 exposes Set-Cookie values via res.cookies; the access token is an
  // HttpOnly cookie named `accessToken` (removed from the JSON body).
  // NOTE: k6 >= 2.x represents res.cookies values as ARRAYS of cookie
  // objects ({name, value, ...}); older k6 returned plain strings. Handle
  // both shapes so the token is a string on any k6 version.
  function accessTokenFrom(res) {
    const raw = res.cookies && res.cookies.accessToken;
    if (!raw) return null;
    if (typeof raw === 'string') return raw;
    if (Array.isArray(raw)) {
      for (const c of raw) {
        if (c && typeof c === 'object' && typeof c.value === 'string') return c.value;
        if (typeof c === 'string') return c;
      }
      return null;
    }
    if (typeof raw === 'object' && typeof raw.value === 'string') return raw.value;
    return null;
  }
  let token = accessTokenFrom(res);
  if (!token) {
    let body = {};
    try { body = res.json(); } catch (e) { /* non-JSON */ }
    token =
      (body && body.data && body.data.accessToken) ||
      (body && body.data && body.data.access_token) ||
      (body && body.accessToken) ||
      (body && body.access_token) ||
      null;
  }
  if (!token) {
    console.warn('login failed (' + res.status + '); running health-only baseline. ' + String(res.body).slice(0, 200));
  }
  return { token: token };
}

function get(path, token) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  // Tag with the canonical endpoint path (query string stripped) so the
  // threshold keys `http_req_duration{endpoint:...}` stay stable across
  // query-string variation; unmapped paths keep their literal path.
  const m = metricFor(path);
  const endpoint = m ? m.path : path;
  const res = http.get(BASE + path, { headers: headers, tags: { endpoint: endpoint } });
  if (m) {
    m.dur.add(res.timings.duration);
    m.cnt.add(1);
  }
  check(res, { [path + ' -> 2xx']: (r) => r.status >= 200 && r.status < 300 });
  return res;
}

// setup() data is passed as the first argument to the scenario exec function.
export function baseline(data) {
  const token = data && data.token;
  get('/health/ready', null); // public readiness
  if (token) {
    get('/patients?limit=20', token);
    get('/appointments', token);
    get('/billing/invoices?limit=20', token);
  }
  sleep(1);
}

export function handleSummary(data) {
  const d = (data.metrics && data.metrics.http_req_duration && data.metrics.http_req_duration.values) || {};
  const f = (data.metrics && data.metrics.http_req_failed && data.metrics.http_req_failed.values) || {};
  const fmt = (v, digits) => (typeof v === 'number' ? v.toFixed(digits) : '?');
  const perEndpoint = [];
  for (const e of ENDPOINTS) {
    const m = (data.metrics && data.metrics[e.dur.name] && data.metrics[e.dur.name].values) || {};
    const c = (data.metrics && data.metrics[e.cnt.name] && data.metrics[e.cnt.name].values) || {};
    perEndpoint.push(
      e.path.padEnd(22) + ' n=' + String(c.count || 0).padStart(5) +
      '  p50=' + fmt(m.med, 1) + 'ms  p95=' + fmt(m['p(95)'], 1) + 'ms  p99=' + fmt(m['p(99)'], 1) + 'ms  avg=' + fmt(m.avg, 1) + 'ms',
    );
  }
  const lines = [
    '',
    '--- Kartela.al perf baseline summary ---',
    'http_reqs: ' + ((data.metrics && data.metrics.http_reqs && data.metrics.http_reqs.values && data.metrics.http_reqs.values.count) || 0),
    'http_req_failed rate: ' + ((f.rate || 0).toFixed ? (f.rate || 0).toFixed(4) : f.rate),
    'http_req_duration p50/p95/p99: ' +
      ((d['p(50)'] || d.med || 0).toFixed ? (d['p(50)'] || d.med || 0).toFixed(1) : '?') + ' / ' +
      ((d['p(95)'] || 0).toFixed ? (d['p(95)'] || 0).toFixed(1) : '?') + ' / ' +
      ((d['p(99)'] || 0).toFixed ? (d['p(99)'] || 0).toFixed(1) : '?') + ' ms',
    'per-endpoint (all statuses, client-measured):',
    ...perEndpoint,
    '',
  ];
  return {
    'tests/perf/results.json': JSON.stringify(data, null, 2),
    stdout: lines.join('\n'),
  };
}