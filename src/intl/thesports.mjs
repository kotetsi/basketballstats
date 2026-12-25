// the-sports.org: αποτελέσματα όλων των σεζόν για εκατοντάδες λίγκες μπάσκετ (robots.txt: επιτρέπεται).
//   σελίδα σεζόν  …-YYYY-YYYY-<λίγκα>-epr<ID>.html  → links «Results»  …-results-eprd<ID>.html (κανονική περίοδος, playoffs)
//   σελίδα αποτελεσμάτων → λίστα αγωνιστικών <option value="mancheid=N">
//   αγωνιστική     ajax_php.php?majajax=resultats_manche_collectif&mancheid=N&langage=en
// Σε κάθε γραμμή: γηπεδούχος αριστερά, σκορ «104 - 94», φιλοξενούμενος δεξιά.
export const BASE = 'https://www.the-sports.org/';
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const clean = s => s.replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&([aeiouAEIOUnNcCy])(uml|acute|grave|circ|tilde|cedil);/g, '$1').trim();

/** σελίδα σεζόν/αποτελεσμάτων → λίστα σεζόν της ίδιας λίγκας [{season:'2025-26', url}] */
export function seasonLinks(html, slug) {
  const out = new Map();
  for (const m of html.matchAll(/href="(basketball-(\d{4})-(\d{4})-([a-z0-9-]+)-epr(\d+)\.html)"/g)) {
    if (slug && m[4] !== slug) continue;
    out.set(`${m[2]}-${m[3].slice(2)}`, m[1]);
  }
  return [...out].map(([season, url]) => ({ season, url })).sort((a, b) => a.season.localeCompare(b.season));
}

/** σελίδα σεζόν → links αποτελεσμάτων (eprd) της ίδιας λίγκας· η σελίδα έχει και site-wide links (π.χ. NBA) που αγνοούνται */
export function resultLinks(html, slug) {
  const words = String(slug || '').split('-').filter(w => w.length > 1);
  return [...new Set([...html.matchAll(/href="([^"]*-results-eprd\d+\.html)"/g)].map(m => m[1]))]
    .filter(u => !words.length || words.every(w => u.includes(w)));
}

/** σελίδα αποτελεσμάτων → ids αγωνιστικών */
export const roundIds = html => [...new Set([...html.matchAll(/value="mancheid=(\d+)"/g)].map(m => +m[1]))];

/** HTML αγωνιστικής → [{date, home, homeName, away, awayName, hs, as}] */
export function parseRound(html) {
  // μόνο το κομμάτι «Results - …»: η απάντηση έχει πριν και βαθμολογία με links ομάδων
  const a = html.search(/widget-title">\s*Results/);
  if (a >= 0) { const b = html.indexOf('widget-title', a + 20); html = html.slice(a, b > a ? b : undefined); }
  const re = /<h6[^>]*>(\d{1,2}) ([A-Za-z]+) (\d{4})<\/h6>|href="basketball-[^"]*-equ(\d+)\.html" title="([^"]+)"|td-center">\s*(?:<b>)?\s*(\d{1,3})\s*-\s*(\d{1,3})/g;
  const out = []; let date = null, t = [], s = null, m;
  while ((m = re.exec(html))) {
    if (m[1]) { date = `${m[3]}-${String(MONTHS[m[2].toLowerCase()] || 0).padStart(2, '0')}-${m[1].padStart(2, '0')}`; t = []; s = null; }
    else if (m[4]) {
      if (t.length && t[t.length - 1].id === +m[4]) continue;
      t.push({ id: +m[4], name: clean(m[5]) });
      if (t.length === 2) {
        if (t[0].id !== t[1].id) out.push({ date, home: t[0].id, homeName: t[0].name, away: t[1].id, awayName: t[1].name, hs: s ? s[0] : null, as: s ? s[1] : null });
        t = []; s = null;
      }
    } else if (t.length === 1) s = [+m[6], +m[7]];
  }
  return out;
}
