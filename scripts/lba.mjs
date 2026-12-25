// Lega Basket Serie A (LBA): πρόγραμμα + σκορ από το legabasket.it → data/lba/<σεζόν>/games.json
//   node scripts/lba.mjs        τρέχουσα σεζόν + όσες από τις SEASONS τελευταίες λείπουν ή δεν έχουν κλείσει
//   FULL=1 node scripts/lba.mjs ξανακατεβάζει όλες
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, seasonLabel, toGame, teamNames } from '../src/lba/legabasket.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'lba');
const SEASONS = +(process.env.SEASONS || 4), FULL = process.env.FULL === '1';
const HDR = { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)', accept: 'application/json' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(BASE + url, { headers: HDR, signal: AbortSignal.timeout(30000) });
      if (r.ok) { await sleep(250); return await r.json(); }
      console.log(`HTTP ${r.status} ${url}`);
    } catch (e) { console.log(`σφάλμα ${url}: ${e.message}`); }
    await sleep(3000 * (i + 1));
  }
  throw new Error('αποτυχία λήψης ' + url);
}

async function competition(id, phase) {
  const first = await get(`/championships/get-championships-calendar-by-id?id=${id}`);
  const days = (first.filters?.days || []).map(d => d.event_serial);
  const matches = [];
  for (const d of days) matches.push(...((await get(`/championships/get-championships-calendar-by-id?id=${id}&d=${d}`)).matches || []));
  const seen = new Set();
  const uniq = matches.filter(m => !seen.has(m.id) && seen.add(m.id));
  return { games: uniq.map(m => toGame(m, phase)), teams: teamNames(uniq) };
}

const cur = (await get('/championships/get-championships?current=1&items=1000')).competitions
  ?.filter(c => c.championship_series_id === 1).map(c => c.year).sort().pop();
if (!cur) throw new Error('δεν βρέθηκε τρέχουσα σεζόν Serie A');
await fs.mkdir(OUT, { recursive: true });

const summary = [];
for (let y = cur - SEASONS + 1; y <= cur; y++) {
  const season = seasonLabel(y), file = path.join(OUT, season, 'games.json');
  const old = await fs.readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  if (old && old.closed && old.keys === 'club' && !FULL) { summary.push({ season, games: old.games.length, cached: true }); continue; }
  const comps = (await get(`/championships/get-championships?s=${y}&cs_id=1&items=1000`)).competitions || [];
  const games = [], teams = {};
  let closed = comps.length > 0;
  for (const c of comps.filter(c => c.ctype_code === 'RS' || c.ctype_code === 'PO').sort((a, b) => (a.ctype_code === 'RS' ? -1 : 1))) {
    const r = await competition(c.id, c.ctype_code);
    games.push(...r.games); Object.assign(teams, r.teams);
    if (c.status !== 2) closed = false;                         // status 2 = ολοκληρωμένη διοργάνωση
  }
  if (!games.length) { console.log(`${season}: κανένας αγώνας`); continue; }
  games.sort((a, b) => (a.time || '').localeCompare(b.time || '') || a.id - b.id);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify({ season, year: y, closed: closed && y < cur, keys: 'club', source: 'legabasket.it', teams, games }) + '\n');
  const played = games.filter(g => g.hs != null).length;
  summary.push({ season, games: games.length, played });
  console.log(`${season}: ${games.length} αγώνες (${played} με σκορ), ${Object.keys(teams).length} ομάδες`);
}
await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify({ updated: new Date().toISOString(), seasons: summary }, null, 1) + '\n');
