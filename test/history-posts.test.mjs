import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { nextItem, complete, isDue, athensHour } from '../scripts/history-posts.mjs';

const L = JSON.parse(fs.readFileSync(new URL('../social/history/posts.json', import.meta.url), 'utf8'));
test('ένα τη μέρα, με τη σειρά, και μετά σταματά', () => {
  const done = {}, out = [];
  for (let d = 2; d <= 12; d++) { const t = `2027-01-${String(d).padStart(2, '0')}`, it = nextItem(L, done, t); if (!it) continue; out.push(it.key); done[it.key] = t; assert.equal(nextItem(L, done, t), null); }
  assert.deepEqual(out, L.items.map(i => i.key)); assert.equal(out.length, 5);
});
test('μετά το until δεν βγαίνει τίποτα, ούτε με άδειο αρχείο', () => assert.equal(nextItem(L, {}, '2027-01-26'), null));
test('ολοκληρωμένο μόνο όταν βγήκε σε Facebook και Instagram', () => {
  const i = L.items[0];
  assert.deepEqual(i.nets, ['fb', 'ig']);
  assert.equal(complete(i, [`${i.key}:fb`]), false); assert.equal(complete(i, [`${i.key}:fb`, `${i.key}:ig`]), true);
  for (const x of L.items) assert.ok(fs.existsSync(new URL(`../${x.image}`, import.meta.url)));
});
test('μόνο μετά τις 19:00 και το πολύ μία προσπάθεια τη μέρα', () => {
  const T = '2027-01-02';
  assert.equal(isDue(L, {}, T, {}, 18), false); assert.equal(isDue(L, {}, T, {}, 0), false);
  assert.equal(isDue(L, {}, T, {}, 19), true); assert.equal(isDue(L, {}, T, {}, 23), true);
  assert.equal(isDue(L, {}, T, { last: T }, 20), false); assert.equal(isDue(L, {}, '2027-01-03', { last: T }, 20), true);
  assert.equal(athensHour(new Date('2027-01-02T17:05:00Z')), 19); assert.equal(athensHour(new Date('2027-01-01T22:42:00Z')), 0);
});
