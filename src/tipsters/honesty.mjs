// Πόσο σίγουροι είμαστε για το record ενός tipster (23/12/2026): διάστημα εμπιστοσύνης του ROI, πόσο συχνά ένας tipster
// χωρίς πλεονέκτημα θα έβγαζε τόσες μονάδες, και Closing Line Value απέναντι στη Superbet (data/superbet-odds/hf-clv.json).
// Καθαρές συναρτήσεις, χωρίς internet.

/** picks: [{ res: 'W'|'L'|'P'|…, odds }] → ρεκόρ με 95% διάστημα ROI (κανονική προσέγγιση, 1 μονάδα ανά επιλογή) */
export function recordStats(picks) {
  const S = (picks || []).filter(p => (p.res === 'W' || p.res === 'L') && p.odds > 1);
  const n = S.length;
  if (!n) return null;
  const pnl = S.map(p => (p.res === 'W' ? p.odds - 1 : -1));
  const units = pnl.reduce((a, b) => a + b, 0), roi = units / n;
  const sd = n > 1 ? Math.sqrt(pnl.reduce((a, x) => a + (x - roi) ** 2, 0) / (n - 1)) : 0, se = sd / Math.sqrt(n);
  return { n, W: S.filter(p => p.res === 'W').length, L: S.filter(p => p.res === 'L').length, units: +units.toFixed(2), roi: +roi.toFixed(4),
    lo: +(roi - 1.96 * se).toFixed(4), hi: +(roi + 1.96 * se).toFixed(4), zeroEdge: zeroEdgeProb(S.map(p => p.odds), units) };
}

/** Πόσο συχνά ένας tipster χωρίς πλεονέκτημα (κάθε επιλογή κερδίζει με τη «δίκαιη» πιθανότητα ≈ margin / απόδοση) φτάνει τις ίδιες μονάδες.
 *  Προσομοίωση με σταθερό seed ώστε το νούμερο να μην αλλάζει από build σε build. */
export function zeroEdgeProb(odds, units, { sims = 20000, margin = 0.95, seed = 1 } = {}) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let hit = 0;
  for (let k = 0; k < sims; k++) {
    let u = 0; for (const o of odds) u += rnd() < margin / o ? o - 1 : -1;
    if (u >= units - 1e-9) hit++;
  }
  return +(hit / sims).toFixed(3);
}

/** hf-clv.json → { n, better, worse, avg, prop, team } (team = handicap + σύνολα + νίκη) */
export function clvStats(J) {
  if (!J?.all) return null;
  const k = J.byKind || {}, team = ['ml', 'hc', 'tot'].map(x => k[x] || {});
  const avgOf = arr => { const w = arr.filter(x => x.avgClv != null && x.n); const n = w.reduce((a, x) => a + x.n, 0); return n ? +(w.reduce((a, x) => a + x.avgClv * x.n, 0) / n).toFixed(4) : null; };
  return { n: J.all.n || 0, better: J.all.better || 0, worse: J.all.worse || 0, avg: J.all.avgClv ?? null,
    team: { n: team.reduce((a, x) => a + (x.n || 0), 0), better: team.reduce((a, x) => a + (x.better || 0), 0), avg: avgOf(team) },
    prop: { n: k.prop?.n || 0, better: k.prop?.better || 0, avg: k.prop?.avgClv ?? null } };
}
