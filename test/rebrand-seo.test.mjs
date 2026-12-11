// Rebranding Hi-Fi: τίτλοι, περιγραφές, canonical, hreflang και JSON-LD όλων των σελίδων μένουν ίδια με του main.
// Το fixture το γράφει το scripts/seo-compare.mjs από τον κώδικα του origin/main με το ίδιο data/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { seoSnapshot } from '../scripts/seo-snapshot.mjs';

const FIX = fileURLToPath(new URL('./fixtures/seo-snapshot-pre-rebrand.json', import.meta.url));
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));

test('seo unchanged by rebrand', { skip: !fs.existsSync(FIX) && 'χωρίς fixture (τρέξε scripts/seo-compare.mjs)' }, () => {
  const before = JSON.parse(fs.readFileSync(FIX, 'utf8'));
  const now = seoSnapshot(DIST);
  const diff = [];
  for (const k of Object.keys(before)) {
    if (!now[k]) { diff.push(k + ': λείπει'); continue; }
    for (const f of ['title', 'description', 'canonical', 'hreflang', 'jsonld', 'links'])
      if (JSON.stringify(now[k][f]) !== JSON.stringify(before[k][f])) diff.push(`${k}: ${f}`);
  }
  assert.equal(Object.keys(before).length > 1000, true, 'fixture με λίγες σελίδες');
  assert.deepEqual(diff.slice(0, 20), [], `${diff.length} διαφορές`);
});

test('seoSnapshot reads the five fields', () => {
  const dir = fs.mkdtempSync('/tmp/seo-');
  fs.mkdirSync(dir + '/a', { recursive: true });
  fs.writeFileSync(dir + '/a/index.html', '<html><head><title>Τ &amp; Χ</title><meta name="description" content="Δ"><link rel="canonical" href="https://x/a/"><link rel="alternate" hreflang="en" href="https://x/en/a/"><script type="application/ld+json">{"a":1}</script></head></html>');
  const s = seoSnapshot(dir);
  assert.deepEqual(s['a/index.html'], { title: 'Τ &amp; Χ', description: 'Δ', canonical: 'https://x/a/', hreflang: ['en https://x/en/a/'], jsonld: '{"a":1}', links: [] });
});
