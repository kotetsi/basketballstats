// Λίγκες από το the-sports.org → data/ts/<λίγκα>/<σεζόν>/games.json (ίδια μορφή με ACB/LBA για το predictor/acb.py)
//   node scripts/thesports.mjs            όλες οι λίγκες του LEAGUES· οι κλειστές σεζόν κατεβαίνουν μία φορά
//   ONLY=bbl,lnb SEASONS=4 FULL=1 node scripts/thesports.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, seasonLinks, resultLinks, roundIds, parseRound } from '../src/intl/thesports.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'ts');
// seed: οποιαδήποτε σελίδα σεζόν της λίγκας (από εκεί βρίσκονται οι υπόλοιπες σεζόν)· slug: το κομμάτι του URL μετά τα έτη
export const LEAGUES = {
  bbl: { name: 'Γερμανία BBL', seed: 'basketball-2026-2027-germany-bbl-epr138778.html', slug: 'germany-bbl' },
  lnb: { name: 'Γαλλία Betclic Elite', seed: 'basketball-pro-a-2025-2026-results-eprd137050.html', slug: 'pro-a' },
  aba: { name: 'Αδριατική ABA', seed: 'basketball-2026-2027-adriatic-league-nlb-epr138791.html', slug: 'adriatic-league-nlb' },
  vtb: { name: 'VTB', seed: 'basketball-2026-2027-vtb-united-league-epr138777.html', slug: 'vtb-united-league' },
};
const SEASONS = +(process.env.SEASONS || 4), FULL = process.env.FULL === '1';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const HDR = { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const curSeason = (() => { const d = new Date(), y = d.getUTCFullYear(), s = d.getUTCMonth() >= 7 ? y : y - 1; return `${s}-${String((s + 1) % 100).padStart(2, '0')}`; })();

async function get(p) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(BASE + p, { headers: HDR, signal: AbortSignal.timeout(30000) });
      await sleep(2000);
      if (r.ok) return await r.text();
      console.log(`HTTP ${r.status} ${p}`);
    } catch (e) { console.log(`σφάλμα ${p}: ${e.message}`); }
    await sleep(5000 * (i + 1));
  }
  return null;
}

for (const [key, L] of Object.entries(LEAGUES)) {
  if (ONLY.length && !ONLY.includes(key)) continue;
  const seedHtml = await get(L.seed);
  if (!seedHtml) { console.log(`${key}: χωρίς σελίδα`); continue; }
  let slug = L.slug;
  if (!slug) {                                   // από τη σελίδα αποτελεσμάτων: το slug της σελίδας σεζόν που δείχνει «Home»
    const m = seedHtml.match(/href="basketball-\d{4}-\d{4}-([a-z0-9-]+)-epr\d+\.html"/);
    slug = m && m[1];
  }
  const seasons = seasonLinks(seedHtml, slug).slice(-SEASONS);
  console.log(`${key}: slug ${slug}, σεζόν ${seasons.map(s => s.season).join(' ')}`);
  for (const { season, url } of seasons) {
    const file = path.join(OUT, key, season, 'games.json');
    const old = await fs.readFile(file, 'utf8').then(JSON.parse).catch(() => null);
    if (old && season < curSeason && !FULL) continue;            // κλειστή σεζόν που ήδη υπάρχει
    const sp = await get(url); if (!sp) continue;
    if (!resultLinks(sp, slug).length) console.log(`${key} ${season}: κανένα link αποτελεσμάτων για «${slug}»`);
    const games = [], teams = {};
    for (const rl of resultLinks(sp, slug)) {
      const phase = /playoff|play-off|final/i.test(rl) ? 'PO' : 'RS';
      const rp = await get(rl); if (!rp) continue;
      for (const id of roundIds(rp)) {
        const h = await get(`ajax_php.php?majajax=resultats_manche_collectif&mancheid=${id}&langage=en`);
        if (!h) continue;
        for (const g of parseRound(h)) {
          teams[g.home] = g.homeName; teams[g.away] = g.awayName;
          games.push({ id: `${id}-${g.home}-${g.away}`, date: g.date, home: g.home, away: g.away, hs: g.hs, as: g.as, phase, round: id });
        }
      }
    }
    if (!games.length) { console.log(`${key} ${season}: κανένας αγώνας`); continue; }
    const seen = new Set();
    const G = games.filter(g => !seen.has(g.id) && seen.add(g.id)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify({ season, league: key, name: L.name, source: BASE + url, teams, games: G }) + '\n');
    console.log(`${key} ${season}: ${G.length} αγώνες (${G.filter(g => g.hs != null).length} με σκορ), ${Object.keys(teams).length} ομάδες`);
  }
}
