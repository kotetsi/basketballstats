// Stoiximan.gr → player props: ονόματα, αγορές της καρτέλας «Παίκτες», πέρασμα στο data/odds/latest.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProps, toLastFirst, parseLeague } from '../scripts/stoiximan-odds.mjs';
import { mergeStoiximan } from '../scripts/stoiximan-merge.mjs';

const sel = (n, line, price) => ({ name: `${n} ${line}`, price, handicap: line });
const mk = (name, rows) => ({ name, tableLayout: { rows: rows.map(([title, line, o, u]) => ({ title, groupSelections: [{ handicap: line, selections: [sel('Over', line, o), sel('Under', line, u)] }] })) } });

test('ονόματα στη μορφή «Επώνυμο, Όνομα»', () => {
  assert.equal(toLastFirst('Shavon Shields'), 'Shields, Shavon');
  assert.equal(toLastFirst('Jimmy Clark III'), 'Clark III, Jimmy');
  assert.equal(toLastFirst('Kendrick Nunn'), 'Nunn, Kendrick');
});

test('μόνο οι αγορές over/under που ξέρει το μοντέλο', () => {
  const ev = { markets: [
    mk('Πόντοι [Kendrick Nunn]', [['Kendrick Nunn', 16.5, 1.82, 1.85], ['Mathias Lessort', 13.5, 1.93, 1.75]]),
    mk('Εύστοχα Τρίποντα [Kendrick Nunn]', [['Kendrick Nunn', 1.5, 1.57, 2.2]]),
    mk('Άθροισμα Πόντων & Ασίστ [Kendrick Nunn]', [['Kendrick Nunn', 19.5, 1.9, 1.8]]),
    mk('Κοψίματα [Mathias Lessort]', [['Mathias Lessort', 0.5, 1.5, 2.4]]),
    { name: 'Scottie Wilbekin Πόντοι', tableLayout: { rows: [{ title: 'Scottie Wilbekin', groupSelections: [{ handicap: 0, selections: [{ name: '12+', price: 1.45 }] }] }] } },
  ] };
  const p = parseProps(ev);
  assert.deepEqual(p.map(x => `${x.name}|${x.stat}|${x.line}`), ['Nunn, Kendrick|pts|16.5', 'Lessort, Mathias|pts|13.5', 'Nunn, Kendrick|fg3|1.5', 'Nunn, Kendrick|pa|19.5']);
});

test('λίστα αγώνων από τη σελίδα της λίγκας', () => {
  const j = { data: { blocks: [{ events: [{ betRadarId: 1, id: '97261298', name: 'Ντουμπάι BC - Παναθηναϊκός', startTime: 1798041600000, url: '/apodoseis/doubai-bc-panathinaikos/97261298/' }] }] } };
  assert.deepEqual(parseLeague(j), [{ id: '97261298', name: 'Ντουμπάι BC - Παναθηναϊκός', start: new Date(1798041600000).toISOString(), url: '/apodoseis/doubai-bc-panathinaikos/97261298/' }]);
});

test('πέρασμα στο latest.json μόνο όταν η δική μας λήψη είναι νεότερη', () => {
  const fixtures = [{ comp: 'E', r: 19, h: 'DUB', a: 'PAN', t: '2026-12-23T16:00:00Z' }];
  const props = [{ name: 'Nunn, Kendrick', stat: 'pts', line: 16.5, over: 1.82, under: 1.85 }];
  const stx = { events: { 1: { home: 'Ντουμπάι BC', away: 'Παναθηναϊκός', start: '2026-12-23T16:00:00.000Z', seen: '2026-12-22T10:00:00.000Z', props } } };
  const latest = { games: { 'E-19-DUB-PAN': { books: { stoiximan: { title: 'Stoiximan', upd: '2026-12-22T04:55:00Z', seen: '2026-12-22T06:43:00Z', ml: [2.5, 1.5], props: [{ name: 'Nunn, Kendrick', stat: 'pts', line: 15.5, over: 1.9, under: 1.8 }] } } } } };
  const now = Date.parse('2026-12-22T11:00:00Z');
  const r = mergeStoiximan({ stx, fixtures, latest, now });
  assert.equal(r.games, 1);
  const B = latest.games['E-19-DUB-PAN'].books.stoiximan;
  assert.deepEqual(B.ml, [2.5, 1.5]);                       // κρατά τις κύριες αγορές του OddsPapi
  assert.equal(B.props[0].line, 16.5);
  assert.deepEqual(B.lic, ['gr']);
  // παλιότερη λήψη από ό,τι υπάρχει: δεν αλλάζει τίποτα
  stx.events[1].seen = '2026-12-22T05:00:00.000Z'; B.seen = '2026-12-22T10:00:00.000Z';
  assert.equal(mergeStoiximan({ stx, fixtures, latest, now }).kept, 1);
});

test('κείμενο από τον browser (Stoiximan / Superbet) → αρχείο δεδομένων', async () => {
  const { parseDump } = await import('../scripts/props-ingest.mjs');
  const s = parseDump('T|2026-12-22T10:00:00Z\nE|1|Μπάγερν - Ολυμπιακός|2026-12-22T19:00:00.000Z\nSasha Vezenkov|pts|19.5|1.83|1.85\nX Y|reb|2.5|0|1.9', 'stx');
  assert.deepEqual(s.events['1'].props, [{ name: 'Vezenkov, Sasha', stat: 'pts', line: 19.5, over: 1.83, under: 1.85 }]);
  assert.equal(s.events['1'].away, 'Ολυμπιακός');
  const b = parseDump('T|2026-12-22T10:00:00Z\nE|Μπάγερν Μονάχου·Ολυμπιακός|2026-12-22T19:00:00Z\nVezenkov, Sasha|pts|20.5|1.85|1.85', 'sb');
  const e = Object.values(b.events)[0];
  assert.equal(e.home, 'Μπάγερν Μονάχου'); assert.equal(e.props[0].name, 'Vezenkov, Sasha'); assert.equal(e.seen, '2026-12-22T10:00:00Z');
});

test('γραμμές αγώνα από τον browser: νίκη/χάντικαπ/σύνολο περνούν στο βιβλίο αν είναι νεότερες', async () => {
  const { parseDump } = await import('../scripts/props-ingest.mjs');
  const stx = parseDump('T|2026-12-22T10:00:00Z\nE|9|Μπάγερν - Ολυμπιακός|2026-12-22T19:00:00.000Z\nG|ml|3.68|1.37\nG|spread|6.5|1.88|1.88\nG|total|167.5|1.85|1.93', 'stx');
  assert.deepEqual(stx.events['9'].lines, { ml: [3.68, 1.37], spread: { line: 6.5, h: 1.88, a: 1.88 }, total: { line: 167.5, over: 1.85, under: 1.93 } });
  const fixtures = [{ comp: 'E', r: 19, h: 'MUN', a: 'OLY', t: '2026-12-22T19:00:00Z' }];
  const latest = { games: { 'E-19-MUN-OLY': { books: { stoiximan: { ml: [3.5, 1.3], upd: '2026-12-22T04:00:00Z' } } } } };
  mergeStoiximan({ stx, fixtures, latest, now: Date.parse('2026-12-22T11:00:00Z') });
  assert.deepEqual(latest.games['E-19-MUN-OLY'].books.stoiximan.ml, [3.68, 1.37]);
  const old = { games: { 'E-19-MUN-OLY': { books: { stoiximan: { ml: [3.5, 1.3], upd: '2026-12-22T12:00:00Z' } } } } };
  mergeStoiximan({ stx, fixtures, latest: old, now: Date.parse('2026-12-22T11:00:00Z') });
  assert.deepEqual(old.games['E-19-MUN-OLY'].books.stoiximan.ml, [3.5, 1.3]);
});

test('ημερολόγιο picks μοντέλου: μόνο νέα ή με καλύτερη απόδοση', async () => {
  const { fromReport, newOnes } = await import('../scripts/model-picks.mjs');
  const rep = { picks: [{ game: 'E-19-TEL-IST', start: '2026-12-23T19:05:00Z', player: 'SARIC, DARIO', team: 'IST', stat: 'fg3', side: 'over', line: 1.5, price: 2.55, book: 'Stoiximan', ev: 9 }],
    games: [{ game: 'E-19-TEL-IST', start: '2026-12-23T19:05:00Z', market: 'spread', side: 'IST', line: 1.5, price: 1.92, book: 'Superbet', ev: 3.7 }] };
  const L = fromReport(rep, 't0');
  assert.equal(L[0].stat, '3pm'); assert.equal(L[1].kind, 'hc'); assert.equal(L[1].side, 2); assert.equal(L[1].line, 1.5);
  assert.equal(newOnes(L, L).length, 0);
  assert.equal(newOnes(L, [{ ...L[0], odds: 2.6 }]).length, 1);
  assert.equal(newOnes(L, [{ ...L[0], odds: 2.5 }]).length, 0);
});

test('ευρεία λίστα props (μόνο για τον Νίκο): γράφεται στο ημερολόγιο με tier wide', async () => {
  const { fromReport } = await import('../scripts/model-picks.mjs');
  const L = fromReport({ wide: [{ game: 'E-20-BAS-PAM', start: '2026-12-29T19:30:00Z', player: 'X, Y', team: 'PAM', stat: 'reb', side: 'under', line: 5.5, price: 1.9, book: 'Superbet', ev: 9.1, p_model: 0.574 }] }, 't0');
  assert.equal(L.length, 1); assert.equal(L[0].tier, 'wide'); assert.equal(L[0].kind, 'prop'); assert.equal(L[0].round, 20);
});

test('ιδιωτική λίστα props: μία γραμμή ανά παίκτη/στατιστικό, χωρίς αμφίβολους και longshot, με τις άλλες σημαίες', async () => {
  const { choose } = await import('../scripts/props-report.mjs');
  const b = { src: 'engine', gid: 'E-20-BAS-PAM', c: '1', stat: 'pts', side: 'under', start: '2026-12-29T19:30:00Z', pm: 0.6, flags: [] }, now = Date.parse('2026-12-29T10:00:00Z');
  const L = choose([{ ...b, line: 11.5, price: 1.85 }, { ...b, line: 9.5, price: 2.4 }, { ...b, c: '2', line: 5.5, price: 2, flags: ['doubtful'] }, { ...b, c: '3', line: 5.5, price: 2, flags: ['gap'] }, { ...b, c: '4', line: 5.5, price: 1.6 }], r => r.pm * r.price - 1, 0.08, now);
  assert.deepEqual(L.map(x => [x.c, x.line]), [['3', 5.5], ['1', 11.5]]);
});
