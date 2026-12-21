#!/usr/bin/env node
/**
 * scripts/codemod-strip-fallbacks-ast.mjs — Kartela.al Phase 0 cycle 6.
 *
 * AST-based sibling of scripts/codemod-strip-fallbacks.mjs (cycle 5, line-based).
 * The line scanner could not safely parse multi-line t() calls and lines where
 * a JSX-text apostrophe desyncs quote tracking; 139 static fallbacks survived it.
 * This codemod parses frontend/src with ts-morph (a real TypeScript AST) and
 * removes the same redundant static inline fallbacks, so the locale bundles are
 * the single source of truth:
 *
 *   t("key", "fallback")                    -> t("key")
 *   t("key", `fallback`)                    -> t("key")            (no interpolation)
 *   t("key", "fallback", opts)              -> t("key", opts)      (args shift left)
 *   t("key", { defaultValue: "fb" })        -> t("key")            (sole property)
 *   t("key", { a: 1, defaultValue: "fb" })  -> t("key", { a: 1 })  (property only)
 *   t("key") || "fallback"                  -> t("key")
 *
 * NEVER touched (counted and reported as kept-dynamic):
 *   - a second argument that is an identifier/member/call expression, a template
 *     literal WITH interpolation, or any other non-literal expression
 *   - options objects whose defaultValue value is not a static literal (e.g. a
 *     concatenation with a variable), objects with a spread, or objects with
 *     duplicate defaultValue properties
 *   - t(key) || <non-literal>
 *
 * Formatting: edits are structural ts-morph mutations on the parsed file; every
 * other byte (including CRLF line endings) is preserved. The repo has no
 * prettier config, so no prettier pass is run (cycle-6 task note).
 *
 * Usage:
 *   node scripts/codemod-strip-fallbacks-ast.mjs --dry-run   (report only)
 *   node scripts/codemod-strip-fallbacks-ast.mjs --apply     (rewrite files)
 *
 * Exit codes: 0 = success, 2 = usage error.
 */
import { createRequire } from "node:module";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "frontend", "src");
const APPLY = process.argv.includes("--apply");
const DRY = process.argv.includes("--dry-run") || !APPLY;

for (const a of process.argv.slice(2)) {
  if (a !== "--apply" && a !== "--dry-run" && a !== "--help" && a !== "--h") {
    console.error("unknown option: " + a);
    process.exit(2);
  }
}
if (process.argv.includes("--help") || process.argv.includes("--h")) {
  console.log("Usage: node scripts/codemod-strip-fallbacks-ast.mjs [--dry-run | --apply]");
  process.exit(0);
}

// ts-morph is a devDependency of the frontend package (frontend/node_modules).
const require = createRequire(join(ROOT, "frontend", "package.json"));
let Project, SyntaxKind, ts;
try {
  ({ Project, SyntaxKind, ts } = require("ts-morph"));
} catch {
  console.error("ts-morph is not installed. Run: npm install --prefix frontend");
  process.exit(2);
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".next") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.name.endsWith(".ts") || e.name.endsWith(".tsx")) yield p;
  }
}

const isStaticLiteral = (node) => {
  const k = node.getKind();
  return k === SyntaxKind.StringLiteral || k === SyntaxKind.NoSubstitutionTemplateLiteral;
};

const isTCallWithStaticKey = (node) => {
  if (node.getKind() !== SyntaxKind.CallExpression) return false;
  const expr = node.getExpression();
  if (expr.getKind() !== SyntaxKind.Identifier || expr.getText() !== "t") return false;
  const args = node.getArguments();
  return args.length >= 1 && args[0].getKind() === SyntaxKind.StringLiteral;
};

const isDefaultProp = (p) => {
  if (p.getKind() !== SyntaxKind.PropertyAssignment) return false;
  const nameNode = p.asKind(SyntaxKind.PropertyAssignment).getNameNode();
  if (nameNode.getKind() === SyntaxKind.Identifier) return nameNode.getText() === "defaultValue";
  if (nameNode.getKind() === SyntaxKind.StringLiteral) {
    return nameNode.asKind(SyntaxKind.StringLiteral).getLiteralText() === "defaultValue";
  }
  return false;
};

/** Classify one t("staticKey", ...) call into a removal action or a keep reason. */
function classifyCall(call) {
  const args = call.getArguments();
  const key = args[0].asKind(SyntaxKind.StringLiteral).getLiteralText();
  const line = call.getStartLineNumber();
  if (args.length < 2) return { action: null, key, line };
  const a1 = args[1];
  if (isStaticLiteral(a1)) {
    return { action: "second-arg", argIndex: 1, key, line, fallbackText: a1.getText() };
  }
  if (a1.getKind() === SyntaxKind.ObjectLiteralExpression) {
    const props = a1.getProperties();
    const hasSpread = props.some((p) => p.getKind() === SyntaxKind.SpreadAssignment);
    const dps0 = props.filter(isDefaultProp);
    // No defaultValue property (and no spread that could hide one): plain options
    // object — not a fallback shape at all.
    if (dps0.length === 0 && !hasSpread) return { action: null, key, line };
    const dps = dps0;
    if (hasSpread || dps.length !== 1) {
      return { action: null, key, line, kept: hasSpread ? "object-with-spread" : "defaultValue-count-" + dps.length };
    }
    const init = dps[0].asKind(SyntaxKind.PropertyAssignment).getInitializer();
    if (!isStaticLiteral(init)) {
      return { action: null, key, line, kept: "defaultValue-dynamic", fallbackText: init.getText() };
    }
    if (props.length === 1) {
      return { action: "default-value-object", argIndex: 1, key, line, fallbackText: init.getText() };
    }
    return { action: "default-value-prop", argIndex: 1, prop: dps[0], key, line, fallbackText: init.getText() };
  }
  // Non-literal, non-object second argument (identifier, member/call expression,
  // interpolated template, binary expression, ...): dynamic — keep.
  return { action: null, key, line, kept: "second-arg-dynamic", fallbackText: a1.getText() };
}

const project = new Project({
  compilerOptions: { target: "esnext", module: "esnext", jsx: "react-jsx" },
});
const files = [...walk(SRC)];
for (const f of files) project.addSourceFileAtPath(f);

const removedByKind = { "second-arg": 0, "default-value-object": 0, "default-value-prop": 0, "or-literal": 0 };
const keptSeen = new Set();
const keptSites = [];
const changedFiles = [];
let totalRemoved = 0;
let staticKeyCalls = 0;

const recordKept = (rel, info) => {
  const id = rel + ":" + info.line + ":" + info.key + ":" + info.kept;
  if (keptSeen.has(id)) return;
  keptSeen.add(id);
  keptSites.push({ file: rel, line: info.line, key: info.key, reason: info.kept, fallbackText: info.fallbackText });
};

for (const sourceFile of project.getSourceFiles()) {
  const rel = relative(ROOT, sourceFile.getFilePath()).split(sep).join("/");
  let fileEdits = 0;
  let iter = 0;
  // Apply mode iterates to a fixpoint so cascades (e.g. t(k, "a", "b")) converge;
  // dry-run does a single classification pass.
  while (iter < 10) {
    iter++;
    const sites = [];
    for (const call of sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression)) {
      if (!isTCallWithStaticKey(call)) continue;
      if (iter === 1) staticKeyCalls++;
      const info = classifyCall(call);
      if (info.kept) {
        if (iter === 1) recordKept(rel, info);
        continue;
      }
      if (!info.action) continue;
      // Or-literal wrapper on the (unmodified) parent: t(key, ...) || "literal".
      const parent = call.getParent();
      let orLiteral = false;
      if (parent && parent.getKind() === SyntaxKind.BinaryExpression) {
        const bin = parent.asKind(SyntaxKind.BinaryExpression);
        if (bin.getOperatorToken().getKind() === ts.SyntaxKind.BarBarToken) {
          const left = bin.getLeft();
          if (left.getStart() === call.getStart() && left.getEnd() === call.getEnd()) {
            if (isStaticLiteral(bin.getRight())) orLiteral = true;
            else if (iter === 1) recordKept(rel, { ...info, kept: "or-dynamic", fallbackText: bin.getRight().getText() });
          }
        }
      }
      sites.push({ call, info, orLiteral });
    }
    if (sites.length === 0) break;
    if (!APPLY) {
      for (const s of sites) {
        fileEdits += 1 + (s.orLiteral ? 1 : 0);
        removedByKind[s.info.action]++;
      }
      break;
    }
    // Apply in reverse document order so earlier positions/references stay valid.
    sites.sort((a, b) => b.call.getStart() - a.call.getStart());
    for (const s of sites) {
      const call = s.call;
      const info = s.info;
      if (info.action === "second-arg" || info.action === "default-value-object") {
        call.removeArgument(info.argIndex);
      } else if (info.action === "default-value-prop") {
        info.prop.remove();
      }
      fileEdits++;
      removedByKind[info.action]++;
      if (s.orLiteral) {
        const bin = call.getParent();
        if (bin && bin.getKind() === SyntaxKind.BinaryExpression) {
          const b = bin.asKind(SyntaxKind.BinaryExpression);
          if (b.getOperatorToken().getKind() === ts.SyntaxKind.BarBarToken && isStaticLiteral(b.getRight())) {
            b.replaceWithText(call.getText());
            fileEdits++;
            removedByKind["or-literal"]++;
          }
        }
      }
    }
  }
  if (fileEdits > 0) {
    if (APPLY) sourceFile.save();
    totalRemoved += fileEdits;
    changedFiles.push(rel + " (" + fileEdits + ")");
  }
}

console.log((DRY ? "[DRY-RUN] " : "[APPLIED] ") + "codemod-strip-fallbacks-ast (ts-morph)");
console.log("  files scanned        : " + files.length);
console.log("  static t() calls     : " + staticKeyCalls + " (string-literal key)");
console.log("  removals             : " + totalRemoved);
console.log("    second-string-arg    : " + removedByKind["second-arg"]);
console.log("    default-value-object : " + removedByKind["default-value-object"]);
console.log("    default-value-prop   : " + removedByKind["default-value-prop"]);
console.log("    or-literal           : " + removedByKind["or-literal"]);
console.log("  kept (dynamic)       : " + keptSites.length);
for (const k of keptSites) {
  const fb = k.fallbackText ? " — " + k.fallbackText.slice(0, 70) : "";
  console.log("    " + k.file + ":" + k.line + "  key=" + k.key + "  [" + k.reason + "]" + fb);
}
if (changedFiles.length > 0) {
  console.log("  files changed        : " + changedFiles.length);
  for (const c of changedFiles.slice(0, 30)) console.log("    " + c);
  if (changedFiles.length > 30) console.log("    ... +" + (changedFiles.length - 30) + " more");
}
