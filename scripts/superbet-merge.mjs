// Περνά τις αποδόσεις νικητή της Superbet.gr (data/superbet-odds/, λήψη κάθε 30′ από το superbet-odds.yml)
// στα κοινά δεδομένα αποδόσεων: data/odds/latest.json (bookmaker «superbet.gr») και data/odds/history.jsonl.
// Έτσι τις βλέπουν η σελίδα Odds & Value Bets, η μίξη μοντέλου/αγοράς, το ledger και το Closing Line Value.
//   node scripts/superbet-merge.mjs
// Μόνο EuroLeague, μόνο νικητής αγώνα (με παράταση). Δεν κάνει καμία κλήση στο internet.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeOf, jurisdictions, saneTwoWay } from './odds.mjs';
import { appendChanges } from '../src/odds/core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SB = path.join(ROOT, 'data', 'superbet-odds'), DIR = path.join(ROOT, 'data', 'odds');
export const BOOK = 'superbet.gr', TITLE = 'Superbet.gr', PROVIDER = 'superbetgr';

const readJSON = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
const readLines = async f => (await fs.readFile(f, 'utf8').catch(() => '')).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);

/**
 * Καθαρή συνάρτηση (για τα tests).
 * rows: γραμμές του data/superbet-odds (μόνο όταν αλλάζει τιμή), fixtures: data/matchups/fixtures.json,
 * hist: υπάρχον history.jsonl, active: { checked, E: [event ids που προσφέρονται τώρα] }
 */
export function mergeSuperbet({ rows, fixtures, latest, hist, active, lic, gr, now = Date.now() }) {
  latest.games ||= {};
  const byGid = new Map(); let unmatched = 0;
  for (const r of rows) {
    if (r.comp !== 'E' || !(r.p1 > 1 && r.p2 > 1)) continue;
    const h = codeOf(r.home), a = codeOf(r.away);
    const f = h && a && fixtures.find(x => x.comp === 'E' && x.h === h && x.a === a && Math.abs(new Date(x.t) - new Date(r.tip)) < 3 * 864e5);
    if (!f) { unmatched++; continue; }
    const gid = `E-${f.r}-${h}-${a}`;
    if (!byGid.has(gid)) byGid.set(gid, { f, rows: [] });
    byGid.get(gid).rows.push(r);
  }
  // ιστορικό: μόνο γραμμές νεότερες από ό,τι έχει ήδη γραφτεί (το appendChanges δεν αρκεί όταν η τιμή ξαναγυρίζει σε παλιά τιμή)
  const lastSeen = new Map();
  for (const x of hist) if (x.provider === PROVIDER && (!lastSeen.has(x.event) || x.seen > lastSeen.get(x.event))) lastSeen.set(x.event, x.seen);
  const snaps = [], activeIds = new Set(active?.E || []);
  for (const [gid, { f, rows: rs }] of byGid) {
    rs.sort((x, y) => x.t.localeCompare(y.t));
    const ok = rs.filter(r => saneTwoWay(r.p1, r.p2));
    if (!ok.length) continue;
    for (const r of ok) {
      if (lastSeen.has(gid) && r.t <= lastSeen.get(gid)) continue;
      if (Date.parse(r.t) > Date.parse(r.tip)) continue;              // ποτέ τιμή μετά το τζάμπολ
      snaps.push({ provider: PROVIDER, event: gid, book: BOOK, market: 'ml', sel: 'home', line: null, price: r.p1, t: r.t, seen: r.t });
      snaps.push({ provider: PROVIDER, event: gid, book: BOOK, market: 'ml', sel: 'away', line: null, price: r.p2, t: r.t, seen: r.t });
    }
    const last = ok[ok.length - 1];
    // η τιμή ισχύει ακόμα αν ο αγώνας ήταν στην τελευταία λήψη της Superbet (active.json)
    const stillOn = activeIds.has(last.id) && active?.checked && Date.parse(last.tip) > now;
    const seen = stillOn && active.checked > last.t ? active.checked : last.t;
    const G = (latest.games[gid] ||= { t: f.t, commence: last.tip, provider: PROVIDER, books: {}, updated: seen });
    G.books ||= {};
    G.books[BOOK] = { title: TITLE, upd: last.t, seen, lic: jurisdictions(BOOK, TITLE, lic, gr), src: PROVIDER, ml: [last.p1, last.p2] };
  }
  const added = appendChanges(hist, snaps);
  return { added, games: byGid.size, unmatched };
}

async function main() {
  const now = new Date();
  const month = d => d.toISOString().slice(0, 7);
  const prev = month(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)));
  const rows = [...await readLines(path.join(SB, `${prev}.jsonl`)), ...await readLines(path.join(SB, `${month(now)}.jsonl`))];
  if (!rows.length) { console.log('Superbet merge: δεν υπάρχουν αποδόσεις Superbet'); return 0; }
  const fx = await readJSON(path.join(ROOT, 'data', 'matchups', 'fixtures.json'), { fixtures: [] });
  const lic = await readJSON(path.join(DIR, 'licensed.json'), null);
  const gr = await readJSON(path.join(DIR, 'bookmakers-gr.json'), null);
  if (!lic || !gr) { console.log('Superbet merge: λείπει το licensed.json ή το bookmakers-gr.json'); return 0; }
  const latest = await readJSON(path.join(DIR, 'latest.json'), { games: {} });
  const hf = path.join(DIR, 'history.jsonl');
  const hist = await readLines(hf);
  const active = await readJSON(path.join(SB, 'active.json'), null);
  const res = mergeSuperbet({ rows, fixtures: fx.fixtures || [], latest, hist, active, lic, gr, now: now.getTime() });
  if (!latest.provider) latest.provider = PROVIDER;
  await fs.writeFile(path.join(DIR, 'latest.json'), JSON.stringify(latest));
  if (res.added.length) await fs.appendFile(hf, res.added.map(x => JSON.stringify(x)).join('\n') + '\n');
  const sf = path.join(DIR, 'status.json'), status = await readJSON(sf, {});
  (status.providers ||= {})[PROVIDER] = { provider: PROVIDER, lastRun: now.toISOString(), checked: active?.checked || null, games: res.games, unmatched: res.unmatched, added: res.added.length, error: null };
  await fs.writeFile(sf, JSON.stringify(status, null, 1));
  console.log(`Superbet merge: ${res.games} αγώνες EuroLeague, ${res.added.length} νέες τιμές στο ιστορικό, ${res.unmatched} γραμμές χωρίς αντιστοίχιση`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
