import test from 'node:test';
import assert from 'node:assert/strict';
import { candidates, compact, keepMarket, feedAge } from '../scripts/intl-odds-history.mjs';
test('τουρνουά: πρώτο το πρωτάθλημα, όχι κύπελλο ή γυναικών', () => {
  const L = [{ tournamentId: 1, tournamentName: 'Super Cup ACB', categoryName: 'Spain' }, { tournamentId: 2, tournamentName: 'Liga ACB', categoryName: 'Spain' }, { tournamentId: 3, tournamentName: 'BBL', categoryName: 'Germany' }];
  assert.equal(candidates(L, 'acb')[0].tournamentId, 2); assert.equal(candidates(L, 'bbl')[0].tournamentId, 3); assert.equal(candidates(L, 'lnb').length, 0);
});
test('compact: άνοιγμα και τελευταία τιμή πριν το τζάμπολ, όχι live', () => {
  const p = (price, createdAt) => ({ price, createdAt, active: true });
  const r = compact({ bookmakers: { pinnacle: { markets: { 111: { outcomes: { 111: { players: { 0: [p(1.5, '2026-10-01T18:30:00Z'), p(1.9, '2026-10-01T10:00:00Z'), p(1.8, '2026-10-01T17:00:00Z')] } } } }, 9: { outcomes: { 9: { players: { 0: [p(2, '2026-10-01T10:00:00Z')] } } } } } } } },
    '2026-10-01T18:00:00Z', { 111: { name: 'Winner (incl. overtime)' }, 9: { name: '1st Half Winner' } });
  assert.deepEqual(r, { pinnacle: { 111: { 111: [1.9, 1.8, '2026-10-01T17:00:00Z', 1, '2026-10-01T10:00:00Z', [null, null, null, null, 1.9, 1.9, 1.8]] } } });
  assert.equal(keepMarket({ name: '1st Quarter Handicap' }), false);
});
test('feedAge: λεπτά από την τελευταία αλλαγή του book', () => {
  const p = createdAt => ({ price: 2, createdAt });
  assert.deepEqual(feedAge({ bookmakers: { x: { markets: { 1: { outcomes: { 1: { players: { 0: [p('2026-10-01T10:00:00Z'), p('2026-10-01T16:30:00Z')] } } } } } } } }, '2026-10-01T18:00:00Z').x, [null, null, null, null, 120, 300, 30]);
});
import { propLines } from '../scripts/props-odds-history.mjs';
test('propLines: τιμές ανά ώρα, κλειστή τιμή = null', () => {
  const e = (price, createdAt, active = true) => ({ price, createdAt, active, playerName: 'Nunn, Kendrick' });
  const L = propLines({ bookmakers: { stoiximan: { markets: { 5: { outcomes: { 5: { players: { 77: [e(1.9, '2026-10-01T10:00:00Z'), e(1.8, '2026-10-01T16:00:00Z'), e(1.8, '2026-10-01T17:30:00Z', false)] } } } } } } } },
    '2026-10-01T18:00:00Z', { 5: { name: 'Over Under Player Points (incl. overtime)', line: 14.5, outcomes: [{ id: '5', name: 'Over' }] } });
  assert.deepEqual(L, [['stoiximan', 'Nunn, Kendrick', 'pts', 14.5, [null, null, 1.9, 1.9, 1.8, null], null]]);
});
