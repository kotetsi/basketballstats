// Σελίδα /pro/: ροή picks (κλειδωμένα για μη συνδρομητές μέχρι το τζάμπολ), συνδρομή Stripe με ρητή συγκατάθεση
// για την υπαναχώρηση, invite Telegram για συνδρομητές και φόρμα καταχώρισης picks για τον admin.
const X = JSON.parse(document.getElementById('acctx').textContent);
const app = document.getElementById('pro-app'), feedEl = document.getElementById('pro-feed');
const API = X.api, LG = X.lg;
const TXT = {
  el: { signin: 'Συνδέσου (Google ή Facebook) για να γίνεις συνδρομητής.', signbtn: 'Σύνδεση', waiver: 'Ζητώ να ξεκινήσει αμέσως η πρόσβαση και αναγνωρίζω ότι έτσι χάνω το δικαίωμα υπαναχώρησης 14 ημερών. Είμαι ενήλικας και αποδέχομαι τους', terms: 'όρους συνδρομής', sub: 'Γίνε συνδρομητής · 9,90 €/μήνα', need: 'Τσέκαρε πρώτα το κουτάκι.', active: '✅ Είσαι συνδρομητής PRO.', manage: 'Διαχείριση συνδρομής', tg: 'Μπες στο ιδιωτικό κανάλι Telegram', tgLink: 'Σύνδεσε πρώτα το Telegram από τον λογαριασμό σου (πάνω δεξιά) και ξαναπάτα.', failed: 'Η τελευταία πληρωμή απέτυχε. Ενημέρωσε την κάρτα σου από τη «Διαχείριση συνδρομής».', ok: 'Η πληρωμή ολοκληρώθηκε! Η πρόσβαση ενεργοποιείται σε λίγα δευτερόλεπτα.', cancel: 'Η πληρωμή ακυρώθηκε. Δεν χρεώθηκες.', locked: '🔒 Για συνδρομητές PRO · ανοίγει στο τζάμπολ', posted: 'ανέβηκε', starts: 'τζάμπολ', none: 'Δεν υπάρχουν picks αυτή τη στιγμή. Τα παλιά είναι στο ιστορικό.', err: 'Κάτι πήγε στραβά. Δοκίμασε ξανά.', unavailable: 'Η συνδρομή ανοίγει σύντομα.',
    admin: 'Νέο pick (admin)', adminHelp: 'Ίδια μορφή με το tipsters/high-fidelity.md: πρώτη γραμμή «αγωνιστική | ΓΗΠ-ΦΙΛ | επιλογή | απόδοση», από κάτω η ανάλυση.', save: 'Καταχώριση', ch: 'Κανάλι Telegram PRO', chNone: 'Δεν έχει οριστεί. Πρόσθεσε το @eubasketball_bot ως admin στο ιδιωτικό κανάλι και ξαναφόρτωσε τη σελίδα.', chUse: 'Αυτό είναι το κανάλι PRO', chCur: 'Τρέχον:', free: 'Δωρεάν pick (ανοιχτό για όλους από τώρα)', freeTag: '🎁 Δωρεάν', start: 'Τζάμπολ (ώρα Ελλάδας)', saved: 'Καταχωρίστηκε και στάλθηκε στο κανάλι PRO.', del: 'Διαγραφή', delq: 'Να διαγραφεί το pick;' },
  en: { signin: 'Sign in (Google or Facebook) to subscribe.', signbtn: 'Sign in', waiver: 'I ask for access to start immediately and acknowledge that I thereby lose my 14-day right of withdrawal. I am an adult and accept the', terms: 'subscription terms', sub: 'Subscribe · €9.90/month', need: 'Please tick the box first.', active: '✅ You are a PRO subscriber.', manage: 'Manage subscription', tg: 'Join the private Telegram channel', tgLink: 'First connect Telegram from your account (top right), then tap again.', failed: 'Your last payment failed. Update your card in “Manage subscription”.', ok: 'Payment complete! Access will be active in a few seconds.', cancel: 'Payment cancelled. You were not charged.', locked: '🔒 PRO subscribers only · opens at tip-off', posted: 'posted', starts: 'tip-off', none: 'No picks right now. Past picks are in the record.', err: 'Something went wrong. Please try again.', unavailable: 'Subscriptions open soon.',
    admin: 'New pick (admin)', adminHelp: 'Same format as tipsters/high-fidelity.md.', save: 'Save', ch: 'PRO Telegram channel', chNone: 'Not set. Add @eubasketball_bot as admin of the private channel and reload.', chUse: 'Use as PRO channel', chCur: 'Current:', free: 'Free pick (open to everyone now)', freeTag: '🎁 Free', start: 'Tip-off (Athens time)', saved: 'Saved and sent to the PRO channel.', del: 'Delete', delq: 'Delete this pick?' },
};
const L = TXT[LG] || TXT.en;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const tok = () => { try { return localStorage.getItem('bsacc'); } catch { return null; } };
async function call(p, method = 'GET', body) {
  const t = tok();
  const r = await fetch(API + p, { method, headers: { ...(t ? { authorization: 'Bearer ' + t } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || r.status); e.code = j.error; throw e; }
  return j;
}
const fmt = s => new Date(s * 1000).toLocaleString(LG === 'el' ? 'el-GR' : 'en-GB', { timeZone: 'Europe/Athens', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
// μόνο το κομμάτι της γλώσσας της σελίδας (EN:/ES:/SR:/TR:), αλλιώς το ελληνικό
function analysis(block) {
  const body = block.split('\n').slice(1).join('\n');
  const parts = body.split(/\n(EN|ES|SR|TR):\s*\n/);
  const want = LG.toUpperCase(), i = parts.indexOf(want);
  return (i > 0 ? parts[i + 1] : parts[0]).trim();
}

let me = null, F = null, TEAMS = {};
// ονόματα ομάδων από τα δεδομένα του site (ελληνικά στη θέση 0, αγγλικά στη 3)
const DATA = fetch((X.base || '/') + 'assets/data.json').then(r => r.json()).catch(() => null);
const tn = c => { const t = TEAMS[c]; return t ? (LG === 'el' ? t[0] : t[3] || t[0]) : c; };
async function load() {
  const qs = new URLSearchParams(location.search).get('checkout');
  let note = qs === 'success' ? L.ok : qs === 'cancel' ? L.cancel : '';
  const [cfg, feed] = await Promise.all([call('/config').catch(() => ({})), call('/pro/feed').catch(() => null)]);
  if (tok()) me = await call('/me').catch(() => null);
  F = feed;
  TEAMS = (await DATA)?.teams || {};
  const st = me?.premium?.status || 'free';
  let h = note ? `<p class="pronote">${esc(note)}</p>` : '';
  if (!cfg.billing && !F?.premium) h += `<p class="sub">${esc(L.unavailable)}</p>`;
  else if (!me) h += `<p>${esc(L.signin)}</p><button type="button" class="btn" data-a="signin">${esc(L.signbtn)}</button>`;
  else if (me.premium?.premium) h += `<p><b>${esc(L.active)}</b></p><p><button type="button" class="btn" data-a="tg">✈️ ${esc(L.tg)}</button> <button type="button" data-a="portal">${esc(L.manage)}</button></p>`;
  else if (['past_due', 'unpaid'].includes(st)) h += `<p>${esc(L.failed)}</p><button type="button" data-a="portal">${esc(L.manage)}</button>`;
  else h += `<label class="prowaiver"><input type="checkbox" id="pro-waiver"> ${esc(L.waiver)} <a href="${esc(app.dataset.terms)}">${esc(L.terms)}</a>.</label><p><button type="button" class="btn" data-a="checkout">${esc(L.sub)}</button></p>`;
  if (F?.admin) h += adminForm();
  app.innerHTML = h;
  paintFeed();
  // μετά την πληρωμή το webhook μπορεί να αργήσει λίγα δευτερόλεπτα
  if (qs === 'success' && me && !me.premium?.premium) setTimeout(load, 4000);
}
function paintFeed() {
  const P = F?.picks || [];
  if (!P.length) { feedEl.innerHTML = `<p class="sub">${esc(L.none)}</p>`; return; }
  feedEl.innerHTML = P.map(p => `<article class="propick${p.locked ? ' locked' : ''}">
<h3>${esc(p.game.split('-').map(tn).join(' – '))} <small>· ${esc(L.starts)} ${esc(fmt(p.start))}${p.free ? ` · ${esc(L.freeTag)}` : ''}</small></h3>
${p.locked ? `<p>${esc(L.locked)} <small>(${esc(L.posted)} ${esc(fmt(p.created))})</small></p>`
    : `<p class="prosel">👉 <b>${esc(p.selection)}</b>${p.odds ? ` @${Number(p.odds).toFixed(2)}` : ''}</p>${md(analysis(p.block))}`}
${F.admin && p.start > F.now ? `<button type="button" data-del="${p.id}">${esc(L.del)}</button>` : ''}
</article>`).join('');
}
function channelBox() {
  const c = F?.channel; if (!c) return '';
  const cur = c.candidates.find(x => x.id === c.current);
  const rows = c.candidates.filter(x => x.id !== c.current).map(x => `<p>📢 ${esc(x.title || x.id)} <button type="button" data-ch="${esc(x.id)}">${esc(L.chUse)}</button></p>`).join('');
  return `<h3>${esc(L.ch)}</h3>${c.current ? `<p>${esc(L.chCur)} <b>${esc(cur?.title || c.current)}</b></p>` : `<p class="sub">${esc(L.chNone)}</p>`}${c.fixed ? '' : rows}`;
}
function adminForm() {
  return `<details class="proadmin"><summary>${esc(L.admin)}</summary>${channelBox()}<p class="sub">${esc(L.adminHelp)}</p>
<textarea id="pro-block" rows="10" style="width:100%"></textarea>
<label>${esc(L.start)} <input type="datetime-local" id="pro-start"></label>
<label style="display:block;margin:.5em 0"><input type="checkbox" id="pro-free"> ${esc(L.free)}</label>
<p><button type="button" data-a="save">${esc(L.save)}</button></p></details>`;
}
// ώρα Αθήνας από το datetime-local → unix
function athensToUnix(v) {
  const [d, t] = v.split('T'); const [Y, M, D] = d.split('-').map(Number); const [h, m] = t.split(':').map(Number);
  const guess = Date.UTC(Y, M - 1, D, h, m);
  const off = new Date(guess).toLocaleString('en-US', { timeZone: 'Europe/Athens', hour12: false, hour: '2-digit' });
  const diff = (Number(off) - new Date(guess).getUTCHours() + 24) % 24;
  return Math.floor((guess - diff * 3600e3) / 1000);
}
// προσυμπλήρωση της ώρας τζάμπολ από το πρόγραμμα του site
async function guessStart(head) {
  const m = /^\s*(\d+)\s*\|\s*([A-Z]{2,4})-([A-Z]{2,4})/.exec(head); if (!m) return;
  const d = await DATA;
  const g = d?.league?.games?.find(x => x[0] === +m[1] && x[2] === m[2] && x[3] === m[3]); if (!g) return;
  const w = g[1], t = Date.UTC(2020 + (+w[8]), +w.slice(0, 2) - 1, +w.slice(2, 4), +w.slice(4, 6), +w.slice(6, 8));
  const a = new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Athens' }).replace(' ', 'T').slice(0, 16);
  const el = document.getElementById('pro-start'); if (el && !el.value) el.value = a;
}
app.addEventListener('input', e => { if (e.target.id === 'pro-block') guessStart(e.target.value.split('\n')[0]); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button[data-a], button[data-del], button[data-ch]'); if (!b) return;
  const a = b.dataset.a;
  try {
    if (a === 'signin') { document.querySelector('[data-acc], .accbtn')?.click(); return; }
    if (a === 'checkout') {
      if (!document.getElementById('pro-waiver')?.checked) { alert(L.need); return; }
      const { url } = await call('/billing/checkout', 'POST', { waiver: true, lang: LG });
      location.assign(url); return;
    }
    if (a === 'portal') { const { url } = await call('/billing/portal', 'POST'); location.assign(url); return; }
    if (a === 'tg') {
      try { const { url } = await call('/pro/telegram', 'POST'); location.assign(url); }
      catch (err) { alert(err.code === 'telegram_not_linked' ? L.tgLink : L.err); }
      return;
    }
    if (a === 'save') {
      const block = document.getElementById('pro-block').value, v = document.getElementById('pro-start').value;
      await call('/pro/picks', 'POST', { block, start: athensToUnix(v), tipster: 'high-fidelity', free: !!document.getElementById('pro-free')?.checked });
      alert(L.saved); await load(); return;
    }
    if (b.dataset.ch) { await call('/pro/channel', 'POST', { id: b.dataset.ch }); await load(); return; }
    if (b.dataset.del && confirm(L.delq)) { await call('/pro/picks/' + b.dataset.del, 'DELETE'); await load(); }
  } catch (err) { alert(L.err + (err.code ? ` (${err.code})` : '')); }
});
load();
