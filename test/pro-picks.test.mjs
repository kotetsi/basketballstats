import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeD1 } from './d1-shim.mjs';
import { parseBlock, __setGithubKeys } from '../workers/account/pro.mjs';
import Worker from '../workers/account/worker.js';

const db = makeD1(new URL('../workers/account/schema.sql', import.meta.url));
const ORIGIN = 'https://basketballstats.eu';
const tg = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://api.telegram.org/')) {
    const method = String(url).split('/').pop(), body = JSON.parse(init.body);
    tg.push({ method, body });
    if (method === 'createChatInviteLink') return Response.json({ ok: true, result: { invite_link: 'https://t.me/+invite' } });
    return Response.json({ ok: true, result: true });
  }
  return realFetch(url, init);
};
const env = { DB: db, ALLOWED_ORIGINS: ORIGIN, TELEGRAM_BOT_TOKEN: 'tg', PRO_TELEGRAM_CHAT: '-100pro', PUBLIC_TELEGRAM_CHAT: '@pub', PRO_ADMIN_EMAILS: 'Admin@Example.com', STRIPE_PRICE_ID: 'price_pro' };
const now = () => Math.floor(Date.now() / 1000);
// GitHub OIDC: δικό μας ζεύγος κλειδιών στη θέση των κλειδιών του GitHub
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
__setGithubKeys([{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }]);
const b64u = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function oidc(over = {}, key = privateKey) {
  const t = now(), head = b64u({ alg: 'RS256', kid: 'k1', typ: 'JWT' });
  const pay = b64u({ iss: 'https://token.actions.githubusercontent.com', aud: 'bs-account', exp: t + 300, nbf: t - 5, repository: 'kotetsi/basketballstats', ref: 'refs/heads/main', workflow_ref: 'kotetsi/basketballstats/.github/workflows/pro-release.yml@refs/heads/main', ...over });
  return head + '.' + pay + '.' + crypto.sign('sha256', Buffer.from(head + '.' + pay), key).toString('base64url');
}

function user(id, email = null, status = null) {
  db.raw.prepare('INSERT OR IGNORE INTO users (id, provider, sub, name, email, created, prefs) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'google', id, id, email, 1, '{}');
  const token = 'tok-' + id, hash = crypto.createHash('sha256').update(token).digest('base64url');
  db.raw.prepare('INSERT OR REPLACE INTO sessions (hash, user_id, exp) VALUES (?, ?, ?)').run(hash, id, now() + 3600);
  if (status) db.raw.prepare('INSERT OR REPLACE INTO premium_subscriptions (user_id, customer_id, subscription_id, price_id, status, current_period_end, last_event_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'cus_' + id, 'sub_' + id, 'price_pro', status, null, '2026-01-01T00:00:00Z');
  return token;
}
const call = (path, { method = 'GET', token, body, auth } = {}) => Worker.fetch(new Request('https://worker.example' + path, {
  method, body: body ? JSON.stringify(body) : undefined,
  headers: { origin: ORIGIN, ...(token ? { authorization: 'Bearer ' + token } : {}), ...(auth ? { authorization: 'Bearer ' + auth } : {}) },
}), env, { waitUntil: p => p });

const BLOCK = '17 | OLY-PAN | 1 -3.5 | 1.85\nΑνάλυση με **έμφαση**.\n\nEN:\nAnalysis.';

test('block header parses like the public tipsters file', () => {
  assert.deepEqual({ ...parseBlock(BLOCK), text: undefined }, { round: 17, game: 'OLY-PAN', selection: '1 -3.5', odds: 1.85, text: undefined });
  assert.equal(parseBlock('όχι pick'), null);
});

test('only admins add picks; subscribers see them before tip-off, everyone else only a lock', async () => {
  const admin = user('admin', 'admin@example.com'), sub = user('sub', 'sub@example.com', 'active'), free = user('free', 'free@example.com'), lapsed = user('lapsed', null, 'past_due');
  const start = now() + 3600;
  assert.equal((await call('/pro/picks', { method: 'POST', token: free, body: { block: BLOCK, start } })).status, 403);
  assert.equal((await call('/pro/picks', { method: 'POST', token: admin, body: { block: BLOCK, start: now() - 10 } })).status, 400, 'no picks for games already started');
  const added = await call('/pro/picks', { method: 'POST', token: admin, body: { block: BLOCK, start } });
  assert.equal(added.status, 200);
  assert.equal((await call('/pro/picks', { method: 'POST', token: admin, body: { block: BLOCK, start } })).status, 409);
  const pro = tg.find(x => x.body.chat_id === '-100pro'), pub = tg.find(x => x.body.chat_id === '@pub');
  assert.match(pro.body.text, /1 -3\.5/);
  assert.doesNotMatch(pub.body.text, /1 -3\.5|1\.85/, 'public teaser never contains the selection or odds');

  for (const [tok, locked] of [[null, true], [free, true], [lapsed, true], [sub, false], [admin, false]]) {
    const f = await (await call('/pro/feed', { token: tok })).json();
    assert.equal(f.picks.length, 1);
    assert.equal(f.picks[0].locked, locked);
    assert.equal('selection' in f.picks[0], !locked);
    if (locked) assert.doesNotMatch(JSON.stringify(f), /1 -3\.5|Ανάλυση/);
  }
});

test('at tip-off the pick opens for everyone and the release job gets it once', async () => {
  db.raw.prepare('UPDATE pro_picks SET start = ?').run(now() - 5);
  const f = await (await call('/pro/feed')).json();
  assert.equal(f.picks[0].locked, false);
  assert.equal(f.picks[0].selection, '1 -3.5');
  assert.equal((await call('/pro/release/due')).status, 401);
  assert.equal((await call('/pro/release/due', { auth: 'not-a-jwt' })).status, 401);
  assert.equal((await call('/pro/release/due', { auth: oidc({ repository: 'someone/fork' }) })).status, 401, 'other repositories are rejected');
  assert.equal((await call('/pro/release/due', { auth: oidc({ workflow_ref: 'kotetsi/basketballstats/.github/workflows/other.yml@refs/heads/main' }) })).status, 401, 'other workflows are rejected');
  assert.equal((await call('/pro/release/due', { auth: oidc({ ref: 'refs/heads/feature' }) })).status, 401, 'other branches are rejected');
  assert.equal((await call('/pro/release/due', { auth: oidc({ exp: now() - 10 }) })).status, 401, 'expired tokens are rejected');
  assert.equal((await call('/pro/release/due', { auth: oidc({}, crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey) })).status, 401, 'bad signature');
  const due = await (await call('/pro/release/due', { auth: oidc() })).json();
  assert.equal(due.picks.length, 1);
  assert.equal(due.picks[0].block, BLOCK);
  await call('/pro/release/done', { method: 'POST', auth: oidc(), body: { ids: [due.picks[0].id] } });
  assert.equal((await (await call('/pro/release/due', { auth: oidc() })).json()).picks.length, 0);
});

test('Telegram invite only for active subscribers with linked Telegram', async () => {
  const sub = user('sub'), free = user('free');
  assert.equal((await call('/pro/telegram', { method: 'POST', token: free })).status, 403);
  assert.equal((await call('/pro/telegram', { method: 'POST', token: sub })).status, 409, 'Telegram must be linked first');
  db.raw.prepare('INSERT OR REPLACE INTO telegram (user_id, chat_id, created) VALUES (?, ?, ?)').run('sub', '424242', 1);
  const r = await call('/pro/telegram', { method: 'POST', token: sub });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).url, 'https://t.me/+invite');
  const inv = tg.find(x => x.method === 'createChatInviteLink');
  assert.equal(inv.body.member_limit, 1);
});

test('a subscription that stops being active removes the member from the PRO channel', async () => {
  const secret = 'whsec_pro';
  const e = { ...env, STRIPE_WEBHOOK_SECRET: secret, STRIPE_SECRET_KEY: 'sk_test' };
  const raw = JSON.stringify({ id: 'evt_pro_cancel', type: 'customer.subscription.deleted', created: now(), data: { object: { id: 'sub_sub', object: 'subscription', customer: 'cus_sub', status: 'canceled', metadata: { basketballstats_user_id: 'sub' }, items: { data: [{ price: { id: 'price_pro' } }] } } } });
  const ts = now(), sig = `t=${ts},v1=` + crypto.createHmac('sha256', secret).update(ts + '.' + raw).digest('hex');
  tg.length = 0;
  const waits = [];
  const r = await Worker.fetch(new Request('https://worker.example/billing/webhook', { method: 'POST', headers: { 'stripe-signature': sig }, body: raw }), e, { waitUntil: p => waits.push(p) });
  assert.equal(r.status, 200);
  await Promise.all(waits);
  assert.deepEqual(tg.map(x => x.method), ['banChatMember', 'unbanChatMember']);
  assert.equal(tg[0].body.user_id, 424242);
});

test('a free pick is open to everyone before tip-off and goes in full to the public channel', async () => {
  const admin = user('admin', 'admin@example.com');
  tg.length = 0;
  const block = '17 | MAD-BAR | over 160.5 | 1.90\nΔύο γρήγορες ομάδες.';
  const r = await call('/pro/picks', { method: 'POST', token: admin, body: { block, start: now() + 7200, free: true } });
  assert.equal(r.status, 200);
  const pub = tg.find(x => x.body.chat_id === '@pub');
  assert.match(pub.body.text, /over 160\.5/);
  const f = await (await call('/pro/feed')).json();
  const p = f.picks.find(x => x.game === 'MAD-BAR');
  assert.equal(p.locked, false);
  assert.equal(p.free, true);
  assert.equal(p.selection, 'over 160.5');
});

test('the PRO channel is only used after the admin picks it from the bot memberships', async () => {
  const e2 = { ...env, PRO_TELEGRAM_CHAT: '' };
  const admin = user('admin', 'admin@example.com'), free = user('free');
  const hook = async upd => {
    const { default: W } = await import('../workers/account/worker.js');
    const sec = crypto.createHash('sha256').update('tg-webhook:' + e2.TELEGRAM_BOT_TOKEN).digest('base64url').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    return W.fetch(new Request('https://worker.example/tg/hook', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': sec }, body: JSON.stringify(upd) }), e2, { waitUntil() {} });
  };
  const mcm = (id, title, status) => ({ my_chat_member: { chat: { id, title, type: 'channel' }, new_chat_member: { status, user: { id: 1, is_bot: true } } } });
  assert.equal((await hook(mcm(-1001, 'Ξένο κανάλι', 'administrator'))).status, 200);
  assert.equal((await hook(mcm(-1002, 'BasketballStats PRO', 'administrator'))).status, 200);
  const c2 = (path, o = {}) => Worker.fetch(new Request('https://worker.example' + path, { method: o.method || 'GET', body: o.body ? JSON.stringify(o.body) : undefined, headers: { origin: ORIGIN, authorization: 'Bearer ' + o.token } }), e2, { waitUntil: p => p });
  let f = await (await c2('/pro/feed', { token: admin })).json();
  assert.equal(f.channel.current, null, 'nothing is used until the admin chooses');
  assert.deepEqual(f.channel.candidates.map(x => x.id), ['-1002', '-1001']);
  assert.equal((await c2('/pro/channel', { method: 'POST', token: free, body: { id: '-1002' } })).status, 403);
  assert.equal((await c2('/pro/channel', { method: 'POST', token: admin, body: { id: '-9999' } })).status, 404);
  assert.equal((await c2('/pro/channel', { method: 'POST', token: admin, body: { id: '-1002' } })).status, 200);
  f = await (await c2('/pro/feed', { token: admin })).json();
  assert.equal(f.channel.current, '-1002');
  assert.equal('channel' in (await (await c2('/pro/feed', { token: free })).json()), false, 'only admins see channel info');
  await hook(mcm(-1002, 'BasketballStats PRO', 'left'));
  f = await (await c2('/pro/feed', { token: admin })).json();
  assert.equal(f.channel.current, null, 'removing the bot clears the PRO channel');
});
