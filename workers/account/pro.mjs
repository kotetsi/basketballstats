// BasketballStats PRO: τα picks του High Fidelity μένουν ιδιωτικά μέχρι το τζάμπολ.
//   - Καταχώριση: μόνο συνδεδεμένος admin (email στο PRO_ADMIN_EMAILS) από τη σελίδα /pro/.
//   - Πριν το τζάμπολ: οι συνδρομητές βλέπουν όλο το pick· οι υπόλοιποι μόνο αγώνα και ώρα καταχώρισης («🔒»).
//     Εξαίρεση: τα δωρεάν picks (free) είναι ανοιχτά για όλους από την αρχή και πάνε ολόκληρα και στο δημόσιο κανάλι.
//   - Στο τζάμπολ: ανοίγει για όλους. Το workflow pro-release το γράφει στο δημόσιο tipsters/<tipster>.md,
//     ώστε βαθμολόγηση, ιστορικό και κάρτες «Το είπαμε» να δουλεύουν όπως πριν.
//   - Telegram: το pick πάει αμέσως στο ιδιωτικό κανάλι (PRO_TELEGRAM_CHAT) και ένα «🔒 νέο pick» στο δημόσιο
//     (PUBLIC_TELEGRAM_CHAT). Συνδρομητής με συνδεδεμένο Telegram παίρνει invite μίας χρήσης· όταν λήξει η
//     συνδρομή, αφαιρείται από το κανάλι.
//   - Κανάλι PRO: όταν το bot γίνει admin σε ένα κανάλι, ο worker το κρατά ως «υποψήφιο»· ο admin το επιλέγει από τη σελίδα /pro/
//     (έτσι κανείς τρίτος δεν μπορεί να «κλέψει» τα picks προσθέτοντας το bot στο δικό του κανάλι). PRO_TELEGRAM_CHAT, αν οριστεί, υπερισχύει.
//   - Το workflow pro-release αποδεικνύει ποιο είναι με το OIDC token του GitHub Actions (χωρίς κοινό μυστικό κλειδί).
// env: DB · TELEGRAM_BOT_TOKEN · PRO_TELEGRAM_CHAT (προαιρετικό) · PUBLIC_TELEGRAM_CHAT · PRO_ADMIN_EMAILS · SITE
import { premiumStatus } from './billing.mjs';

const now = () => Math.floor(Date.now() / 1000);
const HEAD = /^\s*(\d{1,2})\s*\|\s*([A-Z]{2,4})\s*-\s*([A-Z]{2,4})\s*\|\s*([^|]+?)\s*(?:\|\s*(\d+(?:[.,]\d+)?)\s*)?$/;
const TIPSTERS = ['high-fidelity'];

export function isProAdmin(env, user) {
  const list = String(env.PRO_ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return !!user?.email && list.includes(String(user.email).toLowerCase());
}

// Το block είναι ακριβώς ό,τι θα έμπαινε στο tipsters/high-fidelity.md: πρώτη γραμμή «αγωνιστική | ΓΗΠ-ΦΙΛ | επιλογή | απόδοση»,
// από κάτω η ανάλυση (και προαιρετικά EN:/ES:/SR:).
export function parseBlock(block) {
  const text = String(block || '').replace(/\r\n/g, '\n').trim();
  if (!text || text.length > 20000) return null;
  const m = HEAD.exec(text.split('\n')[0]);
  if (!m) return null;
  return { round: +m[1], game: m[2] + '-' + m[3], selection: m[4].trim(), odds: m[5] ? parseFloat(m[5].replace(',', '.')) : null, text };
}

// ---------- Κανάλι PRO
export async function proChat(env) {
  if (env.PRO_TELEGRAM_CHAT) return String(env.PRO_TELEGRAM_CHAT);
  const r = await env.DB.prepare("SELECT v FROM config WHERE k = 'pro_tg_chat'").first();
  return r?.v || null;
}
async function candidates(env) {
  const r = await env.DB.prepare("SELECT v FROM config WHERE k = 'pro_tg_candidates'").first();
  try { return JSON.parse(r?.v || '[]'); } catch { return []; }
}
// Από το webhook του Telegram (my_chat_member): το bot προστέθηκε/αφαιρέθηκε ως admin σε κανάλι
export async function onBotMembership(env, upd) {
  const chat = upd?.chat, st = upd?.new_chat_member?.status;
  if (!chat?.id || chat.type !== 'channel') return;
  let list = (await candidates(env)).filter(c => String(c.id) !== String(chat.id));
  if (st === 'administrator') list = [{ id: String(chat.id), title: String(chat.title || '').slice(0, 80), at: now() }, ...list].slice(0, 5);
  await env.DB.prepare("INSERT OR REPLACE INTO config (k, v) VALUES ('pro_tg_candidates', ?)").bind(JSON.stringify(list)).run();
  if (st !== 'administrator') await env.DB.prepare("DELETE FROM config WHERE k = 'pro_tg_chat' AND v = ?").bind(String(chat.id)).run();
}
export async function setChannel(env, id) {
  const c = (await candidates(env)).find(x => x.id === String(id));
  if (!c) return { error: 'unknown_channel', status: 404 };
  await env.DB.prepare("INSERT OR REPLACE INTO config (k, v) VALUES ('pro_tg_chat', ?)").bind(c.id).run();
  return { ok: true, channel: c };
}

async function tg(env, method, body) {
  if (!env.TELEGRAM_BOT_TOKEN) return null;
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json().catch(() => null);
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const athens = t => new Date(t * 1000).toLocaleString('el-GR', { timeZone: 'Europe/Athens', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const RG = '<i>21+ | Παίζουμε υπεύθυνα. Στατιστική ανάλυση, όχι συμβουλή στοιχήματος.</i>';

export async function addPick(env, body) {
  const p = parseBlock(body?.block);
  if (!p) return { error: 'bad_block', status: 400 };
  const tipster = TIPSTERS.includes(body?.tipster) ? body.tipster : 'high-fidelity';
  const start = Number(body?.start);
  if (!Number.isFinite(start) || start <= now() + 60 || start > now() + 21 * 86400) return { error: 'bad_start', status: 400 };
  const free = body?.free === true ? 1 : 0;
  const res = await env.DB.prepare('INSERT OR IGNORE INTO pro_picks (tipster, round, game, selection, odds, block, start, created, free) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(tipster, p.round, p.game, p.selection, p.odds, p.text, start, now(), free).run();
  if (!res.meta?.changes) return { error: 'duplicate', status: 409 };
  const id = res.meta.last_row_id;
  const [h, a] = p.game.split('-'), site = env.SITE || 'https://basketballstats.eu';
  const analysis = p.text.split('\n').slice(1).join('\n').split(/\n(?:EN|ES|SR|TR):\s*\n/)[0].trim().replace(/\*\*(.+?)\*\*/g, '$1');
  const sends = [], PRO_CHAT = await proChat(env);
  const full = title => `${title}\n\n🏀 ${esc(h)} – ${esc(a)}\n🕗 ${esc(athens(start))}\n\n👉 <b>${esc(p.selection)}</b>${p.odds ? ` @${p.odds.toFixed(2)}` : ''}\n\n${esc(analysis).slice(0, 3000)}\n\n${RG}`;
  if (free) {
    if (PRO_CHAT) sends.push(tg(env, 'sendMessage', { chat_id: PRO_CHAT, parse_mode: 'HTML', disable_web_page_preview: true, text: full('🎁 <b>Δωρεάν pick · High Fidelity</b>') }));
    if (env.PUBLIC_TELEGRAM_CHAT) sends.push(tg(env, 'sendMessage', { chat_id: env.PUBLIC_TELEGRAM_CHAT, parse_mode: 'HTML', disable_web_page_preview: true, text: full('🎁 <b>Δωρεάν pick · High Fidelity</b>') + `\n\nΤα υπόλοιπα picks της εβδομάδας είναι στο PRO: ${site}/pro/` }));
    await Promise.allSettled(sends);
    return { ok: true, id };
  }
  if (PRO_CHAT) sends.push(tg(env, 'sendMessage', { chat_id: PRO_CHAT, parse_mode: 'HTML', disable_web_page_preview: true,
    text: `🎯 <b>PRO pick · High Fidelity</b>\n\n🏀 ${esc(h)} – ${esc(a)}\n🕗 ${esc(athens(start))}\n\n👉 <b>${esc(p.selection)}</b>${p.odds ? ` @${p.odds.toFixed(2)}` : ''}\n\n${esc(analysis).slice(0, 3000)}\n\n${RG}` }));
  if (env.PUBLIC_TELEGRAM_CHAT) sends.push(tg(env, 'sendMessage', { chat_id: env.PUBLIC_TELEGRAM_CHAT, parse_mode: 'HTML', disable_web_page_preview: true,
    text: `🔒 <b>Νέο pick του High Fidelity</b>\n\n🏀 ${esc(h)} – ${esc(a)} · ${esc(athens(start))}\n\nΟι συνδρομητές PRO το έχουν ήδη. Ανοίγει για όλους στο τζάμπολ.\n👉 ${site}/pro/\n\n${RG}` }));
  await Promise.allSettled(sends);
  return { ok: true, id };
}

export async function deletePick(env, id) {
  const r = await env.DB.prepare('DELETE FROM pro_picks WHERE id = ? AND start > ?').bind(Number(id), now()).run();
  return r.meta?.changes ? { ok: true } : { error: 'not_found_or_started', status: 404 };
}

// Δημόσια ροή: ό,τι ξεκίνησε είναι ανοιχτό για όλους· τα υπόλοιπα μόνο για συνδρομητές (και admin).
export async function feed(env, user) {
  const full = !!user && ((await premiumStatus(env.DB, user.id)).premium || isProAdmin(env, user));
  const t = now();
  const rows = (await env.DB.prepare('SELECT id, tipster, round, game, selection, odds, block, start, created, free FROM pro_picks WHERE start > ? ORDER BY start').bind(t - 3 * 86400).all()).results || [];
  const admin = !!user && isProAdmin(env, user);
  const channel = admin ? { current: await proChat(env), fixed: !!env.PRO_TELEGRAM_CHAT, candidates: await candidates(env) } : undefined;
  return { premium: full, admin, channel, now: t, picks: rows.map(r => {
    const open = full || r.start <= t || r.free === 1;
    return { id: r.id, tipster: r.tipster, round: r.round, game: r.game, start: r.start, created: r.created, free: r.free === 1, locked: !open, ...(open ? { selection: r.selection, odds: r.odds, block: r.block } : {}) };
  }) };
}

// Invite μίας χρήσης (24 ώρες) για το ιδιωτικό κανάλι, μόνο για ενεργό συνδρομητή με συνδεδεμένο Telegram.
export async function telegramInvite(env, user) {
  const chat = await proChat(env);
  if (!chat || !env.TELEGRAM_BOT_TOKEN) return { error: 'telegram_unavailable', status: 503 };
  if (!(await premiumStatus(env.DB, user.id)).premium) return { error: 'premium_required', status: 403 };
  const link = await env.DB.prepare('SELECT chat_id FROM telegram WHERE user_id = ?').bind(user.id).first();
  if (!link) return { error: 'telegram_not_linked', status: 409 };
  await tg(env, 'unbanChatMember', { chat_id: chat, user_id: Number(link.chat_id), only_if_banned: true });
  const r = await tg(env, 'createChatInviteLink', { chat_id: chat, member_limit: 1, expire_date: now() + 86400, name: 'PRO ' + user.id.slice(0, 8) });
  return r?.ok && r.result?.invite_link ? { url: r.result.invite_link } : { error: 'telegram_failed', status: 502 };
}

// Μετά από κάθε αλλαγή συνδρομής: όποιος δεν είναι πια active βγαίνει από το ιδιωτικό κανάλι (ban + unban = αφαίρεση).
export async function syncTelegramAccess(env, userId) {
  const chat = await proChat(env);
  if (!chat || !env.TELEGRAM_BOT_TOKEN || !userId) return;
  if ((await premiumStatus(env.DB, userId)).premium) return;
  const link = await env.DB.prepare('SELECT chat_id FROM telegram WHERE user_id = ?').bind(userId).first();
  if (!link) return;
  await tg(env, 'banChatMember', { chat_id: chat, user_id: Number(link.chat_id) });
  await tg(env, 'unbanChatMember', { chat_id: chat, user_id: Number(link.chat_id), only_if_banned: true });
}

// Για το workflow pro-release: OIDC token του GitHub Actions (RS256), μόνο από το pro-release.yml του main του δικού μας repo.
const GH_ISS = 'https://token.actions.githubusercontent.com', GH_AUD = 'bs-account';
const GH_REPO = 'kotetsi/basketballstats', GH_WF = GH_REPO + '/.github/workflows/pro-release.yml@refs/heads/main';
let GHKEYS = null, GHKEYS_AT = 0;
export function __setGithubKeys(keys) { GHKEYS = keys; GHKEYS_AT = keys ? Date.now() + 365 * 86400e3 : 0; }   // μόνο για τα tests
async function githubKeys() {
  if (GHKEYS && Date.now() - GHKEYS_AT < 3600e3) return GHKEYS;
  GHKEYS = (await (await fetch(GH_ISS + '/.well-known/jwks')).json()).keys; GHKEYS_AT = Date.now(); return GHKEYS;
}
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
export async function verifyGithubOidc(token) {
  const [h, p, sig] = String(token || '').split('.');
  if (!sig) return false;
  try {
    const head = JSON.parse(new TextDecoder().decode(ub64(h))), pay = JSON.parse(new TextDecoder().decode(ub64(p)));
    if (head.alg !== 'RS256') return false;
    const jwk = (await githubKeys()).find(k => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, ub64(sig), new TextEncoder().encode(h + '.' + p))) return false;
    const t = now();
    return pay.iss === GH_ISS && (pay.aud === GH_AUD || (Array.isArray(pay.aud) && pay.aud.includes(GH_AUD))) && pay.exp > t && (pay.nbf || 0) <= t + 60
      && pay.repository === GH_REPO && pay.ref === 'refs/heads/main' && pay.workflow_ref === GH_WF;
  } catch { return false; }
}
export async function releaseAuth(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.get('authorization') || '');
  return !!m && verifyGithubOidc(m[1]);
}
export async function duePicks(env) {
  const rows = (await env.DB.prepare('SELECT id, tipster, block, start FROM pro_picks WHERE start <= ? AND released IS NULL ORDER BY start, id').bind(now()).all()).results || [];
  return { picks: rows };
}
export async function markReleased(env, ids) {
  const list = (Array.isArray(ids) ? ids : []).map(Number).filter(Number.isInteger).slice(0, 200);
  if (!list.length) return { ok: true, n: 0 };
  await env.DB.batch(list.map(id => env.DB.prepare('UPDATE pro_picks SET released = ? WHERE id = ? AND start <= ? AND released IS NULL').bind(now(), id, now())));
  return { ok: true, n: list.length };
}
