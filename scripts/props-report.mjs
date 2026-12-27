// Ιδιωτική αναφορά props με αξία (δεν δημοσιεύεται). Τρέξε πρώτα:
//   PRIVATE_PICKS_OUT=/tmp/pp.json node build.mjs --offline
//   node scripts/props-report.mjs /tmp/pp.json [ελάχιστο EV props, 0.08] [ελάχιστο EV αγώνων, 0.03]
// Μοντέλο «engine» (πόντοι/ριμπάουντ/ασίστ/τρίποντα). Μέτρηση των δύο κανόνων: scripts/props-season-eval.mjs (28/12/2026).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [file = '/tmp/pp.json', min = '0.08'] = process.argv.slice(2);
const MAIN = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
const d = MAIN ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const rows = d.rows || [], MIN = +min, WMIN = +(process.env.WIDE_MIN ?? 0.08), by = {}, SK = ['pts', 'reb', 'ast', 'fg3'];
for (const r of rows) by[r.book] = (by[r.book] || 0) + 1;
/** Καθαρή συνάρτηση: μία επιλογή ανά παίκτη/στατιστικό/αγώνα (γραμμή πιο κοντά στο 1,90) με αξία ≥ min, όπως στο props-season-eval.
 *  Εκτός μόνο: αμφίβολοι και αποδόσεις ≥ 3 (longshot). Οι άλλες σημαίες φαίνονται ως προειδοποίηση. */
export function choose(rows, val, min, now = Date.now()) {
  const best = new Map();
  for (const r of rows) {
    if (r.src !== 'engine' || !SK.includes(r.stat) || !(r.price > 1) || r.pm == null || (r.flags || []).some(f => f === 'doubtful' || f === 'longshot') || new Date(r.start) <= now) continue;
    if (r.side === 'under' && (r.flags || []).includes('absence')) continue;   // κερδίζει λεπτά από απουσία: τέτοια under έχασαν (scripts/absence-props-eval.mjs)
    const v = val(r); if (v == null || v < min) continue;
    const k = `${r.gid}|${r.c}|${r.stat}`, cur = best.get(k);
    if (!cur || Math.abs(r.price - 1.9) < Math.abs(cur.price - 1.9)) best.set(k, { ...r, v });
  }
  return [...best.values()].sort((a, b) => b.v - a.v);
}
const row = r => ({ ev: +(100 * r.v).toFixed(1), player: r.n, team: r.t ?? '', game: r.gid, start: r.start, stat: r.stat, side: r.side, line: r.line,
  price: r.price, book: r.title, books: r.books, marketBooks: r.marketBooks, p_model: +r.pm.toFixed(3), p_blend: r.mkt == null ? null : +r.pb.toFixed(3), projection: r.mu, flags: r.flags || [] });
// 1. Κύρια λίστα: μείξη 50% μοντέλο / 50% αγορά, αξία ≥ 8%. Με το μοίρασμα απουσιών abs-min-1: σε όλη τη σεζόν +10,3% (867 επιλογές, 95% +3,5 έως +16,3)· παλιό μοίρασμα +7,9%.
const out = choose(rows, r => (r.mkt == null ? null : r.ev), MIN).map(row);
// 2. Δεύτερη λίστα (wide): σκέτο μοντέλο ≥ 8%, όσες δεν είναι στην κύρια. Σε όλη τη σεζόν ολόκληρος ο κανόνας +4,9% (2.856).
//    Το φίλτρο κατηγοριών της 24/12 (ριμπάουντ, under τρίποντα, over πόντοι) βγήκε στις 28/12: στις 2–13 έδωσε +0,9%, λιγότερο από τα υπόλοιπα.
const pk = o => `${o.game}|${o.player}|${o.stat}`, inPicks = new Set(out.map(pk));
const wide = choose(rows, r => r.pm * r.price - 1, WMIN).map(row).filter(o => !inPicks.has(pk(o)));
// Αγώνες: νίκη (ml) και χάντικαπ (spread). Ίδια μείξη 30% μοντέλο / 70% αγορά (μέση πιθανότητα χωρίς γκανιότα
// των ελληνικών βιβλίων στην ίδια γραμμή, από το πεδίο disc του valueBoard). Όριο: 3ο όρισμα (προεπιλογή 0.03).
const GMIN = +(process.argv[4] ?? 0.03), games = [];
for (const g of d.games || []) {
  if (g.stale || new Date(g.t) <= new Date()) continue;
  for (const v of g.value || []) {
    if (!['ml', 'spread'].includes(v.market) || v.disc == null || !(v.best?.price > 1) || (v.flags || []).includes('gap')) continue;
    const price = v.best.price, pmk = (1 + v.disc / 100) / price, pb = 0.3 * v.model + 0.7 * pmk, ev = pb * price - 1;
    if (ev < GMIN) continue;
    const [, r, h, a] = g.gid.split('-');
    games.push({ ev: +(100 * ev).toFixed(1), game: g.gid, start: g.t, market: v.market, side: v.name === 'home' ? h : a, line: v.market === 'spread' ? (v.name === 'home' ? v.line : -v.line) : null,
      price, book: v.best.brand, p_model: v.model, p_market: +pmk.toFixed(3), p_blend: +pb.toFixed(3), conf: g.conf, flags: v.flags });
  }
}
games.sort((x, y) => y.ev - x.ev);
if (MAIN) console.log(JSON.stringify({ lines: by, picks: out, games, wide }, null, 1));
