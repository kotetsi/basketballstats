// Φτιάχνει τα PNG εικονίδια (εφαρμογή, apple-touch, favicon-48) από το src/favicon.svg με Playwright.
// Το maskable-512 έχει το σήμα στο κεντρικό 80% (ασφαλής ζώνη Android). Χρήση: node scripts/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const svg = fs.readFileSync(path.join(SRC, 'favicon.svg'), 'utf8');
const OUT = [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['apple-touch-icon.png', 180, 1], ['favicon-48.png', 48, 1], ['maskable-512.png', 512, 0.8]];
const b = await chromium.launch();
const pg = await b.newPage();
for (const [f, n, k] of OUT) {
  await pg.setViewportSize({ width: n, height: n });
  const inner = Math.round(n * k), off = Math.round((n - inner) / 2);
  await pg.setContent(`<html><body style="margin:0;width:${n}px;height:${n}px;background:#2A2D31"><div style="position:absolute;left:${off}px;top:${off}px;width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`);
  await pg.screenshot({ path: path.join(SRC, f), omitBackground: false });
}
await b.close();
console.log('εικονίδια:', OUT.map(o => o[0]).join(', '));
