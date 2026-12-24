// Liga Endesa (ACB): πρόγραμμα και σκορ από τη δημόσια σελίδα acb.com/es/liga/calendario?competicion=1&temporada=<editionId>.
// Η σελίδα είναι server-rendered (Next.js): κάθε αγώνας = όνομα γηπεδούχου, σκορ, σκορ, όνομα φιλοξενούμενου, link «Estadísticas».
// Μόνο οι αγώνες που έχουν παιχτεί έχουν link στατιστικών· οι επόμενοι αγνοούνται (τα ζευγάρια τα παίρνουμε από τις αποδόσεις).

const MONTHS = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };

const TOKEN = new RegExp([
  '<h3[^>]*>(\\d{1,2}) de ([a-záéíóú]+) de (\\d{4})</h3>',                                          // 1-3: ημερομηνία
  'href="/es/liga/equipos/[^"]*?-(\\d+)\\?editionId=\\d+"><p[^>]*><span[^>]*>([^<]+)</span>',     // 4-5: ομάδα (id, όνομα)
  '<p[^>]*>(\\d{2,3})</p>',                                                                         // 6: σκορ
  'href="https://live\\.acb\\.com/partidos/[^"]*?-(\\d+)/estadisticas"',                          // 7: id αγώνα
].join('|'), 'g');

const unescape = s => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim();

/** HTML ημερολογίου → { teams: {id: όνομα}, games: [{id, date, home, away, hs, as}] } */
export function parseCalendar(html) {
  const games = [], teams = {};
  let date = null, tm = [], sc = [], m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(html))) {
    if (m[1]) {
      date = `${m[3]}-${String(MONTHS[m[2]] || 0).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      tm = []; sc = [];
    } else if (m[4]) {
      const id = +m[4];
      if (tm[tm.length - 1] !== id) tm.push(id);            // ίδια ομάδα δύο φορές στη σειρά (όνομα + λογότυπο)
      teams[id] = unescape(m[5]);
    } else if (m[6]) {
      if (tm.length === 1) sc.push(+m[6]);                 // σκορ μόνο ανάμεσα στις δύο ομάδες
    } else if (m[7]) {
      if (tm.length >= 2 && sc.length >= 2) games.push({ id: +m[7], date, home: tm[0], away: tm[1], hs: sc[0], as: sc[1] });
      tm = []; sc = [];
    }
  }
  const seen = new Set();
  return { teams, games: games.filter(g => !seen.has(g.id) && seen.add(g.id)) };
}

/** editionId της τρέχουσας σεζόν από τη σελίδα χωρίς παραμέτρους (links «?editionId=NN») */
export function currentEdition(html) {
  const ids = [...html.matchAll(/[?&]editionId=(\d+)/g)].map(x => +x[1]);
  return ids.length ? Math.max(...ids) : null;
}

/** σεζόν «2025-26» από την πρώτη ημερομηνία (η ACB ξεκινά Σεπτέμβριο/Οκτώβριο) */
export function seasonLabel(games) {
  const d = games.map(g => g.date).filter(Boolean).sort()[0];
  if (!d) return null;
  const y = +d.slice(0, 4), start = +d.slice(5, 7) >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** κανονική περίοδος / playoffs: κανονική όσο και οι δύο ομάδες έχουν < 2·(ομάδες−1) αγώνες */
export function markPhases(games) {
  const nTeams = new Set(games.flatMap(g => [g.home, g.away])).size;
  const rs = 2 * (nTeams - 1), cnt = {};
  return [...games].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id).map(g => {
    const phase = (cnt[g.home] || 0) < rs && (cnt[g.away] || 0) < rs ? 'RS' : 'PO';
    cnt[g.home] = (cnt[g.home] || 0) + 1; cnt[g.away] = (cnt[g.away] || 0) + 1;
    return { ...g, phase };
  });
}
