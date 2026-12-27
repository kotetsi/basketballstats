// Ιδιωτική αναφορά props με αξία (δεν δημοσιεύεται). Τρέξε πρώτα:
//   PRIVATE_PICKS_OUT=/tmp/pp.json node build.mjs --offline
//   node scripts/props-report.mjs /tmp/pp.json [ελάχιστο EV props, 0.08] [ελάχιστο EV αγώνων, 0.03]
// Μόνο γραμμές με τιμή αγοράς από ≥2 ελληνικές στοιχηματικές (Superbet, Stoiximan, bet365),
// μοντέλο «engine» (πόντοι/ριμπάουντ/ασίστ/τρίποντα), χωρίς σημαίες (doubtful, μικρό δείγμα).
import fs from 'node:fs';
const [file = '/tmp/pp.json', min = '0.08'] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const rows = d.rows || [], MIN = +min, seen = new Set(), out = [];
const by = {};
for (const r of rows) by[r.book] = (by[r.book] || 0) + 1;
for (const r of rows.sort((a, b) => (b.ev ?? -9) - (a.ev ?? -9))) {
  if (r.mkt == null || !(r.marketBooks >= 2) || r.src !== 'engine' || !['pts', 'reb', 'ast', 'fg3'].includes(r.stat) || (r.flags || []).length) continue;
  if (new Date(r.start) <= new Date() || r.ev < MIN) continue;
  const k = `${r.c}|${r.stat}|${r.line}|${r.side}`; if (seen.has(k)) continue; seen.add(k);
  out.push({ ev: +(100 * r.ev).toFixed(1), player: r.n, team: r.t ?? '', game: r.gid, start: r.start, stat: r.stat, side: r.side, line: r.line,
    price: r.price, book: r.title, books: r.books, marketBooks: r.marketBooks, p_model: +r.pm.toFixed(3), p_blend: +r.pb.toFixed(3), projection: r.mu });
}
// Ευρεία λίστα (24/12/2026, μόνο για τον Νίκο, ΔΕΝ δημοσιεύεται): σκέτο μοντέλο απέναντι στην καλύτερη ελληνική τιμή,
// EV = p_model × απόδοση − 1 ≥ 8%, μόνο στις κατηγορίες που κέρδισαν στο backtest 14η–19η (claude/props-motivo-2026-12-24):
// ριμπάουντ (over/under), under τρίποντα, over πόντοι. Μία γραμμή ανά παίκτη/στατιστικό/αγώνα (η πιο κοντινή στο 1,90).
const WIDE_OK = (stat, side) => stat === 'reb' || (stat === 'fg3' && side === 'under') || (stat === 'pts' && side === 'over');
const WMIN = +(process.env.WIDE_MIN ?? 0.08), wbest = new Map();
for (const r of rows) {
  if (r.src !== 'engine' || !(r.price > 1) || r.pm == null || (r.flags || []).some(f => f !== 'gap' || r.marketBooks >= 2) || !WIDE_OK(r.stat, r.side)) continue;
  if (new Date(r.start) <= new Date()) continue;
  const ev = r.pm * r.price - 1; if (ev < WMIN) continue;
  const k = `${r.gid}|${r.c}|${r.stat}`, cur = wbest.get(k);
  if (!cur || Math.abs(r.price - 1.9) < Math.abs(cur.price - 1.9)) wbest.set(k, { ...r, ev });
}
const inPicks = new Set(out.map(o => `${o.game}|${o.player}|${o.stat}|${o.line}|${o.side}`));
const wide = [...wbest.values()].filter(r => !inPicks.has(`${r.gid}|${r.n}|${r.stat}|${r.line}|${r.side}`)).sort((a, b) => b.ev - a.ev)
  .map(r => ({ ev: +(100 * r.ev).toFixed(1), player: r.n, team: r.t ?? '', game: r.gid, start: r.start, stat: r.stat, side: r.side, line: r.line,
    price: r.price, book: r.title, p_model: +r.pm.toFixed(3), projection: r.mu }));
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
console.log(JSON.stringify({ lines: by, picks: out, games, wide }, null, 1));
