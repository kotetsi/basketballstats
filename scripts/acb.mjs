// Liga Endesa (ACB): κατεβάζει πρόγραμμα + σκορ των τελευταίων SEASONS σεζόν από το acb.com → data/acb/<σεζόν>/games.json
//   node scripts/acb.mjs            (SEASONS=4 προεπιλογή· 1 σελίδα ανά σεζόν)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCalendar, currentEdition, seasonLabel, markPhases } from '../src/acb/calendar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'acb');
const BASE = 'https://acb.com/es/liga/calendario';
const SEASONS = +(process.env.SEASONS || 4);
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)', 'accept-language': 'es-ES,es;q=0.9' };

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.text();
      console.log(`HTTP ${r.status} ${url}`);
    } catch (e) { console.log(`σφάλμα ${url}: ${e.message}`); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  throw new Error('αποτυχία λήψης ' + url);
}

const cur = currentEdition(await get(BASE));
if (!cur) throw new Error('δεν βρέθηκε editionId στη σελίδα του acb.com');
console.log('τρέχουσα editionId', cur);
await fs.mkdir(OUT, { recursive: true });

const summary = [];
for (let ed = cur - SEASONS + 1; ed <= cur; ed++) {
  const { teams, games } = parseCalendar(await get(`${BASE}?competicion=1&temporada=${ed}`));
  const season = seasonLabel(games);
  if (!season || !games.length) { console.log(`edition ${ed}: κανένας αγώνας`); continue; }
  const G = markPhases(games);
  const dir = path.join(OUT, season);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'games.json'), JSON.stringify({ season, editionId: ed, source: `${BASE}?competicion=1&temporada=${ed}`, teams, games: G }, null, 0) + '\n');
  summary.push({ season, editionId: ed, games: G.length, playoffs: G.filter(g => g.phase === 'PO').length, last: G[G.length - 1]?.date });
  console.log(`${season} (edition ${ed}): ${G.length} αγώνες, ${Object.keys(teams).length} ομάδες`);
  await new Promise(r => setTimeout(r, 1500));
}
await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify({ updated: new Date().toISOString(), seasons: summary }, null, 1) + '\n');
