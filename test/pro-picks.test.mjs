import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeD1 } from './d1-shim.mjs';
import { parseBlock } from '../workers/account/pro.mjs';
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
const env = { DB: db, ALLOWED_ORIGINS: ORIGIN, TELEGRAM_BOT_TOKEN: 'tg', PRO_TELEGRAM_CHAT: '-100pro', PUBLIC_TELEGRAM_CHAT: '@pub', PRO_ADMIN_EMAILS: 'Admin@Example.com', PRO_RELEASE_TOKEN: 'release-secret', STRIPE_PRICE_ID: 'price_pro' };
const now = () => Math.floor(Date.now() / 1000);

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
  assert.equal((await call('/pro/release/due', { auth: 'wrong-secret!' })).status, 401);
  const due = await (await call('/pro/release/due', { auth: 'release-secret' })).json();
  assert.equal(due.picks.length, 1);
  assert.equal(due.picks[0].block, BLOCK);
  await call('/pro/release/done', { method: 'POST', auth: 'release-secret', body: { ids: [due.picks[0].id] } });
  assert.equal((await (await call('/pro/release/due', { auth: 'release-secret' })).json()).picks.length, 0);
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
