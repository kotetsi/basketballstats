// Player props της Stoiximan.gr για τους αγώνες EuroLeague των επόμενων ωρών, απευθείας από το site (όπως η Superbet).
// Λόγος (22/12/2026): ο OddsPapi (δωρεάν, 250 κλήσεις/μήνα) δίνει μόνο 2 φωτογραφίες ανά αγώνα, οπότε τα props
// της Stoiximan ήταν συχνά παλιά και η σύγκριση μοντέλου/αγοράς γινόταν με μία μόνο στοιχηματική.
//   node scripts/stoiximan-odds.mjs        → data/stoiximan-odds/latest.json (τρέχουσα εικόνα ανά αγώνα)
//                                            και data/stoiximan-odds/props-YYYY-MM.jsonl (μόνο αλλαγές τιμών)
// Μόνο αγώνες που δεν έχουν αρχίσει. Καμία σύνδεση λογαριασμού, μόνο οι δημόσιες σελίδες αποδόσεων.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'stoiximan-odds');
const BASE = 'https://www.stoiximan.gr';
const LEAGUE = '/api/sport/basket/euroleague/euroleague/439g/';
const HOURS = Number(process.env.STX_HOURS) || 36;
const HDR = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  accept: 'application/json, text/plain, */*', 'accept-language': 'el-GR,el;q=0.9',
};

// αγορές της καρτέλας «Παίκτες» (?bt=1) → τα στατιστικά του μοντέλου
export const STAT = {
  'Πόντοι': 'pts', 'Ασίστ': 'ast', 'Ριμπάουντ': 'reb', 'Εύστοχα Τρίποντα': 'fg3',
  'Άθροισμα Πόντων, Ριμπάουντ και Ασίστ': 'pra', 'Άθροισμα Ριμπάουντ και Ασίστ': 'ar',
  'Άθροισμα Πόντων και Ριμπάουντ': 'pr', 'Άθροισμα Πόντων & Ασίστ': 'pa',
};
/** «Shavon Shields» → «Shields, Shavon» · «Jimmy Clark III» → «Clark III, Jimmy» (όπως ο OddsPapi) */
export function toLastFirst(full) {
  const w = String(full || '').trim().split(/\s+/);
  if (w.length < 2) return full;
  let k = w.length - 1;
  if (/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w[k]) && k > 1) k--;
  return `${w.slice(k).join(' ')}, ${w.slice(0, k).join(' ')}`;
}

/** Καθαρή συνάρτηση (για τα tests): event JSON της καρτέλας «Παίκτες» → [{name, stat, line, over, under}] */
export function parseProps(ev) {
  const out = [];
  for (const m of ev?.markets || []) {
    const base = String(m.name || '').replace(/\s*\[.*\]\s*$/, '').trim();
    const stat = STAT[base];
    if (!stat || !m.tableLayout?.rows) continue;
    for (const row of m.tableLayout.rows) {
      for (const gs of row.groupSelections || []) {
        const ov = (gs.selections || []).find(s => /^Over/i.test(s.name)), un = (gs.selections || []).find(s => /^Under/i.test(s.name));
        const line = Number(gs.handicap ?? ov?.handicap);
        if (!(ov?.price > 1 && un?.price > 1) || !Number.isFinite(line)) continue;
        out.push({ name: toLastFirst(row.title), stat, line, over: ov.price, under: un.price });
      }
    }
  }
  // ίδιος παίκτης/στατιστικό/γραμμή μία φορά
  const seen = new Set();
  return out.filter(p => { const k = `${p.name}|${p.stat}|${p.line}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** λίστα αγώνων της λίγκας: [{id, name, start, url}] */
export function parseLeague(j) {
  const s = JSON.stringify(j), evs = [], re = /"id":"(\d+)","name":"([^"]+)","startTime":(\d+),"url":"(\/apodoseis\/[^"]+)"/g;
  let m; while ((m = re.exec(s))) evs.push({ id: m[1], name: m[2], start: new Date(+m[3]).toISOString(), url: m[4] });
  return [...new Map(evs.map(e => [e.id, e])).values()];
}

async function get(p) {
  const r = await fetch(BASE + p, { headers: HDR, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${p}`);
  return r.json();
}

async function main() {
  const now = new Date();
  await fs.mkdir(DIR, { recursive: true });
  let list;
  try { list = parseLeague(await get(LEAGUE)); }
  catch (e) { console.log(`Stoiximan: λίστα αγώνων: ${e.message}`); return 1; }
  const soon = list.filter(e => { const h = (new Date(e.start) - now) / 3600e3; return h > 0 && h <= HOURS; });
  console.log(`Stoiximan: ${list.length} αγώνες EuroLeague, ${soon.length} στις επόμενες ${HOURS} ώρες`);

  const lf = path.join(DIR, 'latest.json');
  const latest = JSON.parse(await fs.readFile(lf, 'utf8').catch(() => '{"events":{}}'));
  latest.events ||= {};
  // κρατάμε μόνο αγώνες που δεν έχουν τελειώσει (τζάμπολ έως 6 ώρες πριν)
  for (const [id, e] of Object.entries(latest.events)) if (new Date(e.start) < new Date(now - 6 * 3600e3)) delete latest.events[id];
  const month = now.toISOString().slice(0, 7), rows = [];
  let ok = 0;
  for (const e of soon) {
    try {
      const j = await get(`/api${e.url}?bt=1`);
      const props = parseProps(j?.data?.event);
      const prev = new Map((latest.events[e.id]?.props || []).map(p => [`${p.stat}|${p.name}|${p.line}`, `${p.over}|${p.under}`]));
      for (const p of props) { const k = `${p.stat}|${p.name}|${p.line}`; if (prev.get(k) !== `${p.over}|${p.under}`) rows.push({ t: now.toISOString(), id: e.id, tip: e.start, k, a: p.over, b: p.under }); }
      const [home, away] = e.name.split(' - ').map(s => s.trim());
      latest.events[e.id] = { id: e.id, name: e.name, home, away, start: e.start, seen: now.toISOString(), props };
      ok++;
      console.log(`Stoiximan ${e.name}: ${props.length} γραμμές props`);
      await new Promise(r => setTimeout(r, 800));
    } catch (err) { console.log(`Stoiximan ${e.name}: ${err.message}`); }
  }
  latest.checked = now.toISOString();
  await fs.writeFile(lf, JSON.stringify(latest));
  if (rows.length) await fs.appendFile(path.join(DIR, `props-${month}.jsonl`), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log(`Stoiximan: ${ok}/${soon.length} αγώνες, ${rows.length} αλλαγές τιμών`);
  return soon.length && !ok ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
