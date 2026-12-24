// Διεθνείς λίγκες (RealGM): αποτελέσματα + πρόγραμμα όλων των λιγκών → data/intl/<leagueId>/<σεζόν>/games.json
// Κάθε εκτέλεση: ξαναδιαβάζει τις τελευταίες RECENT ημέρες (διορθώσεις σκορ), τις επόμενες AHEAD (πρόγραμμα)
// και συνεχίζει το γέμισμα του παρελθόντος προς τα πίσω έως START, το πολύ BACKFILL ημέρες ανά εκτέλεση.
//   RECENT=4 AHEAD=8 BACKFILL=300 START=2023-08-15 node scripts/intl.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDay, seasonOf, mergeGames } from '../src/intl/realgm.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'intl');
const RECENT = +(process.env.RECENT || 4), AHEAD = +(process.env.AHEAD || 8), BACKFILL = +(process.env.BACKFILL || 300);
const START = process.env.START || '2023-08-15';
const DELAY = 2500;                                   // robots.txt: crawl-delay 2
const HDR = { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)', accept: 'text/html' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const day = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10);

async function get(date) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`https://basketball.realgm.com/international/scores/${date}`, { headers: HDR, signal: AbortSignal.timeout(45000) });
      if (r.ok) return await r.text();
      console.log(`HTTP ${r.status} ${date}`);
      if (r.status === 403 || r.status === 429) await sleep(30000);
    } catch (e) { console.log(`σφάλμα ${date}: ${e.message}`); }
    await sleep(5000 * (i + 1));
  }
  return null;
}

await fs.mkdir(OUT, { recursive: true });
const stateFile = path.join(OUT, 'state.json');
const state = await fs.readFile(stateFile, 'utf8').then(JSON.parse).catch(() => ({}));
const today = new Date().toISOString().slice(0, 10);

const dates = [];
for (let k = -RECENT; k <= AHEAD; k++) dates.push(day(today, k));
let back = state.backfilled_to || day(today, -RECENT - 1);           // παλαιότερη ημέρα που έχει ήδη διαβαστεί
for (let k = 0; k < BACKFILL && back > START; k++) { back = day(back, -1); dates.push(back); }

const byFile = new Map();                                            // «lg/σεζόν» → αγώνες
const leagues = state.leagues || {};
let ok = 0, fails = 0;
for (const d of dates) {
  const html = await get(d);
  await sleep(DELAY);
  if (!html) { fails++; if (fails >= 5) { console.log('πολλές αποτυχίες, διακοπή'); break; } continue; }
  ok++;
  for (const g of parseDay(html, d)) {
    leagues[g.league] = g.leagueSlug.replace(/-+/g, ' ');
    const k = `${g.league}/${seasonOf(d)}`;
    if (!byFile.has(k)) byFile.set(k, { games: [], teams: {} });
    const f = byFile.get(k);
    f.teams[g.home] = g.homeName; f.teams[g.away] = g.awayName;
    f.games.push({ id: g.id, date: g.date, home: g.home, away: g.away, hs: g.hs, as: g.as });
  }
  if (dates.indexOf(d) % 50 === 0) console.log(`${d}: ok ${ok}, αρχεία ${byFile.size}`);
}

for (const [k, f] of byFile) {
  const [lg, season] = k.split('/');
  const file = path.join(OUT, lg, season, 'games.json');
  const old = await fs.readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify({ season, league: +lg, name: leagues[lg], source: 'basketball.realgm.com',
    teams: { ...(old?.teams || {}), ...f.teams }, games: mergeGames(old?.games, f.games) }) + '\n');
}
// το backfill προχωρά μόνο αν διαβάστηκαν όλες οι ημέρες (αλλιώς ξαναδοκιμάζει την επόμενη φορά)
if (fails === 0) state.backfilled_to = back < (state.backfilled_to || '9999') ? back : state.backfilled_to;
state.leagues = leagues; state.updated = new Date().toISOString();
await fs.writeFile(stateFile, JSON.stringify(state, null, 1) + '\n');
console.log(`τέλος: ${ok} ημέρες, ${fails} αποτυχίες, ${byFile.size} αρχεία λίγκας/σεζόν, backfill έως ${state.backfilled_to}`);
if (ok === 0) process.exit(1);
