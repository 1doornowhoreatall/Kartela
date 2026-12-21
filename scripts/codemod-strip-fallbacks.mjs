#!/usr/bin/env node
/**
 * scripts/codemod-strip-fallbacks.mjs — Kartela.al Phase 0 cycle 5.
 *
 * Strips redundant inline fallback literals from static t('key', ...) calls so
 * the locale bundles become the single source of truth. All keys exist in both
 * bundles (check-i18n.mjs --strict is green), so fallbacks are dead weight that
 * mask drift (97 of them DIFFER from the bundle values).
 *
 * Rewrites (static single-line fallbacks ONLY — multi-line/dynamic are untouched):
 *   t('key', 'fallback')                 -> t('key')
 *   t('key', 'fallback', opts)           -> t('key', opts)
 *   t('key', { defaultValue: 'fb' })     -> t('key')
 *   t('key', { a: 1, defaultValue: 'fb' }) -> t('key', { a: 1 })
 *   t('key') || 'fallback'               -> t('key')
 *
 * NOT touched: dynamic defaultValue expressions, || with variables, template
 * literals, dynamic keys, anything multi-line.
 *
 * Usage:
 *   node scripts/codemod-strip-fallbacks.mjs --dry-run   (report only)
 *   node scripts/codemod-strip-fallbacks.mjs --apply     (rewrite files)
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'frontend', 'src');
const APPLY = process.argv.includes('--apply');
const DRY = process.argv.includes('--dry-run') || !APPLY;

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.next') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) yield p;
  }
}

const isQuote = (c) => c === "'" || c === '"';

/** Scan a single line; return rewrite edits {start,end} (replacements are always ''). */
function stripLine(line) {
  const edits = [];
  const n = line.length;
  let i = 0;
  let inStr = null; // quote char when inside a string

  // Read a quoted string starting at i; returns end index (exclusive) or -1.
  const readStr = (start) => {
    const q = line[start];
    let k = start + 1;
    while (k < n) {
      const c = line[k];
      if (c === '\\') { k += 2; continue; }
      if (c === q) return k + 1;
      if (c === '\n') return -1;
      k++;
    }
    return -1;
  };
  // Read a balanced paren/brace/bracket group starting at the opener; returns end index (exclusive).
  const readGroup = (start) => {
    const open = line[start];
    const close = open === '(' ? ')' : open === '{' ? '}' : ']';
    let depth = 0;
    let k = start;
    let q = null;
    while (k < n) {
      const c = line[k];
      if (q) {
        if (c === '\\') { k += 2; continue; }
        if (c === q) q = null;
        k++; continue;
      }
      if (isQuote(c)) { q = c; k++; continue; }
      if (c === open) depth++;
      else if (c === close) { depth--; if (depth === 0) return k + 1; }
      else if (c === '\n') return -1;
      k++;
    }
    return -1;
  };
  const skipWs = (k) => { while (k < n && (line[k] === ' ' || line[k] === '\t')) k++; return k; };

  while (i < n) {
    const c = line[i];
    if (inStr) {
      const end = readStr(i);
      if (end === -1) return edits; // unterminated on this line: bail out safely
      i = end;
      inStr = null;
      continue;
    }
    if (c === '/' && line[i + 1] === '/') break; // rest of line is a comment
    if (isQuote(c)) { inStr = c; continue; } // do NOT advance: readStr below consumes the string

    // Match t( with the same lookbehind rule as check-i18n(-fallbacks).mjs:
    // previous non-space char must NOT be an identifier char or a dot.
    if (c === 't' && line[i + 1] === '(') {
      let p = i - 1;
      while (p >= 0 && (line[p] === ' ' || line[p] === '\t')) p--;
      const prev = p >= 0 ? line[p] : '';
      const badPrev = /[A-Za-z0-9_$.]/.test(prev);
      if (!badPrev) {
        const openIdx = i + 1;
        const closeIdx = readGroup(openIdx);
        if (closeIdx !== -1) {
          // Parse arguments (top-level commas inside the parens).
          const args = [];
          let depth = 0;
          let q = null;
          let argStart = openIdx + 1;
          for (let k = openIdx + 1; k < closeIdx - 1; k++) {
            const ch = line[k];
            if (q) { if (ch === '\\') { k++; continue; } if (ch === q) q = null; continue; }
            if (isQuote(ch)) { q = ch; continue; }
            if (ch === '(' || ch === '{' || ch === '[') { depth++; continue; }
            if (ch === ')' || ch === '}' || ch === ']') { depth--; continue; }
            if (ch === ',' && depth === 0) { args.push([argStart, k]); argStart = k + 1; }
          }
          args.push([argStart, closeIdx - 1]);

          const isStringArg = (s, e) => {
            let k = s; while (k < e && (line[k] === ' ' || line[k] === '\t')) k++;
            return k < e && isQuote(line[k]);
          };
          const trimSpan = (s, e) => {
            while (s < e && (line[s] === ' ' || line[s] === '\t')) s++;
            while (e > s && (line[e - 1] === ' ' || line[e - 1] === '\t')) e--;
            return [s, e];
          };

          // (a) Second argument is a static string literal -> strip it.
          if (args.length >= 2) {
            const [s2, e2] = trimSpan(...args[1]);
            if (isStringArg(s2, e2)) {
              // Remove the comma BEFORE this arg plus the arg itself.
              let cs = args[1][0];
              while (cs > 0 && (line[cs - 1] === ' ' || line[cs - 1] === '\t')) cs--;
              if (cs > 0 && line[cs - 1] === ',') {
                edits.push({ start: cs - 1, end: e2 });
                i = closeIdx;
                continue;
              }
            } else if (line[skipWs(s2)] === '{') {
              // (b) Options object with defaultValue.
              const body = line.slice(s2, e2);
              const m = /\bdefaultValue\s*:/.exec(body);
              if (m) {
                const valStartRel = s2 + m.index + m[0].length;
                let vk = valStartRel; while (vk < e2 && (line[vk] === ' ' || line[vk] === '\t')) vk++;
                if (vk < e2 && isQuote(line[vk])) {
                  const vEnd = readStr(vk);
                  // The string literal must BE the whole property value: the next
                  // non-space char has to be ',' or the object's closing '}'.
                  // Anything else (e.g. '+' concatenation) is a DYNAMIC expression —
                  // skip it (cycle-5 lesson: stripping half of a concatenation mangles code).
                  let nk = vEnd !== -1 ? vEnd : vk;
                  while (nk < e2 && (line[nk] === ' ' || line[nk] === '\t')) nk++;
                  const valueIsWhole = vEnd !== -1 && vEnd <= e2 && (nk >= e2 - 1 || line[nk] === ',' || line[nk] === '}');
                  if (valueIsWhole) {
                    // Static defaultValue. Remove property + one adjacent comma.
                    // Find the property's full span: from start-of-line-trivia before
                    // 'defaultValue' keyword to end of its value.
                    let propStart = s2 + m.index;
                    while (propStart > s2 && (line[propStart - 1] === ' ' || line[propStart - 1] === '\t')) propStart--;
                    let afterVal = vEnd;
                    // comma after the property?
                    let ck = afterVal; while (ck < e2 && (line[ck] === ' ' || line[ck] === '\t')) ck++;
                    let commaAfter = ck < e2 && line[ck] === ',' ? ck : -1;
                    let commaBefore = -1;
                    let bk = propStart - 1; while (bk > s2 && (line[bk - 1] === ' ' || line[bk - 1] === '\t')) bk--;
                    if (bk > s2 && line[bk - 1] === ',') { commaBefore = bk - 1; propStart = bk; }
                    // Detect "only property": remaining content after removal is empty braces.
                    const before = line.slice(s2 + 1, commaBefore !== -1 ? commaBefore : propStart).trim();
                    const afterPart = (commaAfter !== -1 ? line.slice(commaAfter + 1, e2 - 1) : '').trim();
                    const closingBraceTrim = line.slice(e2 - 1, e2).trim();
                    if (before === '' && afterPart === '' && closingBraceTrim === '}') {
                      // Whole object was { defaultValue: '...' } -> strip entire arg + preceding comma.
                      let cs = args[1][0];
                      while (cs > 0 && (line[cs - 1] === ' ' || line[cs - 1] === '\t')) cs--;
                      if (cs > 0 && line[cs - 1] === ',') edits.push({ start: cs - 1, end: e2 });
                    } else {
                      // Remove just the property (and one comma).
                      if (commaAfter !== -1) edits.push({ start: propStart, end: commaAfter + 1 });
                      else if (commaBefore !== -1) edits.push({ start: commaBefore, end: vEnd });
                      else edits.push({ start: propStart, end: vEnd });
                    }
                    i = closeIdx;
                    continue;
                  }
                }
              }
            }
          }

          // (c) t('key') || 'literal'  -> strip the || literal.
          let k2 = closeIdx;
          while (k2 < n && (line[k2] === ' ' || line[k2] === '\t')) k2++;
          if (line[k2] === '|' && line[k2 + 1] === '|' && line[k2 + 2] !== '=') {
            let k3 = k2 + 2;
            while (k3 < n && (line[k3] === ' ' || line[k3] === '\t')) k3++;
            if (k3 < n && isQuote(line[k3])) {
              const litEnd = readStr(k3);
              if (litEnd !== -1) edits.push({ start: k2, end: litEnd });
            }
          }
          i = closeIdx;
          continue;
        }
      }
    }
    i++;
  }
  // Apply edits right-to-left.
  edits.sort((a, b) => b.start - a.start);
  let out = line;
  for (const e of edits) out = out.slice(0, e.start) + out.slice(e.end);
  return edits.length ? { line: out, count: edits.length } : null;
}

let files = 0, lines = 0, edits = 0;
const changed = [];
for (const file of walk(SRC)) {
  const src = readFileSync(file, 'utf8');
  const outLines = src.split('\n');
  let fileEdits = 0;
  const transformed = outLines.map((ln) => {
    const r = stripLine(ln);
    if (r) { fileEdits += r.count; return r.line; }
    return ln;
  });
  if (fileEdits > 0) {
    files++; lines += fileEdits; edits += fileEdits;
    changed.push(relative(ROOT, file) + ' (' + fileEdits + ')');
    if (!DRY) writeFileSync(file, transformed.join('\n'));
  }
}
console.log((DRY ? '[DRY-RUN] ' : '[APPLIED] ') + files + ' files, ' + edits + ' fallback removals across ' + lines + ' lines');
if (changed.length <= 40) for (const c of changed) console.log('  ' + c);
else console.log('  (first 20)\n  ' + changed.slice(0, 20).join('\n  ') + '\n  ... +' + (changed.length - 20) + ' more');
