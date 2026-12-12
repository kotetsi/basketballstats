import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeD1 } from './d1-shim.mjs';
import { createCheckout, createPortal, stripeWebhook, premiumStatus, verifyStripeSignature } from '../workers/account/billing.mjs';
import Worker from '../workers/account/worker.js';

const SECRET = 'whsec_test';
const PRICE = 'price_test_pro';
const db = makeD1(new URL('../workers/account/schema.sql', import.meta.url));
const env = { DB: db, STRIPE_SECRET_KEY: 'sk_test_key', STRIPE_WEBHOOK_SECRET: SECRET, STRIPE_PRICE_ID: PRICE };

function signed(raw, ts = Math.floor(Date.now() / 1000)) {
  const v1 = crypto.createHmac('sha256', SECRET).update(ts + '.' + raw).digest('hex');
  return `t=${ts},v1=${v1}`;
}
const unix = iso => Math.floor(Date.parse(iso) / 1000);
function event({ id = 'evt_1', type = 'customer.subscription.created', at = '2026-11-17T12:00:00Z', user = 'user-1', status = 'active', subscription = 'sub_1', customer = 'cus_1', price = PRICE } = {}) {
  return JSON.stringify({
    id, type, created: unix(at),
    data: { object: {
      id: subscription, object: 'subscription', customer, status,
      metadata: user ? { basketballstats_user_id: user } : {},
      items: { data: [{ price: { id: price }, current_period_end: unix('2026-12-17T12:00:00Z') }] },
    } },
  });
}
async function sendWebhook(raw, signature = signed(raw)) {
  return stripeWebhook(new Request('https://worker.example/billing/webhook', { method: 'POST', headers: { 'stripe-signature': signature }, body: raw }), env);
}
function addUser(id) {
  db.raw.prepare('INSERT OR IGNORE INTO users (id, provider, sub, name, email, created, prefs) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, 'google', id, 'Test', null, 1, '{}');
}

test('Stripe signatures validate raw body, age, and secret', async () => {
  const raw = '{"ok":true}', sig = signed(raw);
  assert.equal(await verifyStripeSignature(raw, sig, SECRET), true);
  assert.equal(await verifyStripeSignature(raw, sig + ',v1=wrong', SECRET), true, 'accepts valid signature during secret rotation');
  assert.equal(await verifyStripeSignature(raw + ' ', sig, SECRET), false);
  assert.equal(await verifyStripeSignature(raw, sig, 'wrong'), false);
  assert.equal(await verifyStripeSignature(raw, signed(raw, 1), SECRET), false);
});

test('checkout needs the withdrawal waiver and creates a fixed-price subscription session', async () => {
  const previous = globalThis.fetch;
  let sent, auth, target;
  globalThis.fetch = async (url, init) => {
    target = url; auth = init.headers.authorization; sent = new URLSearchParams(init.body);
    return Response.json({ url: 'https://checkout.stripe.com/c/pay/test' });
  };
  try {
    await assert.rejects(createCheckout(env, db, { id: 'user-1' }, 'https://basketballstats.eu'), /waiver_required/);
    const url = await createCheckout(env, db, { id: 'user-1' }, 'https://basketballstats.eu', { waiver: true, lang: 'en' });
    assert.equal(url, 'https://checkout.stripe.com/c/pay/test');
    assert.equal(target, 'https://api.stripe.com/v1/checkout/sessions');
    assert.equal(auth, 'Bearer sk_test_key');
    assert.equal(sent.get('mode'), 'subscription');
    assert.equal(sent.get('line_items[0][price]'), PRICE);
    assert.equal(sent.get('subscription_data[metadata][basketballstats_user_id]'), 'user-1');
    assert.equal(sent.get('success_url'), 'https://basketballstats.eu/en/pro/?checkout=success');
  } finally { globalThis.fetch = previous; }
});

test('portal session is created only for the signed-in user customer', async () => {
  addUser('user-portal');
  db.raw.prepare('INSERT OR REPLACE INTO premium_subscriptions (user_id, customer_id, subscription_id, price_id, status, current_period_end, last_event_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run('user-portal', 'cus_portal', 'sub_portal', PRICE, 'canceled', null, '2026-11-17T00:00:00Z');
  const previous = globalThis.fetch;
  let requested;
  globalThis.fetch = async (url, init) => {
    requested = { url, body: new URLSearchParams(init.body) };
    return Response.json({ url: 'https://billing.stripe.com/p/session/test' });
  };
  try {
    assert.equal(await createPortal(env, db, 'other-user'), null);
    assert.equal(await createPortal(env, db, 'user-portal', 'https://basketballstats.eu'), 'https://billing.stripe.com/p/session/test');
    assert.equal(requested.url, 'https://api.stripe.com/v1/billing_portal/sessions');
    assert.equal(requested.body.get('customer'), 'cus_portal');
  } finally { globalThis.fetch = previous; }
});

test('verified, matching subscription webhooks grant and revoke Premium idempotently', async () => {
  addUser('user-1');
  assert.equal((await sendWebhook(event({ id: 'evt_bad' }), 't=1,v1=bad')).status, 401);
  assert.equal((await sendWebhook(event({ id: 'evt_wrong_price', price: 'price_other' }))).status, 200);
  assert.deepEqual(await premiumStatus(db, 'user-1'), { premium: false, status: 'free', currentPeriodEnd: null });

  const active = event({ id: 'evt_active' });
  assert.equal((await sendWebhook(active)).status, 200);
  assert.equal((await sendWebhook(active)).status, 200);
  // A replay with the same event ID must not apply a conflicting state change.
  assert.equal((await sendWebhook(event({ id: 'evt_active', type: 'customer.subscription.updated', status: 'past_due' }))).status, 200);
  assert.deepEqual(await premiumStatus(db, 'user-1'), { premium: true, status: 'active', currentPeriodEnd: '2026-12-17T12:00:00.000Z' });
  assert.equal(db.raw.prepare('SELECT COUNT(*) n FROM premium_billing_events WHERE event_id = ?').get('evt_active').n, 1);

  const stale = event({ id: 'evt_stale', type: 'customer.subscription.updated', at: '2026-11-16T12:00:00Z', status: 'canceled' });
  await sendWebhook(stale);
  assert.equal((await premiumStatus(db, 'user-1')).premium, true);

  const pastDue = event({ id: 'evt_past_due', type: 'customer.subscription.updated', at: '2026-11-17T18:00:00Z', status: 'past_due' });
  await sendWebhook(pastDue);
  assert.deepEqual(await premiumStatus(db, 'user-1'), { premium: false, status: 'past_due', currentPeriodEnd: '2026-12-17T12:00:00.000Z' }, 'failed payment removes paid access immediately');

  const canceled = event({ id: 'evt_canceled', type: 'customer.subscription.updated', at: '2026-11-18T12:00:00Z', status: 'canceled' });
  await sendWebhook(canceled);
  assert.deepEqual(await premiumStatus(db, 'user-1'), { premium: false, status: 'canceled', currentPeriodEnd: '2026-12-17T12:00:00.000Z' });
});

test('billing status and checkout require the existing account session', async () => {
  const token = 'known-session-token';
  const hash = crypto.createHash('sha256').update(token).digest('base64url');
  addUser('user-route');
  db.raw.prepare('INSERT OR REPLACE INTO sessions (hash, user_id, exp) VALUES (?, ?, ?)').run(hash, 'user-route', Math.floor(Date.now() / 1000) + 3600);
  const call = (path, auth = false) => Worker.fetch(new Request('https://worker.example' + path, {
    method: path.endsWith('/checkout') ? 'POST' : 'GET',
    headers: { origin: 'https://basketballstats.eu', ...(auth ? { authorization: 'Bearer ' + token } : {}) },
  }), { DB: db, ALLOWED_ORIGINS: 'https://basketballstats.eu', }, { waitUntil: p => p });
  assert.equal((await call('/billing/status')).status, 401);
  assert.equal((await call('/billing/checkout')).status, 401);
  const status = await call('/billing/status', true);
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { premium: false, status: 'free', currentPeriodEnd: null });
  assert.equal((await call('/billing/checkout', true)).status, 400, 'checkout stays unavailable without Stripe config');
});

test('private Premium data is available only to an active authenticated account', async () => {
  const user = 'premium-data-user';
  addUser(user);
  const token = 'premium-data-session';
  const hash = crypto.createHash('sha256').update(token).digest('base64url');
  db.raw.prepare('INSERT OR REPLACE INTO sessions (hash, user_id, exp) VALUES (?, ?, ?)').run(hash, user, Math.floor(Date.now() / 1000) + 3600);
  db.raw.prepare('INSERT OR REPLACE INTO premium_subscriptions (user_id, customer_id, subscription_id, price_id, status, current_period_end, last_event_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(user, 'ctm-data', 'sub-data', PRICE, 'active', null, '2026-11-17T12:00:00Z');
  const reads = [];
  const bucket = { get: async key => { reads.push(key); return { body: JSON.stringify({ private: true }) }; } };
  const call = (path, auth = true, binding = bucket) => Worker.fetch(new Request('https://worker.example' + path, {
    method: 'GET',
    headers: { origin: 'https://basketballstats.eu', ...(auth ? { authorization: 'Bearer ' + token } : {}) },
  }), { DB: db, ALLOWED_ORIGINS: 'https://basketballstats.eu', PREMIUM_DATA: binding }, { waitUntil: p => p });

  assert.equal((await call('/premium/data/props/data.json', false)).status, 401);
  assert.equal((await call('/premium/data/../secret.json')).status, 404);
  assert.deepEqual(reads, [], 'unauthorized and unknown paths never access R2');
  const data = await call('/premium/data/props/data.json');
  assert.equal(data.status, 200);
  assert.equal(data.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await data.json(), { private: true });
  assert.deepEqual(reads, ['props/data.json']);

  db.raw.prepare('UPDATE premium_subscriptions SET status = ? WHERE user_id = ?').run('past_due', user);
  assert.equal((await call('/premium/data/props/data.json')).status, 403);
  assert.deepEqual(reads, ['props/data.json'], 'past_due does not fetch the protected object');
  db.raw.prepare('UPDATE premium_subscriptions SET status = ? WHERE user_id = ?').run('active', user);
  assert.equal((await call('/premium/data/props/data.json', true, null)).status, 503, 'missing private storage fails closed');
});

test('unknown account and non-matching product cannot create an entitlement', async () => {
  await sendWebhook(event({ id: 'evt_unknown', user: 'missing-user' }));
  await sendWebhook(event({ id: 'evt_other_product', user: 'user-2', price: 'price_other' }));
  assert.deepEqual(await premiumStatus(db, 'missing-user'), { premium: false, status: 'free', currentPeriodEnd: null });
  assert.deepEqual(await premiumStatus(db, 'user-2'), { premium: false, status: 'free', currentPeriodEnd: null });
});

test('cancellation events end access, and an active subscriber cannot delete the account while still billed', async () => {
  addUser('user-del');
  assert.equal((await sendWebhook(event({ id: 'evt_del_1', user: 'user-del', subscription: 'sub_del', customer: 'cus_del', at: '2026-11-17T13:00:00Z' }))).status, 200);
  assert.equal((await premiumStatus(db, 'user-del')).premium, true);
  const token = 'tok-del', hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))).toString('base64url');
  db.raw.prepare('INSERT INTO sessions (hash, user_id, exp) VALUES (?, ?, ?)').run(hash, 'user-del', Math.floor(Date.now() / 1000) + 3600);
  const del = () => Worker.fetch(new Request('https://worker.example/me', { method: 'DELETE', headers: { authorization: 'Bearer ' + token, origin: 'https://basketballstats.eu' } }), { ...env, ALLOWED_ORIGINS: 'https://basketballstats.eu' }, { waitUntil() {} });
  const blocked = await del();
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).error, 'active_subscription');
  assert.equal((await sendWebhook(event({ id: 'evt_del_2', type: 'customer.subscription.deleted', status: 'canceled', user: 'user-del', subscription: 'sub_del', customer: 'cus_del', at: '2026-11-17T14:00:00Z' }))).status, 200);
  assert.equal((await premiumStatus(db, 'user-del')).premium, false);
  assert.equal((await del()).status, 200);
});
