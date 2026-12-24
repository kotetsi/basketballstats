// Ιστορικές αποδόσεις Stoiximan GBL (OddsPapi /historical-odds) για να μετρηθεί το μοντέλο της GBL σε όλη τη σεζόν,
// όχι μόνο από τις 29/11 που αποθηκεύουμε τις αποδόσεις της Superbet (ζήτημα Νίκου 24/12/2026).
// Κάθε αγώνας = 1 κλήση (έως 3 bookmakers). Μετρά στο ίδιο μηνιαίο όριο με τις αποδόσεις EuroLeague (data/odds/status.json)
// και αφήνει πάντα απόθεμα (RESERVE) για τις τρέχουσες αγωνιστικές.
//   ROUNDS=1,2,3  BOOKS=stoiximan,superbet,betano  MAX=60  RESERVE=70  PROBE=1 (μόνο 1 αγώνας + ωμή απάντηση)
//   GBL_TOURNAMENT=<id> αν είναι γνωστό· αλλιώς βρίσκεται με μία κλήση /tournaments και γράφεται στο data/odds/hist-gbl/tournament.json
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// --- αντιστοίχιση ονομάτων (εξάγεται για τα tests) ---
const TOK = [['ΜΥΚΟΝ', ['mykon', 'mikon']], ['ΠΑΟΚ', ['paok']], ['ΑΕΚ', ['aek']], ['ΑΡΗΣ', ['aris']], ['ΔΟΞΑ', ['doxa', 'lefkad']],
  ['ΗΡΑΚΛΗΣ', ['iraklis', 'heracl']], ['ΚΑΡΔΙΤΣ', ['kardits']], ['ΚΟΛΟΣΣ', ['kolossos', 'rhodes']], ['ΜΑΡΟΥΣ', ['marous']],
  ['ΟΛΥΜΠΙΑΚ', ['olympia', 'olimpia']], ['ΠΑΝΑΘΗΝΑ', ['panathin']], ['ΠΕΡΙΣΤΕΡ', ['peristeri']], ['ΠΡΟΜΗΘ', ['promithe', 'promethe']],
  ['ΦALCONS', ['falcon']], ['FALCONS', ['falcon']], ['ΛΑΥΡΙ', ['lavri']], ['ΑΠΟΛΛΩΝ', ['apollon']], ['ΙΩΝΙΚ', ['ionikos']]];
export const latinTokens = gr => { const u = String(gr || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return TOK.filter(([k]) => u.includes(k)).flatMap(([, v]) => v); };
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const sameTeam = (gr, latin) => latinTokens(gr).some(t => fold(latin).includes(t));
// GBL games.json: date = ώρα Ελλάδας «ΕΕΕΕ-ΜΜ-ΗΗTΩΩ:ΛΛ» → UTC
export const athensToUtc = s => { const d = new Date(s + ':00Z'); const off = (d.getUTCMonth() > 2 && d.getUTCMonth() < 10) ? 3 : 2; return new Date(d.getTime() - off * 36e5); };
export function matchFixture(game, fixtures) {
  const t = athensToUtc(game.date).getTime();
  const c = fixtures.filter(f => Math.abs(new Date(f.start).getTime() - t) < 3 * 36e5);
  const both = c.find(f => (sameTeam(game.home.name, f.n1) && sameTeam(game.away.name, f.n2)) || (sameTeam(game.home.name, f.n2) && sameTeam(game.away.name, f.n1)));
  if (both) return both;
  const one = c.filter(f => [f.n1, f.n2].some(n => sameTeam(game.home.name, n) || sameTeam(game.away.name, n)));
  return one.length === 1 ? one[0] : null;
}

const MAIN = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (MAIN) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'data', 'odds'), HD = path.join(DIR, 'hist-gbl');
  const KEY = (process.env.ODDS_API_KEY || '').trim();
  if (!KEY) { console.log('Χωρίς ODDS_API_KEY, παράλειψη.'); process.exit(0); }
  const ROUNDS = String(process.env.ROUNDS || '').split(',').map(Number).filter(Boolean);
  const BOOKS = process.env.BOOKS || 'stoiximan,superbet,betano';
  const MAX = +(process.env.MAX || 60), RESERVE = +(process.env.RESERVE || 70), PROBE = process.env.PROBE === '1';
  const CAP = +(process.env.ODDS_MONTHLY_CAP || 240);
  const readJ = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
  await fs.mkdir(HD, { recursive: true });
  const statusF = path.join(DIR, 'status.json'), status = await readJ(statusF, {});
  const month = new Date().toISOString().slice(0, 7), st = (status.oddspapi ||= {});
  if (st.month !== month) { st.month = month; st.calls = 0; }
  const left = () => CAP - (st.calls || 0) - RESERVE;
  const save = async () => fs.writeFile(statusF, JSON.stringify(status, null, 1));
  let last = 0;
  async function call(p, o) {
    if (left() <= 0) throw new Error(`όριο: ${st.calls}/${CAP} κλήσεις, απόθεμα ${RESERVE} για τις τρέχουσες αγωνιστικές`);
    const wait = 5200 - (Date.now() - last); if (wait > 0) await new Promise(r => setTimeout(r, wait));
    for (let attempt = 0; ; attempt++) {
      st.calls = (st.calls || 0) + 1; last = Date.now(); await save();
      const r = await fetch(`https://api.oddspapi.io/v4/${p}?${new URLSearchParams({ apiKey: KEY, ...o })}`, { signal: AbortSignal.timeout(60000) });
      const txt = await r.text();
      if (r.status === 429 && attempt < 3) { const ms = +(txt.match(/"retryMs":(\d+)/)?.[1] || 1000); await new Promise(res => setTimeout(res, ms + 6000)); last = Date.now(); continue; }
      if (!r.ok) throw new Error(`/${p} ${r.status}: ${txt.slice(0, 300)}`);
      return JSON.parse(txt);
    }
  }
  const meta = await readJ(path.join(DIR, 'oddspapi_meta.json'), {});
  const season = (await fs.readdir(path.join(ROOT, 'data', 'gbl'))).filter(n => /^G\d{4}$/.test(n)).sort().pop();
  const gj = await readJ(path.join(ROOT, 'data', 'gbl', season, 'games.json'), []);
  const games = (Array.isArray(gj) ? gj : gj.games || []).filter(g => g.played && (!ROUNDS.length || ROUNDS.includes(+g.round)));

  // 1) τουρνουά
  const tF = path.join(HD, 'tournament.json');
  let tour = +(process.env.GBL_TOURNAMENT || (await readJ(tF, {})).id || 0);
  if (!tour) {
    const res = await call('tournaments', { sportId: 11 });
    const arr = Array.isArray(res) ? res : Object.values(res || {});
    const cand = arr.filter(t => /greece|greek|hellas/i.test(`${t.categoryName || ''} ${t.category || ''} ${t.tournamentName || t.name || ''}`) || /basket league|a1 ethniki|stoiximan gbl/i.test(t.tournamentName || t.name || ''));
    console.log('υποψήφια τουρνουά:', JSON.stringify(cand.map(t => ({ id: t.tournamentId ?? t.id, name: t.tournamentName || t.name, cat: t.categoryName || t.category, fx: t.futureFixtures ?? t.fixtures })), null, 1));
    const best = cand.find(t => !/women|w\b|cup|kypello|u\d\d/i.test(t.tournamentName || t.name || '')) || cand[0];
    if (!best) { console.log('Δεν βρέθηκε η GBL στο OddsPapi.'); await save(); process.exit(0); }
    tour = +(best.tournamentId ?? best.id);
    await fs.writeFile(tF, JSON.stringify({ id: tour, name: best.tournamentName || best.name, cat: best.categoryName || best.category, at: new Date().toISOString() }, null, 1));
  }
  // 2) fixtures της σεζόν
  const fxF = path.join(HD, 'fixtures.json');
  let fx = await readJ(fxF, null);
  const lastPlayed = games.map(g => g.date).sort().pop();
  if (!fx || (lastPlayed && !fx.some(f => f.start >= athensToUtc(lastPlayed).toISOString().slice(0, 10)))) {
    const from = games.map(g => g.date).sort()[0].slice(0, 10);
    const res = await call('fixtures', { sportId: 11, tournamentId: tour, from, to: new Date().toISOString().slice(0, 10) });
    const arr = Array.isArray(res) ? res : Object.values(res || {});
    fx = arr.map(f => ({ id: String(f.fixtureId ?? f.id), p1: String(f.participant1Id), p2: String(f.participant2Id), n1: meta.parts?.[f.participant1Id] || f.participant1Name || null, n2: meta.parts?.[f.participant2Id] || f.participant2Name || null, start: f.startTime || f.trueStartTime }));
    await fs.writeFile(fxF, JSON.stringify(fx, null, 1));
    console.log(`fixtures: ${fx.length} αγώνες από ${from}`);
  }
  // 3) αντιστοίχιση
  const mapF = path.join(HD, 'map.json'), map = await readJ(mapF, {});
  let unmatched = 0;
  for (const g of games) { if (map[g.id]) continue; const m = matchFixture(g, fx); if (m) map[g.id] = { id: m.id, start: m.start, round: +g.round, home: g.home.name, away: g.away.name, n1: m.n1, n2: m.n2 }; else unmatched++; }
  await fs.writeFile(mapF, JSON.stringify(map, null, 1));
  const todo = Object.entries(map).filter(([, v]) => !ROUNDS.length || ROUNDS.includes(v.round));
  console.log(`αντιστοιχίστηκαν ${todo.length} αγώνες (${unmatched} χωρίς αντιστοιχία)· κλήσεις μήνα ${st.calls}/${CAP}`);
  // 4) ιστορικές αποδόσεις: για κάθε (bookmaker, market, outcome, player) πρώτη και τελευταία τιμή πριν το τζάμπολ
  //    player "0" = αγορές αγώνα (νικητής, χάντικαπ, σύνολο)· τα υπόλοιπα = props παικτών
  let n = 0;
  for (const [gid, f] of todo) {
    const out = path.join(HD, `${gid}.json`);
    if (await fs.stat(out).then(() => true, () => false)) continue;
    if (n >= (PROBE ? 1 : MAX) || left() <= 0) break;
    let res;
    try { res = await call('historical-odds', { fixtureId: f.id, bookmakers: BOOKS }); } catch (e) { console.log(gid, e.message); break; }
    n++;
    if (PROBE) await fs.writeFile(path.join(HD, `raw-${gid}.json`), JSON.stringify(res));
    const start = new Date(f.start).getTime(), keep = {};
    for (const [bk, b] of Object.entries(res.bookmakers || res)) {
      for (const [mid, mk] of Object.entries(b?.markets || {})) {
        for (const [oid, oc] of Object.entries(mk?.outcomes || {})) {
          for (const [pid, pe] of Object.entries(oc?.players || {})) {
            const E = (Array.isArray(pe) ? pe : [pe]).filter(e => e && e.price > 1 && new Date(e.createdAt || 0).getTime() <= start).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            if (!E.length) continue;
            const lastE = E[E.length - 1];
            ((keep[bk] ||= {})[mid] ||= {})[oid] ||= {};
            keep[bk][mid][oid][pid] = { open: E[0].price, close: lastE.price, active: lastE.active !== false, name: lastE.playerName || null };
          }
        }
      }
    }
    await fs.writeFile(out, JSON.stringify({ gid, round: f.round, home: f.home, away: f.away, fixture: f.id, start: f.start, books: keep }));
    console.log(gid, f.round, f.home, '-', f.away, Object.fromEntries(Object.entries(keep).map(([b, m]) => [b, Object.keys(m).length])));
  }
  await save();
  console.log(`τέλος: ${n} κλήσεις historical-odds· μήνας ${st.calls}/${CAP}`);
}
