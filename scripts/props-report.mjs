// Ιδιωτική αναφορά props με αξία (δεν δημοσιεύεται). Τρέξε πρώτα:
//   PRIVATE_PICKS_OUT=/tmp/pp.json node build.mjs --offline
//   node scripts/props-report.mjs /tmp/pp.json [ελάχιστο EV, π.χ. 0.08]
// Μόνο γραμμές με τιμή αγοράς από ≥2 ελληνικές στοιχηματικές (Superbet, Stoiximan, bet365),
// μοντέλο «engine» (πόντοι/ριμπάουντ/ασίστ/τρίποντα), χωρίς σημαίες (doubtful, μικρό δείγμα).
import fs from 'node:fs';
const [file = '/tmp/pp.json', min = '0.08'] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const rows = d.rows || [], MIN = +min, seen = new Set(), out = [];
const by = {};
for (const r of rows) by[r.book] = (by[r.book] || 0) + 1;
for (const r of rows.sort((a, b) => b.ev - a.ev)) {
  if (r.mkt == null || r.src !== 'engine' || !['pts', 'reb', 'ast', 'fg3'].includes(r.stat) || (r.flags || []).length) continue;
  if (new Date(r.start) <= new Date() || r.ev < MIN) continue;
  const k = `${r.c}|${r.stat}|${r.line}|${r.side}`; if (seen.has(k)) continue; seen.add(k);
  out.push({ ev: +(100 * r.ev).toFixed(1), player: r.n, team: r.t ?? '', game: r.gid, start: r.start, stat: r.stat, side: r.side, line: r.line,
    price: r.price, book: r.title, books: r.books, marketBooks: r.marketBooks, p_model: +r.pm.toFixed(3), p_blend: +r.pb.toFixed(3), projection: r.mu });
}
console.log(JSON.stringify({ lines: by, picks: out }, null, 1));
