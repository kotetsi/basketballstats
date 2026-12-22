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
