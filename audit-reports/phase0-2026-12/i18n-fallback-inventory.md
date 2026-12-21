# i18n fallback inventory - Kartela.al (Phase 0, 2026-12)

- Generated: 2026-12-21T09:45:38.161Z by `scripts/check-i18n-fallbacks.mjs`
- Bundles: `frontend/public/locales/en/common.json` (1687 keys), `frontend/public/locales/sq/common.json` (1687 keys)
- Files scanned: 215 (.ts/.tsx under `frontend/src`); 1 file(s) contain fallback-carrying t() calls
- Static t() calls: 1904 total, 2 carrying an inline fallback
- Scope: static t() calls with an inline fallback literal (second string
  argument, defaultValue option, or || literal). Dynamic/expression keys
  are out of scope; see scripts/check-i18n.mjs for the full call census.
- This is a REPORT, not a gate: the script always exits 0.

## Summary

| Classification | Count | Meaning |
|---|---|---|
| **DIFFERS** | **2** | fallback differs from the bundle value(s) - latent bug class: UI shows one string, translators edit another |
| KEY_MISSING | 0 | key not in the bundle(s) - the fallback masks a missing key at runtime |
| MATCH_EN | 0 | fallback equals the en value (sq value differs, or key missing in sq) |
| MATCH_SQ | 0 | fallback equals the sq value (en value differs, or key missing in en) |
| MATCH_BOTH | 0 | fallback equals both en and sq values (harmless duplicate) |
| **Total fallback-carrying calls** | **2** | |

Fallback pattern breakdown:

| Pattern | Count |
|---|
| Second string argument t(key, "fallback") | 0 |
| Options object t(key, { defaultValue: "..." }) | 2 |
| Or-literal t(key) || "fallback") | 0 |

## DIFFERS - actionable (2)

The key resolves in at least one bundle, but the inline fallback text
differs from the resolved bundle value(s). Where the key exists in the
bundle the fallback is dead code that can drift; review each row and
either remove the fallback or align it. Where the key exists in only
one bundle the fallback also masks a parity gap.

| # | Site | Key | Pattern | Fallback | en value | sq value |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/components/dashboard/patients-page.tsx:233` | `patients.add_new_for` | default-value-option | Add patient " | Add patient "{{query}}" | Shto pacientin "{{query}}" |
| 2 | `frontend/src/components/dashboard/patients-page.tsx:221` | `patients.no_results_for` | default-value-option | No patients found for " | No patients found for "{{query}}" | Nuk u gjet asnjë pacient për "{{query}}" |

## KEY_MISSING (0)

None - every fallback-carrying key resolves in at least one bundle.

## MATCH_EN (0)

Fallback equals the en value. In the Albanian-first UI these render
the fallback (English) whenever the sq lookup misses; where the key
exists in sq with a different value the fallback is redundant.

None.

## MATCH_SQ (0)

Fallback equals the sq value - consistent with the Albanian-first bundle.

None.

## MATCH_BOTH (0)

Fallback equals both bundle values - harmless today, but the literal
is still a drift risk if the bundle value is ever edited.

None.

## Method and limitations

- Bundles are flattened by dot-joining nested object keys; arrays are leaves.
  A non-string bundle value (array) can never equal a string fallback and
  is reported under DIFFERS.
- Only string-literal keys in t() calls are resolved; dynamic template and
  expression keys cannot be checked statically (see scripts/check-i18n.mjs).
- The lexer is duplicated from scripts/check-i18n.mjs (that file exports
  nothing and runs main() on import), extended to capture fallback VALUES
  and to decode string escapes so comparisons are exact.
- When a call carries more than one fallback pattern (e.g. a second
  argument AND a || literal), the first pattern in the order above is
  classified; the record counts the extra patterns.
- Single namespace (`common`, defaultNS) per `frontend/src/lib/i18n.ts`.

