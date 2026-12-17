// Ξεκινά τη λήψη αποδόσεων Superbet (superbet-matchday.yml) στην ώρα της, χωρίς Claude και χωρίς laptop.
// Το cron του GitHub καθυστερούσε έως και 18 ώρες, γι' αυτό την ώρα την κρατά το Cloudflare.
// Secret: GH_DISPATCH_TOKEN (fine-grained token, μόνο αυτό το repo, Actions: read and write).
const WINDOW = 60 * 60 * 1000; // αν ξεκίνησε ήδη μέσα στην τελευταία ώρα, δεν ξαναξεκινά

export async function ensureRun(env, now = Date.now(), f = fetch) {
  const base = `https://api.github.com/repos/${env.REPO}/actions/workflows/${env.WORKFLOW}`;
  const headers = {
    authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'bs-scheduler',
  };
  const list = await f(`${base}/runs?per_page=5`, { headers });
  if (!list.ok) throw new Error(`Λίστα εκτελέσεων: ${list.status}`);
  const { workflow_runs: runs = [] } = await list.json();
  if (runs.some((r) => r.status !== 'completed' || (now - Date.parse(r.created_at) < WINDOW && r.conclusion === 'success'))) return 'already';
  const r = await f(`${base}/dispatches`, {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ ref: 'main' }),
  });
  if (!r.ok) throw new Error(`Εκκίνηση: ${r.status}`);
  return 'started';
}

export default {
  async scheduled(controller, env) {
    console.log(`${env.WORKFLOW}: ${await ensureRun(env, controller.scheduledTime)}`);
  },
};
