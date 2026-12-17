// Ξεκινά το superbet-matchday.yml στην ώρα του, χωρίς Claude και χωρίς επιπλέον κλειδιά.
// Το καλεί το superbet-start.yml κάθε φορά που τελειώνει κάποια άλλη δουλειά του site. Η πρώτη του μεσημεριού
// περιμένει μέχρι την ώρα έναρξης και ξεκινά τη λήψη· οι υπόλοιπες βλέπουν ότι υπάρχει ήδη μία και τελειώνουν αμέσως.
const MIN = 60e3;
const ARM = 320 * MIN;     // πόσο νωρίτερα μπορεί να περιμένει (όριο του GitHub: 6 ώρες ανά δουλειά)
const FRESH = 90 * MIN;    // λήψη που ξεκίνησε έως τόσο πριν από την ώρα μετράει ως η σημερινή

// ώρες UTC, ίδιες με το superbet-matchday.yml
export function plan(now) {
  const d = new Date(now), we = [0, 6].includes(d.getUTCDay());
  const at = (h, m) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m);
  const start = we ? at(13, 45) : at(14, 45), end = we ? at(19, 15) : at(20, 15);
  if (now < start - ARM || now > end - 30 * MIN) return null;
  return { start, wait: Math.max(0, start - now) };
}
export const hasRun = (runs, start) => runs.some((r) => r.status !== 'completed'
  || (r.conclusion === 'success' && Date.parse(r.created_at) >= start - FRESH));

export async function main({ env = process.env, now = Date.now, f = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log } = {}) {
  const p = plan(now());
  if (!p) return log('Εκτός ώρας, τίποτα να γίνει.'), 'out';
  const api = async (path, o = {}) => {
    const r = await f(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/actions/workflows/${path}`,
      { ...o, headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.status === 204 ? null : r.json();
  };
  const matchday = async () => hasRun((await api('superbet-matchday.yml/runs?per_page=5')).workflow_runs, p.start);
  if (await matchday()) return log('Η σημερινή λήψη τρέχει ήδη ή έγινε.'), 'already';
  const me = { number: Number(env.GITHUB_RUN_NUMBER) };
  const mine = (await api('superbet-start.yml/runs?per_page=20&status=in_progress')).workflow_runs;
  if (mine.some((r) => r.status === 'in_progress' && r.run_number < me.number)) return log('Περιμένει ήδη άλλη εκτέλεση.'), 'armed';
  if (p.wait) { log(`Αναμονή ${Math.round(p.wait / MIN)}′ μέχρι την ώρα έναρξης.`); await sleep(p.wait); }
  if (await matchday()) return log('Στο μεταξύ ξεκίνησε από αλλού.'), 'already';
  await api('superbet-matchday.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
  return log('Ξεκίνησε η λήψη αποδόσεων.'), 'started';
}

if (process.argv[1]?.endsWith('superbet-start.mjs')) await main();
