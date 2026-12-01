// Backtest: «Σκορ» = (ιστορικό L10, συρρικνωμένο προς την αγορά) × απόδοση, σε περασμένες αγωνιστικές
import fs from 'node:fs';
const ROOT = process.argv[2] || process.cwd();   // χρήση: node scripts/props-score-bt.mjs . 4 best (μετά από build)
const { matchPlayer, noVig } = await import(ROOT + '/src/odds/props.mjs');
const { VAL } = await import(ROOT + '/src/props/calc.mjs');
const D = JSON.parse(fs.readFileSync(ROOT + '/dist/assets/props/data.json', 'utf8'));
const RAW = JSON.parse(fs.readFileSync(ROOT + '/dist/assets/data.json', 'utf8')).players, BYC = new Map(D.players.map(p => [p.c, p]));
const roster = {}; for (const q of RAW) { const p = BYC.get(q.c); if (!p) continue; for (const t of q.t.split(';')) (roster[t] ||= []).push({ ...p, n: q.n }); }
const GR = new Set(['stoiximan', 'betano', 'pamestoixima', 'superbet', 'novibet', 'bet365']);
const last = new Map();
for (const l of fs.readFileSync(ROOT + '/data/odds/props-history.jsonl', 'utf8').split('\n')) {
  if (!l) continue; const x = JSON.parse(l); if (!GR.has(x.book)) continue;
  const seen = Date.parse(x.seen || x.t), com = Date.parse(x.commence); if (!(seen < com)) continue;
  const k = [x.event, x.book, x.market, x.player, x.line, x.sel].join('|');
  const o = last.get(k); if (!o || seen > o.seen) last.set(k, { ...x, seen });
}
// ζεύγη over/under ανά (event, book, market, player, line)
const pairs = new Map();
for (const x of last.values()) { const k = [x.event, x.book, x.market, x.player, x.line].join('|'); (pairs.get(k) || pairs.set(k, {}).get(k))[x.sel] = x; }
const K = +(process.argv[3] || 3), rows = [];
for (const [k, pr] of pairs) {
  if (!pr.over || !pr.under) continue;
  const [ev, book, market, pname, line] = k.split('|'); const [, R, h, a] = ev.split('-'); const r = +R, L = +line;
  const s = market.replace('prop:', ''); if (!VAL[s]) continue;
  let p = null; for (const t of [h, a]) { p = matchPlayer(pname, roster[t] || []); if (p) break; } if (!p) continue;
  const gm = p.g.find(x => x[0] === r); if (!gm) continue;       // δεν έπαιξε: άκυρο
  const prev = p.g.filter(x => x[0] < r).slice(-10); if (prev.length < 3) continue;
  const val = VAL[s](gm); if (val === L) continue;
  const nv = noVig(pr.over.price, pr.under.price); if (!nv) continue;
  for (const side of ['over', 'under']) {
    const vals = prev.map(VAL[s]); let w = 0, d = 0; for (const v of vals) { if (v === L) continue; d++; if (side === 'over' ? v > L : v < L) w++; }
    const mk = nv[side], price = pr[side].price, raw = d ? w / d : null;
    const ps = (w + K * mk) / (d + K);
    rows.push({ pk: [ev, market, p.c, L].join('|'), r, book, s, side, price, mk, raw, ps, d, score: ps * price, rawScore: raw == null ? 0 : raw * price, win: side === 'over' ? val > L : val < L });
  }
}
// καλύτερη τιμή ανά γραμμή (όπως θα έπαιζε κάποιος): ένα στοίχημα ανά παίκτη×stat×γραμμή×πλευρά
if (process.argv[4] === 'best') { const B = new Map(); for (const x of rows) { const k = [x.r, x.pk, x.side].join('|'); const o = B.get(k); if (!o || x.price > o.price) B.set(k, x); } rows.length = 0; rows.push(...B.values()); }
const roi = L => L.length ? L.reduce((a, x) => a + (x.win ? x.price - 1 : -1), 0) / L.length : null;
const boot = (L, B = 2000) => { if (L.length < 20) return null; const rs = []; for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < L.length; i++) { const x = L[(Math.random() * L.length) | 0]; t += x.win ? x.price - 1 : -1; } rs.push(t / L.length); } rs.sort((a, b) => a - b); return [rs[(B * 0.025) | 0], rs[(B * 0.975) | 0]]; };
const rounds = [...new Set(rows.map(x => x.r))].sort((a, b) => a - b);
console.log('γραμμές (πλευρές):', rows.length, 'αγωνιστικές:', rounds.join(','), 'K=', K);
console.log('όλα τα under:', roi(rows.filter(x => x.side === 'under')).toFixed(3), ' όλα τα over:', roi(rows.filter(x => x.side === 'over')).toFixed(3));
for (const [lab, f] of [['Σκορ (συρρικνωμένο)', x => x.score], ['ωμό L10 × απόδοση', x => x.rawScore]])
  for (const th of [1.0, 1.05, 1.10, 1.15, 1.20, 1.30]) {
    const L = rows.filter(x => f(x) >= th), byR = rounds.map(r => { const q = L.filter(x => x.r === r); return q.length ? `${r}:${(roi(q) * 100).toFixed(0)}%(${q.length})` : ''; }).filter(Boolean).join(' ');
    const ci = boot(L);
    console.log(`${lab} ≥ ${th.toFixed(2)}: n=${L.length} ROI=${L.length ? (roi(L) * 100).toFixed(1) + '%' : '-'} CI95=${ci ? ci.map(v => (v * 100).toFixed(1) + '%').join('..') : '-'} hit=${L.length ? (L.filter(x => x.win).length / L.length * 100).toFixed(0) + '%' : '-'} | ${byR}`);
  }
