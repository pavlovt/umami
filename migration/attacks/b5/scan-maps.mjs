// B5c: for every file of src/ in the browser source maps of the build (`productionBrowserSourceMaps`),
// is the embedded source the file on disk, or the output of a loader? A stack frame points into it.
// usage: node migration/attacks/b5/scan-maps.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const walk = dir =>
  readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const norm = text => text.replace(/\r\n/g, '\n').trimEnd();
const seen = new Map();
for (const file of walk('.next/static').filter(p => p.endsWith('.map'))) {
  const payload = JSON.parse(readFileSync(file, 'utf8'));
  for (const map of payload.sections?.map(s => s.map) ?? [payload]) {
    map.sources.forEach((source, i) => {
      const path = source.match(/\[project\]\/(src\/.*\.tsx?)$/)?.[1];
      const content = map.sourcesContent?.[i];
      if (!path || !content || !existsSync(path)) return;
      const disk = readFileSync(path, 'utf8');
      const kind = /re-runes\/react\/internal/.test(content)
        ? 're-runes'
        : /react\/compiler-runtime/.test(content)
          ? 'compiler only'
          : norm(content) === norm(disk)
            ? 'as on disk'
            : 'other';
      seen.set(path, { kind, ext: path.endsWith('x') ? 'tsx' : 'ts', grew: content.split('\n').length - disk.split('\n').length });
    });
  }
}
const groups = {};
for (const [path, { kind, ext, grew }] of seen) {
  const key = `${kind} .${ext}`;
  groups[key] ??= { files: 0, maxExtraLines: 0, example: path };
  groups[key].files++;
  if (grew > groups[key].maxExtraLines) Object.assign(groups[key], { maxExtraLines: grew, example: path });
}
console.table(groups);
