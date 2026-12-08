import test from 'node:test';
import assert from 'node:assert/strict';
import { tvWindow, tvPage } from '../src/tv-page.mjs';

const day = 864e5, now = Date.UTC(2026, 11, 8, 10);
const startOf = g => g.ms;
const G = (r, h, a, ms, pl = 0) => Object.assign([r, '', h, a, pl ? 80 : 0, pl ? 70 : 0, pl], { ms });

test('παράθυρο 7 ημερών, μαζί με τους σημερινούς', () => {
  const gs = [G(15, 'A', 'B', now - 2 * day, 1), G(16, 'A', 'B', now - 3600e3, 1), G(16, 'C', 'D', now + 2 * day), G(17, 'E', 'F', now + 7 * day + 3600e3), G(18, 'G', 'H', now + 9 * day)];
  assert.deepEqual(tvWindow(gs, startOf, now, 'Europe/Athens').map(g => g[2]), ['A', 'C', 'E']);
});
test('χωρίς αγώνες στις 7 ημέρες: η επόμενη αγωνιστική', () => {
  const gs = [G(19, 'A', 'B', now + 20 * day), G(19, 'C', 'D', now + 21 * day), G(20, 'E', 'F', now + 27 * day)];
  assert.deepEqual(tvWindow(gs, startOf, now, 'Europe/Athens').map(g => g[2]), ['A', 'C']);
});
test('ακριβές κανάλι και αστερίσκος όπου λείπει', () => {
  const T = (...a) => a[0];
  const gs = [G(16, 'PAN', 'OLY', now + 2 * day), G(16, 'MAD', 'BAR', now + 3 * day)];
  const out = tvPage({ LG: 'el', T, esc: s => String(s), tName: c => c, urlFor: (l, k) => '/' + k + '/', games: gs, startOf, TVX: { '16|PAN|OLY': { el: 'Novasports Prime' } },
    TV_DEF: { el: { n: 'Novasports' }, en: { n: 'EuroLeague TV', u: 'https://euroleague.tv/' } }, now, SITE_NAME: 'BS', B: () => '/', crumbs: () => ({}), rdTxt: r => r + 'η', updated: '8/12/2026' });
  assert.match(out.main, /Novasports Prime<\/span>/);
  assert.match(out.main, /Novasports\*<\/span>/);
  assert.match(out.main, /PAN – OLY: /);
  assert.equal(out.count, 2);
});
