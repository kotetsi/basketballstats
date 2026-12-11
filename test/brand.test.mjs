// Κιτ Hi-Fi: χρώματα, αντίθεση, τοπικές γραμματοσειρές (src/brand.mjs, src/fonts/)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BRAND, fontFaceCss, contrast } from '../src/brand.mjs';

test('brand values', () => {
  assert.equal(BRAND.light.face, '#D8DBDE');
  assert.equal(BRAND.light.screen, '#111111');
  assert.equal(BRAND.light.ink, '#111111');
  assert.equal(BRAND.light.led, '#2BE36B');
  assert.equal(BRAND.dark.screen, '#0B0C0D');
  assert.equal(BRAND.dark.ink, '#E9ECEF');
  assert.equal(BRAND.dark.led, '#2BE36B');
  assert.equal(BRAND.font.text, 'Sofia Sans Semi Condensed');
  assert.equal(BRAND.font.mono, 'JetBrains Mono');
});

test('contrast', () => {
  assert.ok(Math.abs(contrast('#FFFFFF', '#000000') - 21) < 0.01);
  for (const t of ['light', 'dark']) {
    const B = BRAND[t];
    assert.ok(contrast(B.ink, B.face) >= 4.5, t + ' ink/face');
    assert.ok(contrast(B.inkOnScreen, B.screen) >= 4.5, t + ' ink/screen');
    assert.ok(contrast(B.led, B.screen) >= 4.5, t + ' led/screen');
    assert.ok(contrast(B.muted, B.face) >= 4.5, t + ' muted/face');
    assert.ok(contrast(B.bad, B.screen) >= 4.5, t + ' bad/screen');
    assert.ok(contrast(B.ledInk, B.face) >= 4.5, t + ' ledInk/face');
    assert.ok(contrast(B.badInk, B.face) >= 4.5, t + ' badInk/face');
    assert.ok(contrast(B.mutedOnScreen, B.screen) >= 4.5, t + ' mutedOnScreen/screen');
  }
  assert.ok(contrast(BRAND.light.led, BRAND.light.face) < 4.5, 'το LED δεν είναι κείμενο πάνω σε αλουμίνιο');
});

test('font subsets', () => {
  const files = fs.readdirSync(new URL('../src/fonts/', import.meta.url));
  for (const fam of ['sofia-sans-semi-condensed', 'jetbrains-mono'])
    for (const sub of ['greek', 'latin', 'latin-ext', 'cyrillic'])
      assert.ok(files.some(f => f.startsWith(fam + '-' + sub + '-') && f.endsWith('.woff2')), fam + ' ' + sub);
  const css = fontFaceCss();
  assert.match(css, /unicode-range/);
  assert.doesNotMatch(css, /https?:/);
  assert.match(css, /url\(\/assets\/fonts\//);
});

test('embed fonts', () => {
  const css = fontFaceCss({ embed: true });
  assert.match(css, /data:font\/woff2;base64,/);
  assert.doesNotMatch(css, /url\(\//);
});
