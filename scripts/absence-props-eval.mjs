// Μοίρασμα λεπτών απουσιών στις πραγματικές τιμές props όλης της σεζόν (3 ώρες πριν). 28/12/2026
//   node scripts/absence-props-eval.mjs none|cur|new   (χωρίς μοίρασμα | παλιό redistribute 45% | abs-min-1)
// 14η+: απουσίες όπως τις ήξερε το κλειδωμένο αρχείο εκείνη την ώρα. 2η–13η: απών = τακτικός που τελικά δεν έπαιξε (βλέπει λίγο το μέλλον).
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { STATS, pOver, matchPlayer, noVig } from '../src/odds/props.mjs';
import { absenceMinutes } from '../src/engine/absence.mjs';
import { redistribute } from '../src/odds/props.mjs';
import { projectPlayer, leagueRates, prevSeasonRates } from '../src/engine/projections.mjs';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), C = J('data/cache.json'), PREV = prevSeasonRates(J('data/fantasy/hist/E2025.json').players), PL = C.players;
const HZ = new Map(); { const L = gunzipSync(fs.readFileSync('data/fantasy/perf/minutes_hurdle.csv.gz')).toString().trim().split('\n'), H = L[0].split(','); for (const l of L.slice(1)) { const q = l.split(','), v = Object.fromEntries(H.map((h, i) => [h, q[i]])); if (v.season === 'E2026') HZ.set(`${v.round}|${v.c}`, v); } }
const ARCH = new Map(); for (const f of fs.readdirSync('data/predictions/E2026')) for (const l of fs.readFileSync(`data/predictions/E2026/${f}`, 'utf8').split('\n')) if (l) { const x = JSON.parse(l); if (!x.stats) { if (x.quality !== 'out' && x.quality !== 'insufficient') continue; } const k = `${x.legacy_gid}|${x.player_id}`; (ARCH.get(k) || ARCH.set(k, []).get(k)).push({ at: Date.parse(x.predicted_at), q: x.quality, mn: x.minutes, st: x.status, t: x.team_id, s: x.stats && Object.fromEntries(Object.entries(x.stats).map(([a, b]) => [a, [b.mean, b.sd]])) }); }
for (const v of ARCH.values()) v.sort((a, b) => a.at - b.at);
const lg = new Map(), pc = new Map(), roster = t => PL.filter(p => String(p.t).split(';').includes(t));
function wf(p, R) { const k = `${R}|${p.c}`; if (!pc.has(k)) { const h = HZ.get(k); if (!lg.has(R)) lg.set(R, leagueRates(PL, R)); const x = h ? projectPlayer(p, { round: R, minutes: { p_play: +h.hz_p, min_if_plays: +h.hz_cond, min_exp: +h.hz_exp }, league: lg.get(R), prev: PREV.get(p.c) || null }) : null; pc.set(k, x?.stats && x.quality !== 'insufficient' ? Object.fromEntries(Object.entries(x.stats).map(([a, b]) => [a, [b.mean, b.sd]])) : null); } return pc.get(k); }
const MODE = process.argv[2] || 'none', TG = new Map(); for (const g of C.league.games) if (g[6]) for (const t of [g[2], g[3]]) (TG.get(t) || TG.set(t, []).get(t)).push(g[0]);
const OPPT = new Map(); for (const g of C.league.games) { OPPT.set(g[0]+'|'+g[3], g[2]); OPPT.set(g[0]+'|'+g[2], g[3]); }
const PM = new Map(PL.map(p => [p.c, p])), kc = new Map();
function ratios(gid, R, t, at) { const k = gid+t+at; if (kc.has(k)) return kc.get(k); const last = Math.max(0, ...(TG.get(t) || []).filter(r => r < R)), L = [];
  for (const p of PL) { const h = p.g.filter(r => r[0] < R && r[7] > 0); if (!h.length) continue; const now = p.g.find(r => r[0] === R && r[7] > 0);
    let pp, cond, out, lt = OPPT.get(h.at(-1)[0]+'|'+h.at(-1)[2]);
    if (R >= 14) { const A = (ARCH.get(gid+'|'+p.c) || []).filter(x => x.at <= at).pop(); if (!A || A.t !== t || !A.mn) continue; pp = A.mn.p_play; cond = A.mn.if_plays; out = A.q === 'out'; }
    else { if ((now ? OPPT.get(R+'|'+now[2]) : lt) !== t) continue; const z = HZ.get(R+'|'+p.c); if (!z) continue; pp = +z.hz_p; cond = +z.hz_cond; out = !now && h.reduce((s, r) => s + r[7], 0) / h.length >= 600 && h.some(r => r[0] >= last - 4); }
    let w = 0, s = 0; h.slice().reverse().forEach((r, i) => { const q = .5 ** (i / 3); w += q; s += q * r[7] / 60; });
    L.push({ c: p.c, pos: p.pos, p: pp, cond, avg: h.reduce((s, r) => s + r[7], 0) / h.length / 60, out, fresh: h.at(-1)[0] === last, min: s / w }); }
  let m = new Map(); if (MODE === 'new') { const a = absenceMinutes(L); for (const x of L) m.set(x.c, x.cond >= 5 ? a.get(x.c) / x.cond : 1); }
  if (MODE === 'cur') { const F = L.filter(x => x.out && x.fresh).map(x => x.c), M = redistribute(L.map(x => ({ ...x, min: F.includes(x.c) ? x.min * .45 : x.min })), L.filter(x => x.out).map(x => x.c), 36, F); for (const x of L) m.set(x.c, Math.abs(M[x.c] - x.min) >= .5 ? M[x.c] / x.min : 1); }
  const vf = L.filter(x => x.out && x.fresh && x.avg >= 15).length; m.vf = vf; m.L = L; kc.set(k, m); return m; }
const rows = [], miss = new Set(), HRS = [24, 12, 6, 3, 1, 0]; let voids = 0, nopred = 0;
for (const f of fs.readdirSync('data/odds/hist-props').filter(f => /^r\d+\.json$/.test(f))) for (const [gid, G] of Object.entries(J(`data/odds/hist-props/${f}`).games)) {
  const [, r, h, a] = gid.split('-'), R = +r, T = Date.parse(G.start), by = new Map();
  for (const [b, name, st, line, o, u] of G.lines) { const k = `${name}|${st}|${line}`; (by.get(k) || by.set(k, []).get(k)).push([o, u, b]); }
  const pm = new Map();
  for (const [k, bk] of by) {
    const [name, st, line] = k.split('|');
    if (!pm.has(name)) { let p = null; for (const t of [h, a]) if ((p = matchPlayer(name, roster(t)))) break; pm.set(name, p); if (!p) miss.add(name); }
    const p = pm.get(name); if (!p) continue;
    const g = p.g.find(x => x[0] === R && x[7] > 0); if (!g) { voids++; continue; }
    HRS.forEach((hr, i) => {
      let s; if (R >= 14) { const A = (ARCH.get(`${gid}|${p.c}`) || []).filter(x => x.at <= T - hr * 36e5).pop(); s = A && A.q !== 'out' && A.q !== 'insufficient' ? A.s?.[st] : null; } else s = wf(p, R)?.[st];
      if (!s) { nopred++; return; }
      let vf = 0, k2 = 1; { const now = OPPT.get(R+'|'+g[2]), z = ratios(gid, R, now, T - hr * 36e5); vf = z.vf; k2 = z.get(p.c) ?? 1; if (k2 !== 1) s = [Math.max(.05, s[0] * k2), s[1] * Math.sqrt(k2)]; }
      const O = Math.max(0, ...bk.map(x => x[0]?.[i] || 0)), U = Math.max(0, ...bk.map(x => x[1]?.[i] || 0)); if (!O && !U) return;
      const nv = bk.map(x => x[0]?.[i] && x[1]?.[i] ? noVig(x[0][i], x[1][i])?.over : null).filter(Boolean).sort((x, y) => x - y);
      rows.push({ vf, k2, gid, R, hr, c: p.c, st, line: +line, O, U, p: pOver(s[0], s[1] ** 2, +line), m: nv.length ? nv[nv.length >> 1] : null, y: STATS[st](g) });
    });
  }
}
let seed = 9; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 2147483648);
function boot(P) { const by = new Map(); for (const x of P) { const z = by.get(x.gid) || by.set(x.gid, [0, 0]).get(x.gid); z[0] += x.v; z[1]++; } const A = [...by.values()], o = []; if (A.length < 8) return null; for (let k = 0; k < 2000; k++) { let s = 0, n = 0; for (let i = 0; i < A.length; i++) { const z = A[Math.floor(rnd() * A.length)]; s += z[0]; n += z[1]; } o.push(s / n); } o.sort((x, y) => x - y); return [+o[50].toFixed(3), +o[1949].toFixed(3)]; }
const PRC = { model: x => x.p, blend: x => (x.m == null ? null : 0.5 * x.p + 0.5 * x.m), all: () => null };
const NOU = process.argv.includes('--no-absence-under');
function pick(X, mode, th, max = 3) { const B = new Map(); for (const x of X) for (const [sd, o] of [['over', x.O], ['under', x.U]]) { if (!o || o >= max || x.y === x.line || (NOU && mode !== 'all' && sd === 'under' && x.vf && x.k2 >= 1.12)) continue; const q = PRC[mode](x); if (mode !== 'all') { if (q == null || (sd === 'over' ? q : 1 - q) * o - 1 < th) continue; } const k = `${x.gid}|${x.c}|${x.st}${mode === 'all' ? sd : ''}`, d = Math.abs(o - 1.9); if (!(B.get(k)?.d <= d)) B.set(k, { d, gid: x.gid, R: x.R, c: x.c, line: x.line, st: x.st, sd, o, v: (x.y > x.line) === (sd === 'over') ? o - 1 : -1 }); } return [...B.values()]; }
const sum = P => ({ n: P.length, games: new Set(P.map(x => x.gid)).size, hit: +(P.filter(x => x.v > 0).length / P.length).toFixed(3), odds: +(P.reduce((s, x) => s + x.o, 0) / P.length).toFixed(2), units: +P.reduce((s, x) => s + x.v, 0).toFixed(1), roi: +(P.reduce((s, x) => s + x.v, 0) / P.length).toFixed(3), ci95: boot(P) });
const out = { generated: new Date().toISOString(), rows: rows.length, voids, nopred, unmatched: [...miss] }, show = (k, P) => { if (P.length) { out[k] = sum(P); console.log(k.padEnd(40), JSON.stringify(out[k])); } };
console.log('γραμμές×ώρες', rows.length, 'δεν έπαιξαν', voids, 'χωρίς πρόβλεψη', nopred, 'άγνωστοι', miss.size, [...miss].slice(0, 15).join(' / '));
const at = h => rows.filter(x => x.hr === h), PER = { '2–13 ανακατασκευή': x => x.R < 14, '14–19 κλειδωμένες': x => x.R >= 14, 'όλες': () => true };
for (const [pn, pf] of Object.entries(PER)) {
  const X = at(3).filter(pf); show(`${pn} | ΚΥΡΙΟΣ 3ω ≥8%`, pick(X, 'model', 0.08)); show(`${pn} | μείξη 3ω ≥8%`, pick(X, 'blend', 0.08)); show(`${pn} | όλα τα props 3ω`, pick(X, 'all', 0));
  for (const h of HRS) show(`${pn} | ${h || 'κλείσ.'}ω ≥8%`, pick(at(h).filter(pf), 'model', 0.08));
  for (const th of [0.05, 0.12]) show(`${pn} | 3ω ≥${th * 100}%`, pick(X, 'model', th));
  const M = pick(X, 'model', 0.08); for (const s of ['pts', 'reb', 'ast', 'fg3']) for (const d of ['over', 'under']) show(`${pn} |   ${s} ${d}`, M.filter(x => x.st === s && x.sd === d));
  { const A = pick(X, 'all', 0); for (const d of ['over', 'under']) show(`${pn} | όλα τα ${d} 3ω`, A.filter(x => x.sd === d)); }   // βάση: κερδίζει απλώς το «όλα under»;
  { const W = x => x.st === 'reb' || (x.st === 'fg3' && x.sd === 'under') || (x.st === 'pts' && x.sd === 'over'); show(`${pn} | κατηγορίες 24/12`, M.filter(W)); show(`${pn} | οι υπόλοιπες`, M.filter(x => !W(x))); }
  for (const md of ['model', 'blend']) { const cl = new Map(at(0).filter(x => x.m != null).map(x => [`${x.gid}|${x.c}|${x.st}|${x.line}`, x.m])), c = pick(X, md, 0.08).map(x => { const m = cl.get(`${x.gid}|${x.c}|${x.st}|${x.line}`); return m == null ? null : x.o * (x.sd === 'over' ? m : 1 - m) - 1; }).filter(x => x != null); out[`${pn} | CLV ${md}`] = { n: c.length, clv: +(c.reduce((q, x) => q + x, 0) / c.length).toFixed(4) }; console.log(`${pn} | CLV ${md}`, JSON.stringify(out[`${pn} | CLV ${md}`])); }
  const Z = X.filter(x => x.m != null), br = f => +(Z.reduce((s, x) => s + (f(x) - (x.y > x.line ? 1 : 0)) ** 2, 0) / Z.length).toFixed(4); out[`${pn} | brier`] = { n: Z.length, model: br(x => x.p), market: br(x => x.m), blend: br(x => (x.p + x.m) / 2) }; console.log(`${pn} | brier`, JSON.stringify(out[`${pn} | brier`]));
}
fs.writeFileSync('/tmp/rows-'+MODE+'.json', JSON.stringify(at(3)));
for (const md of ['model','blend']) for (const [pn, pf] of Object.entries(PER)) for (const [n, f] of [['με νέα απουσία', x => x.vf > 0], ['χωρίς', x => !x.vf]]) { show(`Ζ ${pn} ${n} ${md}`, pick(at(3).filter(pf).filter(f), md, .08)); const Z = at(3).filter(pf).filter(f).filter(x => x.m != null), b = g => +(Z.reduce((s, x) => s + (g(x) - (x.y > x.line)) ** 2, 0) / Z.length).toFixed(4); console.log('Ζ brier', pn, n, Z.length, b(x => x.p), b(x => x.m), b(x => (x.p + x.m) / 2)); }
