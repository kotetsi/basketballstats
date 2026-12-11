// Κάρτες social Hi-Fi (εικόνες 1080×1350 και Stories 1080×1920)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { statCardHtml, statStoryHtml } from '../scripts/stat-card.mjs';
import { cardHtml, resultCardHtml, DISC } from '../scripts/pick-cards.mjs';
import { card } from '../scripts/data-cards.mjs';
import { articleCardHtml } from '../scripts/article-card.mjs';
import { cardHead, teamTag, vuBars } from '../scripts/brand-card.mjs';

const LEGACY = /#(1d2331|e4572e|aeb6c8|cfd5e2|2e3648|8f98ad|6b7385|f3f1ec)\b|Liberation Sans|DejaVu Sans/i;
const GREEN = '#007A3D';
const LONG = 'ΣΑΝΤΙΑΓΚΟ ΓΙΟΥΣΤΕΒΑΚΗΣ-ΜΠΑΛΤΣΕΡΟΦΣΚΙ';
const data = { teams: { PAN: ['Παναθηναϊκός', GREEN], RED: ['Crvena Zvezda Meridianbet Belgrade', '#b3122e'] } };
const pick = { n: 'High Fidelity', r: 16, h: 'PAN', a: 'RED', start: new Date('2026-12-11T19:15:00Z'), l: 'Παναθηναϊκός -3.5', o: 1.85 };
const done = { ...pick, res: 'W', sc: '88-80', v: 22, st: 'pts', rec: { W: 20, L: 16, units: 0.16 } };
const stat = { team: ['Παναθηναϊκός', GREEN], who: 'Παναθηναϊκός · 16η αγωνιστική', player: LONG, big: 9, bigLabel: 'σερί νίκες', line: 'Από 1-6 σε 10-6.', bars: [['Π', 23], ['Ρ', 5], ['Α', 4]] };
const art = { team: ['Παναθηναϊκός', GREEN], who: 'EuroLeague', player: LONG, title: 'Παρί: από το 1-6 στις εννιά σερί νίκες', description: 'Κείμενο.' };
const CARDS = {
  stat: [statCardHtml(stat), 1350], story: [statStoryHtml(stat), 1920], pick: [cardHtml(pick, data), 1350], result: [resultCardHtml(done, data), 1350],
  data: [card({ col: GREEN, tag: 'DATA', kicker: 'Κορυφαίοι', title: 'Τίτλος', body: '<table><tr><td>A</td><td class="n">1</td></tr></table>' }), 1350],
  article: [articleCardHtml(art), 1350],
};

test('helpers', () => {
  assert.match(cardHead(), /data:font\/woff2;base64,/);
  assert.match(cardHead(), /#2BE36B/);
  const t = teamTag('Παναθηναϊκός', GREEN);
  assert.match(t, /class="teamtag"/); assert.ok(t.includes(GREEN)); assert.match(t, /Παναθηναϊκός/);
  const v = vuBars([1, 2, 3], { on: x => x > 1 });
  assert.equal((v.match(/class="vu-on"/g) || []).length, 2);
});

for (const [k, [h]] of Object.entries(CARDS)) {
  test(`cards use brand: ${k}`, () => {
    assert.match(h, /JetBrains Mono/); assert.match(h, /#2BE36B/i); assert.doesNotMatch(h, LEGACY);
    assert.doesNotMatch(h.replace(/<style>[\s\S]*?<\/style>/g, ''), /\p{Extended_Pictographic}/u, 'emoji');
  });
  test(`no network fonts: ${k}`, () => assert.doesNotMatch(h, /@font-face[^}]*https?:/));
}

test('team colour is a tag only', () => {
  for (const k of ['stat', 'story', 'article', 'data']) {
    const h = CARDS[k][0], all = h.split(GREEN).length - 1, tags = [...h.matchAll(/<span class="teamtag">[\s\S]*?<\/span>/g)].filter(m => m[0].includes(GREEN)).length;
    assert.equal(all, tags, k + ': το χρώμα ομάδας μόνο μέσα σε teamTag');
  }
});

test('pick cards keep disclaimer', () => {
  assert.ok(CARDS.pick[0].includes(DISC.slice(0, 20)) || CARDS.pick[0].includes(DISC.replace(/&/g, '&amp;').slice(0, 20)));
  assert.ok(CARDS.result[0].includes(DISC.slice(0, 20)) || CARDS.result[0].includes(DISC.replace(/&/g, '&amp;').slice(0, 20)));
});

test('card fits long names', async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  try {
    for (const [k, [h, H]] of Object.entries(CARDS)) {
      const pg = await b.newPage({ viewport: { width: 1080, height: H } });
      await pg.setContent(h); if (k === 'story') await pg.evaluate(() => window.setT(9));
      const bad = await pg.evaluate(() => [...document.querySelectorAll('body *')].filter(e => {
        if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
        const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' || r.right > 1080 + 1 || r.bottom > innerHeight + 1;
      }).map(e => e.className + ':' + e.textContent.slice(0, 30)));
      assert.deepEqual(bad, [], k);
      await pg.close();
    }
  } finally { await b.close(); }
});
