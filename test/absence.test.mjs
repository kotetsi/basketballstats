import test from 'node:test';
import assert from 'node:assert/strict';
import { absenceMinutes } from '../src/engine/absence.mjs';
import { gameProps } from '../src/odds/props.mjs';
import { choose } from '../scripts/props-report.mjs';
const mk = (c, pos, cond, o = {}) => ({ c, pos, p: 0.95, cond, avg: cond, out: false, fresh: true, ...o });
const team = () => [mk('g1', 'Guard', 25), mk('g2', 'Guard', 24), mk('g3', 'Guard', 15), mk('f1', 'Forward', 27), mk('f2', 'Forward', 24), mk('f3', 'Forward', 18), mk('f4', 'Forward', 14), mk('c1', 'Center', 24), mk('c2', 'Center', 16), mk('g4', 'Guard', 15)];
test('νέα απουσία γκαρντ: οι γκαρντ κερδίζουν περισσότερα από τους ψηλούς, ο απών 0', () => {
  const a = absenceMinutes(team()), T = team(); Object.assign(T[0], { out: true, p: 0 }); const b = absenceMinutes(T);
  assert.equal(b.get('g1'), 0);
  assert.ok(b.get('g3') - a.get('g3') > 2);
  assert.ok(b.get('g3') - a.get('g3') > b.get('c2') - a.get('c2'));
  assert.ok([...b.values()].every(m => m >= 0 && m <= 38));
});
test('ομάδα με υπερβολικά λεπτά (γύρισαν παίκτες): μειώνονται', () => {
  const T = [...team(), mk('x', 'Forward', 28), mk('y', 'Guard', 28)], b = absenceMinutes(T);
  assert.ok(b.get('g3') < 15);
});
test('απών που άλλαξε ομάδα μέσα στη σεζόν μετράει', () => {
  const row = (r, o, m) => { const x = new Array(26).fill(0); x[0] = r; x[2] = o; x[7] = m * 60; x[8] = 6; return x; };
  const P = (c, n, t, m, pos = 'Guard') => ({ c, n, t, pos, g: [1, 2, 3, 4].map(r => row(r, 'ZZZ', m)) });
  const players = [P('w', 'WALLACE, KEATON', 'TEL', 15), P('b', 'BALDWIN, KAMAR', 'MUN;TEL', 23), P('d', 'CLARK, JIMMY', 'TEL', 23)];
  const emin = new Map([['w', { p: 0.95, cond: 15 }], ['b', { p: 0, cond: 23 }], ['d', { p: 0.95, cond: 23 }]]);
  const books = { sb: { title: 'S', lic: ['gr'], props: [{ name: 'WALLACE, KEATON', stat: 'pts', line: 6.5, over: 1.9, under: 1.9 }] } };
  const o = { players, fx: players.map(p => ({ c: p.c, pos: 'Guard', status: p.c === 'b' ? 'injured' : 'playing' })), teamGames: { TEL: [1, 2, 3, 4] }, priors: { pts: 0.4 }, emin, engine: (c, s, { minAdj, minBase }) => [6 * minAdj / minBase, 20] };
  const R = gameProps({ h: 'TEL', a: 'HTA', books }, o);
  assert.ok(R.best[0].min > 17); assert.ok(R.best.every(b => b.flags.includes('absence')));
});
test('ιδιωτική λίστα: under σε παίκτη που κερδίζει λεπτά βγαίνει, over μένει', () => {
  const r = { src: 'engine', stat: 'pts', price: 1.9, pm: 0.6, gid: 'g', start: '2099-01-01', flags: ['absence'] };
  const L = choose([{ ...r, c: 'a', side: 'under' }, { ...r, c: 'b', side: 'over' }], () => 0.1, 0.08);
  assert.deepEqual(L.map(x => x.c), ['b']);
});
