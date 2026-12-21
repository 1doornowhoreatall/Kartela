const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
const OUT = path.join(ROOT, 'evidence', 'sweep.jsonl');
const BASE = 'https://kartela.al';
const API = 'https://api.kartela.al/api/v1';
const EXE = 'C:/Users/fshah/AppData/Local/ms-playwright/chromium-1260/chrome-win64/chrome.exe';

const credFile = path.join(process.env.USERPROFILE, '.ssh', 'kartela_audit_credentials.txt');
const auditCred = fs.readFileSync(credFile, 'utf8').split(/\r?\n/);
const rolePass = auditCred.find((l) => l.startsWith('Password for all audit role accounts:')).split(': ')[1].trim();
const ownerCred = fs.readFileSync(path.join(process.env.USERPROFILE, '.ssh', 'kartela_prod_credentials.txt'), 'utf8').split(/\r?\n/);
const ownerPass = ownerCred.find((l) => l.startsWith('Initial clinic owner:')).split(' / ')[1].trim();
const adminPass = ownerCred.find((l) => l.startsWith('Platform admin:')).split(' / ')[1].trim();

const PATIENT = 'c89c92c6-382c-4385-9006-a88f61a4a08b';
const SOAP = 'a0c4955d-00de-4794-aff6-5e138894f8ff';
const RX = 'fa8682b3-573a-4fe8-be3d-87fb2fa948d8';
const LAB = '4e355b7b-deec-4498-8a46-91913239e3f5';
const IMG = '9e43624f-736a-4c90-9a10-3fb0d852e83e';
const INV = '6b69828d-d1df-4d0b-a6e3-bcae3bbd6b1d';
const INVOICE = '7a6398d5-9dc8-4b57-815b-29aa3141a1fa';
const TENANT = 'f2c7efcf-50fb-4b4b-b132-7437e8a03563';
const OWNER_USER = '50057555-3086-4c1f-8820-3c1f84a2c4b2';
const PLAN_FREE = '00000000-0000-4000-8000-000000000001';

const OWNER = [
  '/dashboard', `/dashboard/patients`, `/dashboard/patients/${PATIENT}`, `/dashboard/patients/${PATIENT}/soap`, '/dashboard/patients/new',
  '/dashboard/appointments/new', '/dashboard/calendar', '/dashboard/availability', '/dashboard/waiting-room',
  '/dashboard/prescriptions', '/dashboard/prescriptions/new', '/dashboard/telemedicine',
  '/dashboard/labs', '/dashboard/labs/new', `/dashboard/labs/${LAB}`, '/dashboard/imaging',
  '/dashboard/recall', '/dashboard/recurring', '/dashboard/intake', '/dashboard/payment-plans',
  '/dashboard/billing', '/dashboard/inventory', '/dashboard/reports', '/dashboard/analytics',
  '/dashboard/users', '/dashboard/users/new', '/dashboard/settings', '/dashboard/notifications',
  '/dashboard/settings/branding', '/dashboard/sms', '/dashboard/audit', '/dashboard/subscription',
  '/dashboard/patient-portal', '/dashboard/onboarding',
];
const DOCTOR = [
  '/dashboard', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, `/dashboard/patients/${PATIENT}/soap`,
  '/dashboard/calendar', '/dashboard/availability', '/dashboard/waiting-room', '/dashboard/prescriptions', '/dashboard/prescriptions/new',
  '/dashboard/telemedicine', '/dashboard/labs', `/dashboard/labs/${LAB}`, '/dashboard/imaging', '/dashboard/recall', '/dashboard/recurring',
  '/dashboard/intake', '/dashboard/billing', '/dashboard/inventory', '/dashboard/reports', '/dashboard/settings', '/dashboard/notifications',
  '/dashboard/users', '/dashboard/subscription',
];
const NURSE = [
  '/dashboard', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, `/dashboard/patients/${PATIENT}/soap`,
  '/dashboard/calendar', '/dashboard/availability', '/dashboard/waiting-room', '/dashboard/prescriptions', '/dashboard/telemedicine',
  '/dashboard/labs', `/dashboard/labs/${LAB}`, '/dashboard/imaging', '/dashboard/intake', '/dashboard/inventory', '/dashboard/settings',
  '/dashboard/billing', '/dashboard/reports',
];
const RECEPTION = [
  '/dashboard', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, '/dashboard/calendar', '/dashboard/waiting-room',
  '/dashboard/recall', '/dashboard/recurring', '/dashboard/intake', '/dashboard/billing', '/dashboard/settings', '/dashboard/notifications',
  '/dashboard/sms', '/dashboard/labs', '/dashboard/users',
];
const ACCOUNTANT = [
  '/dashboard', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, '/dashboard/payment-plans', '/dashboard/billing',
  '/dashboard/inventory', '/dashboard/reports', '/dashboard/analytics', '/dashboard/settings', '/dashboard/notifications',
  '/dashboard/subscription', '/dashboard/labs',
];
const LABUSER = ['/dashboard', '/dashboard/patients', '/dashboard/labs', `/dashboard/labs/${LAB}`, '/dashboard/imaging', '/dashboard/settings', '/dashboard/billing'];
const PATIENTUSER = [
  '/dashboard', '/dashboard/calendar', '/dashboard/prescriptions', '/dashboard/patient-portal', '/dashboard/labs',
  '/dashboard/billing', '/dashboard/settings', '/dashboard/notifications', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, '/dashboard/users',
];
const SUPERADMIN = [...OWNER, '/dashboard/monitoring', '/dashboard/billing', `/dashboard/patients/${PATIENT}`];
const FREEOWNER = [
  '/dashboard', '/dashboard/patients', `/dashboard/patients/${PATIENT}`, '/dashboard/calendar', '/dashboard/prescriptions',
  '/dashboard/labs', '/dashboard/labs/new', '/dashboard/imaging', '/dashboard/billing', '/dashboard/subscription', '/dashboard/reports',
  '/dashboard/analytics', '/dashboard/users', '/dashboard/settings',
];
const ADMIN = [
  '/admin', '/admin/tenants', '/admin/tenants/new', `/admin/tenants/${TENANT}/edit`, '/admin/users', '/admin/users/new',
  `/admin/users/${OWNER_USER}/edit`, '/admin/subscriptions', '/admin/plans', '/admin/plans/new', `/admin/plans/${PLAN_FREE}/edit`,
  '/admin/blog', '/admin/blog/new', '/admin/help', '/admin/help/new', '/admin/messages', '/admin/audit', '/admin/login',
];
const VISITOR = [
  '/', '/about', '/contact', '/contact?plan=basic', '/booking', '/blog', '/help', '/terms', '/privacy', '/gdpr', '/login', '/register', '/forgot-password',
  '/reset-password', '/verify-email', '/admin/login', '/nonexistent-page-for-audit', '/sitemap.xml', '/robots.txt',
];

const PERSONAS = [
  { name: 'visitor', kind: 'visitor', routes: VISITOR, locale: 'en-US' },
  { name: 'owner', kind: 'owner', routes: OWNER },
  { name: 'doctor', kind: 'role', email: 'doctor@audit.kartela.al', routes: DOCTOR },
  { name: 'nurse', kind: 'role', email: 'nurse@audit.kartela.al', routes: NURSE },
  { name: 'reception', kind: 'role', email: 'reception@audit.kartela.al', routes: RECEPTION },
  { name: 'accountant', kind: 'role', email: 'accountant@audit.kartela.al', routes: ACCOUNTANT },
  { name: 'lab', kind: 'role', email: 'lab@audit.kartela.al', routes: LABUSER },
  { name: 'patient', kind: 'role', email: 'patient@audit.kartela.al', routes: PATIENTUSER },
  { name: 'superadmin', kind: 'role', email: 'superadmin@audit.kartela.al', routes: SUPERADMIN },
  { name: 'freeowner', kind: 'role', email: 'free@audit.kartela.al', routes: FREEOWNER },
  { name: 'admin', kind: 'admin', routes: ADMIN },
];

function slug(route) {
  return route.replace(/^\//, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'home';
}
const ERROR_TEXT = /Something went wrong|Failed to|Internal server error|Cannot read|Nuk u gjet|Ndalohet|Forbidden|403|404|Page not found|di?ka shkoi|di?ka shkoi keq|Access denied|No access|Nuk keni/i;

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(OUT, '');
  const browser = await chromium.launch({ headless: true, executablePath: EXE });
  const summary = [];
  for (const persona of PERSONAS) {
    console.log(`=== ${persona.name} (${persona.routes.length} routes) ===`);
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: persona.locale || 'en-US' });
    let loginStatus = null;
    if (persona.kind === 'owner') {
      const r = await ctx.request.post(`${API}/auth/login`, { data: { identifier: 'owner@kartela.al', password: ownerPass } });
      loginStatus = r.status();
    } else if (persona.kind === 'role') {
      const r = await ctx.request.post(`${API}/auth/login`, { data: { identifier: persona.email, password: rolePass } });
      loginStatus = r.status();
    } else if (persona.kind === 'admin') {
      const r = await ctx.request.post(`${API}/admin/auth/login`, { data: { email: 'admin@kartela.al', password: adminPass } });
      loginStatus = r.status();
    }
    if (loginStatus !== null && loginStatus !== 200) console.log(`LOGIN FAILED ${persona.name}: ${loginStatus}`);
    const page = await ctx.newPage();
    let bad = [], consoleErrs = [], pageErrs = [], lastDoc = null;
    page.on('response', (res) => {
      const u = res.url();
      if (res.request().resourceType() === 'document') lastDoc = res.status();
      if (res.status() >= 400 && !u.includes('favicon') && !u.includes('/_next/')) bad.push(`${res.status()} ${u.replace('https://api.kartela.al', '')}`);
    });
    page.on('console', (m) => {
      if (m.type() === 'error') {
        const t = m.text();
        if (!/Failed to load resource/.test(t)) consoleErrs.push(t.slice(0, 300));
      }
    });
    page.on('pageerror', (e) => pageErrs.push(e.message.slice(0, 300)));
    for (const route of persona.routes) {
      bad = []; consoleErrs = []; pageErrs = []; lastDoc = null;
      let navError = null;
      try {
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(1900);
      } catch (e) { navError = e.message.slice(0, 200); }
      const finalUrl = page.url();
      const bodyText = await page.locator('body').innerText().catch(() => '');
      const title = await page.title().catch(() => '');
      const errText = (bodyText.match(ERROR_TEXT) || [])[0] || '';
      const rec = {
        persona: persona.name, route, finalUrl, docStatus: lastDoc, title,
        bad: [...new Set(bad)].slice(0, 12), consoleErrors: [...new Set(consoleErrs)].slice(0, 6),
        pageErrors: [...new Set(pageErrs)].slice(0, 6), visibleError: errText, navError,
        bodySnippet: bodyText.replace(/\s+/g, ' ').slice(0, 220),
      };
      fs.appendFileSync(OUT, JSON.stringify(rec) + '\n');
      const shot = path.join(SHOTS, `${persona.name}--${slug(route)}.jpg`);
      await page.screenshot({ path: shot, type: 'jpeg', quality: 65, fullPage: false }).catch(() => {});
      const redirected = finalUrl.replace(BASE, '') !== route;
      const status = redirected ? 'REDIRECT' : (navError || lastDoc >= 500 || pageErrs.length || consoleErrs.length || errText || bad.length) ? 'FLAG' : 'OK';
      summary.push({ persona: persona.name, route, status, finalUrl: finalUrl.replace(BASE, ''), docStatus: lastDoc, errText, bad: rec.bad.slice(0, 3), pageErrors: rec.pageErrors.slice(0, 2), consoleErrors: rec.consoleErrors.slice(0, 2) });
      if (status !== 'OK') console.log(`  ${status} ${route} -> ${finalUrl.replace(BASE, '')} doc=${lastDoc} bad=${rec.bad.slice(0,3).join(' ; ')} pe=${rec.pageErrors[0] || ''} ce=${rec.consoleErrors[0] || ''} txt=${errText}`);
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(ROOT, 'evidence', 'sweep-summary.json'), JSON.stringify(summary, null, 2));
  console.log(`DONE ${summary.length} routes; flags=${summary.filter(s => s.status !== 'OK').length}`);
})().catch((e) => { console.error('SWEEP FAIL: ' + e.message); process.exit(1); });
