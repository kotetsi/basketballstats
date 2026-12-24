// Διεθνείς λίγκες από το RealGM: μία σελίδα ανά ημέρα (basketball.realgm.com/international/scores/ΕΕΕΕ-ΜΜ-ΗΗ) με όλους τους
// αγώνες όλων των λιγκών (BBL, Jeep Elite, BSL, ABA, LKL, Ισραήλ, NBL, CBA, B.League …). Το robots.txt επιτρέπει πρόσβαση με crawl-delay 2.
// Σε κάθε αγώνα το RealGM γράφει πρώτα τον φιλοξενούμενο («Away at Home») και το σκορ στη σειρά αυτή.

const TOKEN = new RegExp([
  '<h3><a href="/international/league/(\\d+)/([^/"]+)/team/(\\d+)/[^"]*">([^<]+)</a></h3>',   // 1-4: λίγκα, slug, ομάδα, όνομα
  '<a href="/international/boxscore/[^"]*?/(\\d+)">\\s*(\\d+)\\s*</a>',                         // 5-6: αγώνας, σκορ
  '<a href="/international/preview/[^"]*?/(\\d+)">',                                           // 7: αγώνας χωρίς σκορ ακόμα
].join('|'), 'g');

const clean = s => s.replace(/&amp;/g, '&').replace(/&#039;|&#39;/g, "'").replace(/&quot;/g, '"').trim();

/** HTML ημέρας → [{id, date, league, leagueSlug, home, homeName, away, awayName, hs, as}] (hs/as null αν δεν έχει παιχτεί) */
export function parseDay(html, date) {
  const out = [];
  let t = [], s = [], gid = null, m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(html))) {
    if (m[1]) {
      t.push({ lg: +m[1], slug: m[2], id: +m[3], name: clean(m[4]) });
      if (t.length === 2) {
        const [a, h] = t;
        const done = s.length >= 2;
        if (a.id !== h.id) out.push({ id: gid, date, league: a.lg, leagueSlug: a.slug, home: h.id, homeName: h.name, away: a.id, awayName: a.name,
          hs: done ? s[1] : null, as: done ? s[0] : null });
        t = []; s = []; gid = null;
      }
    } else if (t.length === 1) {
      if (m[5]) { s.push(+m[6]); gid = +m[5]; } else if (m[7]) gid = +m[7];
    }
  }
  return out;
}

/** σεζόν «2026-27» από ημερομηνία (Αύγουστος και μετά = νέα σεζόν) */
export function seasonOf(date) {
  const y = +date.slice(0, 4), start = +date.slice(5, 7) >= 8 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** συγχώνευση αγώνων σε υπάρχον αρχείο σεζόν (κλειδί: id ή ημερομηνία+ομάδες για αγώνες χωρίς id) */
export function mergeGames(old, incoming) {
  const key = g => g.id ? `#${g.id}` : `${g.date}|${g.home}|${g.away}`;
  const map = new Map((old || []).map(g => [key(g), g]));
  for (const g of incoming) {
    // ένας αγώνας χωρίς id (μόνο πρόγραμμα) αντικαθίσταται όταν εμφανιστεί με id
    map.delete(`${g.date}|${g.home}|${g.away}`);
    map.set(key(g), g);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date) || (a.id || 0) - (b.id || 0));
}
