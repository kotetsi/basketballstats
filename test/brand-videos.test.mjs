// Βίντεο Hi-Fi (Reels/Shorts/TikTok 1080×1920): ίδια ταυτότητα με τις κάρτες, setT χωρίς σφάλματα, μεγάλα ονόματα χωράνε
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { previewHtml, previewSecs, top5Html, TOP5_SECS, raceHtml, raceSecs, teamHtml, TEAM_SECS } from '../scripts/round-videos.mjs';
import { shotReelHtml, SHOT_REEL_SECS } from '../scripts/shot-reel.mjs';

const LEGACY = /#(1d2331|e4572e|aeb6c8|cfd5e2|5d6782|2b3347|262d3f|f2b134|8d96ab|5b6478|3ecf8e|c6ff3d|9aa3b5)\b|Liberation Sans|DejaVu Sans|rgba\(242,\s*177,\s*52/i;
const GREEN = '#007A3D', LONG = 'Σαντιάγκο Γιουστεβάκης-Μπαλτσερόφσκι';
const T = n => [n, GREEN];
const fx = { name: LONG, team: T('Παναθηναϊκός'), price: 19.9, proj: 22, opp: 'OLY', oppFull: 'Ολυμπιακός', home: true, pos: 'G', no: 7 };
const V = {
  preview: [previewHtml({ round: 17, days: [{ label: 'Τρίτη 15/12', games: [{ h: T('Crvena Zvezda Meridianbet Belgrade'), a: T('Παναθηναϊκός'), time: '21:15', ph: 0.62 }] }] }), previewSecs({ days: [{ games: [1] }] })],
  top5: [top5Html({ round: 16, players: [1, 2, 3, 4, 5].map(i => ({ name: LONG, team: T('Παναθηναϊκός'), pir: 40 - i, line: '30 πόντοι, 8 ριμπάουντ', opp: 'OLY' })) }), TOP5_SECS],
  race: [raceHtml({ round: 16, label: 'Πόντοι', frames: [{ r: 1, v: { a: 10, b: 8 } }, { r: 2, v: { a: 25, b: 30 } }], who: { a: [LONG, 'PAN', GREEN], b: ['Βεζένκοφ', 'OLY', '#c8102e'] }, top: 2 }), raceSecs({ frames: [1, 2] })],
  team: [teamHtml({ round: 17, target: 158, floor: 120, ceil: 190, cost: 99.5, budget: 100, five: ['G', 'G', 'F', 'F', 'C'].map((pos, i) => ({ ...fx, pos, cap: i === 4 })), sixth: { ...fx, pos: 'F' }, bench: [{ ...fx }, { ...fx }, { ...fx }, { ...fx }], coach: { team: T('Παναθηναϊκός'), opp: 'OLY', exp: 6, price: 7.5 } }), TEAM_SECS],
  shots: [shotReelHtml({ team: T('Παναθηναϊκός'), player: LONG, who: 'Παναθηναϊκός · 16η', line: '23 πόντοι', shots: [{ x: 0, y: 50, made: true, three: false }, { x: 600, y: 300, made: false, three: true }, { x: null, y: null, made: true, three: false }] }), SHOT_REEL_SECS],
};

for (const [k, [h]] of Object.entries(V)) {
  test(`videos use brand: ${k}`, () => {
    assert.match(h, /JetBrains Mono/); assert.match(h, /#2BE36B/i); assert.doesNotMatch(h, LEGACY);
    assert.doesNotMatch(h.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, ''), /\p{Extended_Pictographic}/u, 'emoji');
    assert.doesNotMatch(h, /@font-face[^}]*https?:/);
  });
  test(`team colour never colours text or the top bar: ${k}`, () => {
    assert.doesNotMatch(h, new RegExp('(?<![-\\w])color:\\s*' + GREEN, 'i'));
    assert.doesNotMatch(h, new RegExp('\\.bar\\{[^}]*' + GREEN, 'i'));
    assert.doesNotMatch(h, new RegExp('border[^;:]*:[^;]*' + GREEN, 'i'));
  });
}

test('setT and long names', async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch();
  try {
    for (const [k, [h, secs]] of Object.entries(V)) {
      const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }); const errs = [];
      pg.on('pageerror', e => errs.push(e.message));
      await pg.setContent(h);
      for (const t of [0, secs / 2, secs]) await pg.evaluate(x => window.setT(x), t);
      assert.deepEqual(errs, [], k);
      if (k === 'top5' || k === 'race') {
        const out = await pg.evaluate(() => [...document.querySelectorAll('.card *, .row *, .sr *')].filter(e => { const c = e.parentElement.closest('.card, .row, .sr'), r = e.getBoundingClientRect(), R = c.getBoundingClientRect(); return r.width && (r.right > R.right + 1 || r.left < R.left - 1); }).map(e => e.className + ':' + e.textContent.slice(0, 20)));
        assert.deepEqual(out, [], k + ' βγαίνει από το πλαίσιο του');
      }
      await pg.close();
    }
  } finally { await b.close(); }
});

test('data posts and tiktok scripts use brand', () => {
  for (const f of ['scripts/data-posts.mjs', 'scripts/data-posts-gbl.mjs', 'scripts/tiktok-stop.mjs']) {
    const s = fs.readFileSync(f, 'utf8').split('\n').filter(l => !l.includes('team-colours')).join('\n');
    assert.doesNotMatch(s, LEGACY, f);
    assert.match(s, /brand-card\.mjs/, f);
  }
});

test('team colours are not the LED', () => {
  for (const f of ['scripts/data-posts-gbl.mjs', 'scripts/tiktok-stop.mjs']) {
    const line = fs.readFileSync(f, 'utf8').split('\n').find(l => /const COL = \{/.test(l));
    assert.ok(line, f); assert.doesNotMatch(line, /#2BE36B/i, f); assert.match(line, /team-colours/, f + ': σήμανση για τα tests');
  }
  const pal = f => /const PAL = (\[[^\]]*\])/.exec(fs.readFileSync(f, 'utf8'))[1].replace(/\/\/[^\n]*/g, '').replace(/\s/g, '');
  assert.equal(pal('build.mjs'), pal('src/gbl/pages.mjs'), 'ίδια παλέτα EuroCup/GBL');
  assert.doesNotMatch(pal('build.mjs'), /#2BE36B/i);
  assert.doesNotMatch(fs.readFileSync('scripts/data-posts.mjs', 'utf8'), /data\.teams\[c\] \|\| \[c, '#2BE36B'\]/);
});

test('no old fonts or navy in video scripts', () => {
  for (const f of ['scripts/tiktok-stop.mjs', 'scripts/daily-social.mjs', 'scripts/shot-reel.mjs', 'scripts/round-videos.mjs', 'scripts/stat-card.mjs', 'scripts/pick-cards.mjs', 'scripts/data-cards.mjs', 'scripts/article-card.mjs', 'scripts/data-posts.mjs', 'scripts/data-posts-gbl.mjs']) {
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /fira-sans|Fira Sans|Liberation Sans|0x1d2331|#1d2331/i, f);
  }
});
