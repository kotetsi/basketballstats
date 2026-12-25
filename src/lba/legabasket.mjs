// Lega Basket Serie A (LBA): δημόσιο JSON API του legabasket.it (το ίδιο που χρησιμοποιεί η σελίδα «Calendario»).
//   /api/championships/get-championships?s=<έτος>&cs_id=1&items=1000      → διοργανώσεις της σεζόν (RS = κανονική, PO = playoffs)
//   /api/championships/get-championships-calendar-by-id?id=<id>&d=<serial> → αγώνες μιας αγωνιστικής (filters.days = όλες οι αγωνιστικές)
export const BASE = 'https://www.legabasket.it/api';

/** σεζόν «2025-26» από το έτος έναρξης του legabasket (2025) */
export const seasonLabel = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** σταθερό κλειδί ομάδας: ο κωδικός συλλόγου (π.χ. «VEN»)· το h_team_id αλλάζει κάθε σεζόν, οπότε δεν κρατά ιστορικό */
export const teamKey = (code, id) => (code ? String(code).trim().toUpperCase() : `T${id}`);

/** αγώνας του API → {id, date, home, away, hs, as, phase, round}· σκορ μόνο αν ο αγώνας έχει τελειώσει (game_status "2") */
export function toGame(m, phase) {
  const done = String(m.game_status) === '2' && (m.home_final_score || m.visitor_final_score);
  return {
    id: m.id,
    date: String(m.match_datetime || '').slice(0, 10) || null,     // τοπική ημερομηνία Ιταλίας
    time: m.match_datetime || null,
    home: teamKey(m.h_club_code, m.h_team_id), away: teamKey(m.v_club_code, m.v_team_id),
    hs: done ? m.home_final_score : null, as: done ? m.visitor_final_score : null,
    phase, round: m.day_name || m.number,
  };
}

/** ονόματα ομάδων από τους αγώνες */
export function teamNames(matches) {
  const t = {};
  for (const m of matches) { t[teamKey(m.h_club_code, m.h_team_id)] = m.h_team_name; t[teamKey(m.v_club_code, m.v_team_id)] = m.v_team_name; }
  return t;
}
