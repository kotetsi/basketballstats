import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDay, seasonOf, mergeGames } from '../src/intl/realgm.mjs';

// δομή της σελίδας basketball.realgm.com/international/scores/ΗΜΕΡΟΜΗΝΙΑ (Δεκ 2026)
const team = (lg, slug, id, name) =>
  `<div><a href="/international/league/${lg}/${slug}/team/${id}/X/rosters"><img src="x.png"></a>` +
  `<div><h3><a href="/international/league/${lg}/${slug}/team/${id}/X/rosters">${name}</a></h3></div>` +
  `<div><a href="/international/league/${lg}/${slug}/team/${id}/X/schedule">(11-1)</a></div></div>`;
const final = (gid, a, h) => `<td><div><a href="/international/boxscore/2026-12-20/A-at-B/${gid}">\n${a}</a></div><div> - </div>` +
  `<div><a href="/international/boxscore/2026-12-20/A-at-B/${gid}">\n${h}</a></div><div>Final Score</div>` +
  `<div><a href="/international/boxscore/2026-12-20/A-at-B/${gid}">Box Score</a></div></td>`;
const HTML =
  team(15, 'German-BBL', 343, 'Bayern Munich') + final(528711, 97, 65) + team(15, 'German-BBL', 1178, 'Science City Jena') +
  '<a href="/player/J-Jessup/Summary/1">J. Jessup</a>' +
  team(12, 'French-Jeep-Elite', 50, 'Monaco') + '<div>1:00 PM ET</div><a href="/international/preview/2026-12-20/A-at-B/600">Preview</a>' +
  team(12, 'French-Jeep-Elite', 51, 'Paris &amp; Co');

test('parseDay: φιλοξενούμενος πρώτος, σκορ, αγώνας χωρίς σκορ', () => {
  assert.deepEqual(parseDay(HTML, '2026-12-20'), [
    { id: 528711, date: '2026-12-20', league: 15, leagueSlug: 'German-BBL', home: 1178, homeName: 'Science City Jena', away: 343, awayName: 'Bayern Munich', hs: 65, as: 97 },
    { id: 600, date: '2026-12-20', league: 12, leagueSlug: 'French-Jeep-Elite', home: 51, homeName: 'Paris & Co', away: 50, awayName: 'Monaco', hs: null, as: null },
  ]);
});

test('seasonOf', () => {
  assert.equal(seasonOf('2026-12-20'), '2026-27');
  assert.equal(seasonOf('2026-05-01'), '2025-26');
});

test('mergeGames: ενημέρωση σκορ και αντικατάσταση αγώνα χωρίς id', () => {
  const old = [{ id: null, date: '2026-12-27', home: 1, away: 2, hs: null, as: null }, { id: 5, date: '2026-12-20', home: 3, away: 4, hs: null, as: null }];
  const m = mergeGames(old, [{ id: 9, date: '2026-12-27', home: 1, away: 2, hs: 80, as: 70 }, { id: 5, date: '2026-12-20', home: 3, away: 4, hs: 90, as: 88 }]);
  assert.deepEqual(m.map(g => [g.id, g.hs]), [[5, 90], [9, 80]]);
});
