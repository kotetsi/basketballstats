// Props EuroLeague όλης της σεζόν με τιμή ανά ώρα (OddsPapi /historical-odds, εκτός μηνιαίου ορίου) για τον έλεγχο του μοντέλου. 28/12/2026
//   ROUNDS=1-19  BOOKS=stoiximan,superbet,betano   → data/odds/hist-props/r<N>.json
// { v, snap, books, games: { gid: { id, start, lines: [[book, παίκτης, stat, γραμμή, [over ανά ώρα…, κλείσιμο], [under …, κλείσιμο]]] } } }
// τιμή «στις Χ ώρες πριν» = ό,τι ίσχυε τότε (null αν δεν υπήρχε ή ήταν κλειστή). Fixtures: από το data/odds/hist-intl/el.json (καμία κλήση στο όριο).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statOfMarket } from '../src/odds/props.mjs';
import { codeOf } from './odds.mjs';
export const PSNAP = [24, 12, 6, 3, 1], KEEP = ['pts', 'reb', 'ast', 'fg3'];
/** Καθαρή συνάρτηση: απάντηση historical-odds → γραμμές props */
export function propLines(res, start, markets, names = {}) {
  const T = Date.parse(start), by = new Map();
  for (const [bk, b] of Object.entries(res?.bookmakers || {})) for (const [mid, mk] of Object.entries(b?.markets || {})) {
    const md = markets[mid], st = statOfMarket(md?.name); if (!KEEP.includes(st) || md.line == null) continue;
    for (const [oid, oc] of Object.entries(mk?.outcomes || {})) {
      const nm = md.outcomes.find(o => String(o.id) === oid)?.name || '', s = /^over$/i.test(nm) ? 4 : /^under$/i.test(nm) ? 5 : 0; if (!s) continue;
      for (const [pid, pe] of Object.entries(oc?.players || {})) {
        if (pid === '0') continue;
        const A = Array.isArray(pe) ? pe : [pe], E = A.filter(e => e?.price > 1 && Date.parse(e.createdAt) <= T).sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt)); if (!E.length) continue;
        const name = A.find(e => e?.playerName)?.playerName || pe.playerName || names[pid] || `#${pid}`, k = `${bk}|${pid}|${st}|${md.line}`;
        if (!by.has(k)) by.set(k, [bk, name, st, +md.line, null, null]);
        by.get(k)[s] = [...PSNAP, 0].map(h => { let v = null; for (const e of E) { if (Date.parse(e.createdAt) > T - h * 36e5) break; v = e.active === false ? null : e.price; } return v; });
      }
    }
  }
  return [...by.values()];
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'data', 'odds'), HD = path.join(DIR, 'hist-props');
  const KEY = (process.env.ODDS_API_KEY || '').trim(); if (!KEY) { console.log('Χωρίς ODDS_API_KEY.'); process.exit(1); }
  const [a, b = a] = String(process.env.ROUNDS || '1-38').split('-').map(Number), BOOKS = process.env.BOOKS || 'stoiximan,superbet,betano';
  const J = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
  await fs.mkdir(HD, { recursive: true });
  const markets = (await J(path.join(DIR, 'oddspapi_meta.json'), {})).markets, names = (await J(path.join(DIR, 'status.json'), {})).playerNames || {};
  const G = (await J(path.join(ROOT, 'data', 'cache.json'))).league.games, fx = (await J(path.join(DIR, 'hist-intl', 'el.json'))).games;
  let last = 0, n = 0, bad = 0; const unk = new Set();
  async function hist(id) {
    for (let k = 0; ; k++) {
      const w = 3600 - (Date.now() - last); if (w > 0) await new Promise(r => setTimeout(r, w)); last = Date.now();
      const r = await fetch(`https://api.oddspapi.io/v4/historical-odds?${new URLSearchParams({ apiKey: KEY, fixtureId: id, bookmakers: BOOKS })}`, { signal: AbortSignal.timeout(60000) }), t = await r.text();
      if (r.status === 429 && /REQUEST_LIMIT/i.test(t)) throw new Error('εξαντλήθηκε το μηνιαίο όριο');
      if ((r.status === 429 || r.status >= 500) && k < 4) { await new Promise(z => setTimeout(z, 6000)); continue; }
      if (!r.ok) throw new Error(`${r.status} ${t.replaceAll(KEY, '***').slice(0, 150)}`); return JSON.parse(t);
    }
  }
  for (let R = a; R <= b; R++) {
    const F = path.join(HD, `r${R}.json`), D = await J(F, { v: 1, snap: [...PSNAP, 0], books: BOOKS, games: {} });
    for (const g of G.filter(x => x[0] === R && x[6])) {
      const gid = `E-${R}-${g[2]}-${g[3]}`; if (D.games[gid]) continue;
      const f = fx.find(o => codeOf(o.n1) === g[2] && codeOf(o.n2) === g[3]); if (!f) { console.log(gid, 'χωρίς fixture'); continue; }
      try { const lines = propLines(await hist(f.id), f.start, markets, names); n++; lines.forEach(l => l[1][0] === '#' && unk.add(l[1])); D.games[gid] = { id: f.id, start: f.start, lines }; if (!lines.length) bad++; } catch (e) { console.log(gid, e.message); }
    }
    if (Object.keys(D.games).length) { await fs.writeFile(F, JSON.stringify(D)); console.log(`r${R}`, Object.keys(D.games).length, 'αγώνες', Object.values(D.games).map(x => x.lines.length).join(',')); }
  }
  console.log(`τέλος: ${n} αγώνες, χωρίς props ${bad}, άγνωστοι παίκτες ${unk.size} ${[...unk].slice(0, 8).join(' ')}`);
}
