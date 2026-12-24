// Ιστορικές αποδόσεις GBL: αντιστοίχιση αγώνων της esake με fixtures του OddsPapi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { latinTokens, sameTeam, athensToUtc, matchFixture } from '../scripts/gbl-odds-history.mjs';

test('ελληνικά ονόματα → λατινικά', () => {
  assert.deepEqual(latinTokens('ΠΑΝΑΘΗΝΑΪΚΟΣ AKTOR'), ['panathin']);
  assert.ok(sameTeam('ΚΟΛΟΣΣΟΣ H HOTELS COLLECTION', 'BC Kolossos Rhodes'));
  assert.ok(!sameTeam('ΑΕΚ', 'PAOK BC'));
  assert.equal(athensToUtc('2026-10-03T15:00').toISOString(), '2026-10-03T12:00:00.000Z');
  assert.equal(athensToUtc('2026-12-20T18:00').toISOString(), '2026-12-20T16:00:00.000Z');
});
test('αντιστοίχιση με ώρα και ομάδες', () => {
  const fx = [{ id: 'a', n1: 'Mykonos BC', n2: 'PAOK BC', start: '2026-10-03T12:00:00Z' }, { id: 'b', n1: 'Peristeri Athens', n2: 'BC AEK Athens', start: '2026-10-03T12:00:00Z' }];
  assert.equal(matchFixture({ date: '2026-10-03T15:00', home: { name: 'ΜΥΚΟΝΟΣ Betsson BC' }, away: { name: 'ΠΑΟΚ' } }, fx).id, 'a');
  assert.equal(matchFixture({ date: '2026-10-03T15:00', home: { name: 'ΠΕΡΙΣΤΕΡΙ Betsson' }, away: { name: 'ΑΕΚ' } }, fx).id, 'b');
  assert.equal(matchFixture({ date: '2026-10-10T15:00', home: { name: 'ΠΕΡΙΣΤΕΡΙ Betsson' }, away: { name: 'ΑΕΚ' } }, fx), null);
});
