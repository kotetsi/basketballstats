// Σελίδα «EuroLeague στην τηλεόραση»: οι αγώνες των επόμενων 7 ημερών με ώρα και κανάλι.
// Το ακριβές κανάλι ανά αγώνα έρχεται από το kanalia.md (TVX)· όπου λείπει, γράφει τον σταθμό με τα δικαιώματα.
// Κάθε γλώσσα δείχνει τη χώρα της και την τοπική ώρα της· τα αγγλικά δείχνουν όλες τις χώρες σε ώρα CET.

export const TV_SLUG = { el: 'tileorasi', en: 'tv-schedule', es: 'television', sr: 'tv-prenosi', tr: 'tv-yayinlari' };
export const TV_TZ = { el: 'Europe/Athens', en: 'Europe/Berlin', es: 'Europe/Madrid', sr: 'Europe/Belgrade', tr: 'Europe/Istanbul' };
const LOC = { el: 'el-GR', en: 'en-GB', es: 'es-ES', sr: 'sr-Latn-RS', tr: 'tr-TR' };
// ομάδες που ψάχνουν περισσότερο οι αναγνώστες κάθε γλώσσας (για το FAQ «πότε παίζει η ομάδα μου»)
const FOCUS = { el: ['OLY', 'PAN'], es: ['MAD', 'BAR', 'BAS', 'PAM'], sr: ['RED', 'PAR'], tr: ['ULK', 'IST', 'BES'], en: [] };

// Οι αγώνες της σελίδας: από την αρχή της σημερινής ημέρας (τοπική ώρα) έως +7 ημέρες.
// Αν δεν υπάρχει κανένας (διακοπή για εθνικές ομάδες, γιορτές), οι αγώνες της επόμενης αγωνιστικής.
export function tvWindow(games, startOf, now, tz, days = 7) {
  const dayKey = ms => new Date(ms).toLocaleDateString('sv-SE', { timeZone: tz });
  const today = dayKey(now), last = dayKey(now + days * 864e5);
  const inWin = games.filter(g => { const ms = startOf(g); if (!Number.isFinite(ms)) return false; const k = dayKey(ms); return k >= today && k <= last; });
  if (inWin.length) return inWin.sort((a, b) => startOf(a) - startOf(b));
  const next = games.filter(g => !g[6] && startOf(g) > now).sort((a, b) => startOf(a) - startOf(b));
  if (!next.length) return [];
  return next.filter(g => g[0] === next[0][0]);
}

export function tvPage(h) {
  const { LG, T, esc, tName, urlFor, games, startOf, TVX, TV_DEF, now, SITE_NAME, B, crumbs, rdTxt, updated } = h;
  const tz = TV_TZ[LG], loc = LOC[LG];
  const exact = (lg, g) => TVX[`${g[0]}|${g[2]}|${g[3]}`]?.[lg] || '';
  const chan = (lg, g) => exact(lg, g) || TV_DEF[lg].n;
  const hm = ms => new Date(ms).toLocaleTimeString(loc, { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dLong = ms => new Date(ms).toLocaleDateString(loc, { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' });
  const dayKey = ms => new Date(ms).toLocaleDateString('sv-SE', { timeZone: tz });
  const tzName = T('ώρα Ελλάδας', 'CET (Central European Time)', 'hora peninsular', 'srpsko vreme', 'Türkiye saati');
  const W = tvWindow(games, startOf, now, tz);
  let pending = false;
  const chanHtml = g => {
    if (LG === 'en') {
      const parts = [['Greece', 'el'], ['Spain', 'es'], ['Serbia', 'sr'], ['Türkiye', 'tr']].map(([c, k]) => { const x = exact(k, g); if (!x) pending = true; return `${c}: <b>${esc(chan(k, g))}</b>${x ? '' : '*'}`; });
      return `<span class="tvlist">📺 ${parts.join(' · ')} · elsewhere: <b>EuroLeague TV</b></span>`;
    }
    const x = exact(LG, g); if (!x) pending = true;
    return `<span class="tvch">📺 ${esc(chan(LG, g))}${x ? '' : '*'}</span>`;
  };
  const row = g => {
    const ms = startOf(g);
    const right = g[6] ? `<b class="tdfin">${g[4]}-${g[5]}</b><small>${T('Τελικό', 'Final', 'Final', 'Kraj', 'Maç sonu')}</small>` : '';
    return `<div class="tdg"><div class="tdt">${hm(ms)}<small>${esc(rdTxt(g[0]))}</small></div><div class="tdn"><a href="${urlFor(LG, `game:${g[0]}|${g[2]}|${g[3]}`)}">${esc(tName(g[2]))} – ${esc(tName(g[3]))}</a> ${chanHtml(g)}</div><div class="tdr">${right}</div></div>`;
  };
  const days = [];
  for (const g of W) { const k = dayKey(startOf(g)); let d = days.find(x => x.k === k); if (!d) days.push(d = { k, ms: startOf(g), gs: [] }); d.gs.push(g); }
  const body = days.length
    ? days.map(d => `<section class="tvday"><h2>${esc(dLong(d.ms).replace(/^./, c => c.toUpperCase()))}</h2>${d.gs.map(row).join('')}</section>`).join('')
    : `<p class="sub">${T('Δεν υπάρχουν προγραμματισμένοι αγώνες αυτή τη στιγμή.', 'No games are scheduled right now.', 'No hay partidos programados en este momento.', 'Trenutno nema zakazanih utakmica.', 'Şu anda planlanmış maç yok.')}</p>`;

  // επόμενος αγώνας των ομάδων που ενδιαφέρουν κάθε γλώσσα
  const upcoming = games.filter(g => !g[6] && startOf(g) > now).sort((a, b) => startOf(a) - startOf(b));
  const nextOf = c => upcoming.find(g => g[2] === c || g[3] === c);
  const focusGames = [...new Set(FOCUS[LG].map(nextOf).filter(Boolean))].sort((a, b) => startOf(a) - startOf(b));
  const focusLines = focusGames.map(g => { const ms = startOf(g);
    return T(`${tName(g[2])} – ${tName(g[3])}: ${dLong(ms)} στις ${hm(ms)}, ${chan(LG, g)}.`, '', `${tName(g[2])} - ${tName(g[3])}: ${dLong(ms)} a las ${hm(ms)}, ${chan(LG, g)}.`, `${tName(g[2])} - ${tName(g[3])}: ${dLong(ms)} u ${hm(ms)}, ${chan(LG, g)}.`, `${tName(g[2])} - ${tName(g[3])}: ${dLong(ms)} saat ${hm(ms)}, ${chan(LG, g)}.`); });

  const FAQ = [];
  FAQ.push([
    T('Σε ποιο κανάλι δείχνει η EuroLeague στην Ελλάδα;', 'Where can I watch the EuroLeague on TV?', '¿Dónde se ve la Euroliga en España?', 'Gde se gleda Evroliga u Srbiji?', 'EuroLeague Türkiye’de hangi kanalda?'),
    T('Όλους τους αγώνες της EuroLeague στην Ελλάδα τους μεταδίδουν τα συνδρομητικά κανάλια Novasports. Σε κάθε αγωνιστική ανακοινώνεται σε ποιο κανάλι (Novasports Prime, Novasports Start ή Novasports 2–6) θα δείξει κάθε αγώνας· τα κανάλια φαίνονται στον πίνακα παραπάνω.',
      'Greece: Novasports. Spain: Movistar Plus+. Serbia: Arena Sport. Türkiye: S Sport. In most other countries the official subscription service EuroLeague TV shows every game. The table above lists the exact channel for each game once it is announced.',
      'En España la Euroliga se ve en Movistar Plus+. Los partidos se reparten entre Movistar Plus+, M+ Vamos y los canales Baloncesto por M+; el canal de cada partido aparece en la tabla de arriba en cuanto se anuncia.',
      'U Srbiji Evroligu prenosi Arena Sport, na svojim Premium kanalima. Tačan kanal za svaku utakmicu nalazi se u tabeli iznad čim bude objavljen.',
      'EuroLeague maçları Türkiye’de S Sport ve S Sport Plus’tan yayınlanır. Her maçın kanalı açıklandığında yukarıdaki tabloda yer alır.')]);
  if (focusLines.length) FAQ.push([
    T(`Πότε παίζει ο Ολυμπιακός και ο Παναθηναϊκός και σε ποιο κανάλι;`, '', '¿Cuándo juegan Real Madrid, Barça, Baskonia y Valencia y en qué canal?', 'Kada igraju Crvena zvezda i Partizan i na kom kanalu?', 'Fenerbahçe, Anadolu Efes ve Beşiktaş ne zaman, hangi kanalda?'),
    focusLines.join(' ')]);
  FAQ.push([
    T('Γιατί σε κάποιους αγώνες γράφει μόνο «Novasports»;', 'Why do some games show only the broadcaster’s name?', '¿Por qué algunos partidos solo dicen «Movistar Plus+»?', 'Zašto kod nekih utakmica piše samo «Arena Sport»?', 'Neden bazı maçlarda sadece «S Sport» yazıyor?'),
    T('Το ακριβές κανάλι ανακοινώνεται συνήθως 2–3 ημέρες πριν από την αγωνιστική. Μέχρι τότε γράφουμε τον σταθμό που έχει τα δικαιώματα, με αστερίσκο (*), και το ενημερώνουμε μόλις ανακοινωθεί.',
      'The exact channel is usually announced 2–3 days before each round. Until then we show the rights holder with an asterisk (*) and update it once the channel is announced.',
      'El canal exacto suele anunciarse 2 o 3 días antes de cada jornada. Hasta entonces mostramos la cadena con los derechos, con un asterisco (*), y lo actualizamos en cuanto se anuncia.',
      'Tačan kanal se obično objavljuje 2–3 dana pre kola. Do tada pišemo televiziju koja ima prava, sa zvezdicom (*), i ažuriramo čim kanal bude objavljen.',
      'Kesin kanal genellikle her haftadan 2–3 gün önce açıklanır. O zamana kadar yayın haklarına sahip kuruluşu yıldız (*) ile gösteririz ve kanal açıklanınca güncelleriz.')]);
  FAQ.push([
    T('Σε ποια ώρα είναι οι αγώνες;', 'Which time zone are the tip-off times in?', '¿En qué horario están los partidos?', 'U koje vreme su utakmice?', 'Maç saatleri hangi saat diliminde?'),
    T('Όλες οι ώρες είναι ώρα Ελλάδας. Η σελίδα ενημερώνεται κάθε μέρα.', 'All times are CET (Central European Time; Greece and Türkiye are 1 and 2 hours ahead). The page is updated every day.', 'Todas las horas son en horario peninsular (una hora menos en Canarias). La página se actualiza cada día.', 'Sva vremena su po srpskom vremenu. Stranica se ažurira svakog dana.', 'Tüm saatler Türkiye saatidir (TSİ). Sayfa her gün güncellenir.')]);
  const faq = FAQ.filter(([q, a]) => q && a);

  const h1 = T('EuroLeague στην τηλεόραση: κανάλια και ώρες', 'EuroLeague on TV: where to watch every game', 'Euroliga en TV: horarios y canales', 'Evroliga na TV: satnica i kanali', 'EuroLeague hangi kanalda? Maç saatleri ve kanallar');
  const lede = T(`Οι αγώνες της EuroLeague των επόμενων 7 ημερών, με ώρα Ελλάδας και το κανάλι Novasports όπου θα μεταδοθούν.`, `Every EuroLeague game in the next 7 days, with tip-off time (CET) and the channel in Greece, Spain, Serbia and Türkiye.`, `Los partidos de la Euroliga de los próximos 7 días, con horario peninsular y el canal de Movistar Plus+ en el que se emiten.`, `Utakmice Evrolige u narednih 7 dana, sa satnicom po srpskom vremenu i kanalom Arena Sport na kom se prenose.`, `Önümüzdeki 7 gündeki EuroLeague maçları, Türkiye saatiyle başlama saatleri ve yayınlanacakları kanallar.`);
  const first = W.filter(g => !g[6]).slice(0, 2).map(g => `${tName(g[2])} – ${tName(g[3])} ${hm(startOf(g))} ${LG === 'en' ? '' : chan(LG, g)}`.trim());
  const desc = (lede + (first.length ? ' ' + first.join(' · ') + '.' : '')).slice(0, 300);
  const title = T(`EuroLeague στην τηλεόραση: σε ποιο κανάλι παίζουν οι αγώνες | ${SITE_NAME}`, `EuroLeague TV schedule: where to watch every game this week | ${SITE_NAME}`, `Euroliga en TV: horarios y canales de Movistar Plus+ | ${SITE_NAME}`, `Evroliga TV prenosi: satnica i kanali Arena Sport | ${SITE_NAME}`, `EuroLeague hangi kanalda? Maç saatleri ve yayın kanalları | ${SITE_NAME}`);
  const rights = LG === 'en' ? '' : `<p class="sub">${T('Εκτός Ελλάδας', '', 'Fuera de España', 'Van Srbije', 'Türkiye dışında')}: <a href="${TV_DEF.en.u}" rel="nofollow noopener" target="_blank">EuroLeague TV</a> ${T('(επίσημη συνδρομητική υπηρεσία) και οι τοπικοί σταθμοί κάθε χώρας.', '', '(servicio oficial de pago) y las cadenas locales de cada país.', '(zvanični striming uz pretplatu) i lokalne televizije.', '(resmi ücretli yayın platformu) ve her ülkenin yerel kanalları.')}</p>`;
  const main = `<article class="article lead wide anpage todaypage tvpage"><h1>${esc(h1)}</h1>
<p class="lede2">${esc(lede)}</p>
<p class="sub">${T('Ώρες', 'Times', 'Horario', 'Vreme', 'Saatler')}: ${esc(tzName)} · ${T('Τελευταία ενημέρωση', 'Last updated', 'Última actualización', 'Poslednje ažuriranje', 'Son güncelleme')}: ${esc(updated)} · <a href="${urlFor(LG, 'sched')}">${T('Όλο το πρόγραμμα της σεζόν →', 'Full season schedule →', 'Calendario completo →', 'Ceo raspored →', 'Tüm fikstür →')}</a></p>
${body}
${pending ? `<p class="note">* ${T('Ο σταθμός που έχει τα δικαιώματα. Το ακριβές κανάλι ανακοινώνεται συνήθως 2–3 ημέρες πριν και το προσθέτουμε μόλις βγει.', 'Rights holder; the exact channel is usually announced 2–3 days before and added here once it is out.', 'Cadena con los derechos; el canal exacto suele anunciarse 2 o 3 días antes y lo añadimos en cuanto se publica.', 'Televizija koja ima prava; tačan kanal se obično objavljuje 2–3 dana ranije i dodajemo ga čim izađe.', 'Yayın haklarına sahip kuruluş; kesin kanal genellikle 2–3 gün önce açıklanır ve çıkınca ekleriz.')}</p>` : ''}
${rights}
<section class="faq"><h2>${T('Συχνές ερωτήσεις', 'Frequently asked questions', 'Preguntas frecuentes', 'Česta pitanja', 'Sık sorulan sorular')}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>
<p class="note">${T('Τα κανάλια προέρχονται από τις ανακοινώσεις των σταθμών και ελέγχονται σε κάθε αγωνιστική. Σε σπάνιες αλλαγές τελευταίας στιγμής ισχύει η ανακοίνωση του σταθμού.', 'Channels come from the broadcasters’ announcements and are checked every round. In the rare case of a late change, the broadcaster’s own listing applies.', 'Los canales proceden de los anuncios de las cadenas y se revisan cada jornada. Si hay un cambio de última hora, vale la programación de la cadena.', 'Kanali potiču iz najava televizija i proveravaju se svakog kola. U slučaju promene u poslednjem trenutku važi program televizije.', 'Kanallar yayıncıların duyurularından alınır ve her hafta kontrol edilir. Son dakika değişikliğinde yayıncının programı geçerlidir.')}</p></article>`;
  const ld = [crumbs([[SITE_NAME, B(LG)], [h1, urlFor(LG, 'tv')]]), { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  return { title, desc, main, ld, count: W.length };
}
