#!/usr/bin/env node
/**
 * Runs the core-journey E2E specs against a LOCAL stack.
 *
 * Usage (from the repo root):
 *   npm run test:e2e:local            # needs the local stack up (see below)
 *   node tests/e2e/run-local.mjs --grep "Journey 2"
 *
 * Bring the stack up with scripts/e2e-local-stack.ps1 (Windows) or follow the
 * steps in tests/e2e/README.md. Defaults target the local stack:
 *   PLAYWRIGHT_BASE_URL=http://localhost:3017  (frontend dev server)
 *   PLAYWRIGHT_API_URL=http://localhost:4000/api/v1 (backend; the frontend CSP
 *   hardcodes localhost:4000 as the API origin)
 * Both can be overridden via environment variables.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const env = {
  ...process.env,
  PLAYWRIGHT_BASE_URL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3017',
  PLAYWRIGHT_API_URL: process.env.PLAYWRIGHT_API_URL || 'http://localhost:4000/api/v1',
};

const cli = path.join(repoRoot, 'node_modules', '@playwright', 'test', 'cli.js');
const child = spawn(
  process.execPath,
  [cli, 'test', '--project=setup', '--project=journeys', ...process.argv.slice(2)],
  { cwd: repoRoot, env, stdio: 'inherit' },
);
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
child.on('error', (err) => {
  console.error('Failed to start Playwright:', err);
  process.exit(1);
});
