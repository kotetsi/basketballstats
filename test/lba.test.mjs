import test from 'node:test';
import assert from 'node:assert/strict';
import { toGame, teamNames, seasonLabel } from '../src/lba/legabasket.mjs';

const M = { id: 25015, game_status: '2', match_datetime: '2025-10-05T16:00:00.000+02:00', number: 1, day_name: '1° Giornata',
  h_team_id: 1714, h_club_code: 'MIL', h_team_name: 'EA7 Emporio Armani Milano', v_team_id: 1720, v_club_code: 'ven', v_team_name: 'X', home_final_score: 71, visitor_final_score: 74 };

test('toGame: τελειωμένος αγώνας', () => {
  assert.deepEqual(toGame(M, 'RS'), { id: 25015, date: '2025-10-05', time: '2025-10-05T16:00:00.000+02:00', home: 'MIL', away: 'VEN', hs: 71, as: 74, phase: 'RS', round: '1° Giornata' });
});

test('toGame: αγώνας που δεν έχει παιχτεί → χωρίς σκορ', () => {
  const g = toGame({ ...M, game_status: '0', home_final_score: 0, visitor_final_score: 0 }, 'RS');
  assert.equal(g.hs, null); assert.equal(g.as, null);
});

test('teamNames / seasonLabel', () => {
  assert.deepEqual(teamNames([M]), { MIL: 'EA7 Emporio Armani Milano', VEN: 'X' });
  assert.deepEqual(teamNames([{ ...M, h_club_code: null }]).T1714, 'EA7 Emporio Armani Milano');
  assert.equal(seasonLabel(2026), '2026-27');
});
