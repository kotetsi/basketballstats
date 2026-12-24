// Αποδόσεις νικητή αγώνα (Συμπ. παράταση) της Superbet.gr για EuroLeague, EuroCup, GBL και NBA, πριν από τους αγώνες.
// Χρησιμεύει για τον έλεγχο του μοντέλου: «τι έδινε η Superbet λίγο πριν το τζάμπολ».
//   node scripts/superbet-odds.mjs          λήψη + προσθήκη στο data/superbet-odds/YYYY-MM.jsonl
// Γράφει γραμμή μόνο όταν αλλάζει η απόδοση ενός αγώνα (ή εμφανίζεται πρώτη φορά), ώστε το αρχείο να μένει μικρό.
// Μόνο αγώνες που δεν έχουν αρχίσει (index=active-prematch): ποτέ live αποδόσεις.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractMarkets, diffRows } from '../src/odds/superbet-markets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'superbet-odds');
const API = 'https://production-superbet-offer-gr.freetls.fastly.net/v3/el-GR/events';
// Superbet tournament ids: EuroLeague, Basket League (A1), NBA, EuroCup (4 όμιλοι κανονικής περιόδου· 22/12/2026), Liga Endesa ACB, Lega Basket Serie A, BBL, Betclic Elite (24/12/2026)
const COMPS = { E: 19114, G: 319, N: 164, U: '2388,2389,2390,2391', A: 183, I: 10, D: 350, F: 217 };
const ML = 759;                                // «Νικητής Αγώνα (Συμπ. Παράταση)»
const EVENT = 'https://production-superbet-offer-gr.freetls.fastly.net/v2/el-GR/events';
const FULL = new Set(['E', 'G', 'U', 'A', 'I', 'D', 'F']), FULL_H = Number(process.env.SB_FULL_H) || 36;   // όλες οι αγορές (χάντικαπ, σύνολα, props) για EuroLeague/GBL/EuroCup, μόνο για αγώνες των επόμενων 36 ωρών
const HDR = { 'user-agent': 'Mozilla/5.0 (basketballstats.eu odds check)', accept: 'application/json' };

const now = new Date();
const iso = d => d.toISOString().slice(0, 13) + ':00:00.000Z';   // το API δέχεται μόνο ακέραιες ώρες
const start = iso(new Date(now.getTime() - 3600e3)), end = iso(new Date(now.getTime() + 10 * 86400e3));

await fs.mkdir(DIR, { recursive: true });
// τελευταία γνωστή τιμή ανά αγώνα (από τον τρέχοντα και τον προηγούμενο μήνα)
const month = d => d.toISOString().slice(0, 7);
const prevMonth = month(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)));
const last = new Map();
for (const m of [prevMonth, month(now)]) {
  const txt = await fs.readFile(path.join(DIR, `${m}.jsonl`), 'utf8').catch(() => '');
  for (const l of txt.split('\n')) { if (!l) continue; const x = JSON.parse(l); last.set(x.id, `${x.p1}|${x.p2}`); }
}

// τελευταία γνωστή τιμή ανά αγώνα και αγορά (αρχεία mk-YYYY-MM.jsonl)
const lastMk = new Map();
for (const m of [prevMonth, month(now)]) {
  const txt = await fs.readFile(path.join(DIR, `mk-${m}.jsonl`), 'utf8').catch(() => '');
  for (const l of txt.split('\n')) { if (!l) continue; const x = JSON.parse(l); lastMk.set(`${x.id}|${x.k}`, `${x.a}|${x.b}`); }
}
const full = [];   // [comp, event_id, tip]

const rows = [];
const activeE = [];   // αγώνες EuroLeague που η Superbet προσφέρει τώρα (για το «τελευταίος έλεγχος» στη σελίδα value)
let fail = 0;
for (const [comp, t] of Object.entries(COMPS)) {
  const url = `${API}?startDate=${start}&endDate=${end}&index=active-prematch&tournaments=${t}`;
  let j;
  try {
    const r = await fetch(url, { headers: HDR, signal: AbortSignal.timeout(30000) });
    if (!r.ok) { console.log(`Superbet ${comp}: HTTP ${r.status}`); fail++; continue; }
    j = await r.json();
  } catch (e) { console.log(`Superbet ${comp}: ${e.message}`); fail++; continue; }
  const evs = Array.isArray(j.events) ? j.events : [];
  let n = 0, changed = 0;
  for (const ev of evs) {
    const fx = ev.fixture ?? {};
    const utc = fx.utc_date ? new Date(fx.utc_date) : null;
    if (!utc || utc <= now) continue;                               // ποτέ αγώνας που άρχισε
    const m = (ev.markets ?? []).find(x => x.id === ML);
    const o1 = m?.odds?.find(o => o.metadata?.code === '1'), o2 = m?.odds?.find(o => o.metadata?.code === '2');
    if (!o1?.price || !o2?.price || o1.status !== 1 || o2.status !== 1) continue;
    n++;
    if (FULL.has(comp) && utc - now < FULL_H * 3600e3) full.push([comp, ev.event_id, utc.toISOString()]);
    if (comp === 'E') activeE.push(ev.event_id);
    const [home, away] = String(fx.event_name || '').split('·');
    const key = `${o1.price}|${o2.price}`;
    if (last.get(ev.event_id) === key) continue;
    last.set(ev.event_id, key); changed++;
    rows.push({ t: now.toISOString(), comp, id: ev.event_id, br: fx.betradar_id ?? null, tip: utc.toISOString(), home: home?.trim() ?? null, away: away?.trim() ?? null, p1: o1.price, p2: o2.price });
  }
  console.log(`Superbet ${comp}: ${evs.length} αγώνες, ${n} με αποδόσεις, ${changed} αλλαγές`);
}
if (rows.length) await fs.appendFile(path.join(DIR, `${month(now)}.jsonl`), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(`Superbet: γράφτηκαν ${rows.length} γραμμές`);

// όλες οι αγορές των αγώνων που πλησιάζουν: χρειάζονται για το Closing Line Value των tips (scripts/hf-clv.mjs)
const mkRows = [];
for (const [comp, id, tip] of full) {
  try {
    const r = await fetch(`${EVENT}/${id}`, { headers: HDR, signal: AbortSignal.timeout(30000) });
    if (!r.ok) { console.log(`Superbet αγορές ${comp} ${id}: HTTP ${r.status}`); continue; }
    const ev = (await r.json())?.data?.[0];
    if (!ev || !Array.isArray(ev.odds)) { console.log(`Superbet αγορές ${comp} ${id}: χωρίς αγορές`); continue; }
    const mk = extractMarkets(ev.odds);
    const d = diffRows({ id, tip, t: now.toISOString(), markets: mk, last: lastMk });
    mkRows.push(...d);
    console.log(`Superbet αγορές ${comp} ${id}: ${mk.size} γραμμές, ${d.length} αλλαγές`);
  } catch (e) { console.log(`Superbet αγορές ${comp} ${id}: ${e.message}`); }
}
if (mkRows.length) await fs.appendFile(path.join(DIR, `mk-${month(now)}.jsonl`), mkRows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(`Superbet αγορές: ${full.length} αγώνες, γράφτηκαν ${mkRows.length} γραμμές`);
// Η γραμμή γράφεται μόνο όταν αλλάζει η τιμή, οπότε χωριστά κρατάμε πότε ελέγχθηκε τελευταία φορά ότι ισχύει.
// Στρογγυλεμένο στις 3 ώρες, για να μη γίνεται commit σε κάθε εκτέλεση.
if (fail < Object.keys(COMPS).length) {
  const checked = new Date(Math.floor(now.getTime() / (3 * 3600e3)) * 3 * 3600e3).toISOString();
  const af = path.join(DIR, 'active.json'), next = JSON.stringify({ checked, E: [...new Set(activeE)].sort((a, b) => a - b) });
  if ((await fs.readFile(af, 'utf8').catch(() => '')).trim() !== next) await fs.writeFile(af, next + '\n');
}
if (fail === Object.keys(COMPS).length) process.exit(1);   // καμία απάντηση: να φανεί στο Actions
