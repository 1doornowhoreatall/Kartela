#!/usr/bin/env node
/**
 * scripts/check-i18n.mjs - Kartela.al Phase 0 (FE-02) i18n key auditor.
 *
 * Dependency-free Node ESM script. It:
 *   1. Flattens frontend/public/locales/{en,sq}/common.json (dot-joined keys)
 *      and diffs the two key sets for en/sq parity.
 *   2. Scans every .ts/.tsx file under frontend/src for t() calls. Static
 *      string-literal keys are resolved against the bundles; dynamic
 *      t(`a.${b}`) calls are counted but excluded from key resolution.
 *   3. Counts t() calls masked by inline fallbacks (second string argument,
 *      `defaultValue:` option, or `|| '...'` after the call).
 *
 * Flags:
 *   --strict        also fail on used-but-missing keys
 *                   (default: parity-gating only, so the job passes today)
 *   --report PATH   write a Markdown report to PATH
 *   --root DIR      repository root (default: parent of the scripts/ dir)
 *   --help          show usage
 *
 * Exit codes: 0 = ok, 1 = violation, 2 = usage/IO error.
 */

import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = join(SCRIPT_DIR, '..');

function usage() {
  return [
    'Usage: node scripts/check-i18n.mjs [options]',
    '',
    'Options:',
    '  --strict        fail on used-but-missing keys (not just en/sq parity)',
    '  --report PATH   write a Markdown report to PATH',
    '  --root DIR      repository root (default: parent of scripts/)',
    '  --help          show this help',
    '',
    'Exit codes: 0 ok, 1 violation, 2 usage/IO error.',
  ].join('\n');
}

function parseArgs(argv) {
  const opts = { strict: false, report: null, root: DEFAULT_ROOT, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--strict') opts.strict = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--report') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--report requires a PATH argument');
      opts.report = v;
    } else if (a === '--root') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--root requires a DIR argument');
      opts.root = v;
    } else if (a.startsWith('--')) {
      throw new Error('unknown option: ' + a);
    } else {
      throw new Error('unexpected positional argument: ' + a);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Bundle flattening
// ---------------------------------------------------------------------------
/** Flatten a nested JSON bundle into a Set of dot-joined keys (arrays are leaves). */
function flattenBundle(obj) {
  const keys = new Set();
  const walk = (value, prefix) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) {
        walk(v, prefix ? prefix + '.' + k : k);
      }
    } else {
      keys.add(prefix);
    }
  };
  walk(obj, '');
  return keys;
}

// ---------------------------------------------------------------------------
// Source scanning - a small hand-rolled lexer.
 //
 // It skips comments, strings, template literals (parsing ${...} interpolations
 // as code) and regex literals, then records every call that looks like t(...):
 //   - static:  first argument is a string literal -> key is resolved
 //   - dynamic: first argument is a template literal -> counted, excluded
 //   - other:   any other expression -> counted, excluded
 // Fallback masking is detected for static calls:
 //   - second argument is a string literal (i18next t(key, defaultValue))
 //   - second argument is an options object with a string defaultValue
 //   - the call is followed by || '...'
 // JSX-text apostrophes and division-vs-regex are disambiguated with a
 // previous-token heuristic (quoteAllowedBefore / tryRegex).
// ---------------------------------------------------------------------------
const WORD = /[A-Za-z0-9_$]/;
const isWordCh = (ch) => ch !== undefined && WORD.test(ch);
const DQ = String.fromCharCode(34);
const SQ = String.fromCharCode(39);
const KEYWORDS_BEFORE_STRING = new Set([
  'return', 'case', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete',
  'void', 'throw', 'yield', 'await', 'from',
]);
const KEYWORDS_BEFORE_REGEX = new Set([
  'return', 'case', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete',
  'void', 'throw', 'yield', 'await', 'default',
]);

/**
 * Scan one source file and return the t() calls it contains.
 * @param {string} src file contents
 * @param {(idx: number) => number} lineAt maps a char index to a 1-based line
 */
function scanSource(src, lineAt) {
  const calls = [];
  const n = src.length;

  function skipTrivia(j) {
    while (j < n) {
      const c = src[j];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { j++; continue; }
      if (c === '/' && src[j + 1] === '/') { while (j < n && src[j] !== '\n') j++; continue; }
      if (c === '/' && src[j + 1] === '*') {
        j += 2;
        while (j < n && !(src[j] === '*' && src[j + 1] === '/')) j++;
        j = Math.min(j + 2, n);
        continue;
      }
      break;
    }
    return j;
  }

  /** Read a quoted literal starting at j; returns the end index, or -1 when a
   * raw newline comes first (a JSX-text apostrophe, not a real string). */
  function readQuoted(j) {
    const q = src[j];
    let k = j + 1;
    while (k < n) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === q) return k + 1;
      if (c === '\n') return -1;
      k++;
    }
    return -1;
  }

  /** Raw value of a string literal whose opening quote is at j. */
  function rawStringValue(j) {
    const q = src[j];
    let k = j + 1;
    let out = '';
    while (k < n) {
      const c = src[k];
      if (c === '\\') { out += src[k + 1] ?? ''; k += 2; continue; }
      if (c === q) break;
      out += c;
      k++;
    }
    return out;
  }

  /** Previous non-whitespace index before j, or -1. */
  function prevNonWs(j) {
    let p = j - 1;
    while (p >= 0 && (src[p] === ' ' || src[p] === '\t' || src[p] === '\r' || src[p] === '\n')) p--;
    return p;
  }

  /** Start index of the identifier ending at index p (inclusive). */
  function identStart(p) {
    let s = p;
    while (s >= 0 && isWordCh(src[s])) s--;
    return s + 1;
  }

  /** Whether a quote/backtick at j plausibly opens a code string/template
   * (as opposed to an apostrophe inside JSX text). */
  function quoteAllowedBefore(j) {
    const p = prevNonWs(j);
    if (p < 0) return true;
    const c = src[p];
    if (c === '>') {
      const q = prevNonWs(p);
      return q >= 0 && src[q] === '='; // arrow =>
    }
    if ('(,=:[!&|?{};+-*/%~^'.includes(c)) return true;
    if (isWordCh(c)) {
      const ident = src.slice(identStart(p), p + 1);
      return KEYWORDS_BEFORE_STRING.has(ident);
    }
    return false; // after ) ] } etc. - JSX text, not a delimiter
  }

  /** Try to read a regex literal at j ('/'); returns its end index, or j when
   * the character is division instead. */
  function tryRegex(j) {
    const p = prevNonWs(j);
    if (p < 0) return scanRegexBody(j); // start of file
    const c = src[p];
    if (isWordCh(c)) {
      const ident = src.slice(identStart(p), p + 1);
      return KEYWORDS_BEFORE_REGEX.has(ident) ? scanRegexBody(j) : j;
    }
    if (c === ')' || c === ']' || c === '}') return j;
    if (c === DQ || c === SQ || c === '`') return j;
    if (c === '>') {
      const q = prevNonWs(p);
      return q >= 0 && src[q] === '=' ? scanRegexBody(j) : j;
    }
    return scanRegexBody(j); // after an operator or opening bracket
  }

  function scanRegexBody(j) {
    let k = j + 1;
    let inClass = false;
    while (k < n) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === '\n') return j; // bail out: treat as division
      if (inClass) { if (c === ']') inClass = false; k++; continue; }
      if (c === '[') { inClass = true; k++; continue; }
      if (c === '/') {
        k++;
        while (k < n && /[a-z]/.test(src[k])) k++; // flags
        return k;
      }
      k++;
    }
    return j;
  }

  /** Read a template literal starting at the backtick j, recursing into ${...}. */
  function readTemplate(j) {
    let k = j + 1;
    while (k < n) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === '`') return k + 1;
      if (c === '$' && src[k + 1] === '{') { k = scanCode(k + 2, true); continue; }
      k++;
    }
    return k;
  }

  /** Split a call's argument list ('(' at openIdx). Returns the argument spans
   * and the index just past the matching ')'. */
  function splitArgs(openIdx) {
    const spans = [];
    let depth = 1;
    let k = openIdx + 1;
    let start = k;
    while (k < n && depth > 0) {
      const c = src[k];
      if (c === '/' && src[k + 1] === '/') { while (k < n && src[k] !== '\n') k++; continue; }
      if (c === '/' && src[k + 1] === '*') {
        k += 2;
        while (k < n && !(src[k] === '*' && src[k + 1] === '/')) k++;
        k = Math.min(k + 2, n);
        continue;
      }
      if (c === DQ || c === SQ) {
        const end = readQuoted(k);
        k = end !== -1 ? end : k + 1;
        continue;
      }
      if (c === '`') { k = readTemplate(k); continue; }
      if (c === '/') {
        const rEnd = tryRegex(k);
        if (rEnd > k) { k = rEnd; continue; }
        k++;
        continue;
      }
      if (c === '(' || c === '[' || c === '{') { depth++; k++; continue; }
      if (c === ')' || c === ']' || c === '}') {
        depth--;
        if (depth === 0) break;
        k++;
        continue;
      }
      if (c === ',' && depth === 1) { spans.push({ start, end: k }); k++; start = k; continue; }
      k++;
    }
    spans.push({ start, end: k });
    return { spans, after: Math.min(k + 1, n) };
  }

  /** Classify one argument span of a t() call. */
  function classifyArg(span) {
    const j = skipTrivia(span.start);
    if (j >= span.end) return { kind: 'empty' };
    const c = src[j];
    if (c === DQ || c === SQ) {
      const end = readQuoted(j);
      if (end !== -1) {
        const tail = src.slice(skipTrivia(end), span.end).trim();
        if (tail === '' || /^as\b/.test(tail)) {
          return { kind: 'string', value: rawStringValue(j) };
        }
      }
      return { kind: 'other' };
    }
    if (c === '`') return { kind: 'template' };
    return { kind: 'other' };
  }

  /** Parse the t() call with identifier at tIdx and '(' at openIdx.
   * Returns the index just past the closing ')'. */
  function parseTCall(tIdx, openIdx) {
    const { spans, after } = splitArgs(openIdx);
    const first = classifyArg(spans[0]);
    const second = spans.length > 1 ? spans[1] : null;
    const record = { line: lineAt(tIdx) };

    if (first.kind === 'string') {
      record.type = 'static';
      record.key = first.value;
      const fallbacks = [];
      if (second) {
        const secondArg = classifyArg(second);
        if (secondArg.kind === 'string') {
          fallbacks.push('second-string-arg');
        } else if (src[skipTrivia(second.start)] === '{') {
          const body = src.slice(second.start, second.end);
          if (new RegExp('\\bdefaultValue\\s*:\\s*("|' + SQ + ')').test(body)) {
            fallbacks.push('default-value-option');
          }
        }
      }
      // t('key') || 'fallback'
      const k2 = skipTrivia(after);
      if (src[k2] === '|' && src[k2 + 1] === '|' && src[k2 + 2] !== '=') {
        const k3 = skipTrivia(k2 + 2);
        if (src[k3] === DQ || src[k3] === SQ) fallbacks.push('or-literal');
      }
      record.fallbacks = fallbacks;
      calls.push(record);
    } else if (first.kind === 'template') {
      record.type = 'dynamic';
      record.fallbacks = [];
      record.hasSecondArg = Boolean(second);
      calls.push(record);
    } else {
      record.type = 'other';
      calls.push(record);
    }
    return after;
  }

  /** Main code scanner. With stopAtBrace, stops at the '}' closing a ${...}
   * interpolation (returns its index; the caller consumes it). */
  function scanCode(j, stopAtBrace) {
    let depth = 0;
    while (j < n) {
      const c = src[j];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { j++; continue; }
      if (c === '/' && src[j + 1] === '/') { while (j < n && src[j] !== '\n') j++; continue; }
      if (c === '/' && src[j + 1] === '*') {
        j += 2;
        while (j < n && !(src[j] === '*' && src[j + 1] === '/')) j++;
        j = Math.min(j + 2, n);
        continue;
      }
      if (c === '/') {
        const end = tryRegex(j);
        j = end > j ? end : j + 1;
        continue;
      }
      if (c === '{') { if (stopAtBrace) depth++; j++; continue; }
      if (c === '}') {
        if (stopAtBrace) {
          if (depth === 0) return j;
          depth--;
        }
        j++;
        continue;
      }
      if (c === DQ || c === SQ) {
        if (quoteAllowedBefore(j)) {
          const end = readQuoted(j);
          if (end !== -1) { j = end; continue; }
        }
        j++;
        continue;
      }
      if (c === '`') {
        if (quoteAllowedBefore(j)) { j = readTemplate(j); continue; }
        j++;
        continue;
      }
      if (c === 't' && !isWordCh(src[j + 1]) && !isWordCh(src[j - 1])) {
        const k = skipTrivia(j + 1);
        if (src[k] === '(') { j = parseTCall(j, k); continue; }
      }
      j++;
    }
    return j;
  }

  scanCode(0, false);
  return calls;
}

// ---------------------------------------------------------------------------
// File walking / line lookup
// ---------------------------------------------------------------------------
function walkTsFiles(dir, out) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walkTsFiles(p, out);
    else if (/\.(ts|tsx)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function makeLineAt(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1);
  return (idx) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= idx) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error('error: ' + err.message);
    console.error('');
    console.error(usage());
    process.exit(2);
  }
  if (opts.help) {
    console.log(usage());
    process.exit(0);
  }

  const root = opts.root;
  const enPath = join(root, 'frontend', 'public', 'locales', 'en', 'common.json');
  const sqPath = join(root, 'frontend', 'public', 'locales', 'sq', 'common.json');
  const srcDir = join(root, 'frontend', 'src');

  let en;
  let sq;
  try {
    en = flattenBundle(JSON.parse(readFileSync(enPath, 'utf8')));
    sq = flattenBundle(JSON.parse(readFileSync(sqPath, 'utf8')));
  } catch (err) {
    console.error('error: cannot read/parse locale bundles: ' + err.message);
    process.exit(2);
  }

  let files;
  try {
    files = walkTsFiles(srcDir, []);
  } catch (err) {
    console.error('error: cannot scan ' + srcDir + ': ' + err.message);
    process.exit(2);
  }

  // -- scan -------------------------------------------------------------------
  const rel = (p) => relative(root, p).split(sep).join('/');
  const usedKeyOccurrences = new Map();
  let staticCalls = 0;
  let dynamicCalls = 0;
  let otherCalls = 0;
  let maskedCalls = 0;
  let dynamicWithSecondArg = 0;
  const maskedByKey = new Map();
  const fallbackKindCounts = { 'second-string-arg': 0, 'default-value-option': 0, 'or-literal': 0 };

  for (const file of files) {
    let src;
    try {
      src = readFileSync(file, 'utf8');
    } catch (err) {
      console.error('error: cannot read ' + file + ': ' + err.message);
      process.exit(2);
    }
    let calls;
    try {
      calls = scanSource(src, makeLineAt(src));
    } catch (err) {
      console.error('error: scanner failed on ' + file + ': ' + err.message);
      process.exit(2);
    }
    for (const call of calls) {
      if (call.type === 'static') {
        staticCalls++;
        if (!usedKeyOccurrences.has(call.key)) usedKeyOccurrences.set(call.key, []);
        usedKeyOccurrences.get(call.key).push({ file: rel(file), line: call.line });
        if (call.fallbacks.length > 0) {
          maskedCalls++;
          for (const f of call.fallbacks) fallbackKindCounts[f]++;
          if (!maskedByKey.has(call.key)) {
            maskedByKey.set(call.key, { count: 0, kinds: new Set(), sites: [] });
          }
          const agg = maskedByKey.get(call.key);
          agg.count++;
          for (const f of call.fallbacks) agg.kinds.add(f);
          agg.sites.push(rel(file) + ':' + call.line);
        }
      } else if (call.type === 'dynamic') {
        dynamicCalls++;
        if (call.hasSecondArg) dynamicWithSecondArg++;
      } else {
        otherCalls++;
      }
    }
  }

  // -- parity & missing keys --------------------------------------------------
  const onlyInEn = [...en].filter((k) => !sq.has(k)).sort();
  const onlyInSq = [...sq].filter((k) => !en.has(k)).sort();
  const missingInEn = [...usedKeyOccurrences.keys()].filter((k) => !en.has(k)).sort();
  const missingInSq = [...usedKeyOccurrences.keys()].filter((k) => !sq.has(k)).sort();

  // -- verdict ------------------------------------------------------------------
  const violations = [];
  if (onlyInEn.length || onlyInSq.length) {
    violations.push('en/sq parity broken: ' + onlyInEn.length + ' key(s) only in en, ' + onlyInSq.length + ' only in sq');
  }
  if (opts.strict && (missingInEn.length || missingInSq.length)) {
    violations.push('used-but-missing keys: ' + missingInEn.length + ' missing in en, ' + missingInSq.length + ' missing in sq (--strict)');
  }

  // -- console summary -----------------------------------------------------------
  const parityOk = onlyInEn.length === 0 && onlyInSq.length === 0;
  console.log('i18n key audit (FE-02) - scripts/check-i18n.mjs');
  console.log('  locale bundles   : en=' + en.size + ' keys, sq=' + sq.size + ' keys');
  console.log('  parity           : ' + (parityOk ? 'OK - en/sq key sets identical' : 'BROKEN (' + onlyInEn.length + ' en-only, ' + onlyInSq.length + ' sq-only)'));
  console.log('  files scanned    : ' + files.length + ' (.ts/.tsx under frontend/src)');
  console.log('  t() calls        : ' + staticCalls + ' static, ' + dynamicCalls + ' dynamic (excluded), ' + otherCalls + ' non-literal');
  console.log('  used-but-missing : ' + missingInEn.length + ' in en, ' + missingInSq.length + ' in sq' + (opts.strict ? '' : ' (not gating - use --strict to fail)'));
  console.log('  fallback-masked static t() calls: ' + maskedCalls);
  console.log('    - second string argument : ' + fallbackKindCounts['second-string-arg']);
  console.log('    - defaultValue option    : ' + fallbackKindCounts['default-value-option']);
  console.log('    - || literal after call  : ' + fallbackKindCounts['or-literal']);
  if (dynamicWithSecondArg > 0) {
    console.log('  note: ' + dynamicWithSecondArg + ' dynamic t() call(s) also carry a fallback/expression argument');
  }
  for (const v of violations) console.error('VIOLATION: ' + v);

  // -- report --------------------------------------------------------------------
  if (opts.report) {
    const md = buildReport({
      filesScanned: files.length,
      en, sq, onlyInEn, onlyInSq, missingInEn, missingInSq,
      usedKeyOccurrences, staticCalls, dynamicCalls, otherCalls,
      maskedCalls, maskedByKey, fallbackKindCounts, dynamicWithSecondArg,
      strict: opts.strict, violations, parityOk,
    });
    try {
      mkdirSync(dirname(opts.report), { recursive: true });
      writeFileSync(opts.report, md, 'utf8');
      console.log('  report written   : ' + opts.report);
    } catch (err) {
      console.error('error: cannot write report to ' + opts.report + ': ' + err.message);
      process.exit(2);
    }
  }

  process.exit(violations.length > 0 ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------
function buildReport(ctx) {
  const L = [];
  const tick = (s) => String.fromCharCode(96) + s + String.fromCharCode(96);
  const namespaceOf = (key) => (key.includes('.') ? key.split('.')[0] : '(root)');

  L.push('# i18n key audit - Kartela.al (Phase 0, FE-02)');
  L.push('');
  L.push('- Generated: ' + new Date().toISOString() + ' by `scripts/check-i18n.mjs`');
  L.push('- Mode: ' + (ctx.strict ? '--strict (missing keys also gate)' : 'parity-gating only (missing keys reported, not gating)'));
  L.push('- Files scanned: ' + ctx.filesScanned + ' (.ts/.tsx under `frontend/src`)');
  L.push('');
  L.push('## Summary');
  L.push('');
  L.push('| Check | Result |');
  L.push('|---|---|');
  L.push('| en bundle keys | ' + ctx.en.size + ' |');
  L.push('| sq bundle keys | ' + ctx.sq.size + ' |');
  L.push('| en/sq parity | ' + (ctx.parityOk ? 'HOLDS - key sets identical' : 'BROKEN - ' + ctx.onlyInEn.length + ' en-only, ' + ctx.onlyInSq.length + ' sq-only') + ' |');
  L.push('| Static t() calls scanned | ' + ctx.staticCalls + ' |');
  L.push('| Dynamic t() calls (counted, excluded) | ' + ctx.dynamicCalls + ' |');
  L.push('| Non-literal t() calls (counted, excluded) | ' + ctx.otherCalls + ' |');
  L.push('| Distinct static keys used | ' + ctx.usedKeyOccurrences.size + ' |');
  L.push('| Used-but-missing in **en** | ' + ctx.missingInEn.length + ' |');
  L.push('| Used-but-missing in **sq** | ' + ctx.missingInSq.length + ' |');
  L.push('| Inline-fallback-masked static t() calls | ' + ctx.maskedCalls + ' |');
  L.push('');

  L.push('## en/sq parity');
  L.push('');
  if (ctx.parityOk) {
    L.push('Parity holds: the en and sq `common.json` bundles expose the same ' + ctx.en.size + ' dot-joined keys.');
  } else {
    if (ctx.onlyInEn.length) {
      L.push('### Keys only in en (' + ctx.onlyInEn.length + ')');
      L.push('');
      for (const k of ctx.onlyInEn) L.push('- ' + tick(k));
      L.push('');
    }
    if (ctx.onlyInSq.length) {
      L.push('### Keys only in sq (' + ctx.onlyInSq.length + ')');
      L.push('');
      for (const k of ctx.onlyInSq) L.push('- ' + tick(k));
      L.push('');
    }
  }

  L.push('## Used-but-missing keys (worklist)');
  L.push('');
  if (!ctx.missingInEn.length && !ctx.missingInSq.length) {
    L.push('None - every statically referenced key resolves in both bundles.');
  } else {
    const byNs = new Map();
    const add = (key, which) => {
      const ns = namespaceOf(key);
      if (!byNs.has(ns)) byNs.set(ns, new Map());
      const m = byNs.get(ns);
      if (!m.has(key)) m.set(key, { missingIn: new Set(), sites: [] });
      const entry = m.get(key);
      entry.missingIn.add(which);
      entry.sites = (ctx.usedKeyOccurrences.get(key) || []).map((o) => o.file + ':' + o.line);
    };
    for (const k of ctx.missingInEn) add(k, 'en');
    for (const k of ctx.missingInSq) add(k, 'sq');
    const nsNames = [...byNs.keys()].sort();
    L.push('Grouped by namespace (top-level key of the bundle). ' + ctx.missingInEn.length + ' key(s) missing in en, ' + ctx.missingInSq.length + ' missing in sq.');
    L.push('');
    for (const ns of nsNames) {
      const m = byNs.get(ns);
      const keys = [...m.keys()].sort();
      L.push('### ' + tick(ns) + ' (' + keys.length + ' key' + (keys.length === 1 ? '' : 's') + ')');
      L.push('');
      L.push('| Key | Missing in | Referenced at |');
      L.push('|---|---|---|');
      for (const k of keys) {
        const e = m.get(k);
        const where = [...e.missingIn].sort().join(', ');
        const sites = e.sites.slice(0, 3).map(tick).join(', ') + (e.sites.length > 3 ? ' +' + (e.sites.length - 3) + ' more' : '');
        L.push('| ' + tick(k) + ' | ' + where + ' | ' + sites + ' |');
      }
      L.push('');
    }
  }

  L.push('## Inline-fallback-masked t() calls');
  L.push('');
  L.push('Static t() calls carrying an inline fallback: **' + ctx.maskedCalls + '**.');
  L.push('');
  L.push('These mask missing keys at runtime (i18next renders the fallback instead of');
  L.push('failing), which is why FE-02 gaps stay invisible until --strict gating.');
  L.push('');
  L.push('| Fallback pattern | Count |');
  L.push('|---|---|');
  L.push('| Second string argument `t(key, fallback)` | ' + ctx.fallbackKindCounts['second-string-arg'] + ' |');
  L.push('| Options object with string `defaultValue` | ' + ctx.fallbackKindCounts['default-value-option'] + ' |');
  L.push('| Followed by `|| literal` | ' + ctx.fallbackKindCounts['or-literal'] + ' |');
  if (ctx.dynamicWithSecondArg > 0) {
    L.push('');
    L.push('Additionally, ' + ctx.dynamicWithSecondArg + ' dynamic template-literal t() call(s) also carry a');
    L.push('fallback/expression argument; they are counted but excluded from the worklist.');
  }
  L.push('');
  if (ctx.maskedByKey.size > 0) {
    L.push('### Masked calls aggregated by key');
    L.push('');
    L.push('| Key | Masked occurrences | Patterns | Example sites |');
    L.push('|---|---|---|---|');
    const rows = [...ctx.maskedByKey.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));
    for (const [key, agg] of rows) {
      const kinds = [...agg.kinds].sort().join(', ');
      const sites = agg.sites.slice(0, 2).map(tick).join(', ') + (agg.sites.length > 2 ? ' +' + (agg.sites.length - 2) + ' more' : '');
      L.push('| ' + tick(key) + ' | ' + agg.count + ' | ' + kinds + ' | ' + sites + ' |');
    }
    L.push('');
  }

  L.push('## Method and limitations');
  L.push('');
  L.push('- Bundles are flattened by dot-joining nested object keys; arrays are leaves.');
  L.push('- Only string-literal keys in t() calls are resolved; dynamic template and');
  L.push('  expression keys are counted but cannot be checked statically.');
  L.push('- The scanner is a purpose-built lexer (comments, strings, template literals');
  L.push('  with ${} recursion, regex literals, JSX-text apostrophe disambiguation).');
  L.push('  It does not build a full AST; exotic syntax could be misread.');
  L.push('- Single namespace (`common`, defaultNS) per `frontend/src/lib/i18n.ts`.');
  L.push('');
  if (ctx.violations.length) {
    L.push('## Violations');
    L.push('');
    for (const v of ctx.violations) L.push('- ' + v);
    L.push('');
  }
  return L.join('\n') + '\n';
}

main();
