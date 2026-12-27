// Ιστορικές αποδόσεις Ισπανίας, Ιταλίας, Γερμανίας, Γαλλίας (OddsPapi /historical-odds) από την αρχή της σεζόν (Νίκος, 27/12/2026).
// Το /historical-odds ΔΕΝ μετράει στο μηνιαίο όριο (docs OddsPapi: «never use your request quota»), μόνο θέλει ≥5″ ανάμεσα στις κλήσεις
// και να μην έχει εξαντληθεί το όριο. Στο όριο μετρούν μόνο: 1 κλήση /tournaments (μία φορά) και 1 /fixtures ανά λίγκα.
//   LEAGUES=acb,lba,bbl,lnb  FROM=2026-09-01  BOOKS=pinnacle,stoiximan,superbet  MAX=600
// Έξοδος: data/odds/hist-intl/<λίγκα>.json { tournament, books, games: [{ id, start, n1, n2, odds: { book: { market: { outcome: [open, close, ώρα close, active, ώρα open, [τιμή στις SNAP ώρες πριν]] } } } }] }
// Οι τιμές «στις Χ ώρες πριν» είναι ό,τι ίσχυε εκείνη τη στιγμή (null αν δεν υπήρχε ή ήταν κλειστή): έτσι δύο bookmakers συγκρίνονται την ίδια ώρα.
// και data/odds/hist-intl/calls.json (πόσες κλήσεις μέτρησαν στο όριο, για το data/odds/status.json).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LEAGUES = {
  acb: { cat: /^spain$/i, name: /acb|endesa/i }, lba: { cat: /^italy$/i, name: /lega\s?a|serie\s?a(?!\s?2)|lba/i },
  bbl: { cat: /^germany$/i, name: /^bbl$|bundesliga/i }, lnb: { cat: /^france$/i, name: /lnb|pro\s?a|elite/i },
  el: { id: 138, title: 'Euroleague' }, gbl: { id: 304, title: 'Basketball League (Greece)' } };   // γνωστά id: χωρίς κλήση /tournaments
const BAD = /women|\bw\b|cup|copa|coppa|pokal|coupe|super|u-?\d\d|espoirs|2|all.?star|play/i;
const tid = t => +(t.tournamentId ?? t.id), tname = t => t.tournamentName || t.name || '', tcat = t => t.categoryName || t.category || '';
/** Καθαρή συνάρτηση: υποψήφια τουρνουά μιας λίγκας, η πιθανότερη πρώτη */
export const candidates = (list, lg) => list.filter(t => LEAGUES[lg].cat.test(tcat(t)) && LEAGUES[lg].name.test(tname(t))).sort((a, b) => BAD.test(tname(a)) - BAD.test(tname(b)));
const FULL = /^(winner \(incl\. overtime\)|handicap|asian handicap|over.?under|total)/i, PART = /half|quarter|1st|2nd|3rd|4th|team|player|odd|even|\bp\d|\bq\d|\bh\d/i;
export const keepMarket = m => !!m && FULL.test(m.name || '') && !PART.test(m.name || '');
export const SNAP = [72, 48, 24, 12, 6, 3, 1];
/** Καθαρή συνάρτηση: απάντηση historical-odds → { book: { market: { outcome: [open, close, ώρα close, active] } } } με τιμές πριν το τζάμπολ */
/** Καθαρή συνάρτηση: λεπτά από την τελευταία αλλαγή ΟΠΟΙΑΣΔΗΠΟΤΕ τιμής του book στον αγώνα, στις SNAP ώρες πριν (μεγάλο = πιθανό «πάγωμα» της ροής) */
export function feedAge(res, start) {
  const T = Date.parse(start), out = {};
  for (const [bk, b] of Object.entries(res?.bookmakers || {})) {
    const ts = []; for (const mk of Object.values(b?.markets || {})) for (const oc of Object.values(mk?.outcomes || {})) for (const pe of Object.values(oc?.players || {})) for (const e of Array.isArray(pe) ? pe : [pe]) { const t = Date.parse(e?.createdAt); if (t <= T) ts.push(t); }
    out[bk] = SNAP.map(h => { const t = T - h * 36e5; let m = -Infinity; for (const x of ts) if (x <= t && x > m) m = x; return m === -Infinity ? null : Math.round((t - m) / 6e4); });
  }
  return out;
}
export function compact(res, start, markets) {
  const out = {}, T = Date.parse(start);
  for (const [bk, b] of Object.entries(res?.bookmakers || {})) for (const [mid, mk] of Object.entries(b?.markets || {})) {
    if (!keepMarket(markets[mid])) continue;
    for (const [oid, oc] of Object.entries(mk?.outcomes || {})) {
      const pe = oc?.players?.['0']; if (!pe) continue;
      const E = (Array.isArray(pe) ? pe : [pe]).filter(e => e?.price > 1 && Date.parse(e.createdAt) <= T).sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt));
      if (!E.length) continue;
      const z = E[E.length - 1];
      ((out[bk] ||= {})[mid] ||= {})[oid] = [E[0].price, z.price, z.createdAt, z.active === false ? 0 : 1, E[0].createdAt, SNAP.map(h => { const t = T - h * 36e5; let v = null; for (const e of E) { if (Date.parse(e.createdAt) > t) break; v = e.active === false ? null : e.price; } return v; })];
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'data', 'odds'), HD = path.join(DIR, 'hist-intl');
  const KEY = (process.env.ODDS_API_KEY || '').trim(); if (!KEY) { console.log('Χωρίς ODDS_API_KEY.'); process.exit(1); }
  const WANT = (process.env.LEAGUES || 'acb,lba,bbl,lnb').split(',').filter(l => LEAGUES[l]), FROM = process.env.FROM || '2026-09-01';
  const BOOKS = process.env.BOOKS || 'pinnacle,stoiximan,superbet', MAX = +(process.env.MAX || 600), CAP = +(process.env.ODDS_MONTHLY_CAP || 240), RESERVE = +(process.env.RESERVE || 30);
  const readJ = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
  await fs.mkdir(HD, { recursive: true });
  const st = (await readJ(path.join(DIR, 'status.json'), {})).oddspapi || {}, month = new Date().toISOString().slice(0, 7), used0 = st.month === month ? st.calls || 0 : 0;
  const markets = (await readJ(path.join(DIR, 'oddspapi_meta.json'), {})).markets || {};
  let paid = 0, last = 0, stop = false;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function call(p, o, free = false) {
    if (!free && used0 + paid + RESERVE >= CAP) throw new Error(`όριο: ${used0 + paid}/${CAP}, απόθεμα ${RESERVE}`);
    for (let k = 0; ; k++) {
      const w = (free ? 3600 : 1500) - (Date.now() - last); if (w > 0) await sleep(w);
      last = Date.now(); if (!free) { paid++; await fs.writeFile(path.join(HD, 'calls.json'), JSON.stringify({ month, paid })); }
      const r = await fetch(`https://api.oddspapi.io/v4/${p}?${new URLSearchParams({ apiKey: KEY, ...o })}`, { signal: AbortSignal.timeout(60000) }), txt = await r.text();
      if (r.status === 429 && /REQUEST_LIMIT/i.test(txt)) { stop = true; throw new Error('εξαντλήθηκε το μηνιαίο όριο'); }
      if ((r.status === 429 || r.status >= 500) && k < 3) { await sleep(+(txt.match(/"retryMs":(\d+)/)?.[1] || 3000) + 3000); continue; }
      if (!r.ok) throw new Error(`/${p} ${r.status}: ${txt.replaceAll(KEY, '***').slice(0, 200)}`);
      return JSON.parse(txt);
    }
  }
  const arr = x => (Array.isArray(x) ? x : Object.values(x || {}));
  const tF = path.join(HD, 'tournaments.json'); let T = await readJ(tF, null);
  if (!T) {
    const all = arr(await call('tournaments', { sportId: 11 })); T = {};
    for (const lg of Object.keys(LEAGUES).filter(l => !LEAGUES[l].id)) { const c = candidates(all, lg); console.log(lg, JSON.stringify(c.map(t => [tid(t), tname(t), tcat(t)]))); if (c[0]) T[lg] = { id: tid(c[0]), name: tname(c[0]), cat: tcat(c[0]), candidates: c.map(t => [tid(t), tname(t)]) }; }
    await fs.writeFile(tF, JSON.stringify(T, null, 1));
  }
  for (const [lg, L] of Object.entries(LEAGUES)) if (L.id) T[lg] ||= { id: L.id, name: L.title };
  let n = 0;
  for (const lg of WANT) {
    if (stop || !T[lg]) { console.log(lg, 'χωρίς τουρνουά'); continue; }
    const F = path.join(HD, `${lg}.json`), D = await readJ(F, { games: [] }), have = new Set(D.games.filter(g => D.v === 3).map(g => g.id));
    // αρχείο παλιάς μορφής (χωρίς τιμές ανά ώρα): ξανακατεβαίνουν οι ίδιοι αγώνες, χωρίς νέα κλήση /fixtures
    const redo = D.v !== 3 && D.games.length ? D.games.map(g => ({ fixtureId: g.id, startTime: g.start, participant1Name: g.n1, participant2Name: g.n2 })) : null;
    if (redo) D.games = [];
    let fx; try { fx = redo || arr(await call('fixtures', { tournamentId: T[lg].id, from: FROM, to: new Date().toISOString().slice(0, 10), statusId: 2 })); } catch (e) { console.log(lg, e.message); continue; }
    console.log(lg, T[lg].name, 'τελειωμένοι αγώνες:', fx.length, fx[0] ? `${fx[0].participant1Name} - ${fx[0].participant2Name} ${fx[0].startTime}` : '');
    const save = () => fs.writeFile(F, JSON.stringify({ v: 3, snap: SNAP, league: lg, tournament: T[lg].id, books: BOOKS, games: D.games.sort((a, b) => a.start.localeCompare(b.start)) }));
    let empty = 0;
    for (const f of fx) {
      const id = String(f.fixtureId ?? f.id); if (have.has(id)) continue;
      if (n >= MAX || stop) break;
      const start = f.trueStartTime && Math.abs(Date.parse(f.trueStartTime) - Date.parse(f.startTime)) < 6 * 36e5 ? f.trueStartTime : f.startTime;
      try { n++; const raw = await call('historical-odds', { fixtureId: id, bookmakers: BOOKS }, true), odds = compact(raw, start, markets);
        if (!Object.keys(odds).length) empty++;
        D.games.push({ id, start, n1: f.participant1Name, n2: f.participant2Name, odds, feed: feedAge(raw, start) });
      } catch (e) { console.log(lg, id, e.message); }
      if (n % 20 === 0) await save();
    }
    await save(); console.log(lg, 'αποθηκεύτηκαν', D.games.length, '· χωρίς αποδόσεις σε αυτή τη λήψη', empty);
  }
  console.log(`τέλος: ${n} historical-odds (δωρεάν), ${paid} κλήσεις στο όριο`);
}
