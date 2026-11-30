// Αγορές ενός αγώνα της Superbet.gr (v2/events/{id}) σε απλά κλειδιά, για το Closing Line Value των tips.
//   hc|<χάντικαπ γηπεδούχου>        a = γηπεδούχος, b = φιλοξενούμενος
//   tot|<γραμμή>                     a = over, b = under
//   <stat>|<Επώνυμο, Όνομα>|<γραμμή> a = over, b = under   (stat: pts, reb, ast, 3pm, pr, pa)
// Καθαρές συναρτήσεις (χωρίς internet), για να ελέγχονται με tests.

const HC = 768, TOT = 753;
const PLAYER_STAT = [   // η σειρά μετράει: τα σύνθετα πριν από τα απλά
  ['Πόντοι + Ριμπάουντ + Ασίστ', 'pra'], ['Πόντοι + Ασίστ', 'pa'], ['Πόντοι + Ριμπάουντ', 'pr'], ['Ριμπάουντ + Ασίστ', 'ra'],
  ['Τρίποντα', '3pm'], ['Πόντοι', 'pts'], ['Ριμπάουντ', 'reb'], ['Ασίστ', 'ast']];

export function statOfMarket(name) {
  if (!/^Παίκτης - Συνολικ/.test(name || '')) return null;
  for (const [w, s] of PLAYER_STAT) if (name.includes(w)) return s;
  return null;
}

const num = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };

/** odds: ο πίνακας data[0].odds του v2/events/{id}. Επιστρέφει Map κλειδί → [a, b] (null όπου λείπει η μία πλευρά). */
export function extractMarkets(odds) {
  const out = new Map();
  const put = (k, i, price) => { if (!(price > 1)) return; const v = out.get(k) || [null, null]; v[i] = price; out.set(k, v); };
  for (const o of odds || []) {
    if (o.status !== 'active') continue;
    const sp = o.specifiers || {};
    if (o.marketId === HC) { const h = num(sp.hcp ?? o.specialBetValue); if (h == null) continue; if (o.code === '1') put(`hc|${h}`, 0, o.price); else if (o.code === '2') put(`hc|${h}`, 1, o.price); continue; }
    if (o.marketId === TOT) { const t = num(sp.total ?? o.specialBetValue); if (t == null) continue; if (o.code === '+') put(`tot|${t}`, 0, o.price); else if (o.code === '-') put(`tot|${t}`, 1, o.price); continue; }
    const st = statOfMarket(o.marketName);
    if (!st || !sp.player) continue;
    const t = num(sp.total); if (t == null) continue;
    const side = / - Over /.test(o.name || '') ? 0 : / - Under /.test(o.name || '') ? 1 : -1;
    if (side >= 0) put(`${st}|${sp.player}|${t}`, side, o.price);
  }
  return out;
}

/**
 * Γραμμές για το αρχείο: μόνο ό,τι άλλαξε από την τελευταία γνωστή τιμή (last: Map `${id}|${k}` → 'a|b').
 * Αγορά που υπήρχε και χάθηκε γράφεται με a = b = null, ώστε η «τελευταία τιμή πριν το τζάμπολ» να είναι πάντα σωστή.
 */
export function diffRows({ id, tip, t, markets, last }) {
  const rows = [];
  const pre = `${id}|`;
  for (const [k, [a, b]] of markets) {
    const key = pre + k, v = `${a}|${b}`;
    if (last.get(key) === v) continue;
    last.set(key, v); rows.push({ t, id, tip, k, a, b });
  }
  for (const [key, v] of last) {
    if (!key.startsWith(pre) || v === 'null|null') continue;
    const k = key.slice(pre.length);
    if (!markets.has(k)) { last.set(key, 'null|null'); rows.push({ t, id, tip, k, a: null, b: null }); }
  }
  return rows;
}

// --- Closing Line Value ---------------------------------------------------------------
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Ταιριάζει «Mirotic» ή «Donta Hall» με «Mirotic, Nikola» / «Hall, Donta». */
export function samePlayer(tipName, sbName) {
  const w = fold(tipName).split(/[\s,.]+/).filter(Boolean), n = fold(sbName);
  return w.length > 0 && w.every(x => n.includes(x));
}

/** Τιμή [a, b] ενός κλειδιού λίγο πριν από το τζάμπολ (rows: όλες οι γραμμές του αγώνα, ταξινομημένες κατά t). */
export function closeOf(rows, k, tip) {
  let v = null;
  for (const r of rows) { if (r.k !== k) continue; if (Date.parse(r.t) > tip) break; v = r; }
  return v && (v.a > 1 || v.b > 1) ? v : null;
}

/** Χωρίς το περιθώριο της εταιρείας: πιθανότητα της πλευράς i. */
export const noVig = (a, b, i) => (a > 1 && b > 1 ? (i === 0 ? 1 / a : 1 / b) / (1 / a + 1 / b) : null);
