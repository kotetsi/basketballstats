// SEO: σελίδες αγώνων EuroLeague που απέχουν πολύ χρονικά.
// Πριν από τον αγώνα η σελίδα έχει λίγο δικό της περιεχόμενο (η φόρμα και οι απουσίες είναι του σήμερα),
// οπότε μένει στο site για τους επισκέπτες, αλλά με noindex,follow και εκτός sitemap.
// Μόλις ο αγώνας μπει στο παράθυρο των FAR_DAYS ημερών, η σελίδα μπαίνει αυτόματα στο Google
// (η προεπισκόπηση γίνεται επίκαιρη), και μένει εκεί και μετά τον αγώνα, με box score.
export const FAR_DAYS = 10;

export function farFutureGame(startMs, played, now = Date.now(), days = FAR_DAYS) {
  if (played) return false;
  if (!Number.isFinite(startMs)) return false;
  return startMs - now > days * 864e5;
}
