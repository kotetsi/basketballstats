// Εικονίδια Hi-Fi: favicon.svg και PNG εφαρμογής
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = f => new URL('../src/' + f, import.meta.url);
const size = f => { const b = fs.readFileSync(src(f)); assert.equal(b.toString('ascii', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('icons', () => {
  const svg = fs.readFileSync(src('favicon.svg'), 'utf8');
  assert.match(svg, /#2BE36B/i);
  assert.match(svg, /#111111|#2A2D31/i);
  for (const old of ['#1d2330', '#e9773f', '#f3f1ec']) assert.doesNotMatch(svg, new RegExp(old, 'i'));
  assert.deepEqual(size('icon-192.png'), [192, 192]);
  assert.deepEqual(size('icon-512.png'), [512, 512]);
  assert.deepEqual(size('maskable-512.png'), [512, 512]);
  assert.deepEqual(size('apple-touch-icon.png'), [180, 180]);
  assert.deepEqual(size('favicon-48.png'), [48, 48]);
});

