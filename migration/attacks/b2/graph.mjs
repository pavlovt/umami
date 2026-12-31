// Follows the runtime imports from each server entry (route handlers, layouts, pages, i18n, proxy)
// and says which reach a rune file, and whether a 'use client' boundary is on the way.
// Usage: node migration/attacks/b2/graph.mjs [root of a checkout]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.');
const src = path.join(root, 'src');
const ts = createRequire(path.resolve('package.json'))('typescript');

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) walk(file);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) files.push(file);
  }
})(src);

function resolve(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(src, spec.slice(2));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const end of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) {
    if (existsSync(base + end) && statSync(base + end).isFile()) return base + end;
  }
  return null;
}

const info = new Map();
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = [];
  const packages = [];
  const add = spec => {
    const to = resolve(file, spec);
    if (to) imports.push(to);
    else packages.push(spec);
  };
  const visit = node => {
    if (ts.isImportDeclaration(node)) {
      const c = node.importClause;
      const named = c?.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements;
      const onlyTypes = c?.isTypeOnly || (named?.length && !c.name && named.every(e => e.isTypeOnly));
      if (!onlyTypes) add(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) {
      add(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      if (ts.isStringLiteral(node.arguments[0])) add(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  info.set(file, { imports, packages, client: /^\s*(\/\/.*\n|\s)*['"]use client['"]/.test(text) });
}

const rel = f => path.relative(src, f).replaceAll('\\', '/');
const target = f =>
  /\.rune\.ts$/.test(f) ||
  /[\\/]store[\\/]/.test(f) ||
  info.get(f).packages.some(p => /^(@?re-runes|torioki|zustand|@tanstack\/react-query)/.test(p));

const entries = files.filter(
  f =>
    /[\\/]route\.ts$/.test(f) ||
    /[\\/](page|layout|not-found|error|loading|template)\.tsx$/.test(f) ||
    /^(proxy|middleware|instrumentation)\.ts$/.test(rel(f)) ||
    rel(f).startsWith('i18n/') ||
    rel(f).startsWith('queries/'),
);

// Breadth first, not past 'use client': what is left runs in the server graph (`react-server`).
function search(entry) {
  const from = new Map([[entry, null]]);
  const queue = [entry];
  const hits = [];
  while (queue.length) {
    const file = queue.shift();
    if (info.get(file).client) continue;
    if (target(file)) hits.push(file);
    for (const next of info.get(file).imports) {
      if (info.has(next) && !from.has(next)) {
        from.set(next, file);
        queue.push(next);
      }
    }
  }
  return hits.map(hit => {
    const way = [];
    for (let f = hit; f; f = from.get(f)) way.unshift(rel(f));
    return way.join(' -> ');
  });
}

let reached = 0;
for (const entry of entries) {
  if (info.get(entry).client) continue;
  const ways = search(entry);
  if (ways.length) {
    reached++;
    console.log(`${rel(entry)} (${ways.length})\n  ${ways.slice(0, 3).join('\n  ')}`);
  }
}
console.log(`files ${files.length}, server entries ${entries.length}, reaching a store without a client boundary: ${reached}`);
