// Runs `src/components/hooks/caching.*.test.tsx` on master (TanStack Query): the tests say what the old
// app did, so there all of them have to pass, also those that are `test.fails` on the port.
//   node migration/caching/old.mjs <a clone of master at 71b7be542 with node_modules>
import { spawnSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const old = path.resolve(process.argv[2] ?? '');
const hooks = 'src/components/hooks/';

copyFileSync(`${root}migration/caching/old/caching.tsx`, path.join(old, 'src/test/caching.tsx'));
copyFileSync(`${root}src/test/caching-harness.tsx`, path.join(old, 'src/test/caching-harness.tsx'));
const tests = readdirSync(root + hooks).filter(f => /^caching\..*\.test\.tsx$/.test(f));
for (const file of tests) {
  const text = readFileSync(root + hooks + file, 'utf8');
  writeFileSync(path.join(old, hooks, file), text.replaceAll('test.fails(', 'test('));
}
const { status } = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', `${hooks}caching.`, ...process.argv.slice(3)],
  { cwd: old, stdio: 'inherit' },
);
process.exit(status ?? 1);
