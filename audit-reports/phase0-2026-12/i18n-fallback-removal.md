# i18n inline-fallback removal — cycle 5 report

**Date:** 2026-12-21 · **Tool:** `scripts/codemod-strip-fallbacks.mjs` · **Status:** applied, frontend build green

## What was done

All locale keys referenced in code exist in both bundles (1,687 keys each, exact en/sq parity; `check-i18n.mjs --strict` is green), so inline fallback literals in `t()` calls are redundant and mask drift. A line-local, quote-aware codemod stripped the static single-line fallbacks:

- `t('key', 'fallback')` → `t('key')`
- `t('key', 'fallback', opts)` → `t('key', opts)`
- `t('key', { defaultValue: 'fb' })` → `t('key')` (only when the object held nothing else)
- `t('key', { a: 1, defaultValue: 'fb' })` → `t('key', { a: 1 })`
- `t('key') || 'fallback'` → `t('key')`

**Result: 659 fallback removals across 64 files.** Static fallback-carrying calls dropped from 798 to 139.

## What was deliberately NOT touched

- **Dynamic fallbacks** (`defaultValue: 'No patients found for "' + search + '"'`, `|| someVar`, template-literal fallbacks, dynamic keys). Two such dynamic `defaultValue` concatenations in `patients-page.tsx` were initially mangled by a first codemod draft and were **restored to their exact original form**; the codemod was then hardened to skip any `defaultValue` whose value is not a single whole string literal, and re-runs are now idempotent (verified: dry-run reports 0 further removals).
- **139 remaining static-looking fallbacks** that sit on lines the line-scanner cannot safely parse — multi-line call sites and lines where a JSX-text apostrophe (e.g. "Don't") desyncs quote tracking. Of these, **21 DIFFERS** from the bundle value (see `i18n-fallback-inventory.md`, regenerated post-removal). They are harmless today (the bundle is authoritative at runtime) but are the cleanup worklist for a future AST-based pass (ts-morph) or manual edit.

## Verification

- `npm run build --prefix frontend` → **exit 0** (hard gate; the two mangled dynamic lines were caught by this build and restored).
- `node scripts/check-i18n.mjs --strict` → **exit 0** (parity intact, 0 used-but-missing keys).
- `node scripts/check-i18n-fallbacks.mjs` → exit 0; 139 fallback-carrying calls remain (118 MATCH_EN, 21 DIFFERS, 0 KEY_MISSING).
- Locale bundles were **not** modified (they were already correct and at parity).

## Visible-text changes

Removing a fallback changes the rendered string only where the fallback differed from the bundle value (the 97 DIFFERS cases from the pre-removal census, now mostly resolved). For every removed call the bundle value is now authoritative in both locales — this is the intended single-source-of-truth behavior. The ~12 Albanian medical/UI terms flagged in the cycle-3 i18n work still warrant a qualified-human terminology review before production, independent of this removal.
