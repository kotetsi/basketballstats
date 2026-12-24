// Προβλέψεις Liga Endesa από το data/acb/model/latest.json (predictor/acb.py).
// διαφορά = έδρα + (Επ_γ − Άμ_φ) − (Επ_φ − Άμ_γ) · σύνολο = 2μ + έδρα + Επ_γ − Άμ_φ + Επ_φ − Άμ_γ
export function predict(model, home, away) {
  const H = model.teams[String(home)], A = model.teams[String(away)];
  if (!H || !A) return null;
  const margin = model.margin.home + (H.m_off - A.m_def) - (A.m_off - H.m_def);
  const total = 2 * model.total.mu + model.total.home + (H.t_off - A.t_def) + (A.t_off - H.t_def);
  return { margin, total, sigmaMargin: model.sigma_margin, sigmaTotal: model.sigma_total };
}

// ονόματα της Superbet (ελληνικά) → id ομάδας του acb.com
const SB = [
  [/μπαρτσελ/, 2], [/μπασκ[οό]νια/, 3], [/μπιλμπ[αά]ο/, 4], [/γκραν κανάρια|γκραν καναρια/, 5], [/μπανταλ[οό]να|γιουβεντ/, 8],
  [/ρε[αά]λ μαδρ/, 9], [/μανρ[εέ]σα/, 10], [/μο[υύ]ρθια/, 12], [/βαλ[εέ]νθια/, 13], [/μ[αά]λαγα|ουνικ[αά]χα/, 14],
  [/σαραγ[οό]σα/, 16], [/αν[δτ]ορ[αρ]/, 22], [/μπρεογκ/, 25], [/τενερ[ιί]φη|λα λαγκ/, 28], [/ομπρα[δν]τ?[οό]ιρο/, 57],
  [/μπο[υύ]ργκος|σαν π[αά]μπλο/, 549], [/[xχ]ιρ[οό]να|ζιρ[οό]να/, 591], [/γρανάδα|γραναδα/, 592], [/κορο[υύ]νια/, 657], [/λ[εέ]ιδα|λλέιδα/, 658],
];
export const acbId = name => { const s = String(name || '').toLowerCase(); const hit = SB.find(([re]) => re.test(s)); return hit ? hit[1] : null; };
