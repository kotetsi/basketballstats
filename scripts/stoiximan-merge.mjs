// Περνά τα player props της Stoiximan.gr (data/stoiximan-odds/latest.json, από το scripts/stoiximan-odds.mjs)
// στα κοινά δεδομένα αποδόσεων: data/odds/latest.json, bookmaker «stoiximan» (ίδιο κλειδί με τον OddsPapi,
// ώστε να μετράει ως ελληνική αδειοδοτημένη στοιχηματική). Αντικαθιστά τα props μόνο αν η δική μας λήψη είναι νεότερη.
// Καμία κλήση στο internet.   node scripts/stoiximan-merge.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeOf } from './odds.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'odds');
export const BOOK = 'stoiximan';
const readJSON = async (f, d) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };

/** Καθαρή συνάρτηση: stx = data/stoiximan-odds/latest.json, fixtures = data/matchups/fixtures.json */
export function mergeStoiximan({ stx, fixtures, latest, now = Date.now(), book = BOOK, title = 'Stoiximan', src = 'stoiximan.gr', sep = ' - ' }) {
  latest.games ||= {};
  let games = 0, unmatched = 0, kept = 0;
  for (const e of Object.values(stx?.events || {})) {
    if ((!e.props?.length && !e.lines) || Date.parse(e.start) <= now) continue;
    let home = e.home, away = e.away;
    if ((!home || !away) && e.name) [home, away] = e.name.split(sep);
    const h = codeOf(home), a = codeOf(away);
    const f = h && a && fixtures.find(x => x.comp === 'E' && x.h === h && x.a === a && Math.abs(new Date(x.t) - new Date(e.start)) < 3 * 864e5);
    if (!f) { unmatched++; continue; }
    const gid = `E-${f.r}-${h}-${a}`;
    const G = (latest.games[gid] ||= { t: f.t, commence: e.start, provider: src, books: {}, updated: e.seen });
    G.books ||= {};
    const B = G.books[book];
    const seen = Date.parse(e.seen), bt = B ? Math.max(Date.parse(B.seen || 0) || 0, Date.parse(B.upd || 0) || 0) : 0;
    const propsTs = B?.props?.length ? (B.propsSrc === src ? Date.parse(B.seen || 0) || 0 : bt) : 0;
    const useProps = e.props?.length && propsTs <= seen, useLines = e.lines && bt <= seen;
    if (!useProps && !useLines) { kept++; continue; }
    const nb = { ...(B || {}), title: B?.title || title, lic: ['gr'] };
    if (useProps) Object.assign(nb, { propsSrc: src, seen: e.seen, props: e.props.map(p => ({ name: p.name, stat: p.stat, line: p.line, over: p.over, under: p.under, upd: e.seen })) });
    // κύριες γραμμές αγώνα (νίκη, χάντικαπ γηπεδούχου, σύνολο) μόνο αν η δική μας λήψη είναι νεότερη
    if (useLines) {
      if (e.lines.ml) nb.ml = e.lines.ml;
      if (e.lines.spread) nb.spread = e.lines.spread;
      if (e.lines.total) nb.total = e.lines.total;
      Object.assign(nb, { linesSrc: src, upd: e.seen, seen: e.seen });
    } else if (!(Date.parse(nb.upd || 0) >= seen)) nb.upd = e.seen;
    G.books[book] = nb;
    games++;
  }
  return { games, unmatched, kept };
}

async function main() {
  const stx = await readJSON(path.join(ROOT, 'data', 'stoiximan-odds', 'latest.json'), null);
  if (!stx) { console.log('Stoiximan merge: δεν υπάρχουν δεδομένα'); return 0; }
  const fx = await readJSON(path.join(ROOT, 'data', 'matchups', 'fixtures.json'), { fixtures: [] });
  const latest = await readJSON(path.join(DIR, 'latest.json'), { games: {} });
  const res = mergeStoiximan({ stx, fixtures: fx.fixtures || [], latest });
  await fs.writeFile(path.join(DIR, 'latest.json'), JSON.stringify(latest));
  console.log(`Stoiximan merge: props σε ${res.games} αγώνες, ${res.kept} με νεότερα δεδομένα από τον OddsPapi, ${res.unmatched} χωρίς αντιστοίχιση`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
