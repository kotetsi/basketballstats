// Εφαρμογή κινητού: πρόταση εγκατάστασης (Android, iPhone), ερώτηση ειδοποιήσεων και μπάρα φόρτωσης. Θέλει έτοιμο dist/.
// node test/e2e/pwa.e2e.mjs [φάκελος για screenshots]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../../dist/', import.meta.url).pathname, SHOTS = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let f = path.join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }); r.end(b); }); });
await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}`;
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const b = await chromium.launch();
async function page(ua, { app = false, extra = '' , url = '/', consent = true } = {}) {
  const c = await b.newContext({ userAgent: ua, viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.route(x => !x.href.startsWith(U), r => r.abort());
  await p.addInitScript(`window.bsPwaWait=200;${consent ? "try{localStorage.getItem('bsConsent')||localStorage.setItem('bsConsent','n')}catch(e){}" : ''}${app ? "Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(navigator,'serviceWorker',{value:{register:async()=>{},addEventListener(){},ready:Promise.resolve({pushManager:{getSubscription:async()=>window.__sub||null}})}});window.PushManager=window.PushManager||function(){};window.Notification={permission:'default',requestPermission:async()=>{window.__asked=1;return 'denied'}};" : ''}${extra}`);
  await p.goto(U + url); return p;
}
const shot = (p, n) => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') });
const overlap = p => p.evaluate(() => { const a = document.querySelector('.pwac').getBoundingClientRect(), m = document.querySelector('.nav5')?.getBoundingClientRect(); return !!m && a.bottom > m.top && a.top < m.bottom; });
const ok = m => console.log('✓', m);

let p = await page(IOS); await p.waitForSelector('.pwac'); assert.equal(await p.locator('.pwac li').count(), 3); assert.equal(await overlap(p), false); await shot(p, '1-iphone'); 
await p.click('.pwac [data-x]'); await p.reload(); await p.waitForTimeout(900); assert.equal(await p.locator('.pwac').count(), 0); assert.deepEqual(p.errs, []); ok('iPhone: οδηγίες, μένουν κλειστές μετά το ×');

const FIRE = "addEventListener('load',()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.__p=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)});";
p = await page(AND, { extra: FIRE }); await p.waitForSelector('.pwac'); await shot(p, '2-android'); await p.click('.pwac [data-go]'); assert.equal(await p.evaluate(() => window.__p), 1); assert.deepEqual(p.errs, []); ok('Android: το κουμπί ανοίγει την εγκατάσταση');
p = await page(AND, { extra: FIRE, url: '/efarmogi/' }); await p.waitForTimeout(900); assert.equal(await p.locator('.pwac').count(), 0); await p.click('[data-install]'); assert.equal(await p.evaluate(() => window.__p), 1); ok('Σελίδα εφαρμογής: μόνο το κουμπί της σελίδας');

p = await page(IOS + ' Instagram 300.0'); await p.waitForTimeout(900); assert.equal(await p.locator('.pwac').count(), 0); ok('Instagram browser: τίποτα');
p = await page(IOS, { consent: false }); await p.waitForTimeout(1200); assert.equal(await p.locator('#ccb').count() > 0 && await p.locator('.pwac').count() > 0, false); ok('Ποτέ μαζί με το μήνυμα cookies');

for (const [lg, url] of [['el', '/'], ['en', '/en/'], ['es', '/es/'], ['sr', '/sr/'], ['tr', '/tr/']]) {
  p = await page(IOS, { app: true, url }); await p.waitForSelector('.pwac [data-yes]'); assert.equal(await overlap(p), false); if (lg === 'el') await shot(p, '3-erotisi');
  await p.click('.pwac [data-yes]'); await p.waitForSelector('dialog[open] select[data-k="t"]'); assert.ok(await p.locator('dialog[open] option').count() > 18); if (lg === 'el') await shot(p, '4-omada');
  await p.click('dialog[open] [data-a="on"]'); await p.waitForFunction(() => window.__asked || document.querySelector('.accmsg')?.textContent); assert.deepEqual(p.errs, []);
}
ok('Εφαρμογή, 5 γλώσσες: ερώτηση → επιλογή ομάδας → άδεια');
p = await page(IOS, { app: true, extra: 'window.__sub={endpoint:"x"};' }); await p.waitForTimeout(900); assert.equal(await p.locator('.pwac').count(), 0); ok('Όποιος έχει ήδη ειδοποιήσεις δεν ξαναρωτιέται');
await p.evaluate(() => addEventListener('click', e => { window.__bar = !!document.getElementById('pwaload'); e.preventDefault(); })); await p.locator('.nav5 a').nth(1).click(); assert.equal(await p.evaluate(() => window.__bar), true); ok('Μπάρα φόρτωσης στο πάτημα link');
await b.close(); srv.close();
