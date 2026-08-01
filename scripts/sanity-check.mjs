#!/usr/bin/env node
/**
 * Dayedes — repository sanity check.
 *
 *   npm run check              # human-readable report, exits 1 on any ERROR
 *   npm run check -- --json    # machine-readable
 *   npm run check -- --report  # also writes reports/sanity-<timestamp>.md
 *   npm run check -- --warn-as-error
 *
 * Designed to be run on a schedule (see .github/workflows/sanity.yml). It parses
 * every source file with esbuild's parser and then runs a battery of structural
 * checks that lint cannot express: contract drift between the API and its two
 * clients, unresolvable relative imports, design-token violations, money handled
 * as floats, undocumented environment variables, leftover stubs, and secrets.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = new Set(process.argv.slice(2));
const AS_JSON = args.has('--json');
const WRITE_REPORT = args.has('--report');
const WARN_AS_ERROR = args.has('--warn-as-error');

const IGNORED_DIRS = new Set([
  'node_modules', 'dist', 'build', '.git', 'coverage', '.vite', '.vercel', 'uploads', 'tmp', 'reports',
]);
const SOURCE_EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx']);

const findings = [];
const stats = { files: 0, sourceFiles: 0, lines: 0, byWorkspace: {} };

const add = (level, check, message, file, line) =>
  findings.push({ level, check, message, file: file ? rel(file) : null, line: line ?? null });
const error = (...a) => add('error', ...a);
const warn = (...a) => add('warn', ...a);
const info = (...a) => add('info', ...a);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/* ------------------------------------------------------------------ walk -- */

function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.env.example') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const allFiles = walk(ROOT);
stats.files = allFiles.length;

const sourceFiles = allFiles.filter((f) => SOURCE_EXT.has(path.extname(f)));
stats.sourceFiles = sourceFiles.length;

const read = (() => {
  const cache = new Map();
  return (f) => {
    if (!cache.has(f)) {
      try {
        cache.set(f, fs.readFileSync(f, 'utf8'));
      } catch {
        cache.set(f, '');
      }
    }
    return cache.get(f);
  };
})();

const workspaceOf = (f) => rel(f).split('/')[0];
for (const f of sourceFiles) {
  const ws = workspaceOf(f);
  const lines = read(f).split('\n').length;
  stats.lines += lines;
  stats.byWorkspace[ws] ??= { files: 0, lines: 0 };
  stats.byWorkspace[ws].files += 1;
  stats.byWorkspace[ws].lines += lines;
}

const lineOf = (source, index) => source.slice(0, index).split('\n').length;

/* ------------------------------------------------------------- 1. parse -- */

let esbuild = null;
try {
  esbuild = require('esbuild');
} catch {
  /* installed as a vite transitive dep; skipped when absent */
}

async function checkParse() {
  if (!esbuild) {
    warn('parse', 'esbuild not installed — run `npm install` first; syntax parsing skipped.');
    return;
  }
  for (const file of sourceFiles) {
    const ext = path.extname(file);
    try {
      await esbuild.transform(read(file), {
        loader: ext === '.ts' ? 'ts' : ext === '.tsx' ? 'tsx' : 'jsx',
        format: 'esm',
        sourcefile: file,
      });
    } catch (e) {
      const first = e.errors?.[0];
      error('parse', first?.text ?? e.message, file, first?.location?.line);
    }
  }
}

/* --------------------------------------------------- 2. relative imports -- */

const IMPORT_RE = /(?:from\s+|import\s+|require\(\s*)['"](\.[^'"]+)['"]/g;
const RESOLVE_EXT = ['', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '/index.js', '/index.jsx'];

function checkImports() {
  for (const file of sourceFiles) {
    const source = read(file);
    for (const m of source.matchAll(IMPORT_RE)) {
      const spec = m[1];
      if (/\.(css|scss|svg|png|jpe?g|webp|json|woff2?)$/.test(spec)) {
        const asset = path.resolve(path.dirname(file), spec);
        if (!fs.existsSync(asset)) error('imports', `Missing asset "${spec}"`, file, lineOf(source, m.index));
        continue;
      }
      const base = path.resolve(path.dirname(file), spec);
      if (!RESOLVE_EXT.some((ext) => fs.existsSync(base + ext))) {
        error('imports', `Unresolvable import "${spec}"`, file, lineOf(source, m.index));
      }
    }
  }
}

/* ------------------------------------------------ 3. API contract drift -- */

/** Routes the Express app registers, derived from router files. */
function collectServerRoutes() {
  const routes = new Set();
  const routeFiles = sourceFiles.filter((f) => rel(f).startsWith('server/src/routes/'));
  const mountRe = /\.use\(\s*['"]([^'"]+)['"]\s*,\s*(?:[\w.]+\s*,\s*)*?(\w+)\s*\)/g;
  const verbRe = /\b\w*[Rr]outer\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g;
  // Handles both default and named import forms of a relative specifier.
  const importRe = /import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s+['"](\.[^'"]+)['"]/g;

  // A router file may be mounted at several prefixes (named exports), so a file
  // maps to a *set* of prefixes rather than a single one.
  const prefixes = new Map(); // absolute file path -> Set<prefix>
  const indexFile = routeFiles.find((f) => /routes\/index\.js$/.test(f));

  const assign = (file, prefix, seen = new Set()) => {
    const key = `${file}::${prefix}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!prefixes.has(file)) prefixes.set(file, new Set());
    prefixes.get(file).add(prefix);

    const source = read(file);
    const bindings = new Map(); // local name -> resolved file
    for (const im of source.matchAll(importRe)) {
      const resolved = RESOLVE_EXT.map((e) => path.resolve(path.dirname(file), im[3] + e)).find(
        (p) => fs.existsSync(p) && fs.statSync(p).isFile(),
      );
      if (!resolved) continue;
      if (im[1]) bindings.set(im[1], resolved);
      for (const named of (im[2] ?? '').split(',')) {
        const local = named.trim().split(/\s+as\s+/).pop()?.trim();
        if (local) bindings.set(local, resolved);
      }
    }
    for (const m of source.matchAll(mountRe)) {
      const child = bindings.get(m[2]);
      if (child) assign(child, path.posix.join(prefix, m[1]), seen);
    }
  };

  if (indexFile) assign(indexFile, '/api');
  for (const file of routeFiles) if (!prefixes.has(file)) assign(file, '/api');

  for (const [file, mounts] of prefixes) {
    for (const m of read(file).matchAll(verbRe)) {
      for (const prefix of mounts) {
        routes.add(`${m[1].toUpperCase()} ${path.posix.join(prefix, m[2]).replace(/\/$/, '') || '/'}`);
      }
    }
  }

  // A few routes are registered straight on the app (the Razorpay webhook needs
  // the raw body, so it is mounted before the JSON parser).
  const appFile = path.join(ROOT, 'server/src/app.js');
  if (fs.existsSync(appFile)) {
    for (const m of read(appFile).matchAll(/\bapp\.(get|post|put|patch|delete)\(\s*['"](\/[^'"]*)['"]/g)) {
      routes.add(`${m[1].toUpperCase()} ${m[2].replace(/\/$/, '') || '/'}`);
    }
  }

  return routes;
}

/** Endpoints the clients call through their api wrapper. */
function collectClientCalls() {
  const calls = [];
  const callRe = /\bapi\.(get|post|put|patch|delete)\(\s*(`[^`]*`|'[^']*'|"[^"]*")/g;
  for (const file of sourceFiles) {
    const ws = workspaceOf(file);
    if (ws !== 'storefront' && ws !== 'admin') continue;
    const source = read(file);
    for (const m of source.matchAll(callRe)) {
      const raw = m[2].slice(1, -1);
      if (!raw.startsWith('/')) continue;
      calls.push({ method: m[1].toUpperCase(), raw, file, line: lineOf(source, m.index), workspace: ws });
    }
  }
  return calls;
}

/** `/api/products/:id` and `/api/products/${id}` both normalise to the same key. */
const normalise = (p) =>
  p
    .replace(/\$\{[^}]*\}/g, ':p')
    .replace(/:[A-Za-z0-9_]+/g, ':p')
    .replace(/\?.*$/, '')
    .replace(/\/+$/, '') || '/';

function checkContract(serverRoutes, clientCalls) {
  const serverKeys = new Set([...serverRoutes].map((r) => {
    const [method, p] = r.split(' ');
    return `${method} ${normalise(p)}`;
  }));

  info('contract', `Server registers ${serverRoutes.size} routes; clients make ${clientCalls.length} typed calls.`);

  const missing = new Map();
  for (const call of clientCalls) {
    const base = call.raw.startsWith('/api') ? call.raw : `/api${call.raw}`;
    const key = `${call.method} ${normalise(base)}`;
    if (serverKeys.has(key)) continue;
    // A trailing param may be optional on the server (e.g. /faqs vs /faqs/:id).
    const relaxed = key.replace(/\/:p$/, '');
    if (serverKeys.has(relaxed)) continue;
    if (!missing.has(key)) missing.set(key, []);
    missing.get(key).push(call);
  }
  for (const [key, callers] of missing) {
    const c = callers[0];
    error(
      'contract',
      `Client calls "${key}" but no server route matches (${callers.length} call site${callers.length > 1 ? 's' : ''})`,
      c.file,
      c.line,
    );
  }

  // Contract doc coverage — every documented path prefix should exist server-side.
  const doc = read(path.join(ROOT, 'docs/API_CONTRACT.md'));
  if (doc) {
    const documented = new Set([...doc.matchAll(/`(\/api\/[a-z0-9/:_-]+)`/gi)].map((m) => normalise(m[1])));
    const serverPaths = new Set([...serverKeys].map((k) => k.split(' ')[1]));
    // Ignore bare mount prefixes like `/api/auth` — only flag full endpoints.
    const undocumented = [...documented].filter(
      (p) => !serverPaths.has(p) && !/[A-Z]/.test(p) && p.split('/').length > 3,
    );
    if (undocumented.length) {
      warn(
        'contract',
        `Documented in API_CONTRACT.md but not found in the router: ${undocumented.slice(0, 8).join(', ')}${
          undocumented.length > 8 ? ` (+${undocumented.length - 8} more)` : ''
        }`,
        'docs/API_CONTRACT.md',
      );
    }
  }
}

/* ------------------------------------------------------ 4. design tokens -- */

const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;
const PX_FONT_RE = /font-size:\s*\d+(\.\d+)?px/g;

function checkDesignTokens() {
  const tokenFiles = new Set([
    'storefront/src/styles/tokens.css',
    'admin/src/styles/tokens.css',
    'storefront/src/styles/global.css',
    'admin/src/styles/global.css',
    'storefront/src/styles/reset.css',
    'admin/src/styles/reset.css',
    // Product colour swatches are catalogue *data*, not UI chrome — the hex
    // values are the merchandising palette, deliberately outside the theme.
    'storefront/src/lib/constants.js',
    'admin/src/lib/constants.js',
  ]);
  for (const file of allFiles) {
    const r = rel(file);
    const ws = workspaceOf(file);
    if (ws !== 'storefront' && ws !== 'admin') continue;
    if (tokenFiles.has(r)) continue;
    const ext = path.extname(file);
    if (ext !== '.css' && !SOURCE_EXT.has(ext)) continue;
    const source = read(file);
    const hexes = [...source.matchAll(HEX_RE)].filter((m) => {
      const before = source.slice(Math.max(0, m.index - 60), m.index);
      // ignore url fragments, svg gradient ids and comments
      return !/(url\(|href=|id=|xlink)/.test(before);
    });
    if (hexes.length) {
      warn(
        'design-tokens',
        `${hexes.length} literal colour${hexes.length > 1 ? 's' : ''} (${[...new Set(hexes.map((h) => h[0]))]
          .slice(0, 4)
          .join(', ')}) — use var(--color-*) from tokens.css`,
        file,
        lineOf(source, hexes[0].index),
      );
    }
    const pxFonts = [...source.matchAll(PX_FONT_RE)];
    if (pxFonts.length) {
      warn('design-tokens', `${pxFonts.length} px font-size declaration(s) — use the --fs-* scale`, file,
        lineOf(source, pxFonts[0].index));
    }
  }
}

/* ------------------------------------------------------------- 5. money -- */

function checkMoney() {
  const floatMoney = /\b(price|amount|total|subtotal|unitPrice|lineTotal)\s*[:=]\s*\d+\.\d+/g;
  const badMaths = /\b(price|amount|total)\w*\s*\*\s*0?\.\d+/g;
  for (const file of sourceFiles) {
    if (/\.test\.js$/.test(file)) continue;
    const source = read(file);
    for (const m of source.matchAll(floatMoney)) {
      warn('money', `Float literal for "${m[1]}" — money is integer paise`, file, lineOf(source, m.index));
    }
    for (const m of source.matchAll(badMaths)) {
      warn('money', `Fractional multiplication on "${m[1]}" — round explicitly to avoid paise drift`, file,
        lineOf(source, m.index));
    }
  }
}

/* ---------------------------------------------------------------- 6. env -- */

function checkEnv() {
  const targets = [
    ['server', 'server/.env.example'],
    ['storefront', 'storefront/.env.example'],
    ['admin', 'admin/.env.example'],
  ];
  for (const [ws, examplePath] of targets) {
    const full = path.join(ROOT, examplePath);
    if (!fs.existsSync(full)) {
      error('env', `Missing ${examplePath}`, examplePath);
      continue;
    }
    const declared = new Set(
      read(full)
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split('=')[0].trim()),
    );
    const used = new Set();
    for (const file of sourceFiles.filter((f) => workspaceOf(f) === ws)) {
      const source = read(file);
      for (const m of source.matchAll(/process\.env\.([A-Z0-9_]+)/g)) used.add(m[1]);
      for (const m of source.matchAll(/import\.meta\.env\.(VITE_[A-Z0-9_]+)/g)) used.add(m[1]);
    }
    // Injected by the runtime or the platform — never declared by the app.
    const builtin = new Set([
      'NODE_ENV', 'PORT', 'CI', 'MONGO_TEST_URI', 'npm_package_version', 'MODE', 'DEV', 'PROD',
      'VERCEL', 'VERCEL_ENV', 'VERCEL_URL', 'AWS_LAMBDA_FUNCTION_NAME', 'RENDER', 'RENDER_EXTERNAL_URL',
    ]);
    const undeclared = [...used].filter((k) => !declared.has(k) && !builtin.has(k));
    if (undeclared.length) {
      warn('env', `Used in ${ws}/ but absent from ${path.basename(examplePath)}: ${undeclared.join(', ')}`, examplePath);
    }
  }
}

/* -------------------------------------------------------------- 7. stubs -- */

function checkStubs() {
  // Deliberately excludes the word "placeholder" on its own: it is a legitimate
  // JSX/HTML attribute. Only marker comments and unfinished-work phrases count.
  const stubRe = /\b(TODO|FIXME|XXX|HACK|lorem ipsum|not implemented|coming soon later|implement me)\b/g;
  const allowed = /docs\/|README|CHANGELOG|scripts\/sanity-check/;
  for (const file of [...sourceFiles, ...allFiles.filter((f) => f.endsWith('.css'))]) {
    const r = rel(file);
    if (allowed.test(r)) continue;
    const source = read(file);
    for (const m of source.matchAll(stubRe)) {
      warn('stubs', `Leftover "${m[1]}"`, file, lineOf(source, m.index));
    }
  }
}

/* ------------------------------------------------------------ 8. secrets -- */

function checkSecrets() {
  const patterns = [
    [/AKIA[0-9A-Z]{16}/g, 'AWS access key id'],
    [/rzp_(live|test)_[A-Za-z0-9]{10,}/g, 'Razorpay key'],
    [/mongodb\+srv:\/\/[^:\s'"]+:[^@\s'"]+@/g, 'MongoDB connection string with credentials'],
    [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/g, 'private key'],
    [/(secret|password|token)\s*[:=]\s*['"][A-Za-z0-9!@#$%^&*_-]{16,}['"]/gi, 'hardcoded credential'],
  ];
  for (const file of allFiles) {
    const r = rel(file);
    if (/\.env\.example$|docs\/|scripts\/sanity-check|package-lock\.json$/.test(r)) continue;
    const source = read(file);
    for (const [re, label] of patterns) {
      for (const m of source.matchAll(re)) {
        if (/test|example|placeholder|your-|xxx|changeme/i.test(m[0])) continue;
        error('secrets', `Possible ${label} committed`, file, lineOf(source, m.index));
      }
    }
  }
  for (const ws of ['server', 'storefront', 'admin']) {
    if (fs.existsSync(path.join(ROOT, ws, '.env'))) {
      error('secrets', `${ws}/.env is present — it must never be committed (check .gitignore)`, `${ws}/.env`);
    }
  }
}

/* ------------------------------------------------------- 9. project shape -- */

function checkShape() {
  const required = [
    'package.json', '.gitignore', 'render.yaml', 'docs/API_CONTRACT.md', 'docs/BRAND.md',
    'server/package.json', 'server/.env.example', 'server/src/app.js', 'server/src/server.js',
    'server/src/scripts/seed.js',
    'storefront/package.json', 'storefront/vite.config.js', 'storefront/index.html', 'storefront/vercel.json',
    'admin/package.json', 'admin/vite.config.js', 'admin/index.html', 'admin/vercel.json',
    'admin/src/modules/registry.js',
    'storefront/public/logo-dayedes.png', 'admin/public/logo-dayedes.png',
  ];
  for (const r of required) {
    if (!fs.existsSync(path.join(ROOT, r))) error('shape', `Required file missing: ${r}`, r);
  }

  const root = JSON.parse(read(path.join(ROOT, 'package.json')) || '{}');
  for (const ws of root.workspaces ?? []) {
    const pkgPath = path.join(ROOT, ws, 'package.json');
    if (!fs.existsSync(pkgPath)) {
      error('shape', `Workspace "${ws}" declared but has no package.json`, 'package.json');
      continue;
    }
    const pkg = JSON.parse(read(pkgPath));
    if (!pkg.private) warn('shape', `${ws}/package.json should be "private": true`, `${ws}/package.json`);
  }

  // Admin modularity contract: every module folder must be in the registry.
  const modulesDir = path.join(ROOT, 'admin/src/modules');
  if (fs.existsSync(modulesDir)) {
    const registry = read(path.join(modulesDir, 'registry.js'));
    for (const entry of fs.readdirSync(modulesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (!registry.includes(`/${entry.name}`) && !registry.includes(`'${entry.name}'`)) {
        error('modularity', `Module "${entry.name}" is not imported in modules/registry.js`,
          'admin/src/modules/registry.js');
      }
      if (!fs.existsSync(path.join(modulesDir, entry.name, 'index.js'))) {
        error('modularity', `Module "${entry.name}" has no index.js manifest`,
          `admin/src/modules/${entry.name}`);
      }
    }
  }
}

/* -------------------------------------------------- 10. client storage -- */

function checkStorage() {
  for (const file of sourceFiles) {
    const ws = workspaceOf(file);
    if (ws !== 'storefront' && ws !== 'admin') continue;
    const source = read(file);
    for (const m of source.matchAll(/localStorage\.(set|get|remove)Item\(\s*['"`]([^'"`]+)/g)) {
      const key = m[2];
      const allowedKeys = /token|theme|sidebar|recent|prefs/i;
      if (!allowedKeys.test(key)) {
        warn('storage', `localStorage key "${key}" — server state belongs in TanStack Query, not localStorage`,
          file, lineOf(source, m.index));
      }
    }
  }
}

/* ----------------------------------------------------------------- run -- */

const serverRoutes = collectServerRoutes();
const clientCalls = collectClientCalls();

await checkParse();
checkImports();
checkContract(serverRoutes, clientCalls);
checkDesignTokens();
checkMoney();
checkEnv();
checkStubs();
checkSecrets();
checkShape();
checkStorage();

/* -------------------------------------------------------------- report -- */

const errors = findings.filter((f) => f.level === 'error');
const warnings = findings.filter((f) => f.level === 'warn');
const infos = findings.filter((f) => f.level === 'info');

const summary = {
  ranAt: new Date().toISOString(),
  stats,
  serverRoutes: serverRoutes.size,
  clientCalls: clientCalls.length,
  counts: { error: errors.length, warn: warnings.length, info: infos.length },
  findings,
};

function renderText() {
  const out = [];
  const C = process.stdout.isTTY
    ? { red: '\x1b[31m', yellow: '\x1b[33m', dim: '\x1b[2m', bold: '\x1b[1m', green: '\x1b[32m', off: '\x1b[0m' }
    : { red: '', yellow: '', dim: '', bold: '', green: '', off: '' };

  out.push(`${C.bold}Dayedes sanity check${C.off}`);
  out.push(`${C.dim}${stats.sourceFiles} source files · ${stats.lines.toLocaleString()} lines · ` +
    `${serverRoutes.size} API routes · ${clientCalls.length} client calls${C.off}`);
  out.push('');
  for (const [ws, s] of Object.entries(stats.byWorkspace).sort()) {
    out.push(`  ${ws.padEnd(12)} ${String(s.files).padStart(4)} files  ${String(s.lines).padStart(7)} lines`);
  }
  out.push('');

  const groups = [...new Set(findings.map((f) => f.check))].sort();
  for (const group of groups) {
    const items = findings.filter((f) => f.check === group && f.level !== 'info');
    if (!items.length) continue;
    out.push(`${C.bold}${group}${C.off} (${items.length})`);
    for (const f of items.slice(0, 25)) {
      const colour = f.level === 'error' ? C.red : C.yellow;
      const where = f.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : '';
      out.push(`  ${colour}${f.level === 'error' ? '✗' : '!'}${C.off} ${f.message} ${C.dim}${where}${C.off}`);
    }
    if (items.length > 25) out.push(`  ${C.dim}… +${items.length - 25} more${C.off}`);
    out.push('');
  }
  for (const f of infos) out.push(`${C.dim}i ${f.message}${C.off}`);
  out.push('');
  const verdict = errors.length
    ? `${C.red}${errors.length} error(s)${C.off}, ${warnings.length} warning(s)`
    : `${C.green}0 errors${C.off}, ${warnings.length} warning(s)`;
  out.push(`Result: ${verdict}`);
  return out.join('\n');
}

function renderMarkdown() {
  const lines = [
    `# Dayedes sanity check — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Source files | ${stats.sourceFiles} |`,
    `| Lines of code | ${stats.lines.toLocaleString()} |`,
    `| API routes registered | ${serverRoutes.size} |`,
    `| Client API calls | ${clientCalls.length} |`,
    `| Errors | ${errors.length} |`,
    `| Warnings | ${warnings.length} |`,
    '',
  ];
  for (const level of ['error', 'warn']) {
    const items = findings.filter((f) => f.level === level);
    if (!items.length) continue;
    lines.push(`## ${level === 'error' ? 'Errors' : 'Warnings'}`, '', '| Check | Message | Location |', '| --- | --- | --- |');
    for (const f of items) {
      lines.push(`| ${f.check} | ${f.message.replace(/\|/g, '\\|')} | ${f.file ?? ''}${f.line ? `:${f.line}` : ''} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

if (AS_JSON) {
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
} else {
  process.stdout.write(`${renderText()}\n`);
}

if (WRITE_REPORT) {
  const dir = path.join(ROOT, 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const file = path.join(dir, `sanity-${stamp}.md`);
  fs.writeFileSync(file, renderMarkdown());
  fs.writeFileSync(path.join(dir, 'sanity-latest.json'), JSON.stringify(summary, null, 2));
  if (!AS_JSON) process.stdout.write(`\nReport written to ${rel(file)}\n`);
}

process.exit(errors.length || (WARN_AS_ERROR && warnings.length) ? 1 : 0);
