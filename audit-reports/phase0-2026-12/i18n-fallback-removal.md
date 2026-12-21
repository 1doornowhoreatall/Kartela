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

---

## Cycle 6 addendum — AST pass (ts-morph), 2026-12-21

**Tool:** `scripts/codemod-strip-fallbacks-ast.mjs` (new; ts-morph ^28.0.0) · **Status:** applied, frontend build green

### Why

The cycle-5 line scanner left 139 static fallbacks in place because it could not
safely parse multi-line `t()` calls and lines where a JSX-text apostrophe desyncs
quote tracking (21 DIFFERS per the committed inventory). This pass replaces text
scanning with a real TypeScript AST, so call shape — not line boundaries — decides.

### What changed

- `ts-morph@^28.0.0` added to `frontend/package.json` devDependencies (the only
  new dependency; installed with `npm install --prefix frontend`).
- New `scripts/codemod-strip-fallbacks-ast.mjs`: walks `frontend/src` (.ts/.tsx),
  parses each file with ts-morph, and for every `t()` call whose first argument is
  a string literal:
  - drops a second argument that is a pure string/template literal (no
    interpolation); remaining arguments shift left;
  - drops an options object whose only property is `defaultValue` with a static
    literal value; for multi-property options, drops only the `defaultValue`
    property;
  - replaces `t(key) || "literal"` with just the `t(key)` call.
  Dynamic values are never touched (identifier/member/call expressions,
  interpolated templates, concatenations, variables, spreads). Supports
  `--dry-run` (default) and `--apply`; apply mode iterates to a fixpoint.
- The repo has no prettier config, so no prettier pass was run; ts-morph
  structural edits preserve every other byte, including the repo CRLF line
  endings. The diff is surgical: 137 changed lines, all in
  `frontend/src/components/dashboard/page.tsx`, all fallback-only edits.

### Results

| Metric | Cycle-5 (committed) | Cycle-6 live baseline | After AST pass |
|---|---|---|---|
| Fallback-carrying static calls | 139 | 141 | **2** |
| second-string-arg | 139 | 139 | **0** |
| default-value-option | 0 | 2 | **2** (dynamic, kept) |
| DIFFERS | 21 | 23 | **2** (both kept dynamic) |
| MATCH_EN | 118 | 118 | **0** |
| Files with fallback calls | 1 | 2 | **1** |

**139 fallbacks removed this pass** — all second-string-arg, all in
`frontend/src/components/dashboard/page.tsx` (137 lines; two lines carried two
fallback calls each). The committed cycle-5 report said 139/21; the live
regeneration at cycle-6 start found 141/23 because the current checker also
counts the two dynamic `defaultValue` concatenations in `patients-page.tsx`
(the committed inventory predates their restoration).
`i18n-fallback-inventory.md` was regenerated and now reflects the post-removal
state (2 remaining, both DIFFERS).

Note: the AST pass counts 1906 static `t()` calls vs the lexer-based checker
1904 — the checker quote/regex heuristics skip 2 call sites it cannot parse.
Fallback classification is unaffected (both agree: 139 → 0 second-string-arg).

### Verification

- `npm run build --prefix frontend` → **exit 0** (hard gate green; no revert needed).
- `node scripts/check-i18n.mjs --strict` → **exit 0** (parity intact, 0 used-but-missing).
- `node scripts/check-i18n-fallbacks.mjs` → exit 0; 2 fallback-carrying calls
  remain (2 DIFFERS — both the kept dynamic `defaultValue`s; 0 KEY_MISSING).
- Idempotency: re-running the AST codemod in dry-run reports 0 further removals.
- Locale bundles were **not** modified.

### Fallbacks deliberately kept (dynamic)

| Site | Key | Reason kept |
|---|---|---|
| `frontend/src/components/dashboard/patients-page.tsx:221` | `patients.no_results_for` | `defaultValue` is a concatenation with the `search` variable — counted by the checker as a remaining DIFFERS |
| `frontend/src/components/dashboard/patients-page.tsx:233` | `patients.add_new_for` | `defaultValue` is a concatenation with the `search` variable — counted by the checker as a remaining DIFFERS |
| `frontend/src/components/dashboard/notification-panel.tsx:224` | `notifications.unread_count` | `defaultValue` is an interpolated template literal (`${unreadCount} unread notification${...}`) — not counted by the checker (templates are out of its static scope) |
| `frontend/src/components/dashboard/sms-page.tsx:131` | `sms.message_too_long` | second argument is an interpolated template literal (`Message must be ${MAX_MESSAGE_LENGTH} characters or less`) — not counted by the checker |

These four are the only fallback-shaped sites whose values are not static
literals; removing them would change runtime behavior for dynamic input, so they
are kept by design. The two `patients-page.tsx` sites are the same dynamic
concatenations cycle 5 deliberately restored after a first-draft mangling.

