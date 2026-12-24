import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonLinks, resultLinks, roundIds, parseRound } from '../src/intl/thesports.mjs';

// δομή του the-sports.org (Δεκ 2026)
const row = (h, hn, a, an, sc) => `<tr><td class="tdcol-15">16h30</td><td class="tdcol-28 td-right"><b><a href="basketball-x-results-identity-equ${h}.html" title="${hn}" class="nodecort">${hn}</a></b><img src="images/equipes/${h}.png" alt="${hn}" class="flag2" /></td>` +
  `<td class="tdcol-25 td-center">${sc}</td><td class="tdcol-28"><img src="images/equipes/${a}.png" alt="${an}" class="flag" /><a href="basketball-y-results-identity-equ${a}.html" title="${an}" class="nodecort">${an}</a></td></tr>`;
const STAND = `<h3 class="widget-title">Standings</h3><table><tr><td><a href="basketball-z-results-identity-equ9.html" title="Z">Z</a></td></tr><tr><td><a href="basketball-w-results-identity-equ8.html" title="W">W</a></td></tr></table>`;
const ROUND = STAND + `<h3 class="widget-title">Results - Regular Season</h3><table class="table-style-2"><tr><td colspan="5"><h6 class="daterenc">11 May 2025</h6></td></tr>` +
  row(4579, 'EWE Oldenburg', 3513, 'BV Niners Chemnitz 99', '<b>104 - 94</b><br />(34-21, 27-30, 20-22, 23-21)') +
  row(5650, 'BG 74 G&ouml;ttingen', 74854, 'Rostock Seawolves', '<b>88 - 85</b>') +
  `<tr><td colspan="5"><h6 class="daterenc">27 December 2026</h6></td></tr>` + row(1, 'A', 2, 'B', ' - ') + '</table>';

test('parseRound: γηπεδούχος αριστερά, σκορ, αγώνας χωρίς σκορ', () => {
  assert.deepEqual(parseRound(ROUND), [
    { date: '2025-05-11', home: 4579, homeName: 'EWE Oldenburg', away: 3513, awayName: 'BV Niners Chemnitz 99', hs: 104, as: 94 },
    { date: '2025-05-11', home: 5650, homeName: 'BG 74 Gottingen', away: 74854, awayName: 'Rostock Seawolves', hs: 88, as: 85 },
    { date: '2026-12-27', home: 1, homeName: 'A', away: 2, awayName: 'B', hs: null, as: null },
  ]);
});

test('seasonLinks / resultLinks / roundIds', () => {
  const h = '<a href="basketball-2024-2025-germany-bbl-epr134768.html">x</a><a href="basketball-2025-2026-germany-bbl-epr137063.html">x</a>' +
    '<a href="basketball-2018-2019-baltic-basketball-league-bbl-epr88971.html">x</a>' +
    '<a href="basketball-germany-bbl-regular-season-2024-2025-results-eprd134769.html">R</a><option value="mancheid=612977">Round 1</option><option value="mancheid=612978">Round 2</option>';
  assert.deepEqual(seasonLinks(h, 'germany-bbl').map(s => s.season), ['2024-25', '2025-26']);
  assert.deepEqual(resultLinks(h + '<a href="basketball-national-basketball-association-regular-season-2023-2024-results-eprd132160.html">', 'germany-bbl'), ['basketball-germany-bbl-regular-season-2024-2025-results-eprd134769.html']);
  assert.deepEqual(roundIds(h), [612977, 612978]);
});
