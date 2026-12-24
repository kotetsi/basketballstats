import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCalendar, currentEdition, seasonLabel, markPhases } from '../src/acb/calendar.mjs';

// απόσπασμα με τη δομή της σελίδας acb.com/es/liga/calendario (Δεκ 2026)
const team = (slug, id, name, abbr) =>
  `<a target="_blank" class="x" href="/es/liga/equipos/${slug}-${id}?editionId=90"><p class="n"><span class="a">${name}</span><span class="b">${abbr}</span></p></a>` +
  `<a target="_blank" class="x" href="/es/liga/equipos/${slug}-${id}?editionId=90"><img alt="${name} logo"></a>`;
const game = (id, h, a, hs, as) =>
  `<div><p><span data-empty="false">XX:XX</span></p><div><div>${team(...h)}<p class="s">${hs}</p></div><p>-</p><div><p class="s">${as}</p>${team(...a)}</div></div>` +
  `<div><a target="_blank" href="https://live.acb.com/partidos/x-vs-y-${id}/resumen"><button>Resumen</button></a>` +
  `<a target="_blank" href="https://live.acb.com/partidos/x-vs-y-${id}/estadisticas"><button>Estadísticas</button></a></div></div>`;
const UNI = ['unicaja', 14, 'Unicaja', 'UNI'], BIL = ['surne-bilbao', 4, 'Surne Bilbao', 'SBB'], KID = ['kidsandus-manresa', 10, 'Kids&amp;Us Manresa', 'MAN'];
const HTML = `<h2>Jornada 1</h2><h3 class="d">4 de octubre de 2025</h3>${game(104459, UNI, BIL, 86, 68)}` +
  `<h3 class="d">5 de octubre de 2025</h3>${game(104460, KID, UNI, 101, 99)}` +
  // επόμενος αγώνας χωρίς σκορ και χωρίς link στατιστικών
  `<div>${team(...BIL)}<p>-</p>${team(...KID)}</div>` +
  `<script>self.__next_f.push([1,"href=\\"https://live.acb.com/partidos/x-104459/estadisticas\\""])</script>`;

test('parseCalendar: αγώνες, σκορ, ημερομηνίες, ονόματα', () => {
  const { teams, games } = parseCalendar(HTML);
  assert.deepEqual(games, [
    { id: 104459, date: '2025-10-04', home: 14, away: 4, hs: 86, as: 68 },
    { id: 104460, date: '2025-10-05', home: 10, away: 14, hs: 101, as: 99 },
  ]);
  assert.equal(teams[10], 'Kids&Us Manresa');
});

test('currentEdition / seasonLabel', () => {
  assert.equal(currentEdition('<a href="/x?editionId=90"></a><a href="/y?editionId=91"></a>'), 91);
  assert.equal(seasonLabel([{ date: '2026-06-01' }, { date: '2025-10-04' }]), '2025-26');
});

test('markPhases: playoffs μετά από 2·(ομάδες−1) αγώνες', () => {
  const g = [{ id: 1, date: '2025-10-01', home: 1, away: 2 }, { id: 2, date: '2025-10-08', home: 2, away: 1 }, { id: 3, date: '2026-06-01', home: 1, away: 2 }];
  assert.deepEqual(markPhases(g).map(x => x.phase), ['RS', 'RS', 'PO']);
});
