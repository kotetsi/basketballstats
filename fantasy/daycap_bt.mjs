// Backtest: αξίζει όριο παικτών ανά αγωνιστική μέρα στον optimizer;
// Για κάθε ιστορική αγωνιστική: ίδιος solver και ίδιος planTurns με το site, με τις προβλέψεις που υπήρχαν πριν από τον
// γύρο. Μετά εφαρμόζεται η ίδια πολιτική αλλαγών πάνω στα ΠΡΑΓΜΑΤΙΚΑ PIR και μετριούνται οι πραγματικοί πόντοι.
//   node fantasy/daycap_bt.mjs [E2023,E2024,…]   → data/fantasy/perf/daycap.json
// Απλοποιήσεις: χωρίς προπονητή, εκτιμώμενες τιμές, budget 100 (όπως στο optbt.mjs), όχι διπλές αγωνιστικές ανά ομάδα.
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { solve } from '../src/fantasy/solver.mjs';
import { planTurns, runPolicy } from '../src/fantasy/turns.mjs';
import { parseCSV, rng } from './optbt.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PERF = path.join(ROOT, 'data', 'fantasy', 'perf'), M = 'pir-2stage-v2', CAPS = [null, 7, 6, 5];
const J = async f => JSON.parse(await fs.readFile(path.join(ROOT, f), 'utf8'));
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
/** 95% διάστημα του μέσου με bootstrap ανά αγωνιστική */
export function bootCI(xs, n = 4000, seed = 11) { const R = rng(seed), m = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < xs.length; j++) s += xs[Math.floor(R() * xs.length)]; m.push(s / xs.length); } m.sort((a, b) => a - b); return [m[Math.floor(0.025 * n)], m[Math.floor(0.975 * n)]].map(x => +x.toFixed(2)); }

async function main() {
  const seasons = (process.argv[2] || 'E2020,E2021,E2022,E2023,E2024,E2025').split(',');
  const rounds = [];
  for (const S of seasons) {
    const games = (await J(`data/fantasy/hist/${S}.json`)).league.games;
    const rows = parseCSV(zlib.gunzipSync(await fs.readFile(path.join(PERF, `pred_${S}.csv.gz`))).toString('utf8'));
    for (const rd of [...new Set(rows.map(r => r.round))].sort((a, b) => a - b)) {
      const gs = games.filter(g => g[0] === rd), dt = new Map();
      for (const g of gs) { dt.set(g[2], g[1].slice(0, 4)); dt.set(g[3], g[1].slice(0, 4)); }
      // χρονολογική σειρά μέσα στη σεζόν (Σεπ–Δεκ πριν από Ιαν–Ιουν)
      const ord = d => (+d.slice(0, 2) >= 8 ? 0 : 10000) + +d;
      const days = [...new Set(dt.values())].sort((a, b) => ord(a) - ord(b));
      if (days.length < 2) continue;   // μία μέρα: το όριο δεν έχει νόημα
      const rr = rows.filter(r => r.round === rd && r[`${M}|pir`] != null && dt.has(r.team));
      const pool = rr.map(r => ({ c: r.c, pos: r.pos, t: r.team, price: r.price, pp: r[`${M}|pir`], p10: r[`${M}|p10`], p50: r[`${M}|p50`], p90: r[`${M}|p90`], pwin: r.pwin, status: 'playing', gp: r.n_played, start: r.start_rate5, day: days.indexOf(dt.get(r.team)) }));
      const P = new Map(pool.map(p => [p.c, p])), co = [...new Set(pool.map(p => p.t))].map(t => ({ t, price: 0, exp: 0, p10: 0, p50: 0, p90: 0, pwin: 0.5 }));
      const real = { pir: Object.fromEntries(rr.map(r => [r.c, r.y_pir ?? 0])), margin: Object.fromEntries(rr.map(r => [r.team, r.won ? 1 : -1])) };
      const res = {};
      for (const cap of CAPS) {
        const s = solve(pool, co, { budget: 100, maxPerTeam: 6, maxPerDay: cap || undefined, mode: 'balanced', timeLimitMs: 5000 });
        if (!s.start || s.errors.length) continue;
        const pl = planTurns(s.roster, null, pool, [], days, { mode: 'balanced', nSim: 300, topK: 80 });
        const cnt = {}; for (const c of s.roster) cnt[P.get(c).day] = (cnt[P.get(c).day] || 0) + 1;
        res[cap || 'none'] = { exp: pl.expected, pts: +runPolicy(pl.lineup, P, days, real, 0, false).tot.toFixed(1), still: +runPolicy(pl.lineup, P, [0], real, 99, false).tot.toFixed(1), busiest: Math.max(...Object.values(cnt)), status: s.status };
      }
      if (Object.keys(res).length !== CAPS.length) { console.log(S, rd, 'παράλειψη', Object.keys(res).join()); continue; }
      // auto: από τις ίδιες λύσεις, εκείνη με τη μεγαλύτερη αναμενόμενη βαθμολογία ΜΑΖΙ με τις αλλαγές
      res.auto = Object.values(res).reduce((a, b) => (b.exp > a.exp ? b : a));
      rounds.push({ season: S, round: rd, days: days.length, res });
    }
    console.log(S, rounds.filter(r => r.season === S).length);
  }
  const out = { generated: new Date().toISOString(), model: M, n: rounds.length, seasons, summary: {} };
  for (const k of ['none', '7', '6', '5', 'auto']) {
    const d = rounds.map(r => r.res[k].pts - r.res.none.pts), ch = d.filter(x => x !== 0).length;
    out.summary[k] = { points: +mean(rounds.map(r => r.res[k].pts)).toFixed(2), vs_none: +mean(d).toFixed(2), ci95: bootCI(d), rounds_changed: ch, turns_gain: +mean(rounds.map(r => r.res[k].pts - r.res[k].still)).toFixed(2), busiest: +mean(rounds.map(r => r.res[k].busiest)).toFixed(1),
      by_season: Object.fromEntries(seasons.map(S => [S, +mean(rounds.filter(r => r.season === S).map(r => r.res[k].pts - r.res.none.pts)).toFixed(2)])) };
  }
  out.rounds = rounds.map(r => ({ season: r.season, round: r.round, days: r.days, pts: Object.fromEntries(Object.entries(r.res).map(([k, v]) => [k, v.pts])) }));
  await fs.writeFile(path.join(PERF, 'daycap.json'), JSON.stringify(out));
  console.log(JSON.stringify(out.summary, null, 1));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
