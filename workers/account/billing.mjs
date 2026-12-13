// BasketballStats PRO — χρεώσεις μέσω Stripe (Checkout + Customer Portal + webhooks).
// Μόνο η κατάσταση που επιβεβαιώνει το Stripe με υπογεγραμμένο webhook δίνει πρόσβαση PRO.
const STRIPE_API = 'https://api.stripe.com/v1';
const encoder = new TextEncoder();

function equalHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Stripe-Signature: t=<unix>,v1=<hex>[,v1=<hex>...] — HMAC-SHA256 του "t.rawBody"
export async function verifyStripeSignature(rawBody, header, secret, nowMs = Date.now(), toleranceSec = 300) {
  if (!secret || !header) return false;
  let ts = NaN;
  const signatures = [];
  for (const part of String(header).split(',')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const key = part.slice(0, i).trim(), value = part.slice(i + 1).trim();
    if (key === 't') ts = Number(value);
    if (key === 'v1') signatures.push(value);
  }
  if (!Number.isFinite(ts) || !signatures.length || Math.abs(Math.floor(nowMs / 1000) - ts) > toleranceSec) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(ts + '.' + rawBody)));
  const expected = [...digest].map(x => x.toString(16).padStart(2, '0')).join('');
  return signatures.some(sig => equalHex(sig, expected));
}

export function billingConfigured(env) {
  return !!env.STRIPE_SECRET_KEY && !!env.STRIPE_PRICE_ID && !!env.STRIPE_WEBHOOK_SECRET;
}

async function stripeFetch(env, path, params) {
  if (!env.STRIPE_SECRET_KEY) throw new Error('billing_unavailable');
  const res = await fetch(STRIPE_API + path, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error('stripe_api_' + res.status);
  return json;
}

// waiver: ο χρήστης τσέκαρε ότι ζητά άμεση πρόσβαση και παραιτείται από το δικαίωμα υπαναχώρησης 14 ημερών (ψηφιακό περιεχόμενο)
export async function createCheckout(env, db, user, site, { waiver = false, lang = 'el' } = {}) {
  if (!billingConfigured(env)) throw new Error('billing_unavailable');
  if (!waiver) throw new Error('waiver_required');
  const prev = await db.prepare('SELECT customer_id FROM premium_subscriptions WHERE user_id = ? AND customer_id IS NOT NULL').bind(user.id).first();
  const base = site.replace(/\/$/, '') + (lang === 'el' ? '' : '/' + lang);
  const params = {
    mode: 'subscription',
    'line_items[0][price]': env.STRIPE_PRICE_ID,
    'line_items[0][quantity]': '1',
    client_reference_id: user.id,
    'metadata[basketballstats_user_id]': user.id,
    'subscription_data[metadata][basketballstats_user_id]': user.id,
    'metadata[withdrawal_waiver]': 'accepted',
    success_url: base + '/pro/?checkout=success',
    cancel_url: base + '/pro/?checkout=cancel',
    locale: ['el', 'en', 'es'].includes(lang) ? lang : 'auto',
    allow_promotion_codes: 'true',
    billing_address_collection: 'required',      // χρειάζεται για το παραστατικό (χώρα/ΦΠΑ)
  };
  if (prev?.customer_id) params.customer = prev.customer_id;
  const data = await stripeFetch(env, '/checkout/sessions', params);
  if (typeof data?.url !== 'string' || !data.url.startsWith('https://')) throw new Error('checkout_unavailable');
  return data.url;
}

export async function createPortal(env, db, userId, site) {
  const row = await db.prepare('SELECT customer_id FROM premium_subscriptions WHERE user_id = ? AND customer_id IS NOT NULL').bind(userId).first();
  if (!row?.customer_id) return null;
  const data = await stripeFetch(env, '/billing_portal/sessions', { customer: row.customer_id, return_url: (site || 'https://basketballstats.eu').replace(/\/$/, '') + '/pro/' });
  return typeof data?.url === 'string' && data.url.startsWith('https://') ? data.url : null;
}

async function readBody(req, maxBytes) {
  if (Number(req.headers.get('content-length')) > maxBytes) return { error: 413 };
  const reader = req.body?.getReader();
  if (!reader) return { error: 400 };
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return { error: 413 }; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return { raw: new TextDecoder().decode(bytes) };
}

const SUB_EVENTS = ['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'customer.subscription.paused', 'customer.subscription.resumed'];
const KNOWN = ['active', 'trialing', 'past_due', 'unpaid', 'paused', 'canceled', 'incomplete', 'incomplete_expired'];

function periodEnd(sub) {
  // παλιότερες εκδόσεις API: στη συνδρομή· νεότερες: σε κάθε item
  const t = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  return Number.isFinite(t) ? new Date(t * 1000).toISOString() : null;
}

export async function stripeWebhook(req, env, onChange = null) {
  const body = await readBody(req, 256 * 1024);
  if (body.error) return new Response(body.error === 413 ? 'too large' : 'invalid payload', { status: body.error });
  const raw = body.raw;
  if (!await verifyStripeSignature(raw, req.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET)) return new Response('invalid signature', { status: 401 });
  let event;
  try { event = JSON.parse(raw); } catch { return new Response('invalid payload', { status: 400 }); }
  if (!event?.id || !event?.type || !Number.isFinite(event?.created) || !event?.data?.object?.id) return new Response('invalid event', { status: 400 });

  const db = env.DB, sub = event.data.object;
  let changed = null;
  // Κάθε event καταγράφεται μία φορά· η ενημέρωση ισχύει μόνο αν το δικό μας claim κέρδισε το INSERT (idempotency)
  const claim = crypto.randomUUID();
  const statements = [db.prepare('INSERT OR IGNORE INTO premium_billing_events (event_id, processed_at, claim) VALUES (?, ?, ?)').bind(event.id, Math.floor(Date.now() / 1000), claim)];
  if (SUB_EVENTS.includes(event.type) && sub.object === 'subscription') {
    const priceId = env.STRIPE_PRICE_ID;
    const itemPriceIds = (sub.items?.data || []).map(x => x.price?.id).filter(Boolean);
    const status = event.type === 'customer.subscription.deleted' ? 'canceled' : (KNOWN.includes(sub.status) ? sub.status : 'inactive');
    const customer = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id || null;
    const fromMeta = sub.metadata?.basketballstats_user_id;
    const owner = typeof fromMeta === 'string' && fromMeta ? fromMeta
      : (await db.prepare('SELECT user_id FROM premium_subscriptions WHERE subscription_id = ? OR customer_id = ?').bind(sub.id, customer || '').first())?.user_id;
    if (typeof owner === 'string' && owner && priceId && itemPriceIds.includes(priceId)) {
      const user = await db.prepare('SELECT id FROM users WHERE id = ?').bind(owner).first();
      const at = new Date(event.created * 1000).toISOString();
      if (user) changed = owner;
      if (user) statements.push(db.prepare(`INSERT INTO premium_subscriptions (user_id, customer_id, subscription_id, price_id, status, current_period_end, last_event_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET customer_id = excluded.customer_id, subscription_id = excluded.subscription_id, price_id = excluded.price_id, status = excluded.status, current_period_end = excluded.current_period_end, last_event_at = excluded.last_event_at
        WHERE excluded.last_event_at >= premium_subscriptions.last_event_at
          AND EXISTS (SELECT 1 FROM premium_billing_events WHERE event_id = ? AND claim = ?)`).bind(
          owner, customer, sub.id, priceId, status, periodEnd(sub), at, event.id, claim,
        ));
    }
  }
  await db.batch(statements);
  if (changed && onChange) await onChange(changed);
  return new Response('ok', { status: 200 });
}

// Πρόσβαση μόνο όσο το Stripe λέει «active» (μια ακύρωση στο τέλος περιόδου μένει active μέχρι να λήξει).
export async function premiumStatus(db, userId) {
  const row = await db.prepare('SELECT status, current_period_end FROM premium_subscriptions WHERE user_id = ?').bind(userId).first();
  return { premium: row?.status === 'active', status: row?.status || 'free', currentPeriodEnd: row?.current_period_end || null };
}

export const STILL_BILLED = ['active', 'trialing', 'past_due', 'unpaid', 'paused'];
