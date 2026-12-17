import test from 'node:test';
import assert from 'node:assert/strict';
import { ensureRun } from '../workers/scheduler/worker.js';

const env = { REPO: 'o/r', WORKFLOW: 'w.yml', GH_DISPATCH_TOKEN: 't' };
const now = Date.parse('2026-12-18T14:45:00Z');
const fake = (runs, dispatch = 204) => {
  const calls = [];
  const f = async (url, o = {}) => {
    calls.push([o.method || 'GET', url, o.body]);
    return o.method === 'POST' ? new Response(null, { status: dispatch }) : Response.json({ workflow_runs: runs });
  };
  return { f, calls };
};
const run = (created_at, status, conclusion = null) => ({ created_at, status, conclusion });

test('ξεκινά όταν δεν τρέχει τίποτα', async () => {
  const { f, calls } = fake([run('2026-12-17T14:46:03Z', 'completed', 'success')]);
  assert.equal(await ensureRun(env, now, f), 'started');
  assert.deepEqual(calls[1], ['POST', 'https://api.github.com/repos/o/r/actions/workflows/w.yml/dispatches', '{"ref":"main"}']);
});
test('δεν ξεκινά δεύτερη όσο τρέχει ή περιμένει μία', async () => {
  for (const s of ['in_progress', 'queued', 'pending']) {
    const { f, calls } = fake([run('2026-12-18T14:45:10Z', s)]);
    assert.equal(await ensureRun(env, now, f), 'already');
    assert.equal(calls.length, 1);
  }
});
test('ξαναδοκιμάζει μετά από αποτυχία', async () => {
  const { f } = fake([run('2026-12-18T14:45:10Z', 'completed', 'failure')]);
  assert.equal(await ensureRun(env, now + 6e5, f), 'started');
});
test('σφάλμα όταν το GitHub αρνείται', async () => {
  await assert.rejects(ensureRun(env, now, fake([], 403).f), /403/);
});
