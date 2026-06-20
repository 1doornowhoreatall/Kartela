import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const checks = [
  {
    file: 'frontend/src/components/dashboard/billing-page.tsx',
    pattern: /\b(?:window\.)?confirm\s*\(/,
    message: 'Billing must use the shared ConfirmDialog instead of native confirm().',
  },
  {
    file: 'frontend/src/components/dashboard/telemedicine-page.tsx',
    pattern: /\b(?:window\.)?alert\s*\(/,
    message: 'Telemedicine must use toast feedback instead of native alert().',
  },
  {
    file: 'frontend/src/app/dashboard/appointments/new/page.tsx',
    pattern: /toast\.(?:success|error|info|warning)\('\w/,
    message: 'Appointment workflow toast messages must use i18n t() keys.',
  },
  {
    file: 'frontend/src/app/dashboard/labs/new/page.tsx',
    pattern: /toast\.(?:success|error|info|warning)\('\w/,
    message: 'Lab workflow toast messages must use i18n t() keys.',
  },
  {
    file: 'frontend/src/app/dashboard/prescriptions/new/page.tsx',
    pattern: /toast\.(?:success|error|info|warning)\('\w/,
    message: 'Prescription workflow toast messages must use i18n t() keys.',
  },
  {
    file: 'frontend/src/app/dashboard/labs/[id]/page.tsx',
    pattern: /toast\.(?:success|error|info|warning)\('\w/,
    message: 'Lab detail toast messages must use i18n t() keys.',
  },
];

const failures = [];
for (const check of checks) {
  const fullPath = path.join(root, check.file);
  const source = fs.readFileSync(fullPath, 'utf8');
  if (check.pattern.test(source)) {
    failures.push(`${check.file}: ${check.message}`);
  }
}

if (failures.length > 0) {
  console.error('Frontend UX audit failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Frontend UX audit passed (${checks.length} checks).`);
