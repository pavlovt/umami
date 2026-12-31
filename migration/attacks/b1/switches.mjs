// Says whether the server at BASE_URL really has React Compiler and StrictMode on.
import { open, sleep } from './lib.mjs';
const { browser, page } = await open();
let memo = 0;
page.on('response', async r => { if (r.url().includes('/_next/') && r.url().includes('src_')) memo += ((await r.text().catch(() => '')).match(/compiler-runtime/g) ?? []).length; });
await page.goto('/websites'); await sleep(5000);
const strict = await page.evaluate(() => {
  const key = Object.keys(document).find(k => k.startsWith('__reactContainer'));
  let f = document[key]; const modes = new Set();
  for (let i = 0; f && i < 60; i++, f = f.child) modes.add(f.mode);
  return [...modes].some(m => m & 8);
});
console.log(process.env.BASE_URL ?? 'http://localhost:3100', { compilerImports: memo, strict });
await browser.close();
