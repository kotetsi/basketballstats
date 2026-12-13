// Picks tipsters σε EuroCup και GBL (src/tipsters/comps.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoundCol, dateToEnc, athensLocalToDate, findGblGame, gblRoster, matchGblPlayer, gblPropValue, gblBoxLine } from '../src/tipsters/comps.mjs';

test('πρώτη στήλη: EuroLeague όπως πάντα, «EC» = EuroCup, «GBL» = Stoiximan GBL', () => {
  assert.deepEqual(parseRoundCol('10'), { comp: 'E', round: 10 });
  assert.deepEqual(parseRoundCol('EC 10'), { comp: 'U', round: 10 });
  assert.deepEqual(parseRoundCol('ec10'), { comp: 'U', round: 10 });
  assert.deepEqual(parseRoundCol('EuroCup 3'), { comp: 'U', round: 3 });
  assert.deepEqual(parseRoundCol('GBL 11'), { comp: 'G', round: 11 });
  assert.equal(parseRoundCol('NBA 4'), null);
  assert.equal(parseRoundCol('0'), null);
  assert.equal(parseRoundCol(''), null);
});

test('ώρα: κωδικοποίηση MMDDHHmmY ίδια με των games της EuroLeague', () => {
  assert.equal(dateToEnc(new Date('2027-04-16T18:30:00Z')), '041618307');
  assert.equal(dateToEnc(new Date('2026-12-15T17:00:00.000Z')), '121517006');
  assert.equal(dateToEnc(new Date('x')), '');
});

test('ώρα Ελλάδας του esake.gr → UTC, με χειμερινή και θερινή ώρα', () => {
  assert.equal(athensLocalToDate('2026-12-13T18:00').toISOString(), '2026-12-13T16:00:00.000Z');   // χειμώνας: UTC+2
  assert.equal(athensLocalToDate('2027-04-18T19:00').toISOString(), '2027-04-18T16:00:00.000Z');   // θερινή: UTC+3
  assert.equal(athensLocalToDate('2027-04-18').toISOString(), '2027-04-17T21:00:00.000Z');
  assert.equal(athensLocalToDate('κάτι'), null);
});

const T = name => ({ name });
const games = [
  { id: 'A1', round: 11, home: T('ΠΑΝΑΘΗΝΑΪΚΟΣ AKTOR'), away: T('ΑΡΗΣ BETSSON'), date: '2026-12-13T18:00' },
  { id: 'A2', round: 11, home: T('ΠΡΟΜΗΘΕΑΣ ΠΑΤΡΑΣ'), away: T('ΑΕΚ BETSSON'), date: '2026-12-13T16:00' },
  { id: 'A3', round: 11, home: T('VIKOS ΦALCONS'), away: T('ΑΠΟΛΛΩΝ ΠΑΤΡΑΣ'), date: '2026-12-14T17:00' },
  { id: 'B1', round: 12, home: T('ΑΡΗΣ BETSSON'), away: T('ΠΑΝΑΘΗΝΑΪΚΟΣ AKTOR'), date: '2026-12-20T18:00' },
];

test('αγώνας GBL από ονόματα, με ή χωρίς τόνους, κεφαλαία ή μικρά', () => {
  assert.equal(findGblGame(games, 11, 'Παναθηναϊκός-Άρης').game.id, 'A1');
  assert.equal(findGblGame(games, 11, 'παναθηναικος - αρης').game.id, 'A1');
  assert.equal(findGblGame(games, 12, 'Άρης-Παναθηναϊκός').game.id, 'B1');
  assert.equal(findGblGame(games, 11, 'Vikos-Απόλλων').game.id, 'A3');
  assert.equal(findGblGame(games, 11, 'Panathinaikos-Aris').game.id, 'A1');   // greeklish
  assert.equal(findGblGame(games, 11, 'Prometheas-AEK').game.id, 'A2');
  assert.equal(findGblGame(games, 11, 'Vikos-Apollon').game.id, 'A3');
});

test('αγώνας GBL: λάθος γηπεδούχος, λάθος αγωνιστική ή χωρίς παύλα δίνουν σφάλμα', () => {
  assert.ok(findGblGame(games, 11, 'Άρης-Παναθηναϊκός').error);
  assert.ok(findGblGame(games, 13, 'Παναθηναϊκός-Άρης').error);
  assert.ok(findGblGame(games, 11, 'Παναθηναϊκός Άρης').error);
  assert.match(findGblGame(games, 11, 'Π-Α').error, /πολλοί/);   // πολύ σύντομα: ταιριάζουν πολλοί αγώνες
});

const box = {
  A1: { home: T('ΠΑΝΑΘΗΝΑΪΚΟΣ AKTOR'), away: T('ΑΡΗΣ BETSSON'), teams: [
    { players: [{ pid: 'p1', name: 'SLOUKAS KOSTAS', pts: 14, reb: 3, ast: 7, f3m: 2, pir: 18, secs: 1800 }, { pid: 'p2', name: 'GRANT JERIAN', pts: 0, reb: 0, ast: 0, f3m: 0, pir: 0, secs: 0 }] },
    { players: [{ pid: 'p3', name: 'JONES KENDRICK', pts: 9, oreb: 2, dreb: 5, ast: 1, f3m: 1, pir: 10, secs: 1500 }] }] },
};

test('παίκτες GBL: ταίριασμα με επώνυμο ή ολόκληρο όνομα, με λατινικά', () => {
  const R = gblRoster(box);
  assert.equal(R.length, 3);
  assert.deepEqual(matchGblPlayer(R, 'Sloukas').map(p => p.key), ['p1']);
  assert.deepEqual(matchGblPlayer(R, 'Kostas Sloukas').map(p => p.key), ['p1']);
  assert.equal(matchGblPlayer(R, 'Σλούκας').length, 0);
  assert.equal(matchGblPlayer(R, 'Sloukas')[0].nice, 'Kostas Sloukas');
});

test('παίκτες GBL: μόνο από τις δύο ομάδες του αγώνα (η πρώτη ομάδα του box score είναι ο γηπεδούχος)', () => {
  assert.deepEqual(gblRoster(box, ['Παναθηναϊκός']).map(p => p.key), ['p1', 'p2']);
  assert.deepEqual(gblRoster(box, ['Άρης']).map(p => p.key), ['p3']);
  assert.equal(matchGblPlayer(gblRoster(box, ['Άρης', 'Προμηθέας']), 'Sloukas').length, 0);
});

test('παίκτες GBL: τιμή στατιστικού και «δεν αγωνίστηκε»', () => {
  const s = gblBoxLine(box.A1, 'p1');
  assert.equal(gblPropValue('pts', s), 14);
  assert.equal(gblPropValue('pr', s), 17);
  assert.equal(gblPropValue('pa', s), 21);
  assert.equal(gblPropValue('3pm', s), 2);
  assert.equal(gblPropValue('pir', s), 18);
  assert.equal(gblPropValue('reb', gblBoxLine(box.A1, 'p3')), 7);   // χωρίς πεδίο reb: επιθετικά + αμυντικά
  assert.equal(gblBoxLine(box.A1, 'p2'), null);                      // 0 δευτερόλεπτα = δεν αγωνίστηκε
  assert.equal(gblBoxLine(box.A1, 'xx'), null);
});
