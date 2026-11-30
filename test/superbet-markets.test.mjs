import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMarkets, diffRows, samePlayer, closeOf, noVig } from '../src/odds/superbet-markets.mjs';
import { clvOne, parseSel } from '../scripts/hf-clv.mjs';

const odds = [
  { marketId: 768, code: '1', price: 1.9, status: 'active', specifiers: { hcp: '-3.5' }, marketName: 'Πόντοι Χάντικαπ (Συμπ. Παράταση)' },
  { marketId: 768, code: '2', price: 1.85, status: 'active', specifiers: { hcp: '-3.5' }, marketName: 'Πόντοι Χάντικαπ (Συμπ. Παράταση)' },
  { marketId: 753, code: '+', price: 1.8, status: 'active', specifiers: { total: '160.5' } },
  { marketId: 753, code: '-', price: 1.95, status: 'active', specifiers: { total: '160.5' } },
  { marketId: 233565, price: 1.92, status: 'active', specifiers: { player: 'Mirotic, Nikola', total: '13.5' }, name: 'Mirotic, Nikola - Over 13.5', marketName: 'Παίκτης - Συνολικοί Πόντοι (Συμπ. Παράταση)' },
  { marketId: 233565, price: 1.78, status: 'active', specifiers: { player: 'Mirotic, Nikola', total: '13.5' }, name: 'Mirotic, Nikola - Under 13.5', marketName: 'Παίκτης - Συνολικοί Πόντοι (Συμπ. Παράταση)' },
  { marketId: 233572, price: 1.8, status: 'active', specifiers: { player: 'Hall, Donta', total: '8.5' }, name: 'Hall, Donta - Under 8.5', marketName: 'Παίκτης - Συνολικοί Πόντοι + Ριμπάουντ (Συμπ. Παράταση)' },
  { marketId: 233565, price: 2.5, status: 'suspended', specifiers: { player: 'X, Y', total: '3.5' }, name: 'X, Y - Over 3.5', marketName: 'Παίκτης - Συνολικοί Πόντοι (Συμπ. Παράταση)' },
];

test('extractMarkets: χάντικαπ, σύνολα, props, μόνο ενεργά', () => {
  const m = extractMarkets(odds);
  assert.deepEqual(m.get('hc|-3.5'), [1.9, 1.85]);
  assert.deepEqual(m.get('tot|160.5'), [1.8, 1.95]);
  assert.deepEqual(m.get('pts|Mirotic, Nikola|13.5'), [1.92, 1.78]);
  assert.deepEqual(m.get('pr|Hall, Donta|8.5'), [null, 1.8]);
  assert.equal(m.has('pts|X, Y|3.5'), false);
});

test('diffRows: γράφει αλλαγές και αγορές που χάθηκαν', () => {
  const last = new Map();
  const r1 = diffRows({ id: 7, tip: 'T', t: 't1', markets: extractMarkets(odds), last });
  assert.equal(r1.length, 4);
  assert.equal(diffRows({ id: 7, tip: 'T', t: 't2', markets: extractMarkets(odds), last }).length, 0);
  const r3 = diffRows({ id: 7, tip: 'T', t: 't3', markets: extractMarkets(odds.slice(0, 4)), last });
  assert.equal(r3.length, 2); assert.ok(r3.every(r => r.a === null && r.b === null));
});

test('samePlayer / noVig / closeOf', () => {
  assert.ok(samePlayer('Mirotic', 'Mirotic, Nikola'));
  assert.ok(samePlayer('Donta Hall', 'Hall, Donta'));
  assert.ok(!samePlayer('Hall', 'Mirotic, Nikola'));
  assert.ok(Math.abs(noVig(2, 2, 0) - 0.5) < 1e-9);
  const rows = [{ t: '2026-12-01T10:00:00Z', k: 'x', a: 1.9, b: 1.9 }, { t: '2026-12-01T18:00:00Z', k: 'x', a: 1.7, b: 2.1 }, { t: '2026-12-01T20:00:00Z', k: 'x', a: 1.5, b: 2.5 }];
  assert.equal(closeOf(rows, 'x', Date.parse('2026-12-01T19:00:00Z')).a, 1.7);
});

test('clvOne: χάντικαπ φιλοξενούμενου, under παίκτη, γραμμή που μετακινήθηκε', () => {
  const tip = Date.parse('2026-12-01T19:00:00Z');
  const mk = [{ t: '2026-12-01T18:30:00Z', k: 'hc|-3.5', a: 1.95, b: 1.85 },
    { t: '2026-12-01T10:00:00Z', k: 'pts|Mirotic, Nikola|13.5', a: 1.92, b: 1.78 },
    { t: '2026-12-01T17:00:00Z', k: 'pts|Mirotic, Nikola|13.5', a: null, b: null },
    { t: '2026-12-01T17:00:00Z', k: 'pts|Mirotic, Nikola|12.5', a: 1.85, b: 1.85 }].sort((x, y) => x.t.localeCompare(y.t));
  const h = clvOne(parseSel('2 +3.5'), 1.72, tip, [], mk);
  assert.equal(h.close, 1.85); assert.equal(h.s, 'worse');
  const p = clvOne(parseSel('Mirotic πόντοι under 13.5'), 1.78, tip, [], mk);
  assert.equal(p.s, 'better'); assert.equal(p.moved, 12.5);
  const ml = clvOne(parseSel('1'), 2.0, tip, [{ t: '2026-12-01T18:00:00Z', p1: 1.8, p2: 2.0 }], []);
  assert.equal(ml.close, 1.8); assert.equal(ml.s, 'better'); assert.ok(ml.clv > 0);
});
