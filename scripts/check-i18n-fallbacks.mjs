#!/usr/bin/env node
/**
 * scripts/check-i18n-fallbacks.mjs - Kartela.al Phase 0 inline-fallback inventory.
 *
 * Dependency-free Node ESM report script (NOT a gate - exits 0 on success).
 * For every static t() call that carries an inline fallback literal
 *   - t("key", "fallback")                second string argument
 *   - t("key", { defaultValue: "..." })   options object with string defaultValue
 *   - t("key") || "fallback"              or-literal after the call
 * it resolves the key against the en AND sq bundles and classifies it:
 *   MATCH_EN    - fallback equals the en bundle value
 *   MATCH_SQ    - fallback equals the sq bundle value
 *   MATCH_BOTH  - fallback equals both en and sq values
 *   DIFFERS     - key resolves, but the fallback differs from the bundle
 *                 value(s): latent bug class - the UI shows one string
 *                 while translators edit another
 *   KEY_MISSING - key not present in the bundle(s) at all
 *
 * The lexer mirrors scripts/check-i18n.mjs (that script exports nothing and
 * runs main() on import, so the small scanner is duplicated here), extended
 * to capture fallback literal VALUES and to decode string escapes so
 * comparisons against parsed JSON bundle values are exact.
 *
 * Flags:
 *   --root DIR      repository root (default: parent of the scripts/ dir)
 *   --report PATH   Markdown report path (default:
 *                   audit-reports/phase0-2026-12/i18n-fallback-inventory.md)
 *   --stdout        also print the full Markdown report to stdout
 *   --help          show usage
 *
 * Exit codes: 0 = report produced (this is not a gate), 2 = usage/IO error.
 */

import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = join(SCRIPT_DIR, '..');

function usage() {
  return [
    'Usage: node scripts/check-i18n-fallbacks.mjs [options]',
    '',
    'Options:',
    '  --root DIR      repository root (default: parent of scripts/)',
    '  --report PATH   Markdown report path (default:',
    '                  audit-reports/phase0-2026-12/i18n-fallback-inventory.md)',
    '  --stdout        also print the full report to stdout',
    '  --help          show this help',
    '',
    'Exit codes: 0 = report produced (not a gate), 2 = usage/IO error.',
  ].join('\n');
}

function parseArgs(argv) {
  const defaultReport = join(DEFAULT_ROOT, 'audit-reports', 'phase0-2026-12', 'i18n-fallback-inventory.md');
  const opts = { root: DEFAULT_ROOT, report: defaultReport, stdout: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '--h') opts.help = true;
    else if (a === '--stdout') opts.stdout = true;
    else if (a === '--root') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--root requires a DIR argument');
      opts.root = v;
      opts.report = join(v, 'audit-reports', 'phase0-2026-12', 'i18n-fallback-inventory.md');
    } else if (a === '--report') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--report requires a PATH argument');
      opts.report = v;
    } else if (a.startsWith('--')) {
      throw new Error('unknown option: ' + a);
    } else {
      throw new Error('unexpected positional argument: ' + a);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Bundle flattening (key -> value; arrays and primitives are leaves)
// ---------------------------------------------------------------------------
function flattenBundleValues(obj) {
  const map = new Map();
  const walk = (value, prefix) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) {
        walk(v, prefix ? prefix + '.' + k : k);
      }
    } else {
      map.set(prefix, value);
    }
  };
  walk(obj, '');
  return map;
}
// ---------------------------------------------------------------------------
// Source scanning - lexer duplicated from scripts/check-i18n.mjs (that file
// exports nothing and runs main() on import), extended so fallback literal
// VALUES are captured alongside their pattern kind.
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

/** Decode JS/JSON string escapes so literal values compare exactly with the
 * parsed JSON bundle values. */
function decodeEscapes(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c !== '\\') { out += c; continue; }
    const e = raw[++i];
    if (e === undefined) { out += c; break; }
    switch (e) {
      case 'n': out += '\n'; break;
      case 't': out += '\t'; break;
      case 'r': out += '\r'; break;
      case 'b': out += '\b'; break;
      case 'f': out += '\f'; break;
      case 'v': out += '\v'; break;
      case '0': out += '\0'; break;
      case 'x': {
        const h = raw.slice(i + 1, i + 3);
        if (/^[0-9a-fA-F]{2}$/.test(h)) { out += String.fromCharCode(parseInt(h, 16)); i += 2; }
        else out += e;
        break;
      }
      case 'u': {
        const h = raw.slice(i + 1, i + 5);
        if (/^[0-9a-fA-F]{4}$/.test(h)) { out += String.fromCharCode(parseInt(h, 16)); i += 4; }
        else out += e;
        break;
      }
      default: out += e;
    }
  }
  return out;
}

/**
 * Scan one source file and return its static t() calls (fallbacks array may
 * be empty for t(key) without a fallback).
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

  /** Decoded value of a string literal whose opening quote is at j. */
  function stringValue(j) {
    const q = src[j];
    let k = j + 1;
    let raw = '';
    while (k < n) {
      const c = src[k];
      if (c === '\\') { raw += src[k] + (src[k + 1] ?? ''); k += 2; continue; }
      if (c === q) break;
      raw += c;
      k++;
    }
    return decodeEscapes(raw);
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

  /** Try to read a regex literal at j; returns its end index, or j when the
   * character is division instead. */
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

  /** Split a call argument list (openIdx at the opening paren). Returns the
   * argument spans and the index just past the matching close paren. */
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

  /** Classify one argument span of a t() call (string literal or other). */
  function classifyArg(span) {
    const j = skipTrivia(span.start);
    if (j >= span.end) return { kind: 'empty' };
    const c = src[j];
    if (c === DQ || c === SQ) {
      const end = readQuoted(j);
      if (end !== -1) {
        const tail = src.slice(skipTrivia(end), span.end).trim();
        if (tail === '' || /^as\b/.test(tail)) {
          return { kind: 'string', value: stringValue(j) };
        }
      }
      return { kind: 'other' };
    }
    if (c === '`') return { kind: 'template' };
    return { kind: 'other' };
  }

  /** Parse the t() call with identifier at tIdx and open paren at openIdx.
   * Returns the index just past the closing paren. */
  function parseTCall(tIdx, openIdx) {
    const { spans, after } = splitArgs(openIdx);
    const first = classifyArg(spans[0]);
    const second = spans.length > 1 ? spans[1] : null;

    if (first.kind === 'string') {
      const fallbacks = []; // { kind, value }, pattern order as in check-i18n.mjs
      if (second) {
        const secondArg = classifyArg(second);
        if (secondArg.kind === 'string') {
          fallbacks.push({ kind: 'second-string-arg', value: secondArg.value });
        } else if (src[skipTrivia(second.start)] === '{') {
          const body = src.slice(second.start, second.end);
          const m = /\bdefaultValue\s*:\s*(["'])/.exec(body);
          if (m) {
            const quoteIdx = second.start + m.index + m[0].length - 1;
            fallbacks.push({ kind: 'default-value-option', value: stringValue(quoteIdx) });
          }
        }
      }
      // t(key) || fallback
      const k2 = skipTrivia(after);
      if (src[k2] === '|' && src[k2 + 1] === '|' && src[k2 + 2] !== '=') {
        const k3 = skipTrivia(k2 + 2);
        if (src[k3] === DQ || src[k3] === SQ) {
          fallbacks.push({ kind: 'or-literal', value: stringValue(k3) });
        }
      }
      calls.push({ line: lineAt(tIdx), key: first.value, fallbacks });
    }
    return after;
  }

  /** Main code scanner (mirrors check-i18n.mjs; stopAtBrace for ${...}). */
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
// File walking / line lookup (mirrors check-i18n.mjs)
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
// Classification
// ---------------------------------------------------------------------------
const CATEGORIES = ['MATCH_EN', 'MATCH_SQ', 'MATCH_BOTH', 'DIFFERS', 'KEY_MISSING'];

function classify(key, fallback, enMap, sqMap) {
  const inEn = enMap.has(key);
  const inSq = sqMap.has(key);
  if (!inEn && !inSq) return { category: 'KEY_MISSING', inEn, inSq, enVal: undefined, sqVal: undefined };
  const enVal = inEn ? enMap.get(key) : undefined;
  const sqVal = inSq ? sqMap.get(key) : undefined;
  const eqEn = inEn && typeof enVal === 'string' && fallback === enVal;
  const eqSq = inSq && typeof sqVal === 'string' && fallback === sqVal;
  if (eqEn && eqSq) return { category: 'MATCH_BOTH', inEn, inSq, enVal, sqVal };
  if (eqEn) return { category: 'MATCH_EN', inEn, inSq, enVal, sqVal };
  if (eqSq) return { category: 'MATCH_SQ', inEn, inSq, enVal, sqVal };
  return { category: 'DIFFERS', inEn, inSq, enVal, sqVal };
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

  let enMap;
  let sqMap;
  try {
    enMap = flattenBundleValues(JSON.parse(readFileSync(enPath, 'utf8')));
    sqMap = flattenBundleValues(JSON.parse(readFileSync(sqPath, 'utf8')));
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
  const records = [];
  let staticCalls = 0;
  let filesWithFallbacks = 0;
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
    let fileHasFallback = false;
    for (const call of calls) {
      staticCalls++;
      if (call.fallbacks.length === 0) continue;
      fileHasFallback = true;
      // Primary fallback = first pattern found (second-string-arg,
      // default-value-option, then or-literal); extra patterns are counted.
      const primary = call.fallbacks[0];
      const c = classify(call.key, primary.value, enMap, sqMap);
      records.push({
        file: rel(file),
        line: call.line,
        key: call.key,
        kind: primary.kind,
        fallback: primary.value,
        fallbackCount: call.fallbacks.length,
        ...c,
      });
    }
    if (fileHasFallback) filesWithFallbacks++;
  }

  // -- tally ------------------------------------------------------------------
  const counts = { MATCH_EN: 0, MATCH_SQ: 0, MATCH_BOTH: 0, DIFFERS: 0, KEY_MISSING: 0 };
  const kindCounts = { 'second-string-arg': 0, 'default-value-option': 0, 'or-literal': 0 };
  for (const r of records) {
    counts[r.category]++;
    kindCounts[r.kind]++;
  }

  // -- console summary ---------------------------------------------------------
  console.log('i18n fallback inventory - scripts/check-i18n-fallbacks.mjs');
  console.log('  bundles            : en=' + enMap.size + ' keys, sq=' + sqMap.size + ' keys');
  console.log('  files scanned      : ' + files.length + ' (.ts/.tsx under frontend/src); ' + filesWithFallbacks + ' with fallback calls');
  console.log('  static t() calls   : ' + staticCalls + ' total, ' + records.length + ' carrying an inline fallback');
  console.log('  fallback patterns  : second-string-arg=' + kindCounts['second-string-arg'] + ', default-value-option=' + kindCounts['default-value-option'] + ', or-literal=' + kindCounts['or-literal']);
  for (const cat of CATEGORIES) console.log('  ' + cat.padEnd(12) + ': ' + counts[cat]);
  console.log('  report             : ' + opts.report);

  // -- report -------------------------------------------------------------------
  const md = buildReport({
    filesScanned: files.length, filesWithFallbacks, staticCalls, enMap, sqMap, records, counts, kindCounts,
  });
  try {
    mkdirSync(dirname(opts.report), { recursive: true });
    writeFileSync(opts.report, md, 'utf8');
    console.log('  report written     : ' + opts.report);
  } catch (err) {
    console.error('error: cannot write report to ' + opts.report + ': ' + err.message);
    process.exit(2);
  }
  if (opts.stdout) {
    console.log('');
    console.log(md);
  }

  // Report, not a gate: always exit 0 when the report was produced.
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------
function buildReport(ctx) {
  const L = [];
  const tick = (s) => String.fromCharCode(96) + s + String.fromCharCode(96);
  const cell = (s) => {
    if (s === undefined) return '';
    let t = String(s);
    if (t.length > 120) t = t.slice(0, 117) + '...';
    return t.replace(/\|/g, '\\|').replace(/\r?\n/g, '\\n');
  };
  const byCat = (cat) => ctx.records.filter((r) => r.category === cat);
  const sortByKeySite = (a, b) => a.key.localeCompare(b.key) || a.file.localeCompare(b.file) || a.line - b.line;

  L.push('# i18n fallback inventory - Kartela.al (Phase 0, 2026-12)');
  L.push('');
  L.push('- Generated: ' + new Date().toISOString() + ' by `scripts/check-i18n-fallbacks.mjs`');
  L.push('- Bundles: `frontend/public/locales/en/common.json` (' + ctx.enMap.size + ' keys), `frontend/public/locales/sq/common.json` (' + ctx.sqMap.size + ' keys)');
  L.push('- Files scanned: ' + ctx.filesScanned + ' (.ts/.tsx under `frontend/src`); ' + ctx.filesWithFallbacks + ' file(s) contain fallback-carrying t() calls');
  L.push('- Static t() calls: ' + ctx.staticCalls + ' total, ' + ctx.records.length + ' carrying an inline fallback');
  L.push('- Scope: static t() calls with an inline fallback literal (second string');
  L.push('  argument, defaultValue option, or || literal). Dynamic/expression keys');
  L.push('  are out of scope; see scripts/check-i18n.mjs for the full call census.');
  L.push('- This is a REPORT, not a gate: the script always exits 0.');
  L.push('');
  L.push('## Summary');
  L.push('');
  L.push('| Classification | Count | Meaning |');
  L.push('|---|---|---|');
  L.push('| **DIFFERS** | **' + ctx.counts.DIFFERS + '** | fallback differs from the bundle value(s) - latent bug class: UI shows one string, translators edit another |');
  L.push('| KEY_MISSING | ' + ctx.counts.KEY_MISSING + ' | key not in the bundle(s) - the fallback masks a missing key at runtime |');
  L.push('| MATCH_EN | ' + ctx.counts.MATCH_EN + ' | fallback equals the en value (sq value differs, or key missing in sq) |');
  L.push('| MATCH_SQ | ' + ctx.counts.MATCH_SQ + ' | fallback equals the sq value (en value differs, or key missing in en) |');
  L.push('| MATCH_BOTH | ' + ctx.counts.MATCH_BOTH + ' | fallback equals both en and sq values (harmless duplicate) |');
  L.push('| **Total fallback-carrying calls** | **' + ctx.records.length + '** | |');
  L.push('');
  L.push('Fallback pattern breakdown:');
  L.push('');
  L.push('| Pattern | Count |');
  L.push('|---|');
  L.push('| Second string argument t(key, "fallback") | ' + ctx.kindCounts['second-string-arg'] + ' |');
  L.push('| Options object t(key, { defaultValue: "..." }) | ' + ctx.kindCounts['default-value-option'] + ' |');
  L.push('| Or-literal t(key) || "fallback") | ' + ctx.kindCounts['or-literal'] + ' |');
  L.push('');
  const differs = byCat('DIFFERS').sort(sortByKeySite);
  L.push('## DIFFERS - actionable (' + differs.length + ')');
  L.push('');
  L.push('The key resolves in at least one bundle, but the inline fallback text');
  L.push('differs from the resolved bundle value(s). Where the key exists in the');
  L.push('bundle the fallback is dead code that can drift; review each row and');
  L.push('either remove the fallback or align it. Where the key exists in only');
  L.push('one bundle the fallback also masks a parity gap.');
  L.push('');
  if (!differs.length) {
    L.push('None.');
    L.push('');
  } else {
    L.push('| # | Site | Key | Pattern | Fallback | en value | sq value |');
    L.push('|---|---|---|---|---|---|---|');
    differs.forEach((r, i) => {
      L.push('| ' + (i + 1) + ' | ' + tick(r.file + ':' + r.line) + ' | ' + tick(r.key) + ' | ' + r.kind + ' | ' + cell(r.fallback) + ' | ' + cell(r.inEn ? r.enVal : '(key missing)') + ' | ' + cell(r.inSq ? r.sqVal : '(key missing)') + ' |');
    });
    L.push('');
  }
  const missing = byCat('KEY_MISSING').sort(sortByKeySite);
  L.push('## KEY_MISSING (' + missing.length + ')');
  L.push('');
  if (!missing.length) {
    L.push('None - every fallback-carrying key resolves in at least one bundle.');
    L.push('');
  } else {
    L.push('The key is absent from both bundles; the fallback is what renders today.');
    L.push('');
    L.push('| # | Site | Key | Pattern | Fallback |');
    L.push('|---|---|---|---|---|');
    missing.forEach((r, i) => {
      L.push('| ' + (i + 1) + ' | ' + tick(r.file + ':' + r.line) + ' | ' + tick(r.key) + ' | ' + r.kind + ' | ' + cell(r.fallback) + ' |');
    });
    L.push('');
  }
  for (const cat of ['MATCH_EN', 'MATCH_SQ', 'MATCH_BOTH']) {
    const rows = byCat(cat).sort(sortByKeySite);
    L.push('## ' + cat + ' (' + rows.length + ')');
  L.push('');
    if (cat === 'MATCH_BOTH') {
      L.push('Fallback equals both bundle values - harmless today, but the literal');
      L.push('is still a drift risk if the bundle value is ever edited.');
      L.push('');
    } else if (cat === 'MATCH_EN') {
      L.push('Fallback equals the en value. In the Albanian-first UI these render');
      L.push('the fallback (English) whenever the sq lookup misses; where the key');
      L.push('exists in sq with a different value the fallback is redundant.');
      L.push('');
    } else {
      L.push('Fallback equals the sq value - consistent with the Albanian-first bundle.');
      L.push('');
    }
    if (!rows.length) {
      L.push('None.');
      L.push('');
    } else {
      L.push('| # | Site | Key | Pattern | Fallback | en value | sq value |');
      L.push('|---|---|---|---|---|---|---|');
      rows.forEach((r, i) => {
        L.push('| ' + (i + 1) + ' | ' + tick(r.file + ':' + r.line) + ' | ' + tick(r.key) + ' | ' + r.kind + ' | ' + cell(r.fallback) + ' | ' + cell(r.inEn ? r.enVal : '(key missing)') + ' | ' + cell(r.inSq ? r.sqVal : '(key missing)') + ' |');
      });
      L.push('');
    }
  }
  L.push('## Method and limitations');
  L.push('');
  L.push('- Bundles are flattened by dot-joining nested object keys; arrays are leaves.');
  L.push('  A non-string bundle value (array) can never equal a string fallback and');
  L.push('  is reported under DIFFERS.');
  L.push('- Only string-literal keys in t() calls are resolved; dynamic template and');
  L.push('  expression keys cannot be checked statically (see scripts/check-i18n.mjs).');
  L.push('- The lexer is duplicated from scripts/check-i18n.mjs (that file exports');
  L.push('  nothing and runs main() on import), extended to capture fallback VALUES');
  L.push('  and to decode string escapes so comparisons are exact.');
  L.push('- When a call carries more than one fallback pattern (e.g. a second');
  L.push('  argument AND a || literal), the first pattern in the order above is');
  L.push('  classified; the record counts the extra patterns.');
  L.push('- Single namespace (`common`, defaultNS) per `frontend/src/lib/i18n.ts`.');
  L.push('');
  return L.join('\n') + '\n';
}

main();
