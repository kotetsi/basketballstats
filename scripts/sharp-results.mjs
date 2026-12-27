// Αποτελέσματα EuroLeague και GBL για τους αγώνες του data/odds/hist-intl/{el,gbl}.json → results-el-gbl.json { fixtureId: [διαφορά, σύνολο] }
import fs from 'node:fs';
import { codeOf } from './odds.mjs';
import { matchFixture } from './gbl-odds-history.mjs';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), H = 'data/odds/hist-intl/', out = {}, miss = [];
if (fs.existsSync(H + 'el.json')) for (const o of J(H + 'el.json').games) {
  const h = codeOf(o.n1), a = codeOf(o.n2), g = J.c ||= J('data/cache.json').league.games, x = g.find(z => z[2] === h && z[3] === a && z[6]);
  if (x) out[o.id] = [x[4] - x[5], x[4] + x[5]]; else miss.push(['el', o.start, o.n1, o.n2, h, a]);
}
if (fs.existsSync(H + 'gbl.json')) {
  const fx = J(H + 'gbl.json').games, s = fs.readdirSync('data/gbl').filter(n => /^G\d{4}$/.test(n)).sort().pop(), gj = J(`data/gbl/${s}/games.json`);
  const list = fx.map(f => ({ ...f, start: new Date(Math.round(Date.parse(f.start) / 18e5) * 18e5).toISOString() })), got = new Set();
  for (const g of (Array.isArray(gj) ? gj : gj.games).filter(g => g.played)) { const m = matchFixture(g, list); if (m) { out[m.id] = [g.hs - g.as, g.hs + g.as]; got.add(m.id); } }
  for (const f of fx) if (!got.has(f.id)) miss.push(['gbl', f.start, f.n1, f.n2]);
}
fs.writeFileSync(H + 'results-el-gbl.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'αποτελέσματα · χωρίς αντιστοιχία', miss.length, JSON.stringify(miss.slice(0, 12)));
