// Ημερολόγιο των picks του μοντέλου (ιδιωτικά, για τον Νίκο) και Closing Line Value τους (23/12/2026).
// Ο πιο αξιόπιστος δείκτης για το αν το μοντέλο έχει πλεονέκτημα: πήραμε καλύτερη απόδοση από αυτή λίγο πριν το τζάμπολ;
//   node scripts/model-picks.mjs log /tmp/report.json   → προσθέτει τα picks του props-report στο data/picks/model-picks.jsonl
//                                                        και τυπώνει (JSON) όσα είναι ΝΕΑ ή με ΚΑΛΥΤΕΡΗ απόδοση από πριν
//   node scripts/model-picks.mjs clv                    → data/picks/model-clv.json: CLV απέναντι στο κλείσιμο της Superbet
//                                                        (λήψη κάθε 30′ / 10′ τις μέρες αγώνων) και αποτέλεσμα κάθε pick
// CLV = απόδοση pick × πιθανότητα κλεισίματος χωρίς περιθώριο − 1 (θετικό = πήραμε καλύτερη τιμή από το κλείσιμο).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeOf } from './odds.mjs';
import { clvOne } from './hf-clv.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'picks'), LOG = path.join(DIR, 'model-picks.jsonl');
const SB = path.join(ROOT, 'data', 'superbet-odds');
const SBSTAT = { pts: 'pts', reb: 'reb', ast: 'ast', fg3: '3pm' };
const readLines = async f => (await fs.readFile(f, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);

export const keyOf = p => [p.gid, p.kind, p.who || '', p.stat || '', p.line ?? '', p.side].join('|');

/** Καθαρή συνάρτηση: report (props-report.mjs) → γραμμές ημερολογίου */
export function fromReport(rep, t = new Date().toISOString()) {
  const out = [];
  for (const p of rep.picks || []) {
    const [, r, h, a] = String(p.game).split('-');
    out.push({ t, gid: p.game, round: +r, game: `${h}-${a}`, tip: p.start, kind: 'prop', who: p.player, team: p.team, stat: SBSTAT[p.stat] || p.stat,
      side: p.side, line: p.line, odds: p.price, book: p.book, ev: p.ev, p_model: p.p_model, p_blend: p.p_blend, proj: p.projection });
  }
  for (const p of rep.wide || []) {
    const [, r, h, a] = String(p.game).split('-');
    out.push({ t, gid: p.game, round: +r, game: `${h}-${a}`, tip: p.start, kind: 'prop', tier: 'wide', who: p.player, team: p.team, stat: SBSTAT[p.stat] || p.stat,
      side: p.side, line: p.line, odds: p.price, book: p.book, ev: p.ev, p_model: p.p_model, proj: p.projection });
  }
  for (const g of rep.games || []) {
    const [, r, h, a] = String(g.game).split('-');
    out.push({ t, gid: g.game, round: +r, game: `${h}-${a}`, tip: g.start, kind: g.market === 'ml' ? 'ml' : 'hc', team: g.side, side: g.side === h ? 1 : 2,
      line: g.market === 'spread' ? g.line : null, odds: g.price, book: g.book, ev: g.ev, p_model: g.p_model, p_blend: g.p_blend });
  }
  return out;
}

/** Καθαρή συνάρτηση: ποια από τα νέα picks μπαίνουν στο ημερολόγιο (νέο κλειδί ή καλύτερη απόδοση) */
export function newOnes(prev, cand) {
  const best = new Map(); for (const p of prev) { const k = keyOf(p); if (!(best.get(k) >= p.odds)) best.set(k, p.odds); }
  return cand.filter(p => !(best.get(keyOf(p)) >= p.odds));
}

async function log(file) {
  const rep = JSON.parse(await fs.readFile(file, 'utf8'));
  const prev = await readLines(LOG), add = newOnes(prev, fromReport(rep, process.env.PICK_T || undefined));
  if (add.length) { await fs.mkdir(DIR, { recursive: true }); await fs.appendFile(LOG, add.map(x => JSON.stringify(x)).join('\n') + '\n'); }
  console.log(JSON.stringify({ new: add.map(x => ({ ...x, improved: prev.some(p => keyOf(p) === keyOf(x)) })) }, null, 1));
}

const STATV = { pts: r => r[8], '3pm': r => r[11], reb: r => r[15] + r[16], ast: r => r[17] };

async function clv() {
  const picks = await readLines(LOG);
  const C = JSON.parse(await fs.readFile(path.join(ROOT, 'data', 'cache.json'), 'utf8'));
  const files = (await fs.readdir(SB)).filter(f => /^\d{4}-\d{2}\.jsonl$/.test(f));
  const mlRows = (await Promise.all(files.map(f => readLines(path.join(SB, f))))).flat().filter(r => r.comp === 'E');
  const mkFiles = (await fs.readdir(SB)).filter(f => /^mk-\d{4}-\d{2}\.jsonl$/.test(f));
  const mkBy = new Map(); for (const r of (await Promise.all(mkFiles.map(f => readLines(path.join(SB, f))))).flat()) (mkBy.get(r.id) || mkBy.set(r.id, []).get(r.id)).push(r);
  for (const v of mkBy.values()) v.sort((x, y) => x.t.localeCompare(y.t));
  // κρατάμε για κάθε κλειδί την ΠΡΩΤΗ φορά που προτάθηκε (η τιμή που θα έπαιρνε όποιος το έπαιζε τότε)
  const first = new Map(); for (const p of picks) if (!first.has(keyOf(p))) first.set(keyOf(p), p);
  const out = [];
  for (const p of first.values()) {
    const tip = Date.parse(p.tip), [h, a] = p.game.split('-');
    if (tip > Date.now()) { out.push({ ...p, s: 'open' }); continue; }
    const ml = mlRows.filter(r => codeOf(r.home) === h && codeOf(r.away) === a && Math.abs(Date.parse(r.tip) - tip) < 3 * 864e5).sort((x, y) => x.t.localeCompare(y.t));
    const id = ml[ml.length - 1]?.id;
    const q = p.kind === 'prop' ? { kind: 'prop', who: p.who, stat: p.stat, over: p.side === 'over', line: p.line } : p.kind === 'ml' ? { kind: 'ml', side: p.side } : { kind: 'hc', side: p.side, line: p.line };
    const c = clvOne(q, p.odds, tip, ml, id ? mkBy.get(id) || [] : []);
    // αποτέλεσμα
    let res = null;
    const g = C.league.games.find(x => x[0] === p.round && x[2] === h && x[3] === a && x[6]);
    if (g && p.kind === 'prop') {
      const pl = (C.players || []).find(x => x.n === p.who && (!p.team || String(x.t).split(';').includes(p.team)));
      const row = pl?.g?.find(r => r[0] === p.round && r[7] > 0);
      if (row) { const v = STATV[p.stat](row); res = v === p.line ? 'push' : (v > p.line) === (p.side === 'over') ? 'win' : 'loss'; }
      else if (pl) res = 'void';     // δεν έπαιξε: το στοίχημα επιστρέφεται
    } else if (g) {
      const d = (g[4] - g[5]) * (p.side === 1 ? 1 : -1);
      res = p.kind === 'ml' ? (d > 0 ? 'win' : 'loss') : (d + p.line === 0 ? 'push' : d + p.line > 0 ? 'win' : 'loss');
    }
    out.push({ ...p, ...c, res, pnl: res === 'win' ? +(p.odds - 1).toFixed(2) : res === 'loss' ? -1 : res ? 0 : null });
  }
  const sum = xs => {
    const pr = xs.filter(x => x.clv != null), st = xs.filter(x => x.pnl != null && x.res !== 'void' && x.res !== 'push');
    return { n: xs.length, withClose: pr.length, avgClv: pr.length ? +(pr.reduce((s, x) => s + x.clv, 0) / pr.length).toFixed(4) : null,
      beatClose: pr.length ? +(pr.filter(x => x.clv > 0).length / pr.length).toFixed(3) : null,
      lineBetter: xs.filter(x => x.s === 'better').length, lineWorse: xs.filter(x => x.s === 'worse').length,
      settled: st.length, wins: st.filter(x => x.res === 'win').length, units: +st.reduce((s, x) => s + x.pnl, 0).toFixed(2),
      roi: st.length ? +(st.reduce((s, x) => s + x.pnl, 0) / st.length).toFixed(3) : null };
  };
  const done = out.filter(x => x.s !== 'open');
  const res = { updated: new Date().toISOString(), note: 'Κλείσιμο = τελευταία τιμή της Superbet.gr πριν από το τζάμπολ. Κάθε pick μετράει μία φορά, με την απόδοση της πρώτης φοράς που προτάθηκε.',
    all: sum(done), byKind: Object.fromEntries(['prop', 'ml', 'hc'].map(k => [k, sum(done.filter(x => x.kind === k))])),
    byStat: Object.fromEntries(['pts', 'reb', 'ast', '3pm'].map(k => [k, sum(done.filter(x => x.kind === 'prop' && x.stat === k))])),
    byBook: Object.fromEntries([...new Set(done.map(x => x.book))].map(b => [b, sum(done.filter(x => x.book === b))])), picks: out };
  const OUT = path.join(DIR, 'model-clv.json'), body = o => JSON.stringify({ ...o, updated: null });
  const prev = await fs.readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
  if (picks.length && (!prev || body(prev) !== body(res))) { await fs.mkdir(DIR, { recursive: true }); await fs.writeFile(OUT, JSON.stringify(res, null, 1) + '\n'); }
  const A = res.all;
  console.log(`Picks μοντέλου: ${A.n} κλειστά · με κλείσιμο ${A.withClose} · μέσο CLV ${A.avgClv == null ? '–' : (A.avgClv * 100).toFixed(1) + '%'} · κέρδισαν το κλείσιμο ${A.beatClose == null ? '–' : Math.round(A.beatClose * 100) + '%'} · ${A.wins}/${A.settled} νίκες, ${A.units} μονάδες`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'log' && arg) await log(arg); else if (cmd === 'clv') await clv(); else console.log('χρήση: log <report.json> | clv');
}
