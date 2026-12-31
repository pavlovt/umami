// Which entries of a production build load a chunk with the two libraries or the stores: route
// handlers, the proxy, and the `react-server` side of pages.
// Usage: node migration/attacks/b2/bundle.mjs <folder with .next>
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
const server = path.join(process.argv[2] ?? '.', '.next/server');
const marks = { runes: /re-runes:|@re-runes/, torioki: /ToriokiError|torioki:/, zustand: /zustand/, query: /MutationObserver|QueryClient\b/ };
const files = readdirSync(server, { recursive: true }).map(String).filter(f => /\.js$/.test(f));
const seen = new Map();
const marksOf = f => {
  if (!seen.has(f)) {
    const text = existsSync(f) ? readFileSync(f, 'utf8') : '';
    seen.set(f, Object.keys(marks).filter(k => marks[k].test(text)));
  }
  return seen.get(f);
};
const count = {};
for (const f of files.filter(f => /(route|page|middleware|proxy|instrumentation)\.js$/.test(f) && !f.includes('chunks'))) {
  const text = readFileSync(path.join(server, f), 'utf8');
  const chunks = [...text.matchAll(/"(server\/chunks\/[^"]+\.js)"/g)].map(m => path.join(server, '..', m[1]));
  const kind = f.replace(/.*[\\/]/, '');
  const found = [...new Set(chunks.flatMap(marksOf))];
  const c = (count[kind] ??= { entries: 0, chunks: 0 });
  c.entries++;
  c.chunks += chunks.length;
  for (const m of found) c[m] = (c[m] ?? 0) + 1;
}
console.log(JSON.stringify(count, null, 1));
const withMarks = files.filter(f => marksOf(path.join(server, f)).length);
console.log(`chunks with a mark: ${withMarks.length}, of them outside ssr: ${withMarks.filter(f => !/[\\/]ssr[\\/]/.test(f)).join(' ') || 'none'}`);
