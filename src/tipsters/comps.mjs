// Picks των tipsters σε EuroCup και Stoiximan GBL (εκτός από την EuroLeague).
// Πρώτη στήλη της γραμμής:  «10» = EuroLeague (όπως πάντα) · «EC 10» = EuroCup · «GBL 10» = Stoiximan GBL.
//   EC 10  | BLK-BCR            | 1 -3.5      | 1.85      (κωδικοί ομάδων EuroCup, όπως στο site)
//   GBL 11 | Παναθηναϊκός-Άρης  | over 165.5  | 1.80      (ονόματα ομάδων, με ή χωρίς τόνους· αρκεί ένα κομμάτι του ονόματος)
// Τα picks παικτών υποστηρίζονται στη GBL (από τα box scores του esake.gr), όχι ακόμα στο EuroCup.
import { shortName, niceName } from '../gbl/pages.mjs';

export const COMP_NAME = { E: 'EuroLeague', U: 'EuroCup', G: 'Stoiximan GBL' };

/** «10» → { comp: 'E', round: 10 } · «EC 10» → U · «GBL 10» → G · αλλιώς null */
export function parseRoundCol(s) {
  const m = String(s || '').trim().match(/^(?:(ec|eurocup|gbl)\s*)?(\d+)$/i);
  if (!m || !+m[2]) return null;
  return { comp: !m[1] ? 'E' : /^gbl$/i.test(m[1]) ? 'G' : 'U', round: +m[2] };
}

/** ώρα σε Date → κωδικοποίηση MMDDHHmmY (UTC) που χρησιμοποιούν τα games της EuroLeague */
export function dateToEnc(d) {
  if (!(d instanceof Date) || isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + String(d.getUTCFullYear() - 2020).slice(-1);
}

/** «2026-10-03T15:00» σε ώρα Ελλάδας (όπως τα γράφει το esake.gr) → Date (UTC). Μόνο ημερομηνία → 00:00 Ελλάδας. */
export function athensLocalToDate(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  // διαφορά Αθήνας–UTC εκείνη τη στιγμή (2 ή 3 ώρες, ανάλογα με τη θερινή ώρα)
  const off = d => { const a = new Date(d).toLocaleString('en-US', { timeZone: 'Europe/Athens', hourCycle: 'h23' }); return Date.parse(a + ' UTC') - d; };
  let t = guess - off(guess);
  t = guess - off(t);
  return new Date(t);
}

// σύγκριση ονομάτων χωρίς τόνους και κεφαλαία/μικρά
export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-ZΑ-Ω0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// ελληνικά → greeklish, ώστε «Mykonos» να πιάνει το «ΜΥΚΟΝΟΣ» και «Panathinaikos» το «ΠΑΝΑΘΗΝΑΪΚΟΣ»
const GL = { Α: 'A', Β: 'V', Γ: 'G', Δ: 'D', Ε: 'E', Ζ: 'Z', Η: 'I', Θ: 'TH', Ι: 'I', Κ: 'K', Λ: 'L', Μ: 'M', Ν: 'N', Ξ: 'X', Ο: 'O', Π: 'P', Ρ: 'R', Σ: 'S', Τ: 'T', Υ: 'Y', Φ: 'F', Χ: 'CH', Ψ: 'PS', Ω: 'O' };
// Τα φωνήεντα που γράφονται με πολλούς τρόπους (η/ι/υ/ε → I) ενώνονται: «Prometheas» = «Promitheas».
export const greeklish = s => norm(s).replace(/[Α-Ω]/g, c => GL[c] ?? c).replace(/C(?!H)/g, 'K').replace(/[EIY]+/g, 'I');
const teamHit = (team, q) => {
  const n = norm(q), gq = greeklish(q);
  if (!n) return false;
  return [team?.name, shortName(team?.name)].some(x => norm(x).includes(n) || greeklish(x).includes(gq));
};

/** αγώνας GBL της αγωνιστικής `round` από το κείμενο «Γηπεδούχος-Φιλοξενούμενος» (δοκιμάζει κάθε παύλα, για ονόματα με παύλα).
 *  Επιστρέφει { game } αν βρεθεί ακριβώς ένας, αλλιώς { error }. */
export function findGblGame(games, round, text) {
  const s = String(text || '');
  const cuts = [...s.matchAll(/-/g)].map(m => m.index);
  if (!cuts.length) return { error: 'γράψε τις ομάδες ως «Γηπεδούχος-Φιλοξενούμενος»' };
  const inRound = (games || []).filter(g => +g.round === round);
  const found = new Map();
  for (const i of cuts) {
    const h = s.slice(0, i), a = s.slice(i + 1);
    for (const g of inRound) if (teamHit(g.home, h) && teamHit(g.away, a)) found.set(g.id, g);
  }
  if (found.size === 1) return { game: [...found.values()][0] };
  if (!found.size) return { error: 'δεν βρέθηκε αυτός ο αγώνας GBL σε αυτή την αγωνιστική: έλεγξε ποιος είναι γηπεδούχος' };
  return { error: 'βρέθηκαν πολλοί αγώνες: γράψε πιο ολόκληρα τα ονόματα των ομάδων' };
}

/** οι παίκτες των box scores μιας σεζόν GBL: [{ key, name, nice }] χωρίς διπλά.
 *  Με `teams` (σύντομα ονόματα, π.χ. ['Άρης', 'Προμηθέας']) μόνο όσοι αγωνίστηκαν με αυτές τις ομάδες.
 *  Στα box scores του esake.gr η πρώτη ομάδα είναι πάντα ο γηπεδούχος. */
export function gblRoster(box, teams = null) {
  const want = teams ? new Set(teams) : null, out = new Map();
  for (const b of Object.values(box || {})) (b?.teams || []).forEach((t, i) => {
    if (want && !want.has(shortName(i === 0 ? b.home?.name : b.away?.name))) return;
    for (const p of t.players || []) {
      const key = p.pid || p.name;
      if (key && !out.has(key)) out.set(key, { key, name: p.name, nice: niceName(p.name) });
    }
  });
  return [...out.values()];
}
const nameHit = (name, words) => { const n = norm(name); return words.every(w => n.split(' ').some(x => x.startsWith(w)) || n.includes(w)); };
/** παίκτης GBL από αυτό που έγραψε ο tipster («Sloukas», «Κώστας Σλούκας» δεν πιάνει: τα box scores είναι με λατινικά) */
export function matchGblPlayer(roster, who) {
  const words = norm(who).split(' ').filter(Boolean);
  if (!words.length) return [];
  return roster.filter(p => nameHit(p.name, words));
}

/** τιμή στατιστικού από γραμμή παίκτη του box score GBL (esake.gr) */
export function gblPropValue(stat, p) {
  const reb = p.reb ?? ((p.oreb || 0) + (p.dreb || 0));
  return stat === 'pts' ? p.pts : stat === 'reb' ? reb : stat === 'ast' ? p.ast : stat === '3pm' ? p.f3m : stat === 'pr' ? p.pts + reb : stat === 'pa' ? p.pts + p.ast : p.pir;
}
/** η γραμμή ενός παίκτη στο box score ενός αγώνα (ή null αν δεν αγωνίστηκε) */
export function gblBoxLine(box, key) {
  for (const t of box?.teams || []) for (const p of t.players || []) if ((p.pid || p.name) === key) return (p.secs || 0) > 0 ? p : null;
  return null;
}
/** σύντομο όνομα ομάδας GBL για τις σελίδες («ΠΑΝΑΘΗΝΑΪΚΟΣ AKTOR» → «Παναθηναϊκός») */
export const shortNameGbl = full => shortName(full);
