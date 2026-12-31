// B5c: does re-runes' Next loader keep line numbers? Prints, for a file, the line of each marker before
// and after the loader. Turbopack drops the loader's map in the browser, so these are the lines that a
// production stack shows. usage: node migration/attacks/b5/lines.mjs [file marker...]
import { existsSync, readFile, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(`${process.cwd()}/package.json`);
const dist = resolve(require.resolve('@re-runes/react'), '..');
const loader = require(`${dist}/next-loader.cjs`);

export function transform(path, source) {
  return new Promise((done, fail) => {
    const callback = (error, code, map) => {
      if (error) return fail(error);
      console.log('loader map:', map ? JSON.stringify(map).slice(0, 220) : map);
      done(code);
    };
    const context = {
      resourcePath: resolve(path),
      rootContext: process.cwd(),
      getOptions: () => ({}),
      async: () => callback,
      callback,
      fs: { readFile },
      getResolve: () => (dir, request, cb) => {
        let base = request;
        if (request.startsWith('@/')) base = resolve('src', request.slice(2));
        else if (request.startsWith('.')) base = resolve(dir, request);
        else return cb(null, null);
        cb(null, ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map(e => base + e).find(p => existsSync(p) && statSync(p).isFile()));
      },
      addMissingDependency() {},
      cacheable() {},
      addDependency() {},
      sourceMap: true,
    };
    const run = loader.default ?? loader;
    const result = run.call(context, source);
    if (typeof result === 'string') done(result);
  });
}

const [file, ...markers] = process.argv.slice(2);
const small = `import { $state } from '@re-runes/react';

export function Small() {
  let n = $state(0);

  const add = () => {
    n++;
  };

  if (n > 1) throw new Error('boom');

  return (
    <button onClick={add}>
      {n}
    </button>
  );
}
`;
for (const [path, source, wanted] of [
  ['src/Small.tsx', small, ["throw new Error('boom')", '</button>']],
  ...(file ? [[file, readFileSync(file, 'utf8'), markers]] : []),
]) {
  const out = await transform(path, source);
  console.log(`${path}: ${source.split('\n').length} lines -> ${out.split('\n').length}`);
  for (const marker of wanted) {
    const at = text => text.split('\n').findIndex(l => l.replaceAll('"', "'").includes(marker)) + 1;
    console.log(`  ${marker}: line ${at(source)} -> ${at(out)}`);
  }
  if (path === 'src/Small.tsx') console.log(out);
}
