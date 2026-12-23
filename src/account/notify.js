// Ειδοποιήσεις push χωρίς λογαριασμό (κουμπί 🔔 στην κεφαλίδα): νέα picks του High Fidelity, τραυματίες/απουσίες
// και τελικό σκορ της ομάδας του επισκέπτη. Server: workers/account (/push/public), αποστολή: scripts/public-alerts.mjs.
const X = JSON.parse(document.getElementById('acctx').textContent);
const API = X.api, LG = X.lg, BASE = X.base || '/';
const TXT = {
  el: { fx: 'Η ομάδα μου στο Fantasy', fxd: 'Αν κάποιος από τους 10 παίκτες σου βγει εκτός ή αμφίβολος (με πρόταση αντικατάστασης), αν ο αρχηγός σου δεν παίζει, και υπενθύμιση πριν κλειδώσει η αγωνιστική.', fxNo: 'Δεν έχεις ακόμα ομάδα 10 παικτών στον Fantasy Manager.', fxGo: 'Πέρασε την ομάδα σου →', fxAsk: 'Να σε ειδοποιούμε αν κάποιος παίκτης σου βγει εκτός πριν κλειδώσει η αγωνιστική;', fxYes: 'Ναι, ειδοποίησέ με', btn: 'Ειδοποιήσεις', title: 'Ειδοποιήσεις στο κινητό', intro: 'Δωρεάν και χωρίς λογαριασμό. Διάλεξε τι θέλεις να μαθαίνεις:', picks: 'Νέα picks του High Fidelity', team: 'Η ομάδα που υποστηρίζω', inj: 'Τραυματίες και απουσίες της', score: 'Τελικό σκορ των αγώνων της', on: 'Ενεργοποίηση', save: 'Αποθήκευση', off: 'Απενεργοποίηση', ok: 'Έτοιμο! Θα λαμβάνεις ειδοποιήσεις σε αυτή τη συσκευή.', offd: 'Οι ειδοποιήσεις απενεργοποιήθηκαν.', denied: 'Ο browser μπλόκαρε τις ειδοποιήσεις. Επίτρεψέ τες από τις ρυθμίσεις του site και δοκίμασε ξανά.', ios: 'Στο iPhone: πρόσθεσε πρώτα το site στην αρχική οθόνη (Κοινοποίηση → «Προσθήκη στην αρχική οθόνη») και άνοιξέ το από εκεί.', nosup: 'Αυτός ο browser δεν υποστηρίζει ειδοποιήσεις.', none: 'Διάλεξε τουλάχιστον ένα: picks, την ομάδα σου στο Fantasy ή ομάδα με τραυματίες/σκορ.', pick: '— διάλεξε ομάδα —', err: 'Κάτι πήγε στραβά. Δοκίμασε ξανά.', close: 'Κλείσιμο' },
  en: { fx: 'My Fantasy team', fxd: 'If any of your 10 players is ruled out or doubtful (with a suggested replacement), if your captain is not playing, and a reminder before the round locks.', fxNo: 'You do not have a 10-player team in the Fantasy Manager yet.', fxGo: 'Enter your team →', fxAsk: 'Want an alert if one of your players is ruled out before the round locks?', fxYes: 'Yes, alert me', btn: 'Alerts', title: 'Phone alerts', intro: 'Free, no account needed. Choose what you want to hear about:', picks: 'New High Fidelity picks', team: 'Team I support', inj: 'Its injuries and absences', score: 'Final scores of its games', on: 'Turn on', save: 'Save', off: 'Turn off', ok: 'Done! You will get alerts on this device.', offd: 'Alerts turned off.', denied: 'Your browser blocked notifications. Allow them in the site settings and try again.', ios: 'On iPhone: first add the site to your Home Screen (Share → “Add to Home Screen”) and open it from there.', nosup: 'This browser does not support notifications.', none: 'Pick at least one: picks, your Fantasy team, or a team with injuries/scores.', pick: '— choose a team —', err: 'Something went wrong. Please try again.', close: 'Close' },
  es: { fx: 'Mi equipo Fantasy', fxd: 'Si alguno de tus 10 jugadores es baja o duda (con un sustituto sugerido), si tu capitán no juega, y un recordatorio antes de que se cierre la jornada.', fxNo: 'Aún no tienes un equipo de 10 jugadores en el Fantasy Manager.', fxGo: 'Introduce tu equipo →', fxAsk: '¿Quieres un aviso si uno de tus jugadores es baja antes del cierre de la jornada?', fxYes: 'Sí, avísame', btn: 'Avisos', title: 'Avisos en el móvil', intro: 'Gratis y sin cuenta. Elige qué quieres saber:', picks: 'Nuevos pronósticos de High Fidelity', team: 'Equipo que apoyo', inj: 'Sus lesiones y bajas', score: 'Resultado final de sus partidos', on: 'Activar', save: 'Guardar', off: 'Desactivar', ok: '¡Listo! Recibirás avisos en este dispositivo.', offd: 'Avisos desactivados.', denied: 'Tu navegador bloqueó las notificaciones. Permítelas en los ajustes del sitio y vuelve a intentarlo.', ios: 'En iPhone: primero añade el sitio a la pantalla de inicio (Compartir → «Añadir a pantalla de inicio») y ábrelo desde allí.', nosup: 'Este navegador no admite notificaciones.', none: 'Elige al menos una opción: pronósticos, o un equipo con lesiones/resultados.', pick: '— elige equipo —', err: 'Algo salió mal. Inténtalo de nuevo.', close: 'Cerrar' },
  sr: { fx: 'Moj Fantasy tim', fxd: 'Ako neki od tvojih 10 igrača ne igra ili je upitan (sa predlogom zamene), ako tvoj kapiten ne igra, i podsetnik pre zaključavanja kola.', fxNo: 'Još nemaš tim od 10 igrača u Fantasy Manager-u.', fxGo: 'Unesi svoj tim →', fxAsk: 'Želiš obaveštenje ako neki tvoj igrač ispadne pre zaključavanja kola?', fxYes: 'Da, obavesti me', btn: 'Obaveštenja', title: 'Obaveštenja na telefonu', intro: 'Besplatno i bez naloga. Izaberi šta želiš da saznaješ:', picks: 'Novi tipovi od High Fidelity', team: 'Tim za koji navijam', inj: 'Njegove povrede i odsustva', score: 'Konačni rezultati njegovih utakmica', on: 'Uključi', save: 'Sačuvaj', off: 'Isključi', ok: 'Gotovo! Dobijaćeš obaveštenja na ovom uređaju.', offd: 'Obaveštenja su isključena.', denied: 'Pregledač je blokirao obaveštenja. Dozvoli ih u podešavanjima sajta i pokušaj ponovo.', ios: 'Na iPhone-u: prvo dodaj sajt na početni ekran (Deli → „Dodaj na početni ekran”) i otvori ga odatle.', nosup: 'Ovaj pregledač ne podržava obaveštenja.', none: 'Izaberi bar jedno: tipove, ili tim sa povredama/rezultatima.', pick: '— izaberi tim —', err: 'Nešto nije u redu. Pokušaj ponovo.', close: 'Zatvori' },
  tr: { fx: 'Fantasy takımım', fxd: '10 oyuncundan biri oynamayacaksa veya şüpheliyse (yedek önerisiyle), kaptanın oynamıyorsa ve hafta kilitlenmeden önce hatırlatma.', fxNo: 'Fantasy Manager’da henüz 10 oyunculu bir takımın yok.', fxGo: 'Takımını gir →', fxAsk: 'Hafta kilitlenmeden önce bir oyuncun oynamayacaksa haber verelim mi?', fxYes: 'Evet, haber ver', btn: 'Bildirimler', title: 'Telefona bildirimler', intro: 'Ücretsiz ve hesap gerektirmez. Neyi öğrenmek istediğini seç:', picks: 'High Fidelity’nin yeni tahminleri', team: 'Tuttuğum takım', inj: 'Sakatlıkları ve eksikleri', score: 'Maçlarının sonuçları', on: 'Aç', save: 'Kaydet', off: 'Kapat', ok: 'Tamam! Bu cihazda bildirim alacaksın.', offd: 'Bildirimler kapatıldı.', denied: 'Tarayıcın bildirimleri engelledi. Site ayarlarından izin verip tekrar dene.', ios: 'iPhone’da: önce siteyi ana ekrana ekle (Paylaş → “Ana Ekrana Ekle”) ve oradan aç.', nosup: 'Bu tarayıcı bildirimleri desteklemiyor.', none: 'En az birini seç: tahminler ya da sakatlık/sonuç için bir takım.', pick: '— takım seç —', err: 'Bir şeyler ters gitti. Tekrar dene.', close: 'Kapat' },
};
const L = TXT[LG] || TXT.en, IDX = { el: 0, en: 3, es: 5, sr: 7, tr: 9 }[LG] ?? 3;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone;
const myTeam = () => { try { return localStorage.getItem('bsMyTeam') || ''; } catch { return ''; } };
// η ενεργή ομάδα του Fantasy Manager (localStorage fmt-v1), στη συμπαγή μορφή που κρατά ο server: μόνο κωδικοί και ρυθμίσεις
const FXK = 'bsFxSync', MGR = X.manager || BASE + 'fantasy/manager/';
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } };
function myFx() {
  let S = null; try { S = JSON.parse(lsGet('fmt-v1')); } catch { }
  const t = S?.teams?.[S.active ?? 0];
  if (!t || !Array.isArray(t.roster) || t.roster.length !== 10) return null;
  return { r: t.roster.map(String), c: t.captain || null, k: t.coach || null, b: t.bank ?? null, x: t.risk === 'safe' ? 'safe' : 'ceiling', m: t.formation || 'auto' };
}
const j = async (p, method = 'GET', body) => { const r = await fetch(API + p, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); const x = await r.json().catch(() => ({})); if (!r.ok) throw new Error(x.error || r.status); return x; };

const btn = document.createElement('button');
btn.type = 'button'; btn.className = 'accbtn bellbtn'; btn.textContent = '🔔'; btn.title = L.btn; btn.setAttribute('aria-label', L.btn);
(document.querySelector('.langs') || document.body).prepend(btn);
const dlg = document.createElement('dialog'); dlg.className = 'accdlg'; document.body.appendChild(dlg);
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

let teams = null, cur = null;
// το service worker μπορεί να μην εγγραφεί ποτέ (ιδιωτική περιήγηση, browsers εφαρμογών): χωρίς όριο το 🔔 θα «κολλούσε» σιωπηλά
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 6000))]);
async function sub() { if (!ok) return null; const reg = await ready(); return reg.pushManager.getSubscription(); }
async function open() {
  if (!teams) teams = await fetch(BASE + 'assets/data.json').then(r => r.json()).then(d => Object.entries(d.teams || {}).map(([c, t]) => [c, t[IDX] || t[0]]).sort((a, b) => a[1].localeCompare(b[1]))).catch(() => []);
  const s = await sub().catch(() => null);
  cur = s ? (await j('/push/public?ep=' + encodeURIComponent(s.endpoint)).catch(() => ({}))).topics || null : null;
  const fx = myFx(), t = cur || { p: 1, t: myTeam() || null, i: 1, s: 1, f: fx ? 1 : 0 };
  dlg.innerHTML = `<h3>🔔 ${esc(L.title)}</h3>${!ok ? `<p>${esc(L.nosup)}</p>${ios ? `<p class="sub">${esc(L.ios)}</p>` : ''}` : `<p class="sub">${esc(L.intro)}</p>
<p><label><input type="checkbox" data-k="f"${t.f && fx ? ' checked' : ''}${fx ? '' : ' disabled'}> <b>${esc(L.fx)}</b></label><br><small>${esc(L.fxd)}</small>${fx ? '' : `<br><small>${esc(L.fxNo)} <a href="${esc(MGR)}">${esc(L.fxGo)}</a></small>`}</p>
<p><label><input type="checkbox" data-k="p"${t.p ? ' checked' : ''}> ${esc(L.picks)}</label></p>
<p><label>${esc(L.team)}: <select data-k="t"><option value="">${esc(L.pick)}</option>${teams.map(([c, n]) => `<option value="${c}"${c === t.t ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></p>
<p style="margin-left:14px"><label><input type="checkbox" data-k="i"${t.i ? ' checked' : ''}> ${esc(L.inj)}</label><br><label><input type="checkbox" data-k="s"${t.s ? ' checked' : ''}> ${esc(L.score)}</label></p>
<p class="accmsg" role="status"></p>
<p><button type="button" data-a="on">${esc(cur ? L.save : L.on)}</button> ${cur ? `<button type="button" data-a="off" class="accsec">${esc(L.off)}</button>` : ''}</p>`}
<p><button type="button" data-a="close" class="accsec">${esc(L.close)}</button></p>`;
  dlg.showModal();
}
const msg = m => { const e = dlg.querySelector('.accmsg'); if (e) e.textContent = m; };
dlg.addEventListener('click', async e => {
  const a = e.target.closest('button[data-a]')?.dataset.a; if (!a) return;
  if (a === 'close') return dlg.close();
  try {
    if (a === 'off') { const s = await sub(); if (s) { await j('/push/public', 'DELETE', { endpoint: s.endpoint }); } cur = null; lsSet(FXK, null); msg(L.offd); return; }
    const v = k => dlg.querySelector(`[data-k="${k}"]`), fx = v('f').checked ? myFx() : null, topics = { p: v('p').checked ? 1 : 0, t: v('t').value || null, i: v('i').checked ? 1 : 0, s: v('s').checked ? 1 : 0, ...(fx ? { f: fx } : {}) };
    if (!topics.p && !fx && !(topics.t && (topics.i || topics.s))) return msg(L.none);
    if (ios) return msg(L.ios);
    if ((await Notification.requestPermission()) !== 'granted') return msg(L.denied);
    const cfg = await j('/config'), key = Uint8Array.from(atob(cfg.vapid.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((cfg.vapid.length + 3) % 4)), c => c.charCodeAt(0));
    const reg = await ready();
    const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const saved = await j('/push/public', 'POST', { endpoint: s.endpoint, lang: LG, topics });
    if (topics.t) try { localStorage.setItem('bsMyTeam', topics.t); } catch { }
    lsSet(FXK, saved.topics?.f ? JSON.stringify(saved.topics.f) : null);
    cur = saved.topics || topics; msg(L.ok); window.bsEv && window.bsEv('push_enabled', { topics: Object.keys(cur || {}).filter(k => cur[k]).join(',') }); document.getElementById('fxbell')?.remove();
  } catch (err) { msg(L.err); }
});
btn.addEventListener('click', () => open().catch(() => { }));

// Συγχρονισμός: όταν ο χρήστης αλλάζει την ομάδα του στον Fantasy Manager, ενημερώνεται και η συνδρομή του (χωρίς να ρωτήσουμε ξανά)
async function syncFx() {
  const last = lsGet(FXK), fx = myFx();
  if (!last || !ok || Notification.permission !== 'granted' || !fx || JSON.stringify(fx) === last) return;
  const s = await sub(); if (!s) return lsSet(FXK, null);
  const tp = (await j('/push/public?ep=' + encodeURIComponent(s.endpoint))).topics;
  if (!tp?.f) return lsSet(FXK, null);                                     // τις έκλεισε από άλλη σελίδα/συσκευή
  const saved = await j('/push/public', 'POST', { endpoint: s.endpoint, lang: LG, topics: { ...tp, f: fx } });
  lsSet(FXK, JSON.stringify(saved.topics?.f || fx));
}
syncFx().catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncFx().catch(() => { }); });

// Στον Fantasy Manager, όποιος έχει πλήρη ομάδα αλλά όχι ειδοποιήσεις γι' αυτήν: μία ερώτηση πάνω από την ομάδα του (κλείνει για 30 ημέρες)
(function fxAsk() {
  const app = document.getElementById('fmApp'), H = 'bsFxAskHide';
  if (!app || !ok || ios || lsGet(FXK) || Notification.permission === 'denied' || Date.now() - (+lsGet(H) || 0) < 30 * 864e5) return;
  const show = () => {
    if (document.getElementById('fxbell') || !myFx() || lsGet(FXK)) return;
    const b = document.createElement('div'); b.id = 'fxbell'; b.className = 'fxbell'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', L.fx);
    b.innerHTML = `<span>🔔 ${esc(L.fxAsk)}</span> <button type="button" data-y>${esc(L.fxYes)}</button> <button type="button" class="accsec" data-n aria-label="${esc(L.close)}">×</button>`;
    b.querySelector('[data-y]').onclick = () => open().catch(() => { });
    b.querySelector('[data-n]').onclick = () => { lsSet(H, Date.now()); b.remove(); };
    app.before(b);
  };
  // ο Manager φορτώνει την ομάδα ασύγχρονα: έλεγχος τώρα και όταν αποθηκεύεται κάτι (αλλαγή ομάδας)
  setTimeout(show, 1500);
  addEventListener('fmt:save', () => setTimeout(show, 300));
})();
