// How much of each page is in the server's HTML: the text and the number of elements in the body.
// Usage: BASE_URL=http://localhost:3111 node migration/attacks/b2/html.mjs /login /share/<slug> ...
const base = process.env.BASE_URL ?? 'http://localhost:3100';
for (const path of process.argv.slice(2)) {
  const html = await (await fetch(base + path.replace(/^.*?(?=\/)/, ''))).text();
  const body = (html.match(/<body[\s\S]*/)?.[0] ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  const text = body.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const bailout = html.match(/BAILOUT_TO_CLIENT_SIDE_RENDERING/g)?.length ?? 0;
  console.log(`${path}: ${(body.match(/<[a-z]/g) ?? []).length} elements, bailouts ${bailout}, text ${JSON.stringify(text.slice(0, 90))}`);
}
