// Stoiximan GBL: έχουν αξία τα player props της Superbet; Backtest χωρίς διαρροή (23/12/2026).
// Για κάθε αγώνα GBL με αποθηκευμένα props της Superbet (data/superbet-odds/mk-*.jsonl, τελευταία τιμή πριν το τζάμπολ),
// προβάλλουμε κάθε παίκτη ΜΟΝΟ με τους αγώνες πριν από αυτόν (src/gbl/projections.mjs, ίδια μέθοδος με την EuroLeague)
// και συγκρίνουμε μοντέλο, αγορά (χωρίς γκανιότα) και μίξη 30/70 με το τι έγινε.
//   node scripts/gbl-props-backtest.mjs            → data/gbl/model/props-backtest.json
//   node scripts/gbl-props-backtest.mjs --rows     → και οι γραμμές μία-μία (για έλεγχο)
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGbl } from '../src/gbl/pages.mjs';
import { appearances, rates, val } from '../src/gbl/projections.mjs';
import { project, pOver, PARAMS } from '../src/odds/props.mjs';
import { STATS_MODEL, posGroup } from '../src/engine/projections.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATS = ['pts', 'reb', 'ast', 'fg3'];
const BLEND = 0.3, MIN_EV = 0.08;

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
/** «Funderburk, DJ» (Superbet) ↔ «FUNDERBURK D.J.» (esake): επώνυμο + πρώτο γράμμα ονόματος */
export function nameKey(s, lastFirst = true) {
  const raw = String(s || '');
  if (raw.includes(',')) { const [l, f] = raw.split(','); return `${norm(l).split(' ').join('')}|${norm(f)[0] || ''}`; }
  const w = norm(raw).split(' ');
  return lastFirst ? `${w[0]}|${(w[1] || '')[0] || ''}` : `${w.at(-1)}|${(w[0] || '')[0] || ''}`;
}
const SB_TEAM = { 'Άρης': 'ΑΡΗΣ', 'ΑΕΚ': 'ΑΕΚ', 'ΑΟ Μυκόνου': 'ΜΥΚΟΝΟΣ', 'ΑΣ Καρδίτσας': 'ΚΑΡΔΙΤΣΑ', 'Βίκος BC': 'VIKOS', 'Δόξα Λευκάδας': 'ΔΟΞΑ',
  'Ηρακλής': 'ΗΡΑΚΛΗΣ', 'Κολοσσός Ρόδου': 'ΚΟΛΟΣΣΟΣ', 'Μαρούσι': 'ΜΑΡΟΥΣΙ', 'Ολυμπιακός': 'ΟΛΥΜΠΙΑΚΟΣ', 'ΠΑΟΚ': 'ΠΑΟΚ', 'Παναθηναϊκός': 'ΠΑΝΑΘΗΝΑΙΚΟΣ',
  'Περιστέρι': 'ΠΕΡΙΣΤΕΡΙ', 'Προμηθέας Πάτρας': 'ΠΡΟΜΗΘΕΑΣ' };
const gr = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/\s+/)[0];
const lin = s => String(s || '').split('\n').filter(Boolean).map(l => JSON.parse(l));
const brier = (p, y) => p.reduce((a, x, i) => a + (x - y[i]) ** 2, 0) / (p.length || 1);
const evOf = (p, price) => p * price - 1;

async function main() {
  const G = await loadGbl(ROOT), A = appearances(G), posOf = pid => G.players?.[pid]?.pos || '';
  const seasons = Object.keys(G.seasons).sort(), S = G.cur, prevS = seasons.filter(s => s < S).at(-1);
  const dir = path.join(ROOT, 'data', 'superbet-odds'), files = await fs.readdir(dir);
  // αγώνες GBL της Superbet: id → ομάδες, τζάμπολ
  const ev = {};
  for (const f of files.filter(f => /^\d{4}-\d{2}\.jsonl$/.test(f))) for (const x of lin(await fs.readFile(path.join(dir, f), 'utf8'))) if (x.comp === 'G') ev[x.id] = { h: SB_TEAM[x.home] || gr(x.home), a: SB_TEAM[x.away] || gr(x.away), tip: x.tip };
  // props: τελευταία τιμή πριν το τζάμπολ ανά (αγώνας, stat, παίκτης, γραμμή)
  const last = {};
  for (const f of files.filter(f => /^mk-\d{4}-\d{2}\.jsonl$/.test(f))) for (const x of lin(await fs.readFile(path.join(dir, f), 'utf8'))) {
    if (!ev[x.id] || x.t >= x.tip) continue;
    let [stat, name, line] = x.k.split('|'); if (stat === '3pm') stat = 'fg3'; if (!STATS.includes(stat) || line == null) continue;
    const k = `${x.id}|${stat}|${name}|${line}`;
    if (!last[k] || x.t > last[k].t) last[k] = { ...x, stat, name, line: +line };
  }
  // αντιστοίχιση σε αγώνες του esake (ίδιες ομάδες, ίδια μέρα ±1)
  const cur = A.filter(x => x.season === S), games = G.seasons[S].filter(g => g.played);
  const teamOf = logo => { const g = games.find(g => g.home.logo === logo || g.away.logo === logo); return g ? gr(g.home.logo === logo ? g.home.name : g.away.name) : ''; };
  const gidOf = {};
  for (const [id, e] of Object.entries(ev)) {
    const g = games.find(g => gr(g.home.name) === e.h && gr(g.away.name) === e.a && Math.abs(new Date(g.date) - new Date(e.tip)) < 36 * 3600e3);
    if (g) gidOf[id] = g;
  }
  const prevBy = new Map(); for (const x of A.filter(x => x.season === prevS)) { if (!prevBy.has(x.pid)) prevBy.set(x.pid, []); prevBy.get(x.pid).push(x); }
  const P = STATS_MODEL.P, PW = STATS_MODEL.prevWeight;
  const rows = [], cache = new Map();
  for (const L of Object.values(last)) {
    const g = gidOf[L.id]; if (!g || !(L.a > 1 && L.b > 1)) continue;
    const now = cur.filter(x => x.gid === g.id); if (!now.length) continue;
    const i = now[0].i, before = cur.filter(x => x.i < i);
    const key = nameKey(L.name), y = now.find(x => nameKey(G.players?.[x.pid]?.name || x.name || '') === key || nameKey(x.name || '') === key);
    if (!y || !(y.secs > 0)) continue;                         // δεν έπαιξε → το στοίχημα επιστρέφεται
    const ck = `${g.id}|${y.pid}|${L.stat}`;
    let pr = cache.get(ck);
    if (pr === undefined) {
      const hist = before.filter(x => x.pid === y.pid && x.secs > 0);
      pr = null;
      if (hist.length >= 3) {
        if (!cache.has(`L|${i}`)) cache.set(`L|${i}`, rates(before, posOf));
        const league = cache.get(`L|${i}`), lg = (posOf(y.pid) && league.byPos[posGroup(posOf(y.pid))]) || league.all;
        const prev = prevBy.get(y.pid) || [], pm = prev.filter(x => x.secs > 0).reduce((a, x) => a + x.secs / 60, 0);
        const prior = pm ? (prev.reduce((a, x) => a + (x.secs > 0 ? val[L.stat](x) : 0), 0) + PW * lg[L.stat]) / (pm + PW) : lg[L.stat];
        const r = hist.map((x, j) => { const q = new Array(18).fill(0); q[0] = j; q[7] = x.secs; q[8] = x.pts; q[11] = x.f3m; q[15] = x.reb; q[17] = x.ast; return q; });
        pr = project(r, L.stat, { prior, P: { ...PARAMS, ...P } });
      }
      cache.set(ck, pr);
    }
    if (!pr) continue;
    const po0 = Math.min(Math.max(pOver(pr.mu, pr.var, L.line), 1e-4), 1 - 1e-4);
    const io = 1 / L.a, iu = 1 / L.b, mkt = io / (io + iu), out = val[L.stat](y);
    if (out === L.line) continue;
    rows.push({ gid: g.id, date: g.date, player: L.name, stat: L.stat, line: L.line, over: L.a, under: L.b, mu: +pr.mu.toFixed(2), p: +po0.toFixed(4), mkt: +mkt.toFixed(4), y: out > L.line ? 1 : 0, actual: out });
  }
  // μετρήσεις
  const summarize = R => {
    const y = R.map(r => r.y), pm = R.map(r => r.p), mk = R.map(r => r.mkt), pb = R.map(r => BLEND * r.p + (1 - BLEND) * r.mkt);
    const bets = []; for (const r of R) for (const side of ['over', 'under']) {
      const pB = side === 'over' ? BLEND * r.p + (1 - BLEND) * r.mkt : 1 - (BLEND * r.p + (1 - BLEND) * r.mkt), price = r[side];
      if (evOf(pB, price) >= MIN_EV) bets.push({ side, price, win: side === 'over' ? r.y === 1 : r.y === 0 });
    }
    const pnl = bets.map(b => (b.win ? b.price - 1 : -1));
    const allU = R.map(r => (r.y === 0 ? r.under - 1 : -1));
    return { n: R.length, games: new Set(R.map(r => r.gid)).size, brier: { model: +brier(pm, y).toFixed(4), market: +brier(mk, y).toFixed(4), blend: +brier(pb, y).toFixed(4) },
      overRate: +(y.reduce((a, b) => a + b, 0) / (y.length || 1)).toFixed(3), mktOver: +(mk.reduce((a, b) => a + b, 0) / (mk.length || 1)).toFixed(3), modelOver: +(pm.reduce((a, b) => a + b, 0) / (pm.length || 1)).toFixed(3),
      bets: bets.length, roi: bets.length ? +(pnl.reduce((a, b) => a + b, 0) / bets.length).toFixed(3) : null, units: +pnl.reduce((a, b) => a + b, 0).toFixed(2),
      overs: bets.filter(b => b.side === 'over').length, allUnderRoi: +(allU.reduce((a, b) => a + b, 0) / (allU.length || 1)).toFixed(3) };
  };
  const out = { generated_at: new Date().toISOString(), note: 'Superbet, τελευταία τιμή πριν το τζάμπολ· μοντέλο gbl-proj-1 χωρίς διαρροή· μίξη 30% μοντέλο / 70% αγορά, όριο αξίας 8%',
    all: summarize(rows), byStat: Object.fromEntries(STATS.map(s => [s, summarize(rows.filter(r => r.stat === s))])) };
  if (process.argv.includes('--rows')) out.rows = rows;
  await fs.writeFile(path.join(ROOT, 'data', 'gbl', 'model', 'props-backtest.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ all: out.all, byStat: out.byStat }, null, 1));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
