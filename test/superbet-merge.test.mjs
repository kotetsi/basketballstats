// Superbet.gr → κοινά δεδομένα αποδόσεων: αντιστοίχιση ελληνικών ονομάτων, ιστορικό χωρίς διπλές γραμμές, φρεσκάδα ανά τιμή.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeSuperbet, BOOK } from '../scripts/superbet-merge.mjs';
import { dropStaleBooks, valueBoard } from '../src/odds/value.mjs';

const REG = JSON.parse(fs.readFileSync(new URL('../data/odds/bookmakers-gr.json', import.meta.url)));
const LIC = JSON.parse(fs.readFileSync(new URL('../data/odds/licensed.json', import.meta.url)));
const fixtures = [{ comp: 'E', r: 15, h: 'MUN', a: 'PRS', t: '2026-12-03T19:00:00Z' }, { comp: 'E', r: 15, h: 'BES', a: 'PAN', t: '2026-12-04T17:00:00Z' }];
const row = (t, home, away, p1, p2, id, tip) => ({ t, comp: 'E', id, tip, home, away, p1, p2 });
const rows = [
  row('2026-11-28T12:24:09.594Z', 'Μπάγερν Μονάχου', 'Παρί', 1.85, 1.95, 1, '2026-12-03T19:00:00.000Z'),
  row('2026-11-28T20:32:15.231Z', 'Μπάγερν Μονάχου', 'Παρί', 1.8, 2, 1, '2026-12-03T19:00:00.000Z'),
  row('2026-11-28T12:24:09.594Z', 'Μπεσίκτας', 'Παναθηναϊκός', 3, 1.39, 2, '2026-12-04T17:00:00.000Z'),
  row('2026-11-28T12:24:09.594Z', 'Χιούστον Ρόκετς', 'Φιλαδέλφεια', 1.1, 6, 3, '2026-12-04T17:00:00.000Z'),
];
const NOW = Date.parse('2026-11-29T00:00:00Z');

test('ελληνικά ονόματα → αγώνες EuroLeague, τελευταία τιμή στο latest, όλες οι αλλαγές στο ιστορικό', () => {
  const latest = { games: {} }, hist = [];
  const r = mergeSuperbet({ rows, fixtures, latest, hist, active: { checked: '2026-11-28T21:00:00.000Z', E: [1, 2] }, lic: LIC, gr: REG, now: NOW });
  assert.equal(r.games, 2); assert.equal(r.unmatched, 1);
  const b = latest.games['E-15-MUN-PRS'].books[BOOK];
  assert.deepEqual(b.ml, [1.8, 2]); assert.deepEqual(b.lic, ['gr']);
  assert.equal(b.seen, '2026-11-28T21:00:00.000Z', 'ισχύει μέχρι τον τελευταίο έλεγχο της Superbet');
  assert.equal(r.added.length, 6);
  // δεύτερη εκτέλεση: τίποτα καινούργιο
  const r2 = mergeSuperbet({ rows, fixtures, latest, hist: r.added, active: null, lic: LIC, gr: REG, now: NOW });
  assert.equal(r2.added.length, 0);
});

test('φρεσκάδα ανά τιμή: παλιές τιμές βγαίνουν όταν υπάρχει φρέσκια, η σελίδα δείχνει EV', () => {
  const latest = { updated: '2026-11-25T12:29:18Z', games: { 'E-15-MUN-PRS': { t: '2026-12-03T19:00:00Z', commence: '2026-12-03T19:00:00Z', books: {
    stoiximan: { title: 'Stoiximan', ml: [1.7, 2.1] },
    [BOOK]: { title: 'Superbet.gr', seen: '2026-11-28T21:00:00Z', ml: [1.8, 2] } } } } };
  dropStaleBooks(latest, { now: NOW });
  assert.deepEqual(Object.keys(latest.games['E-15-MUN-PRS'].books), [BOOK]);
  assert.equal(latest.updated, '2026-11-28T21:00:00.000Z');
  const B = valueBoard({ games: [{ comp: 'E', r: 15, h: 'MUN', a: 'PRS', p_home: 0.386, t: '2026-12-03T19:00:00Z' }], latest, reg: REG, now: NOW });
  assert.equal(B[0].stale, false);
  assert.ok(Math.abs(B[0].markets.ml[0].sel[1].ev - 100 * (0.614 * 2 - 1)) < 1e-3);
});

test('χωρίς καμία φρέσκια τιμή: τίποτα δεν αφαιρείται (η σελίδα δείχνει την προειδοποίηση)', () => {
  const latest = { updated: '2026-11-25T12:29:18Z', games: { g: { commence: '2026-12-03T19:00:00Z', books: { stoiximan: { ml: [1.7, 2.1] } } } } };
  dropStaleBooks(latest, { now: NOW });
  assert.ok(latest.games.g.books.stoiximan); assert.equal(latest.updated, '2026-11-25T12:29:18Z');
});
