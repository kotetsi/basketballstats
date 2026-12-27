// Μοίρασμα λεπτών όταν λείπουν παίκτες (28/12/2026, abs-min-1). Διόρθωση πάνω στα λεπτά «αν παίξει» του hurdle.
//  * νέα απουσία = εκτός τώρα, αλλά έπαιξε στον τελευταίο αγώνα της ομάδας (οι παλιές φαίνονται ήδη στα λεπτά των άλλων)
//  * έλλειμμα = 200 − Σ (p × λεπτά) όσων δεν είναι εκτός: αρνητικό όταν γύρισαν παίκτες, άρα κόβει λεπτά
// Συντελεστές: ελάχιστα τετράγωνα στις E2020–E2025 (37.300 γραμμές). Η E2026 δεν χρησιμοποιήθηκε. Αναπαραγωγή: scripts/absence-minutes-fit.py
const posG = pos => { const q = String(pos || '').toLowerCase(); return q.startsWith('g') ? 'G' : q.startsWith('c') ? 'C' : 'F'; };
export const ABSENCE_VERSION = 'abs-min-1';
export const COEF = Object.freeze([-0.0457, 0.1375, -0.3485, 0.1606, 0.5296, 0.2281, -1.055]);
const MIN_COND = 5, REG_AVG = 10, MAX = 38;

/** team: [{ c, pos, p (P(παίζει), με την κατάσταση μέσα), cond (λεπτά αν παίξει), avg (μέσα λεπτά), out, fresh }] → Map(c → λεπτά) */
export function absenceMinutes(team, K = COEF) {
  const act = team.filter(x => !x.out), gone = team.filter(x => x.out && x.fresh && x.avg >= REG_AVG);
  const sum = (L, f) => L.reduce((s, x) => s + f(x), 0), e = x => x.p * x.cond, m = new Map();
  const tot = sum(act, e), vf = sum(gone, x => x.cond), def = 200 - tot;
  for (const x of team) {
    if (x.out) { m.set(x.c, 0); continue; }
    if (!(x.cond >= MIN_COND)) { m.set(x.c, x.cond); continue; }
    const g = posG(x.pos), vs = sum(gone.filter(y => posG(y.pos) === g), y => y.cond), ss = Math.max(20, sum(act.filter(y => posG(y.pos) === g), e));
    const c = x.cond, room = Math.max(0, 36 - c), at = Math.max(100, tot), o = vf - vs;
    const d = K[0] * vs * c / ss + K[1] * vs * room / ss + K[2] * o * c / at + K[3] * o * room / at + K[4] * def * c / 200 + K[5] * def * room / 200 + K[6];
    m.set(x.c, +Math.min(MAX, Math.max(0, c + d)).toFixed(2));
  }
  return m;
}
