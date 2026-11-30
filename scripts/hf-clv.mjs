// Closing Line Value των tips του High Fidelity απέναντι στη Superbet.gr:
// η απόδοση του tip σε σύγκριση με την τελευταία απόδοση της Superbet πριν από το τζάμπολ.
//   node scripts/hf-clv.mjs        → data/superbet-odds/hf-clv.json + σύνοψη στην κονσόλα
// Δεν κάνει κλήσεις στο internet: διαβάζει ό,τι αποθηκεύει το superbet-odds.mjs (κάθε 30′).
// CLV = απόδοση tip × πιθανότητα κλεισίματος χωρίς περιθώριο − 1  (θετικό = πήραμε καλύτερη τιμή από το κλείσιμο).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeOf } from './odds.mjs';
import { closeOf, noVig, samePlayer } from '../src/odds/superbet-markets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SB = path.join(ROOT, 'data', 'superbet-odds');
const readLines = async f => (await fs.readFile(f, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);

const STAT = { 'πόντοι': 'pts', 'ποντοι': 'pts', 'ριμπάουντ': 'reb', 'ριμπαουντ': 'reb', 'ασίστ': 'ast', 'ασιστ': 'ast', 'τρίποντα': '3pm', 'τριποντα': '3pm',
  'πόντοι+ριμπάουντ': 'pr', 'ποντοι+ριμπαουντ': 'pr', 'πόντοι+ασίστ': 'pa', 'ποντοι+ασιστ': 'pa' };
export function parseSel(sel) {
  const s = sel.trim().toLowerCase().replace(',', '.');
  let m;
  if ((m = s.match(/^(.+?)\s+(\S+)\s+(over|under)\s*(\d+(?:\.\d+)?)$/)) && STAT[m[2]]) return { kind: 'prop', who: m[1], stat: STAT[m[2]], over: m[3] === 'over', line: +m[4] };
  if (/^[12]$/.test(s)) return { kind: 'ml', side: +s };
  if ((m = s.match(/^([12])\s*([+-]\s*\d+(?:\.\d+)?)$/))) return { kind: 'hc', side: +m[1], line: parseFloat(m[2].replace(/\s/g, '')) };
  if ((m = s.match(/^(over|under)\s*(\d+(?:\.\d+)?)$/))) return { kind: 'tot', over: m[1] === 'over', line: +m[2] };
  return null;   // π.χ. 2ο ημίχρονο: δεν αποθηκεύεται
}

/** Καθαρή συνάρτηση: CLV ενός tip. ml: γραμμές νικητή του αγώνα, mk: γραμμές αγορών του αγώνα (ταξινομημένες). */
export function clvOne(p, odds, tip, ml, mk) {
  let a, b, i, key, cl = null;
  if (p.kind === 'ml') {
    const r = ml.filter(x => Date.parse(x.t) <= tip).pop();
    if (!r) return { s: 'nodata' };
    a = r.p1; b = r.p2; i = p.side - 1; cl = { t: r.t };
  } else {
    if (p.kind === 'hc') key = `hc|${p.side === 1 ? p.line : -p.line}`, i = p.side - 1;
    else if (p.kind === 'tot') key = `tot|${p.line}`, i = p.over ? 0 : 1;
    else {
      const names = [...new Set(mk.filter(x => x.k.startsWith(p.stat + '|')).map(x => x.k.split('|')[1]))].filter(n => samePlayer(p.who, n));
      if (names.length !== 1) return { s: names.length ? 'ambiguous' : 'nodata' };
      key = `${p.stat}|${names[0]}|${p.line}`; i = p.over ? 0 : 1;
      const r = closeOf(mk, key, tip);
      if (!r) {
        // η γραμμή άλλαξε: ποια γραμμή του παίκτη ίσχυε στο κλείσιμο;
        const alive = new Map();
        for (const x of mk) { if (Date.parse(x.t) > tip || !x.k.startsWith(`${p.stat}|${names[0]}|`)) continue; alive.set(x.k, x); }
        const now = [...alive.values()].filter(x => x.a > 1 || x.b > 1);
        if (!now.length) return { s: 'nodata' };
        const L = +now[now.length - 1].k.split('|')[2];
        // under: καλύτερα για εμάς αν η γραμμή έπεσε κάτω από τη δική μας· over: αν ανέβηκε πάνω
        const better = p.over ? L > p.line : L < p.line;
        return { s: better ? 'better' : 'worse', moved: L, by: 'line' };
      }
      a = r.a; b = r.b; cl = { t: r.t };
    }
    if (!cl) { const r = closeOf(mk, key, tip); if (!r) return { s: 'nodata' }; a = r.a; b = r.b; cl = { t: r.t }; }
  }
  const c = i === 0 ? a : b, pc = noVig(a, b, i);
  if (!(c > 1)) return { s: 'nodata' };
  const clv = pc ? odds * pc - 1 : null, move = odds / c - 1;
  return { s: move > 0.005 ? 'better' : move < -0.005 ? 'worse' : 'same', close: c, pc: pc && +pc.toFixed(4), clv: clv == null ? null : +clv.toFixed(4), move: +move.toFixed(4), at: cl.t };
}

async function main() {
  const fixtures = JSON.parse(await fs.readFile(path.join(ROOT, 'data/matchups/fixtures.json'), 'utf8')).fixtures;
  // αγώνες που έχουν παιχτεί: από το data/cache.json (ώρα σε μορφή MMDDHHmmY, UTC)
  const games = JSON.parse(await fs.readFile(path.join(ROOT, 'data/cache.json'), 'utf8')).league.games;
  const encT = e => new Date(Date.UTC(2020 + +e[8], +e.slice(0, 2) - 1, +e.slice(2, 4), +e.slice(4, 6), +e.slice(6, 8))).toISOString();
  for (const g of games) if (g[1]?.length >= 9 && !fixtures.some(x => x.comp === 'E' && x.r === g[0] && x.h === g[2] && x.a === g[3])) fixtures.push({ comp: 'E', r: g[0], h: g[2], a: g[3], t: encT(g[1]) });
  const files = (await fs.readdir(SB)).filter(f => /^\d{4}-\d{2}\.jsonl$/.test(f));
  const mlRows = (await Promise.all(files.map(f => readLines(path.join(SB, f))))).flat().filter(r => r.comp === 'E');
  const mkFiles = (await fs.readdir(SB)).filter(f => /^mk-\d{4}-\d{2}\.jsonl$/.test(f));
  const mkRows = (await Promise.all(mkFiles.map(f => readLines(path.join(SB, f))))).flat();
  const mkBy = new Map(); for (const r of mkRows) (mkBy.get(r.id) || mkBy.set(r.id, []).get(r.id)).push(r);
  for (const v of mkBy.values()) v.sort((x, y) => x.t.localeCompare(y.t));

  const txt = await fs.readFile(path.join(ROOT, 'tipsters/high-fidelity.md'), 'utf8');
  const picks = [];
  for (const raw of txt.split(/\r?\n/)) {
    const parts = raw.split('|').map(x => x.trim());
    if (parts.length < 4) continue;
    const round = parseInt(parts[0], 10), gm = parts[1].toUpperCase().match(/^([A-Z]{3})-([A-Z]{3})$/), odds = parseFloat(parts[3].replace(',', '.'));
    if (!round || !gm || !(odds > 1)) continue;
    const [, h, a] = gm, sel = parts[2], p = parseSel(sel);
    const f = fixtures.find(x => x.comp === 'E' && x.r === round && x.h === h && x.a === a);
    const base = { round, game: `${h}-${a}`, sel, odds, kind: p?.kind || 'other' };
    if (!p || !f) { picks.push({ ...base, s: p ? 'nogame' : 'unsupported' }); continue; }
    const tip = Date.parse(f.t);
    if (tip > Date.now()) { picks.push({ ...base, s: 'open' }); continue; }
    const ml = mlRows.filter(r => codeOf(r.home) === h && codeOf(r.away) === a && Math.abs(Date.parse(r.tip) - tip) < 3 * 864e5).sort((x, y) => x.t.localeCompare(y.t));
    const id = ml[ml.length - 1]?.id;
    picks.push({ ...base, ...clvOne(p, odds, tip, ml, id ? mkBy.get(id) || [] : []) });
  }

  const priced = picks.filter(x => x.clv != null);
  const graded = picks.filter(x => ['better', 'worse', 'same'].includes(x.s));
  const sum = xs => ({ n: xs.length, better: xs.filter(x => x.s === 'better').length, worse: xs.filter(x => x.s === 'worse').length,
    avgClv: xs.filter(x => x.clv != null).length ? +(xs.filter(x => x.clv != null).reduce((s, x) => s + x.clv, 0) / xs.filter(x => x.clv != null).length).toFixed(4) : null });
  const byKind = {}; for (const k of ['ml', 'hc', 'tot', 'prop']) byKind[k] = sum(graded.filter(x => x.kind === k));
  const out = { updated: new Date().toISOString(), book: 'superbet.gr', note: 'Κλείσιμο = τελευταία τιμή της Superbet.gr πριν από το τζάμπολ (λήψη κάθε 30′).', all: sum(graded), byKind, picks };
  // γράφεται μόνο όταν αλλάζει κάτι πέρα από την ώρα, για να μη γίνεται commit σε κάθε εκτέλεση
  const OUT = path.join(SB, 'hf-clv.json'), body = o => JSON.stringify({ ...o, updated: null });
  const prev = await fs.readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
  if (!prev || body(prev) !== body(out)) await fs.writeFile(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`High Fidelity CLV (Superbet): ${graded.length} tips με κλείσιμο, ${priced.length} με τιμή· καλύτερα ${out.all.better}, χειρότερα ${out.all.worse}, μέσο CLV ${out.all.avgClv == null ? '–' : (out.all.avgClv * 100).toFixed(1) + '%'}`);
  for (const x of picks) console.log(`  ${x.round} ${x.game} ${x.sel} @${x.odds}: ${x.s}${x.close ? ` · κλείσιμο ${x.close}` : ''}${x.moved != null ? ` · γραμμή ${x.moved}` : ''}${x.clv != null ? ` · CLV ${(x.clv * 100).toFixed(1)}%` : ''}`);
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
