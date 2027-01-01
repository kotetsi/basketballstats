import { consensusProbability } from './core.mjs';
import { absenceMinutes } from '../engine/absence.mjs';
// Player props: στατιστικό μοντέλο (λεπτά × ρυθμός ανά λεπτό, αρνητική διωνυμική κατανομή) και σύγκριση με αποδόσεις
// αδειοδοτημένων bookmakers. Καθαρές συναρτήσεις: ίδιος κώδικας στο build, στα tests και στο backtest.
//   γραμμή αγώνα (data/cache.json players[].g): r[0] αγωνιστική, r[7] δευτερόλεπτα, r[8] πόντοι, r[11] τρίποντα εύστοχα,
//   r[15]+r[16] ριμπάουντ (επιθ.+αμυντ.), r[17] ασίστ, r[18] κλεψίματα, r[20] κοψίματα, r[19] λάθη

export const STATS = {
  pts: r => r[8], reb: r => r[15] + r[16], ast: r => r[17], fg3: r => r[11],
  pr: r => r[8] + r[15] + r[16], pa: r => r[8] + r[17], pra: r => r[8] + r[15] + r[16] + r[17], ar: r => r[15] + r[16] + r[17],
};
// ονόματα αγορών του OddsPapi → δικό μας κλειδί (μόνο ολόκληρος ο αγώνας, με παράταση)
const MARKET = {
  'Points': 'pts', 'Rebounds': 'reb', 'Assists': 'ast', '3 Point FG': 'fg3', 'Points + Rebounds': 'pr', 'Points + Assists': 'pa',
  'Points + Assists + Rebounds': 'pra', 'Assists + Rebounds': 'ar',
};
export function statOfMarket(name) {
  const m = /^Over Under Player (.+) \(incl\. overtime\)$/.exec(String(name || ''));
  return m ? MARKET[m[1]] || null : null;
}

// Παράμετροι μοντέλου (επιλεγμένες με backtest στους αγώνες της σεζόν: scripts/props-backtest.mjs)
export const PARAMS = {
  normMix: 0.5,    // P(over) = μίξη αρνητικής διωνυμικής και κανονικής (01/01/2027: η NB είναι πολύ «στραβή» και υποτιμούσε το over ~3,5 μονάδες)
  minHalf: 3,      // λεπτά: εκθετικός μέσος όρος, «μισή ζωή» 3 αγώνες (οι πιο πρόσφατοι μετράνε περισσότερο)
  rateHalf: 8,     // ρυθμός ανά λεπτό: μισή ζωή 8 αγώνες
  prior: 40,       // shrinkage του ρυθμού προς τον μέσο όρο της λίγκας: «ψεύτικα» λεπτά
  minSd: 8,        // αβεβαιότητα λεπτών (λεπτά)
  // διόρθωση βαθμονόμησης (logit): στις αγωνιστικές 11–12 (1.383 γραμμές) το μοντέλο έδινε over 44,4% ενώ βγήκε 48,7% ⇒ σχεδόν μόνο under.
  // Μετατόπιση εκτιμημένη χωριστά σε κάθε αγωνιστική (0,12 και 0,22) και ελέγχθηκε στην άλλη.
  // 22/11/2026, μετά το xPTS (scripts/props-calshift-eval.mjs, 4.179 γραμμές Stoiximan/Superbet με αποτέλεσμα, αγων. 9–13):
  // καλύτερη μετατόπιση 0,04 (0,02 στις μονές, 0,07 στις ζυγές αγωνιστικές)· log-loss μοντέλου 0,6853 → 0,6840, μείξης 0,6812 → 0,6798.
  calShift: 0.04,
  // ανώτατη απόδοση για πρόταση αξίας: η διόρθωση κλίσης (cal, a≈0,47) εκτιμήθηκε σε κύριες γραμμές (πιθανότητα ~35–65%) και
  // «σπρώχνει» κάθε πιθανότητα προς το 50%. Σε ακραίες γραμμές δίνει παράλογες τιμές (10/12/2026: 178 overs της bet365 @26–36
  // σε γραμμές ~2× την προβολή, «αξία» έως +431%, π.χ. 44,5 πόντοι με προβολή 21). Η βαθμονόμηση εκεί δεν έχει μετρηθεί ποτέ.
  // Όριο 4 δεν έφτανε: οι κλίμακες γραμμών της bet365 @3,2–3,9 έβγαιναν ακόμα +40–54% (π.χ. over 0,5 τρίποντα @3,65 με προβολή 0,35).
  // 3,0 = πιθανότητα αγοράς ≥ ~33%, το εύρος των κύριων γραμμών.
  maxPrice: 3,
  blend: 0.5,      // τελική πιθανότητα = blend·μοντέλο + (1−blend)·αγορά χωρίς vig (η αγορά ξέρει πράγματα που δεν ξέρουμε)
  share: 0.45,     // ποσοστό των λεπτών μιας νέας απουσίας που πάει στους συμπαίκτες (backtest)
  disp: { pts: 3, reb: 1, ast: 1, fg3: 1.15, pr: 2, pa: 2, pra: 2, ar: 1 },  // υπερδιασπορά (var/mean) για δεδομένα λεπτά
  // πλαίσιο αγώνα: προβλεπόμενοι πόντοι της ομάδας (Game Predictor) / μέσοι πόντοι της ομάδας στους αγώνες του παίκτη, ^ctxPow.
  // Backtest 2026-27 (walk-forward προβλέψεις αγώνων): πόντοι MAE 4,30 → 4,29, log-lik −2,996 → −2,994· στα ριμπάουντ χειροτερεύει, γι' αυτό μόνο εδώ.
  // on/off συμπαικτών (onoffFactor): backtest αγωνιστικών 1–11 2026-27 (scripts/props-onoff-backtest.mjs), 899 εμφανίσεις με απόντα βασικό·
  // χωρίς shrinkage χειροτερεύει όλα τα stats (log-lik −0,01 έως −0,03), με ισχυρό shrinkage ±0,001 = θόρυβος. Ανενεργό (∞) μέχρι να υπάρξει δείγμα.
  onoffK: Infinity,
  ctxPow: 0.5, ctxStats: ['pts', 'ast', 'fg3', 'pa', 'pra'],
  // xPTS (src/odds/xpts.mjs): στο ιστορικό του παίκτη οι πόντοι από σουτ και τα τρίποντα «διορθώνονται για τύχη» κατά xLam
  // προς τους αναμενόμενους από τις ζώνες των σουτ του: ευστοχία ζώνης = (παίκτης + xK·λίγκα) / (προσπάθειες + xK), ώστε οι
  // πραγματικά καλοί σουτέρ να κρατούν μέρος της ικανότητάς τους. Backtest 2026-27 (scripts/props-xpts-backtest.mjs, 1.934 προβλέψεις):
  // πόντοι MAE 4,290 → 4,268, log-lik −2,9931 → −2,9884· τρίποντα MAE 0,817 → 0,805, log-lik −1,2089 → −1,1946·
  // ίδια βελτίωση χωριστά σε μονές και ζυγές αγωνιστικές (xK = ∞, μόνο λίγκα, βγάζει πρακτικά τα ίδια).
  // Ο αγώνας-στόχος και τα «τελευταία 5» μένουν πάντα τα πραγματικά.
  xLam: 0.75, xK: 150,
};

const ew = (xs, half) => { let s = 0, w = 0; xs.forEach((x, i) => { const k = Math.pow(0.5, (xs.length - 1 - i) / half); s += k * x; w += k; }); return w ? s / w : null; };

/** πρόβλεψη για έναν παίκτη: rows = αγώνες που έπαιξε (χρονολογικά), prior = ρυθμός ανά λεπτό της λίγκας για το stat
 *  minutes: προαιρετικά δοσμένα λεπτά (π.χ. μετά από ανακατανομή λόγω απουσίας) */
export function project(rows, stat, { prior = 0, minutes = null, teamPts = null, xrows = null, P = PARAMS } = {}) {
  const pl = rows.filter(r => r[7] > 0);
  if (pl.length < 3) return null;
  // xrows: οι ίδιες γραμμές «διορθωμένες για τύχη» (xPTS), μόνο για τον ρυθμό· τα last μένουν τα πραγματικά
  const xp = xrows && xrows.length === rows.length ? xrows.filter(r => r[7] > 0) : pl;
  const mins = pl.map(r => r[7] / 60), xs = xp.map(STATS[stat]), real = pl.map(STATS[stat]);
  const m = minutes ?? ew(mins, P.minHalf);
  // ρυθμός: σταθμισμένος (με χρόνο και πρόσφατη φόρμα) λόγος, με shrinkage προς τον ρυθμό της λίγκας
  let sx = 0, sm = 0; pl.forEach((r, i) => { const k = Math.pow(0.5, (pl.length - 1 - i) / P.rateHalf); sx += k * xs[i]; sm += k * mins[i]; });
  const rate = (sx + P.prior * prior) / (sm + P.prior);
  let ctx = 1;
  if (teamPts > 0 && P.ctxPow && (P.ctxStats || []).includes(stat)) {
    const avg = pl.reduce((q, r) => q + (r[4] || 0), 0) / pl.length;
    if (avg > 40) ctx = Math.pow(Math.min(1.15, Math.max(0.85, teamPts / avg)), P.ctxPow);
  }
  const mu = Math.max(0.05, rate * m * ctx);
  const v = ((P.disp[stat] || 1.5) * mu + (rate * P.minSd) ** 2) * ctx;
  return { min: m, rate, mu, var: v, ctx, n: pl.length, last: real.slice(-5), lastMin: mins.slice(-5) };
}

// αρνητική διωνυμική (mean μ, variance v > μ)· Poisson όταν v ≤ μ
function logGamma(z) { const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z); z -= 1; let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i); const t = z + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x); }
export function pmf(k, mu, v) {
  if (v <= mu * 1.0001) return Math.exp(k * Math.log(mu) - mu - logGamma(k + 1));
  const r = mu * mu / (v - mu), p = r / (r + mu);
  return Math.exp(logGamma(k + r) - logGamma(r) - logGamma(k + 1) + r * Math.log(p) + k * Math.log(1 - p));
}
/** P(X > line) για μισή γραμμή (π.χ. 13.5 → X ≥ 14) */
const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
export function pOverNB(mu, v, line) {
  const kmax = Math.floor(line); let c = 0;
  for (let k = 0; k <= kmax; k++) c += pmf(k, mu, v);
  return Math.min(1, Math.max(0, 1 - c));
}
/** P(X > line): μίξη NB και κανονικής με διόρθωση συνέχειας (PARAMS.normMix, 0 = μόνο NB) */
export function pOver(mu, v, line, mix = PARAMS.normMix) {
  const nb = pOverNB(mu, v, line);
  if (!mix || !(v > 0)) return nb;
  const z = (Math.floor(line) + 0.5 - mu) / Math.sqrt(v), no = 1 - 0.5 * (1 + erf(z / Math.SQRT2));
  return Math.min(1, Math.max(0, (1 - mix) * nb + mix * no));
}

/** πιθανότητα αγοράς χωρίς το περιθώριο του bookmaker (κανονικοποίηση των δύο implied) */
/** διόρθωση κλίσης του engine από το data/predictions/props-calib.json (scripts/props-calib.mjs), μόνο αν είναι λογική */
export function liveCal(report) {
  const c = report?.live_cal; if (!c) return null;
  return c.n >= 1000 && c.a >= 0.2 && c.a <= 1.2 && Math.abs(c.c) <= 0.5 ? { a: c.a, c: c.c } : null;
}

export function noVig(over, under) {
  if (!(over > 1 && under > 1)) return null;
  const a = 1 / over, b = 1 / under;
  return { over: a / (a + b), under: b / (a + b), margin: a + b - 1 };
}
/** αναμενόμενη απόδοση ανά 1 μονάδα: P·απόδοση − 1 */
export const ev = (p, price) => p * price - 1;

/** «Pajola, Alessandro» / «PAJOLA, ALESSANDRO» → ίδιο κλειδί (χωρίς τόνους/σύμβολα) */
export const nameKey = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z, ]/g, '').replace(/\s+/g, ' ').trim()
  .replace(/ (JR|SR|II|III|IV|V)(?=,|$)/g, '').replace(/\s+,/g, ',');   // «BALDWIN IV, WADE» = «BALDWIN, WADE» (01/12/2026)
/** αντιστοίχιση ονόματος του παρόχου με παίκτη της ομάδας: ακριβές «ΕΠΩΝΥΜΟ, ΟΝΟΜΑ», αλλιώς μοναδικό επώνυμο */
export function matchPlayer(name, roster) {
  const k = nameKey(name), last = k.split(',')[0].trim();
  const ex = roster.filter(p => nameKey(p.n) === k); if (ex.length === 1) return ex[0];
  const ini = (k.split(',')[1] || '').trim()[0];
  // μόνο επώνυμο: αν ο πάροχος δίνει μικρό όνομα, πρέπει να ταιριάζει και το αρχικό (αλλιώς Wade Baldwin → Patrick Baldwin)
  const ln = roster.filter(p => nameKey(p.n).split(',')[0].trim() === last); if (ln.length === 1 && (!ini || (nameKey(ln[0].n).split(',')[1] || '').trim()[0] === ini)) return ln[0];
  const li = ln.filter(p => (nameKey(p.n).split(',')[1] || '').trim()[0] === ini); return li.length === 1 ? li[0] : null;
}

/** ανακατανομή λεπτών όταν λείπουν παίκτες: τα λεπτά του απόντα πάνε στους συμπαίκτες ίδιας θέσης
 *  (Guard/Forward/Center), αναλογικά με τα λεπτά τους, με όριο 36′. Το 25% πάει σε όλη την ομάδα (αλλαγές ρόλων).
 *  outCodes: όλοι οι απόντες (δεν παίρνουν λεπτά)· fromCodes: όσων τα λεπτά μοιράζονται (οι «νέες» απουσίες) */
export function redistribute(team, outCodes, cap = 36, fromCodes = outCodes) {
  const out = new Set(outCodes), from = new Set(fromCodes), M = Object.fromEntries(team.map(p => [p.c, out.has(p.c) ? 0 : p.min]));
  for (const a of team.filter(p => from.has(p.c) && p.min > 0)) {
    const avail = team.filter(p => !out.has(p.c) && p.min > 0);
    const same = avail.filter(p => p.pos === a.pos), pools = [[same.length ? same : avail, 0.75], [avail, 0.25]];
    for (const [pool, share] of pools) {
      let left = a.min * share;
      for (let it = 0; it < 4 && left > 0.01; it++) {
        const open = pool.filter(p => M[p.c] < cap), tot = open.reduce((s, p) => s + M[p.c], 0); if (!tot) break;
        let used = 0; for (const p of open) { const add = Math.min(cap - M[p.c], left * M[p.c] / tot); M[p.c] += add; used += add; }
        left -= used;
      }
    }
  }
  return M;
}

/** on/off: συντελεστής του ρυθμού ανά λεπτό ενός παίκτη όταν λείπουν οι absent (από τα splits του play-by-play).
 *  sp = { tot:[8] } ή { q:[5][8] }, w:{ code:[8] } με [secs, pts, reb, ast, fg3, stl, blk, tov].
 *  Ρυθμός χωρίς τον x = (stat χωρίς x + K·ρυθμός συνολικά) / (λεπτά χωρίς x + K): shrinkage K λεπτών προς τον συνολικό ρυθμό. */
const SPI = { pts: [1], reb: [2], ast: [3], fg3: [4], pr: [1, 2], pa: [1, 3], pra: [1, 2, 3], ar: [2, 3] };
export function onoffFactor(sp, absent, stat, K = PARAMS.onoffK, lim = [0.75, 1.35]) {
  if (!sp || !absent?.length || !(K < Infinity)) return 1;
  const tot = sp.tot || sp.q?.reduce((a, r) => a.map((v, j) => v + r[j]), new Array(8).fill(0));
  const val = v => SPI[stat].reduce((s, j) => s + v[j], 0);
  if (!tot || tot[0] < 600) return 1;
  const all = val(tot) / (tot[0] / 60); if (!(all > 0)) return 1;
  let f = 1;
  for (const x of absent) {
    const w = sp.w?.[x]; if (!w) continue;                       // ποτέ μαζί: τα «χωρίς» = όλα, κανένα σήμα
    const offMin = (tot[0] - w[0]) / 60, offX = val(tot) - val(w);
    f *= ((Math.max(0, offX) + K * all) / (Math.max(0, offMin) + K)) / all;
  }
  return Math.min(lim[1], Math.max(lim[0], f));
}

/** λεπτά ομάδας για τον επόμενο αγώνα.
 *  team: [{c, pos, pl: αγώνες που έπαιξε (χρονολογικά)}], out: απόντες, fresh: όσοι από αυτούς έπαιξαν στον τελευταίο αγώνα.
 *  Τα λεπτά μιας νέας απουσίας μοιράζονται στους συμπαίκτες (redistribute). Στο backtest, η μεταφορά του ~45% των λεπτών
 *  του απόντα έδωσε τη μικρότερη απόκλιση (4,87 → 4,63 λεπτά σε αγώνες με απόντα βασικό): το υπόλοιπο «χάνεται» σε
 *  αλλαγές ρόλων, ρυθμό και παίκτες που δεν έπαιζαν. Οι παλιές απουσίες φαίνονται ήδη στα πρόσφατα λεπτά των άλλων. */
export function teamMinutes(team, out, fresh, P = PARAMS) {
  const base = {};
  for (const p of team) base[p.c] = p.pl.length ? ew(p.pl.map(r => r[7] / 60), P.minHalf) : 0;
  const adj = team.map(p => ({ c: p.c, pos: p.pos, min: fresh.has(p.c) ? base[p.c] * P.share : base[p.c] }));
  return { base, M: redistribute(adj, [...out], 36, [...fresh].filter(c => base[c] > 0)) };
}

/** εξαγωγή player props από την απάντηση /odds του OddsPapi για έναν bookmaker (markets = bookmakerOdds[slug].markets) */
export function extractProps(markets, meta) {
  const out = [];
  for (const [mid, mk] of Object.entries(markets || {})) {
    const md = meta.markets?.[mid]; const stat = statOfMarket(md?.name); if (!stat || md.line == null) continue;
    const side = {}; for (const o of md.outcomes || []) side[o.id] = /^over$/i.test(o.name) ? 'over' : /^under$/i.test(o.name) ? 'under' : null;
    const by = {};
    for (const [oid, oc] of Object.entries(mk.outcomes || {})) {
      const s = side[oid]; if (!s) continue;
      for (const [pid, pe] of Object.entries(oc.players || {})) {
        if (pid === '0' || pe.active === false || !(pe.price > 1)) continue;
        const x = (by[pid] ||= { playerId: String(pid), name: pe.playerName || null, stat, line: +md.line });
        x[s] = pe.price; x.upd = [x.upd, pe.changedAt].filter(Boolean).sort().pop() || null;
      }
    }
    for (const x of Object.values(by)) if (x.over || x.under) out.push(x);
  }
  return out;
}

/** ρυθμός ανά λεπτό της λίγκας ανά stat (prior για το shrinkage) */
export function leaguePriors(players) {
  const out = {};
  for (const s of Object.keys(STATS)) { let x = 0, m = 0; for (const p of players) for (const r of p.g || []) if (r[7] > 0) { x += STATS[s](r); m += r[7] / 60; } out[s] = m ? x / m : 0; }
  return out;
}

/** ρόστερ ομάδας για τον επόμενο αγώνα: αγώνες που έπαιξε ο καθένας, κατάσταση, απουσίες και λεπτά (με ανακατανομή) */
function teamRoster(t, { players, FX, inj, teamGames, adj = null }) {
  const lastTeam = Math.max(0, ...(teamGames[t] || []));
  const roster = players.filter(p => p.t.split(';').pop() === t).map(p => {
    const pl = p.g.filter(r => r[7] > 0).sort((x, y) => x[0] - y[0]);
    const st = FX[p.c]?.status || 'playing', isOut = inj[p.c]?.m === 1 || st === 'injured' || st === 'rest';
    // νέα απουσία = έπαιξε στον τελευταίο αγώνα της ομάδας (αλλιώς η απουσία του ήδη «φαίνεται» στα λεπτά των άλλων)
    const fresh = isOut && pl.length > 0 && pl[pl.length - 1][0] === lastTeam;
    return { ...p, pl, px: adj ? adj(pl, p.c) : null, pos: FX[p.c]?.pos || 'Forward', st, isOut, fresh };
  });
  const TM = teamMinutes(roster, new Set(roster.filter(p => p.isOut).map(p => p.c)), new Set(roster.filter(p => p.fresh).map(p => p.c)));
  for (const p of roster) p.min = TM.base[p.c];
  return { roster, M: TM.M };
}

/** λεπτά του engine με μοίρασμα απουσιών: Map(c → { min, base, gain }). gain = ποσοστό αύξησης, μόνο όταν υπάρχει νέα απουσία */
export function engineMinutes(roster, emin) {
  const L = roster.filter(p => p.pl.length && (emin.get(p.c) || p.isOut)).map(p => { const e = emin.get(p.c);
    return { c: p.c, pos: p.pos, p: p.isOut ? 0 : e.p, cond: e ? e.cond : p.min, avg: p.pl.reduce((s, r) => s + r[7], 0) / p.pl.length / 60, out: p.isOut, fresh: p.fresh }; });
  const M = absenceMinutes(L), news = L.some(x => x.out && x.fresh && x.avg >= 10);
  return new Map(L.filter(x => !x.out && x.cond > 0).map(x => [x.c, { min: M.get(x.c), base: x.cond, gain: news ? +(M.get(x.c) / x.cond - 1).toFixed(3) : 0 }]));
}

/** Prop Analyzer: πρόβλεψη (μέση τιμή, διασπορά) για κάθε stat και κάθε παίκτη των ομάδων που παίζουν,
 *  με τα ίδια λεπτά (και ανακατανομή για απουσίες) που χρησιμοποιεί και η σελίδα value.
 *  Επιστρέφει { [code]: { t, st, out, min, base, pj: { stat: [mu, var] } } }· out = εκτός (χωρίς πρόβλεψη) */
export function nextProjections(teams, { players, fx = [], inj = {}, teamGames = {}, priors, ctx = {}, adj = null, emin = null }) {
  const FX = Object.fromEntries(fx.map(p => [p.c, p])), out = {};
  for (const t of teams) {
    const { roster, M } = teamRoster(t, { players, FX, inj, teamGames, adj }), E = emin ? engineMinutes(roster, emin) : null;
    for (const p of roster) {
      if (!p.pl.length) continue;
      const min = p.isOut ? 0 : M[p.c], pj = {};
      if (!p.isOut && min > 0 && p.pl.length >= 3) for (const s of Object.keys(STATS)) { const pr = project(p.pl, s, { prior: priors[s], minutes: min, teamPts: ctx[t], xrows: p.px }); if (pr) pj[s] = [+pr.mu.toFixed(3), +pr.var.toFixed(3)]; }
      out[p.c] = { t, st: p.st, out: p.isOut, min: +(min || 0).toFixed(1), base: +(p.min || 0).toFixed(1), pj, ...(E?.get(p.c) && !p.isOut ? { em: E.get(p.c) } : {}) };
    }
  }
  return out;
}

/** άμυνα ανά θέση: πόσα δίνει κάθε ομάδα ανά αγώνα σε παίκτες κάθε θέσης (Guard/Forward/Center), ανά stat,
 *  με κατάταξη 1 = δίνει τα περισσότερα (ευκολότερο ματσάρισμα) και μέσο όρο λίγκας.
 *  posOf: code → θέση. Επιστρέφει { teams: { T: { pos: { stat: [ανά αγώνα, κατάταξη] } } }, avg: { pos: { stat } }, n } */
export function defenseVsPos(players, posOf) {
  const S = {}, G = {};
  for (const p of players) {
    const pos = posOf(p); if (!pos) continue;
    for (const r of p.g || []) {
      if (!(r[7] > 0)) continue;
      const o = r[2]; (G[o] ||= new Set()).add(r[0]);
      const x = ((S[o] ||= {})[pos] ||= {});
      for (const [s, f] of Object.entries(STATS)) x[s] = (x[s] || 0) + f(r);
    }
  }
  const teams = {}, avg = {}, POS = ['Guard', 'Forward', 'Center'];
  for (const [o, by] of Object.entries(S)) { teams[o] = {}; for (const pos of POS) { teams[o][pos] = {}; for (const s of Object.keys(STATS)) teams[o][pos][s] = [+((by[pos]?.[s] || 0) / G[o].size).toFixed(2), 0]; } }
  for (const pos of POS) {
    avg[pos] = {};
    for (const s of Object.keys(STATS)) {
      const L = Object.keys(teams).sort((a, b) => teams[b][pos][s][0] - teams[a][pos][s][0]);
      L.forEach((o, i) => { teams[o][pos][s][1] = i + 1; });
      avg[pos][s] = +(L.reduce((a, o) => a + teams[o][pos][s][0], 0) / Math.max(1, L.length)).toFixed(2);
    }
  }
  return { teams, avg, n: Object.keys(teams).length };
}

/** ποσοστό επιτυχίας μιας γραμμής: over/under/push (push μόνο σε ακέραια γραμμή) */
export function hitRate(values, line) {
  let over = 0, under = 0, push = 0;
  for (const v of values) { if (v > line) over++; else if (v < line) under++; else push++; }
  const n = values.length;
  return { n, over, under, push, rate: n - push ? over / (n - push) : null };
}

/** value στα player props ενός αγώνα.
 *  game: { gid, h, a, books: latest.games[gid].books }, players: data/cache.json players, fx: fantasy players (status, pos),
 *  inj: { [code]: {m:1|0} }, teamGames: { [team]: [rounds που έχει παίξει η ομάδα] }, jur: χώρα αδειοδότησης */
// engine (προαιρετικό): (c, stat, { minAdj, minBase }) → [mean, var] από το κοινό engine (src/engine/betting.mjs engineDist) ή null.
// Όταν δίνει κατανομή, η γραμμή χρησιμοποιεί αυτήν (χωρίς το calShift, που βαθμονομήθηκε για το παλιό μοντέλο) και src = 'engine'.
export function gameProps({ h, a, books }, { players, fx = [], inj = {}, teamGames = {}, jur, priors, minEv = 0.08, ctx = {}, adj = null, engine = null, cal = null, ctxf = null, emin = null }) {
  const FX = Object.fromEntries(fx.map(p => [p.c, p]));
  const teams = {}, absences = [];
  for (const t of [h, a]) {
    teams[t] = teamRoster(t, { players, FX, inj, teamGames, adj });
    if (emin) teams[t].E = engineMinutes(teams[t].roster, emin);
    for (const p of teams[t].roster.filter(p => p.fresh && p.min > 0)) absences.push({ c: p.c, n: p.n, t, min: p.min });
  }
  const rows = [];
  for (const [bk, B] of Object.entries(books || {})) {
    if (jur && !(B.lic || []).includes(jur)) continue;
    for (const x of B.props || []) {
      let p = null, t = null;
      for (const tt of [h, a]) { p = matchPlayer(x.name, teams[tt].roster); if (p) { t = tt; break; } }
      if (!p || p.isOut || p.pl.length < 3) continue;
      // λεπτά: με το engine, το μοίρασμα abs-min-1 πάνω στα δικά του λεπτά (μόνο για στατιστικά του engine)· αλλιώς το παλιό redistribute
      const em = engine ? teams[t].E?.get(p.c) : null; let min = em ? em.min : teams[t].M[p.c], base = em ? em.base : p.min; if (!(min > 0)) continue;
      let ed = engine ? engine(p.c, x.stat, { minAdj: min, minBase: base }) : null;
      if (em && !ed) { min = teams[t].M[p.c]; base = p.min; if (!(min > 0)) continue; }
      if (ed && ctxf) { const f = ctxf(p.c, t, t === h ? a : h, x.stat, t === h); if (f !== 1) ed = [ed[0] * f, ed[1] * f]; }
      const pr = ed ? { mu: ed[0], var: ed[1], last: p.pl.slice(-5).map(STATS[x.stat]), n: p.pl.length } : project(p.pl, x.stat, { prior: priors[x.stat], minutes: min, teamPts: ctx[t], xrows: p.px }); if (!pr) continue;
      const po0 = Math.min(Math.max(pOver(pr.mu, pr.var, x.line), 1e-4), 1 - 1e-4), po = ed ? (cal ? 1 / (1 + Math.exp(-(cal.a * Math.log(po0 / (1 - po0)) + cal.c))) : po0) : 1 / (1 + Math.exp(-(Math.log(po0 / (1 - po0)) + PARAMS.calShift))), nv = noVig(x.over, x.under);
      const row = { c: p.c, n: p.n, t, stat: x.stat, line: x.line, book: bk, title: B.title, over: x.over || null, under: x.under || null,
        p: +po.toFixed(4), mkt: nv ? +nv.over.toFixed(4) : null, mu: +pr.mu.toFixed(2), sd: +Math.sqrt(pr.var).toFixed(2), min: +min.toFixed(1), base: +base.toFixed(1), gain: ed && em ? em.gain : 0,
        avg: +(p.pl.reduce((s, r) => s + STATS[x.stat](r), 0) / p.pl.length).toFixed(1), last: pr.last, gp: pr.n, st: p.st, upd: x.upd || B.upd || null, src: ed ? 'engine' : 'props-v1' };
      row.evO = x.over ? +ev(po, x.over).toFixed(4) : null; row.evU = x.under ? +ev(1 - po, x.under).toFixed(4) : null;
      rows.push(row);
    }
  }
  // καλύτερη τιμή ανά (παίκτης, stat, γραμμή, πλευρά) ανάμεσα στους bookmakers
  const best = {};
  for (const r of rows) for (const side of ['over', 'under']) {
    const price = r[side]; if (!price) continue;
    const k = `${r.c}|${r.stat}|${r.line}|${side}`, e = side === 'over' ? r.evO : r.evU;
    if (!best[k] || price > best[k].price) best[k] = { ...r, side, price, evModel: e, pm: side === 'over' ? r.p : 1 - r.p, books: [] };
  }
  for (const r of rows) for (const side of ['over', 'under']) { const b = best[`${r.c}|${r.stat}|${r.line}|${side}`]; if (b && r[side]) b.books.push([r.title, r[side]]); }
  // Market benchmark: median of de-vigged Over probabilities from distinct books,
  // when at least one book quotes both sides at the exact same player/market/line (marketBooks = πόσα).
  const marketQuotes = new Map();
  for (const r of rows) {
    if (r.mkt == null) continue;
    const k = `${r.c}|${r.stat}|${r.line}`;
    const q = (marketQuotes.get(k) || []);
    if (!q.some(x => x.book === r.book)) q.push({ book: r.book, probability: r.mkt });
    marketQuotes.set(k, q);
  }
  const marketByKey = new Map([...marketQuotes].map(([k, q]) => [k, consensusProbability(q, 1)]));   // και ένα book αρκεί: έτσι μετριέται η μείξη στο engine-market-eval (κάθε book με τη δική του αγορά)
  const all = Object.values(best);
  for (const b of all) {
    const market = marketByKey.get(`${b.c}|${b.stat}|${b.line}`);
    b.mkt = market?.probability ?? null;
    b.marketBooks = market?.books ?? 0;
    b.marketSpread = market?.spread ?? null;
    b.modelEdgePP = market ? +(100 * (b.pm - (b.side === 'over' ? market.probability : 1 - market.probability))).toFixed(2) : null;
    b.modelEv = +ev(b.pm, b.price).toFixed(4);
    const pmk = b.mkt == null ? null : b.side === 'over' ? b.mkt : 1 - b.mkt;
    b.pb = pmk == null ? b.pm : PARAMS.blend * b.pm + (1 - PARAMS.blend) * pmk;   // συντηρητική πιθανότητα
    b.ev = pmk == null ? null : +ev(b.pb, b.price).toFixed(4);   // χωρίς πιθανότητα αγοράς (μονόπλευρη γραμμή) δεν υπολογίζεται αξία (27/12/2026)
    b.flags = [];
    if (b.st === 'doubtful') b.flags.push('doubtful');
    if (b.gp < 5) b.flags.push('sample');
    if (b.mkt != null && Math.abs((b.side === 'over' ? b.mkt : 1 - b.mkt) - b.pm) > 0.2) b.flags.push('gap');   // μεγάλη διαφωνία με την αγορά: πιθανή είδηση που δεν ξέρουμε
    if (Math.abs(b.min - b.base) >= 2) b.flags.push('minutes');
    if (b.gain >= 0.12) b.flags.push('absence');   // κερδίζει ≥ 12% λεπτά επειδή λείπει συμπαίκτης: το μοντέλο τον υποτιμά ακόμα (βλ. scripts/absence-props-eval.mjs)
    if (b.price >= PARAMS.maxPrice) b.flags.push('longshot');   // εκτός του εύρους όπου μετρήθηκε η βαθμονόμηση: ποτέ πρόταση αξίας
  }
  const value = all.filter(b => b.ev != null && b.ev >= minEv && !b.flags.includes('doubtful') && !b.flags.includes('longshot')).sort((x, y) => y.ev - x.ev);
  const shifts = Object.entries(teams).flatMap(([t, T]) => T.roster.filter(p => !p.isOut && T.M[p.c] - p.min >= 0.5).map(p => ({ c: p.c, n: p.n, t, base: +p.min.toFixed(1), adj: +T.M[p.c].toFixed(1) }))).sort((x, y) => (y.adj - y.base) - (x.adj - x.base));
  return { rows, best: all, value, absences, shifts };
}

// ---- παρακολούθηση: κάθε γραμμή που είδαμε (τελευταία τιμή πριν από τον αγώνα) και το αποτέλεσμα μετά τον αγώνα.
// Έτσι μετράμε ποιος είχε δίκιο, το μοντέλο ή η αγορά, και πόσο θα είχαν αποδώσει οι επιλογές value.
// γραμμή: [gid, round, code, stat, line, overPrice, underPrice, pModelOver, pMarketOver, firstSeen, lastSeen, actual|null|'void']
export function trackUpdate(track, gid, round, best, ts) {
  const L = (track.lines ||= {});
  for (const b of best) {
    const k = `${gid}|${b.c}|${b.stat}|${b.line}`, x = (L[k] ||= [gid, round, b.c, b.stat, b.line, null, null, null, null, ts, ts, null]);
    if (b.side === 'over') x[5] = b.price; else x[6] = b.price;
    x[7] = +(b.side === 'over' ? b.pm : 1 - b.pm).toFixed(4); x[8] = b.mkt; x[10] = ts;
  }
  return track;
}
/** αποτέλεσμα: η τιμή του stat στον αγώνα της αγωνιστικής (void αν δεν έπαιξε) */
export function trackSettle(track, players, doneRounds) {
  const P = Object.fromEntries(players.map(p => [p.c, p]));
  for (const x of Object.values(track.lines || {})) {
    if (x[11] != null || !doneRounds.has(x[1])) continue;
    const row = P[x[2]]?.g.find(r => r[0] === x[1]);
    x[11] = row && row[7] > 0 ? STATS[x[3]](row) : 'void';
  }
  return track;
}
/** σύνοψη: βαθμονόμηση μοντέλου/αγοράς και απόδοση των επιλογών value (1 μονάδα ανά επιλογή) */
export function trackSummary(track, P = PARAMS, minEv = 0.08) {
  const S = { lines: 0, overRate: 0, model: 0, market: 0, brierModel: 0, brierMarket: 0, picks: 0, won: 0, profit: 0, pending: 0 };
  for (const x of Object.values(track.lines || {})) {
    const [, , , , line, po, pu, pm, mk0, , , y] = x;
    // ίδιοι κανόνες με το value του gameProps: πιθανότητα αγοράς υποχρεωτική, απόδοση < maxPrice, η πλευρά με το μεγαλύτερο EV.
    // Παλιές γραμμές χωρίς αποθηκευμένη αγορά: χωρίς γκανιότα από τις δύο τιμές της γραμμής. Ως 27/12/2026 μετρούσαν και
    // ακραίες/μονόπλευρες γραμμές που δεν προτάθηκαν ποτέ («6.213 επιλογές, ROI −48%»).
    const mk = mk0 ?? noVig(po, pu)?.over ?? null, pb = mk == null ? null : P.blend * pm + (1 - P.blend) * mk;
    const eo = pb != null && po && po < P.maxPrice ? pb * po - 1 : -1, eu = pb != null && pu && pu < P.maxPrice ? (1 - pb) * pu - 1 : -1;
    const side = Math.max(eo, eu) < minEv ? null : eo >= eu ? 'over' : 'under';
    if (y == null) { if (side) S.pending++; continue; }
    if (y === 'void') continue;
    const o = y > line ? 1 : 0;
    if (mk != null) { S.lines++; S.overRate += o; S.model += pm; S.market += mk; S.brierModel += (pm - o) ** 2; S.brierMarket += (mk - o) ** 2; }
    if (side) { S.picks++; const w = side === 'over' ? o : 1 - o; S.won += w; S.profit += w ? (side === 'over' ? po : pu) - 1 : -1; }
  }
  if (S.lines) for (const k of ['overRate', 'model', 'market', 'brierModel', 'brierMarket']) S[k] /= S.lines;
  S.roi = S.picks ? S.profit / S.picks : null;
  return S;
}
