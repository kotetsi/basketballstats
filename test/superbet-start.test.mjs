import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { main, plan } from '../scripts/superbet-start.mjs';

const T = (s) => Date.parse(s);
function world(t, { day = [], starters = [], during } = {}) {
  let clock = T(t); const posts = [];
  const f = async (url, o = {}) => {
    if (o.method === 'POST') { posts.push([url, o.body]); return new Response(null, { status: 204 }); }
    return Response.json({ workflow_runs: url.includes('superbet-start.yml') ? starters : day });
  };
  const go = () => main({ env: { GITHUB_REPOSITORY: 'o/r', GH_TOKEN: 't', GITHUB_RUN_NUMBER: '10' }, now: () => clock, f, log() {},
    sleep: async (ms) => { clock += ms; during?.(day); } });
  return { go, posts, time: () => new Date(clock).toISOString() };
}
const run = (created_at, status = 'completed', conclusion = 'success') => ({ created_at, status, conclusion });

test('καθημερινή: περιμένει μέχρι τις 14:45 UTC και ξεκινά', async () => {
  const w = world('2026-12-18T10:20:00Z', { day: [run('2026-12-17T14:46:03Z')] });
  assert.equal(await w.go(), 'started');
  assert.equal(w.time(), '2026-12-18T14:45:00.000Z');
  assert.deepEqual(w.posts, [['https://api.github.com/repos/o/r/actions/workflows/superbet-matchday.yml/dispatches', '{"ref":"main"}']]);
});
test('Σαββατοκύριακο: 13:45 UTC', async () => {
  const w = world('2026-12-19T09:00:00Z'); await w.go();
  assert.equal(w.time(), '2026-12-19T13:45:00.000Z');
});
test('αργοπορημένο ξύπνημα: ξεκινά αμέσως', async () => {
  const w = world('2026-12-18T16:10:00Z'); assert.equal(await w.go(), 'started'); assert.equal(w.time(), '2026-12-18T16:10:00.000Z');
});
test('εκτός ώρας δεν κάνει τίποτα', () => {
  for (const t of ['2026-12-18T03:00:00Z', '2026-12-18T09:00:00Z', '2026-12-18T20:00:00Z', '2026-12-19T19:00:00Z']) assert.equal(plan(T(t)), null);
  assert.ok(plan(T('2026-12-18T09:30:00Z')).wait < 345 * 60e3);
});
test('ποτέ δεύτερη λήψη', async () => {
  for (const day of [[run('2026-12-18T14:46:00Z', 'in_progress', null)], [run('2026-12-18T14:46:00Z')]]) {
    const w = world('2026-12-18T15:30:00Z', { day }); assert.equal(await w.go(), 'already'); assert.equal(w.posts.length, 0);
  }
  const w = world('2026-12-18T11:00:00Z', { during: (d) => d.push(run('2026-12-18T14:44:58Z', 'queued', null)) });
  assert.equal(await w.go(), 'already'); assert.equal(w.posts.length, 0);
});
test('αν περιμένει ήδη άλλη εκτέλεση, τελειώνει', async () => {
  const w = world('2026-12-18T11:00:00Z', { starters: [{ run_number: 9, status: 'in_progress' }, { run_number: 10, status: 'in_progress' }] });
  assert.equal(await w.go(), 'armed');
});
test('ξαναξεκινά αν η λήψη απέτυχε', async () => {
  const w = world('2026-12-18T15:30:00Z', { day: [run('2026-12-18T14:46:00Z', 'completed', 'failure')] }); assert.equal(await w.go(), 'started');
});
test('τα ονόματα των δουλειών υπάρχουν', () => {
  const dir = new URL('../.github/workflows/', import.meta.url);
  const names = fs.readdirSync(dir).map((x) => /^name:\s*"?(.*?)"?\s*$/m.exec(fs.readFileSync(new URL(x, dir), 'utf8'))?.[1]);
  const y = fs.readFileSync(new URL('superbet-start.yml', dir), 'utf8');
  const used = [...y.matchAll(/^ {6}- "(.+)"$/gm)].map((m) => m[1]);
  assert.equal(used.length, 11); for (const u of used) assert.ok(names.includes(u), u);
});
