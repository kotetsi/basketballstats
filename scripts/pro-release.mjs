// BasketballStats PRO: στο τζάμπολ τα ιδιωτικά picks γίνονται δημόσια.
// Παίρνει από τον worker λογαριασμών τα picks που ξεκίνησαν και δεν έχουν γραφτεί, τα προσθέτει στο τέλος του
// tipsters/<tipster>.md (ίδια μορφή με πριν, οπότε βαθμολόγηση και ιστορικό δουλεύουν χωρίς αλλαγή), στέλνει
// «🔓 Ανοιχτό pick» στο δημόσιο κανάλι Telegram και δηλώνει στον worker ότι γράφτηκαν.
//   Ταυτότητα: OIDC token του GitHub Actions (audience bs-account) — κανένα κοινό μυστικό. Ο worker δέχεται μόνο το
//   pro-release.yml του main του kotetsi/basketballstats.
//   PRO_API (π.χ. https://bs-account.ntsiblakos.workers.dev) · TELEGRAM_TOKEN · TELEGRAM_CHAT
//   Βγάζει released=N στο GITHUB_OUTPUT. Όσο το site.config.json → premium.enabled δεν είναι true, δεν κάνει τίποτα.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = String(process.env.PRO_API || '').replace(/\/$/, '');
const TG = String(process.env.TELEGRAM_TOKEN || '').trim(), CHAT = String(process.env.TELEGRAM_CHAT || '').trim();
const SITE = 'https://basketballstats.eu';
const out = async n => { if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `released=${n}\n`); };
const CONF = JSON.parse(await fs.readFile(path.join(ROOT, 'site.config.json'), 'utf8'));
if (CONF.premium?.enabled !== true) { console.log('PRO release: η συνδρομή είναι κλειστή (premium.enabled), παράλειψη.'); await out(0); process.exit(0); }
const RU = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, RT = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
if (!API || !RU || !RT) { console.log('PRO release: χωρίς PRO_API ή OIDC (id-token: write), παράλειψη.'); await out(0); process.exit(0); }
const oidc = await (await fetch(RU + '&audience=bs-account', { headers: { authorization: 'bearer ' + RT } })).json();
if (!oidc?.value) throw new Error('PRO release: δεν δόθηκε OIDC token');
const H = { authorization: 'Bearer ' + oidc.value, 'content-type': 'application/json' };
const r = await fetch(API + '/pro/release/due', { headers: H });
if (!r.ok) throw new Error('PRO release: ' + r.status);
const { picks = [] } = await r.json();
if (!picks.length) { console.log('PRO release: τίποτα για άνοιγμα.'); await out(0); process.exit(0); }

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const done = [];
for (const p of picks) {
  if (!/^[a-z0-9-]+$/.test(p.tipster)) continue;
  const file = path.join(ROOT, 'tipsters', p.tipster + '.md');
  const cur = await fs.readFile(file, 'utf8');
  const block = String(p.block).replace(/\r\n/g, '\n').trim();
  const head = block.split('\n')[0].trim();
  // ήδη γραμμένο (π.χ. αν απέτυχε το «done» την προηγούμενη φορά): δεν το ξαναγράφουμε
  if (!cur.split('\n').some(l => l.trim() === head)) await fs.writeFile(file, cur.replace(/\s*$/, '') + '\n\n' + block + '\n');
  done.push(p.id);
  if (TG && CHAT) {
    const [, game, sel, odds] = head.split('|').map(s => s.trim());
    await fetch(`https://api.telegram.org/bot${TG}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      chat_id: CHAT, parse_mode: 'HTML', disable_web_page_preview: true,
      text: `🔓 <b>Ανοιχτό pick · High Fidelity</b>\n\n🏀 ${esc(game.replace('-', ' – '))}\n👉 <b>${esc(sel)}</b>${odds ? ` @${esc(odds)}` : ''}\n\nΟι συνδρομητές PRO το είχαν πριν το τζάμπολ: ${SITE}/pro/\n📊 Όλο το ιστορικό: ${SITE}/tipsters/\n\n<i>21+ | Παίζουμε υπεύθυνα.</i>`,
    }) }).catch(e => console.warn('Telegram:', e.message));
  }
}
await fetch(API + '/pro/release/done', { method: 'POST', headers: H, body: JSON.stringify({ ids: done }) });
console.log('PRO release: άνοιξαν', done.length);
await out(done.length);
