// What each write of the app refreshes: the paths of the writes, the keys of `touch` and the drops, file
// by file, on master (71b7be542) and here. Prints the files where the two differ.
//   node migration/caching/writes.mjs [--all]
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const master = '71b7be542';
const sh = command => execSync(command, { cwd, maxBuffer: 1e8 }).toString();

function writes(files, read) {
  const found = {};
  for (const file of files.trim().split('\n')) {
    if (
      !/^src\/(app|components)\/.*\.tsx?$/.test(file) ||
      /\.test\.|\/hooks\/|\/api\//.test(file)
    ) {
      continue;
    }
    const text = read(file);
    const all = [
      ...[
        ...text.matchAll(/use(Update|Delete)(?:Query|Action)(?:<[^>]*>)?\(\s*([^;]*?),?\s*\);/g),
      ].map(m => `${m[1] === 'Update' ? 'POST' : 'DELETE'} ${m[2].replace(/\s+/g, ' ')}`),
      ...[...text.matchAll(/\btouch\(([^)]*)\)/g)].map(m => `touch ${m[1]}`),
      ...[...text.matchAll(/invalidateQueries\(\{ queryKey(?:: (\[.*?\]))? \}/g)].map(
        m => `drop ${m[1] ?? 'list'}`,
      ),
      ...[...text.matchAll(/\binvalidate\(\{ tags: (.*?) \}\)/g)].map(m => `drop ${m[1]}`),
    ];
    if (all.length) found[file] = all;
  }
  return found;
}

const before = writes(sh(`git ls-tree -r --name-only ${master} src`), f =>
  sh(`git show "${master}:${f}"`),
);
const now = writes(sh('git ls-files src'), f => readFileSync(cwd + f, 'utf8'));
let same = 0;
for (const file of [...new Set([...Object.keys(before), ...Object.keys(now)])].sort()) {
  const equal = String(before[file]) === String(now[file]);
  same += equal;
  if (!equal || process.argv.includes('--all')) {
    console.log(`${file}\n  old: ${(before[file] ?? []).join(' | ')}`);
    if (!equal) console.log(`  new: ${(now[file] ?? []).join(' | ')}`);
  }
}
console.log(`${same} files refresh the same, written the same`);
