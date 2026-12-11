// Πρόσοψη Hi-Fi (μετά το build και το scripts/portal-home.mjs): λογότυπο με LED, διακόπτες Fantasy/Στοίχημα, χωρίς emoji σε μενού/footer
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = p => fs.readFileSync(new URL('../dist/' + p, import.meta.url), 'utf8');
const PAGES = ['index.html', 'en/index.html', 'es/index.html', 'sr/index.html', 'tr/index.html', 'fantasy/index.html', 'en/standings/index.html'];
const EMOJI = /\p{Extended_Pictographic}/u;

test('brand has led, no accent word', () => {
  for (const p of PAGES) {
    const b = /<a class="brand"[\s\S]*?<\/a>/.exec(page(p))?.[0] || '';
    assert.match(b, /class="led"/, p);
    assert.doesNotMatch(b, /<i>/, p);
    assert.match(b, /BasketballStats/, p);
  }
});

test('switches', () => {
  for (const p of PAGES) {
    const nav = /<nav class="nav nav5"[\s\S]*?<\/nav>/.exec(page(p))?.[0] || '';
    const sw = [...nav.matchAll(/<a [^>]*class="[^"]*\bswitch\b[^"]*"[^>]*data-v="([^"]+)"|<a [^>]*data-v="([^"]+)"[^>]*class="[^"]*\bswitch\b/g)].map(m => m[1] || m[2]);
    assert.deepEqual(sw.sort(), ['fantasy', 'odds'], p);
  }
  const fx = /<nav class="nav nav5"[\s\S]*?<\/nav>/.exec(page('fantasy/index.html'))[0];
  assert.match(fx, /<a [^>]*aria-current="page"[^>]*>[\s\S]*?<i class="led"/, 'ο ενεργός διακόπτης έχει LED');
});

test('no emoji in chrome', () => {
  for (const p of PAGES) {
    const h = page(p);
    for (const m of h.matchAll(/<nav class="(?:nav|foot|lgsw)[^"]*"[\s\S]*?<\/nav>/g)) assert.doesNotMatch(m[0].replace(/<[^>]+>/g, ''), EMOJI, p + ' nav');
    const foot = /<footer[\s\S]*?<\/footer>/.exec(h)?.[0] || '';
    assert.doesNotMatch(foot.replace(/<[^>]+>/g, ''), EMOJI, p + ' footer');
  }
});

test('portal cards without emoji', async () => {
  const src = fs.readFileSync(new URL('../scripts/portal-home.mjs', import.meta.url), 'utf8');
  const calls = [...src.matchAll(/card\('([^']*)'/g)].map(m => m[1]);
  assert.ok(calls.length > 0);
  for (const c of calls) assert.doesNotMatch(c, EMOJI);
});
