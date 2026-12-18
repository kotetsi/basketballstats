// Εφαρμογή για κινητό (PWA): πρόταση εγκατάστασης στο site και, μέσα στην εγκατεστημένη εφαρμογή,
// ερώτηση για ειδοποιήσεις στο πρώτο άνοιγμα και μπάρα φόρτωσης. Οι ειδοποιήσεις οι ίδιες: src/account/notify.js (🔔).
(() => {
  const w = window, d = document, n = navigator, S = d.currentScript.dataset, LG = S.lg, BASE = S.base, APP = S.app;
  const DAYS = 30, HIDE = 'bsPwaHide', SNOOZE = 'bsPushHide', WAIT = w.bsPwaWait ?? 8000, APPWAIT = w.bsPwaWait ?? 3000;
  const T = {
    el: { title: 'Βάλε το BasketballStats στο κινητό σου', go: 'Εγκατάσταση', x: 'Κλείσιμο', s1: 'Πάτα {m} δίπλα στη διεύθυνση', s2: 'Πάτα Κοινή χρήση {s}', s3: 'Διάλεξε «Προσθήκη στην οθόνη Αφετηρίας»', qt: 'Να σου λέμε τα νέα της ομάδας σου;', qp: 'Τραυματίες, τελικό σκορ και η ομάδα σου στο Fantasy πριν κλειδώσει, ό,τι διαλέξεις εσύ. Δωρεάν, χωρίς λογαριασμό.', yes: 'Διάλεξε ομάδα', no: 'Όχι τώρα', load: 'Φόρτωση' },
    en: { title: 'Get BasketballStats on your phone', go: 'Install', x: 'Close', s1: 'Tap {m} next to the address', s2: 'Tap Share {s}', s3: 'Choose “Add to Home Screen”', qt: 'Want news about your team?', qp: 'Injuries, final scores and your Fantasy team before the round locks, whatever you choose. Free, no account needed.', yes: 'Choose a team', no: 'Not now', load: 'Loading' },
    es: { title: 'Lleva BasketballStats en tu móvil', go: 'Instalar', x: 'Cerrar', s1: 'Toca {m} junto a la dirección', s2: 'Toca Compartir {s}', s3: 'Elige «Añadir a pantalla de inicio»', qt: '¿Quieres noticias de tu equipo?', qp: 'Lesiones, resultados finales y tu equipo Fantasy antes del cierre, lo que tú elijas. Gratis y sin cuenta.', yes: 'Elegir equipo', no: 'Ahora no', load: 'Cargando' },
    sr: { title: 'Dodaj BasketballStats na telefon', go: 'Instaliraj', x: 'Zatvori', s1: 'Dodirni {m} pored adrese', s2: 'Dodirni Deli {s}', s3: 'Izaberi „Dodaj na početni ekran”', qt: 'Želiš vesti o svom timu?', qp: 'Povrede, konačni rezultati i tvoj Fantasy tim pre zaključavanja, šta god izabereš. Besplatno, bez naloga.', yes: 'Izaberi tim', no: 'Ne sada', load: 'Učitavanje' },
    tr: { title: 'BasketballStats telefonunda olsun', go: 'Yükle', x: 'Kapat', s1: 'Adresin yanındaki {m} simgesine dokun', s2: 'Paylaş’a dokun {s}', s3: '“Ana Ekrana Ekle”yi seç', qt: 'Takımından haber almak ister misin?', qp: 'Sakatlıklar, maç sonuçları ve hafta kilitlenmeden Fantasy takımın, ne seçersen. Ücretsiz, hesap gerekmez.', yes: 'Takım seç', no: 'Şimdi değil', load: 'Yükleniyor' },
  }[LG];
  const ua = n.userAgent, ios = /iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|Viber|Line\/|GSA\//i.test(ua);
  const installed = n.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
  const snoozed = k => Date.now() - (+get(k) || 0) < DAYS * 864e5;
  // πάνω από το κάτω μενού (στο κινητό είναι σταθερό στο κάτω μέρος)
  const navH = () => { const b = d.querySelector('.nav5'); return b && getComputedStyle(b).position === 'fixed' ? b.offsetHeight : 0; };
  // ποτέ μαζί με το μήνυμα για τα cookies ή με ανοιχτό παράθυρο
  const whenFree = fn => { if (d.getElementById('ccb') || d.querySelector('dialog[open]')) setTimeout(whenFree, 1500, fn); else fn(); };
  let box;
  const close = () => { box?.remove(); box = null; };
  function card(label, html) {
    close(); box = d.createElement('div'); box.className = 'pwac'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', label);
    box.style.bottom = `calc(${navH() + 8}px + ${navH() ? '0px' : 'env(safe-area-inset-bottom,0px)'})`;
    box.innerHTML = html; d.body.appendChild(box); return box;
  }

  if (!installed) {
    const ask = ev => { w.bsInstall = ev; d.documentElement.classList.toggle('can-install', !!ev); };
    const run = () => { const ev = w.bsInstall; if (!ev) return; ev.prompt(); ev.userChoice.then(() => ask(null)); };
    const banner = () => whenFree(() => {
      if (box || snoozed(HIDE) || (!ios && !w.bsInstall)) return;
      const m = `<b>≡</b> ${{ el: 'ή', en: 'or', es: 'o', sr: 'ili', tr: 'veya' }[LG]} <b>•••</b>`, s = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 2v13M5 7l5-5 5 5M3 11v10h14V11" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
      card(T.title, `<img src="${BASE}icon-192.png" width="48" height="48" alt=""><div><strong>${T.title}</strong>${ios ? `<ol><li>${T.s1.replace('{m}', m)}</li><li>${T.s2.replace('{s}', s)}</li><li>${T.s3}</li></ol>` : `<button type="button" class="pwayes" data-go>${T.go}</button>`}</div><button type="button" class="pwax" data-x aria-label="${T.x}">×</button>`);
      box.querySelector('[data-x]').onclick = () => { set(HIDE, Date.now()); close(); };
      if (!ios) box.querySelector('[data-go]').onclick = () => { set(HIDE, Date.now()); close(); run(); };
    });
    const offer = !inApp && location.pathname !== APP;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask(e); if (offer && /Android/i.test(ua)) setTimeout(banner, WAIT); });
    addEventListener('appinstalled', () => { ask(null); close(); w.gtag?.('event', 'app_installed'); });
    addEventListener('click', e => { if (e.target.closest('[data-install]')) run(); });
    if (ios && offer) setTimeout(banner, WAIT);
    return;
  }

  // ---- μέσα στην εφαρμογή
  d.documentElement.classList.add('in-app');
  let timer;
  const off = () => { clearTimeout(timer); d.getElementById('pwaload')?.remove(); };
  const on = () => { off(); const l = d.createElement('div'); l.id = 'pwaload'; l.setAttribute('role', 'progressbar'); l.setAttribute('aria-label', T.load); d.body.appendChild(l); timer = setTimeout(off, 15000); };
  addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || a.target === '_blank' || a.hasAttribute('download') || a.origin !== location.origin) return;
    if (a.hash && a.pathname === location.pathname && a.search === location.search) return;
    on();
  });
  addEventListener('pageshow', off);

  async function offerPush() {
    if (!('Notification' in w) || !('PushManager' in w) || !('serviceWorker' in n) || Notification.permission === 'denied' || snoozed(SNOOZE)) return;
    const bell = d.querySelector('.bellbtn'); if (!bell) return;   // το 🔔 υπάρχει μόνο όταν λειτουργεί ο server των ειδοποιήσεων
    if (await (await n.serviceWorker.ready).pushManager.getSubscription()) return;
    whenFree(() => {
      card(T.qt, `<div><strong>${T.qt}</strong><p>${T.qp}</p><button type="button" class="pwayes" data-yes>${T.yes}</button><button type="button" class="pwano" data-no>${T.no}</button></div>`);
      const done = () => { set(SNOOZE, Date.now()); close(); };
      box.querySelector('[data-yes]').onclick = () => { done(); bell.click(); };
      box.querySelector('[data-no]').onclick = done;
    });
  }
  addEventListener('load', () => setTimeout(() => offerPush().catch(() => { }), APPWAIT));
})();
