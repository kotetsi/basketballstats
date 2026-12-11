// Σελίδα «Ποιοι είμαστε» (5 γλώσσες): ιδιοκτήτης, τι κάνει το site, από πού έρχονται τα δεδομένα,
// πώς βγαίνουν οι εκτιμήσεις, πώς γράφονται τα άρθρα, υπεύθυνο στοίχημα, επικοινωνία.
// Μόνο πραγματικά στοιχεία από το site.config.json και το repo· τίποτα επινοημένο.

export const ABOUT_SLUG = { el: 'poioi-eimaste', en: 'about', es: 'sobre-nosotros', sr: 'o-nama', tr: 'hakkimizda' };

/**
 * h: { LG, esc, url(key), siteName, siteUrl, owner, email, social: [{n,u}], gbl, nba }
 */
export function aboutPage(h) {
  const { LG, esc, url, siteName, siteUrl, owner, email, social, gbl, nba } = h;
  const t = (el, en, es, sr, tr) => ({ el, en, es, sr, tr })[LG] ?? en;
  const A = (k, txt) => `<a href="${url(k)}">${esc(txt)}</a>`;
  const age = LG === 'el' ? 21 : 18;
  const ownerLat = LG === 'el' ? owner : 'SPORT FANATICS Single-Member P.C.';
  const addr = t('Ξανθίππου 7, 155 61 Χολαργός, Ελλάδα', 'Xanthippou 7, 155 61 Cholargos, Greece', 'Xanthippou 7, 155 61 Cholargos, Grecia', 'Xanthippou 7, 155 61 Cholargos, Grčka', 'Xanthippou 7, 155 61 Cholargos, Yunanistan');

  const title = t(`Ποιοι είμαστε | ${siteName}`, `About us | ${siteName}`, `Quiénes somos | ${siteName}`, `O nama | ${siteName}`, `Hakkımızda | ${siteName}`);
  const desc = t(
    `Το ${siteName} είναι site στατιστικών και Fantasy για την EuroLeague, από την ${owner}. Από πού έρχονται τα δεδομένα, πώς βγαίνουν οι εκτιμήσεις και πώς γράφονται τα άρθρα.`,
    `${siteName} is a EuroLeague stats and Fantasy site run by ${ownerLat}. Where the data comes from, how the projections are made and how the articles are written.`,
    `${siteName} es una web de estadísticas y Fantasy de la EuroLeague de ${ownerLat}. De dónde salen los datos, cómo se hacen las proyecciones y cómo se escriben los artículos.`,
    `${siteName} je sajt statistike i Fantasy igre za Evroligu, koji vodi ${ownerLat}. Odakle dolaze podaci, kako nastaju projekcije i kako se pišu članci.`,
    `${siteName}, ${ownerLat} tarafından yürütülen bir EuroLeague istatistik ve Fantasy sitesidir. Veriler nereden geliyor, tahminler nasıl yapılıyor ve makaleler nasıl yazılıyor.`);
  const h1 = t('Ποιοι είμαστε', 'About us', 'Quiénes somos', 'O nama', 'Hakkımızda');

  const sources = [
    t('Στατιστικά, πρόγραμμα και box scores EuroLeague και EuroCup: επίσημα δεδομένα της EuroLeague.', 'EuroLeague and EuroCup stats, schedule and box scores: official EuroLeague data.', 'Estadísticas, calendario y box scores de EuroLeague y EuroCup: datos oficiales de la EuroLeague.', 'Statistika, raspored i box score Evrolige i Evrokupa: zvanični podaci Evrolige.', 'EuroLeague ve EuroCup istatistikleri, fikstür ve box score’lar: resmi EuroLeague verileri.'),
    t('Τιμές EuroLeague Fantasy: οι επίσημες τιμές του EuroLeague Fantasy Challenge, μετά από κάθε αγωνιστική.', 'EuroLeague Fantasy prices: the official EuroLeague Fantasy Challenge prices, after every round.', 'Precios del EuroLeague Fantasy: los oficiales del EuroLeague Fantasy Challenge, tras cada jornada.', 'Cene EuroLeague Fantasy: zvanične cene EuroLeague Fantasy Challenge, posle svakog kola.', 'EuroLeague Fantasy fiyatları: her haftadan sonra resmi EuroLeague Fantasy Challenge fiyatları.'),
    t('Τραυματίες και μεταγραφές: δημοσιεύματα και ανακοινώσεις ομάδων, με link στην πηγή σε κάθε γραμμή.', 'Injuries and transfers: news reports and club announcements, with a link to the source on every line.', 'Lesiones y fichajes: noticias y comunicados de los clubes, con enlace a la fuente en cada línea.', 'Povrede i transferi: vesti i saopštenja klubova, sa linkom ka izvoru u svakom redu.', 'Sakatlıklar ve transferler: haberler ve kulüp açıklamaları, her satırda kaynağa bağlantı ile.'),
    t('Αποδόσεις: μόνο από εταιρείες με άδεια στη χώρα κάθε γλώσσας του site.', 'Odds: only from bookmakers licensed in the country of each language version.', 'Cuotas: solo de casas con licencia en el país de cada versión.', 'Kvote: samo od kladionica sa licencom u zemlji svake jezičke verzije.', 'Oranlar: yalnızca her dil sürümünün ülkesinde lisanslı şirketlerden.'),
  ];
  if (LG === 'el' && gbl) sources.push('Stoiximan GBL: δεδομένα αγώνων από το esake.gr.');
  if (LG === 'el' && nba) sources.push('NBA: πρόγραμμα και box scores από το ESPN.');

  const main = `<article class="article lead aboutpage">
<h1>${esc(h1)}</h1>
<p class="lede2">${esc(t(
    `Είμαστε μια ομάδα με πάθος για το μπάσκετ και τους αριθμούς. Ασχολούμαστε με το Fantasy από το 2005, και η χειρότερη μέρα του χρόνου για εμάς είναι η επόμενη του τελικού της EuroLeague. Το ${siteName} είναι ένα site στατιστικών για την EuroLeague, με έμφαση στο EuroLeague Fantasy. Το φτιάχνουμε στην Ελλάδα, σε πέντε γλώσσες, και είναι δωρεάν για όλους.`,
    `We are a team with a passion for basketball and numbers. We have been playing Fantasy since 2005, and the worst day of the year for us is the day after the EuroLeague final. ${siteName} is a EuroLeague stats site with a focus on EuroLeague Fantasy. We build it in Greece, in five languages, and it is free for everyone.`,
    `Somos un equipo apasionado por el baloncesto y los números. Jugamos al Fantasy desde 2005, y el peor día del año para nosotros es el día después de la final de la EuroLeague. ${siteName} es una web de estadísticas de la EuroLeague centrada en el EuroLeague Fantasy. La hacemos en Grecia, en cinco idiomas, y es gratis para todos.`,
    `Mi smo tim sa strašću prema košarci i brojevima. Fantasy igramo od 2005. godine, a najgori dan u godini za nas je dan posle finala Evrolige. ${siteName} je sajt statistike Evrolige sa fokusom na EuroLeague Fantasy. Pravimo ga u Grčkoj, na pet jezika, i besplatan je za sve.`,
    `Basketbola ve sayılara tutkuyla bağlı bir ekibiz. 2005’ten beri Fantasy oynuyoruz ve bizim için yılın en kötü günü EuroLeague finalinin ertesi günü. ${siteName}, EuroLeague Fantasy odaklı bir EuroLeague istatistik sitesidir. Yunanistan’da, beş dilde hazırlıyoruz ve herkes için ücretsiz.`))}</p>

<h2>${esc(t('Ποιος είναι πίσω από το site', 'Who runs the site', 'Quién está detrás', 'Ko stoji iza sajta', 'Siteyi kim yürütüyor'))}</h2>
<p>${esc(t(
    `Το ${siteName} ανήκει στην ${owner}, εταιρεία με έδρα στον Χολαργό που δραστηριοποιείται στο ηλεκτρονικό εμπόριο αθλητικών ειδών (Sport Arena).`,
    `${siteName} is owned by ${ownerLat}, a company based in Cholargos, Greece, that runs the online sports store Sport Arena.`,
    `${siteName} pertenece a ${ownerLat}, empresa con sede en Cholargos (Grecia) que gestiona la tienda deportiva online Sport Arena.`,
    `${siteName} je u vlasništvu firme ${ownerLat} iz Holargosa (Grčka), koja vodi onlajn prodavnicu sportske opreme Sport Arena.`,
    `${siteName}, Yunanistan’ın Cholargos kentinde bulunan ve çevrimiçi spor mağazası Sport Arena’yı işleten ${ownerLat} şirketine aittir.`))}</p>
<ul class="aboutfacts">
<li><b>${esc(t('Εταιρεία', 'Company', 'Empresa', 'Firma', 'Şirket'))}:</b> ${esc(ownerLat)}</li>
<li><b>${esc(t('Διεύθυνση', 'Address', 'Dirección', 'Adresa', 'Adres'))}:</b> ${esc(addr)}</li>
<li><b>Email:</b> <a href="mailto:${esc(email)}">${esc(email)}</a></li>
</ul>

<h2>${esc(t('Τι θα βρεις εδώ', 'What you will find here', 'Qué encontrarás aquí', 'Šta ćeš naći ovde', 'Burada neler var'))}</h2>
<ul>
<li>${A('fantasy', t('EuroLeague Fantasy', 'EuroLeague Fantasy', 'EuroLeague Fantasy', 'EuroLeague Fantasy', 'EuroLeague Fantasy'))}: ${esc(t('εκτιμήσεις PIR για κάθε παίκτη, αρχηγοί, τιμές, optimizer και ένα άρθρο κάθε αγωνιστική.', 'PIR projections for every player, captains, prices, an optimizer and an article every round.', 'proyecciones de PIR de cada jugador, capitanes, precios, optimizador y un artículo cada jornada.', 'PIR projekcije za svakog igrača, kapiteni, cene, optimizator i članak svako kolo.', 'her oyuncu için PIR tahminleri, kaptanlar, fiyatlar, optimizer ve her hafta bir makale.'))} ${A('fxrules', t('Ο οδηγός του παιχνιδιού →', 'The game guide →', 'La guía del juego →', 'Vodič kroz igru →', 'Oyun rehberi →'))}</li>
<li>${esc(t('Στατιστικά παικτών και ομάδων, βαθμολογία, πρόγραμμα, κορυφαίοι και ιστορικό.', 'Player and team stats, standings, schedule, leaders and history.', 'Estadísticas de jugadores y equipos, clasificación, calendario, líderes e historia.', 'Statistika igrača i timova, tabela, raspored, lideri i istorija.', 'Oyuncu ve takım istatistikleri, puan durumu, fikstür, liderler ve tarihçe.'))}</li>
<li>${A('inj', t('Τραυματίες κάθε αγωνιστικής', 'Injury report for every round', 'Lesionados de cada jornada', 'Povrede za svako kolo', 'Her haftanın sakatlık raporu'))}</li>
<li>${A('preds', t('Προγνωστικά του μοντέλου μας', 'Our model’s predictions', 'Pronósticos de nuestro modelo', 'Prognoze našeg modela', 'Modelimizin tahminleri'))} ${esc(t(`(${age}+)`, `(${age}+)`, `(${age}+)`, `(${age}+)`, `(${age}+)`))}</li>
</ul>

<h2>${esc(t('Από πού έρχονται τα δεδομένα', 'Where the data comes from', 'De dónde salen los datos', 'Odakle dolaze podaci', 'Veriler nereden geliyor'))}</h2>
<ul>${sources.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
<p>${esc(t('Τα δεδομένα ενημερώνονται αυτόματα κάθε μέρα. Αν δεν υπάρχει ένα στοιχείο, το πεδίο μένει κενό: δεν το συμπληρώνουμε με εκτίμηση χωρίς να το γράφουμε.', 'Data is updated automatically every day. If a figure is not available, the field stays empty: we never fill it with an estimate without saying so.', 'Los datos se actualizan automáticamente cada día. Si falta un dato, el campo queda vacío: nunca lo rellenamos con una estimación sin indicarlo.', 'Podaci se automatski ažuriraju svakog dana. Ako neki podatak nije dostupan, polje ostaje prazno: nikad ga ne popunjavamo procenom bez napomene.', 'Veriler her gün otomatik güncellenir. Bir veri yoksa alan boş kalır: belirtmeden asla tahminle doldurmayız.'))}</p>

<h2>${esc(t('Πώς βγαίνουν οι εκτιμήσεις', 'How the projections are made', 'Cómo se hacen las proyecciones', 'Kako nastaju projekcije', 'Tahminler nasıl yapılıyor'))}</h2>
<p>${esc(t(
    'Οι εκτιμήσεις (λεπτά, πόντοι, ριμπάουντ, ασίστ, PIR, νικητής αγώνα) βγαίνουν από στατιστικά μοντέλα που εκπαιδεύονται μόνο σε αγώνες που έχουν ήδη παιχτεί. Κάθε πρόβλεψη κλειδώνει πριν από το τζάμπολ και βαθμολογείται μετά τον αγώνα, ώστε να φαίνεται δημόσια πόσο πέφτουμε μέσα, και όταν πέφτουμε έξω.',
    'Projections (minutes, points, rebounds, assists, PIR, game winner) come from statistical models trained only on games that have already been played. Every prediction is locked before tip-off and scored after the game, so you can see publicly how accurate we are, including when we get it wrong.',
    'Las proyecciones (minutos, puntos, rebotes, asistencias, PIR, ganador) salen de modelos estadísticos entrenados solo con partidos ya jugados. Cada predicción se bloquea antes del salto inicial y se puntúa tras el partido, para que se vea públicamente cuánto acertamos, también cuando fallamos.',
    'Projekcije (minuti, poeni, skokovi, asistencije, PIR, pobednik) dolaze iz statističkih modela treniranih samo na već odigranim utakmicama. Svaka prognoza se zaključava pre početka i ocenjuje posle utakmice, da bi se javno videlo koliko pogađamo, i kada grešimo.',
    'Tahminler (dakika, sayı, ribaund, asist, PIR, maç kazananı) yalnızca oynanmış maçlarla eğitilen istatistiksel modellerden gelir. Her tahmin hava atışından önce kilitlenir ve maçtan sonra puanlanır; böylece ne kadar isabetli olduğumuz, yanıldığımız durumlar dahil, herkese açık görünür.'))}</p>
<p>${A('model', t('Πόσο πέφτει μέσα το μοντέλο →', 'Model accuracy →', 'Acierto del modelo →', 'Tačnost modela →', 'Model isabeti →'))} · ${A('engperf', t('Ακρίβεια προβλέψεων παικτών →', 'Player prediction accuracy →', 'Precisión de predicciones de jugadores →', 'Tačnost prognoza igrača →', 'Oyuncu tahmin doğruluğu →'))}</p>

<h2>${esc(t('Πώς γράφονται τα άρθρα', 'How the articles are written', 'Cómo se escriben los artículos', 'Kako se pišu članci', 'Makaleler nasıl yazılıyor'))}</h2>
<p>${esc(t(
    'Τα άρθρα (Fantasy ανά αγωνιστική, αναλύσεις αγώνων, αγωνιστική σε αριθμούς) γράφονται από τα δεδομένα του site, με τη βοήθεια αυτοματοποιημένων εργαλείων. Πριν δημοσιευτούν ελέγχεται ότι κάθε αριθμός υπάρχει στα δεδομένα και ότι κάθε παίκτης είναι στη σωστή ομάδα. Όπου υπάρχει προσωπική άποψη, γράφεται με το όνομα του ανθρώπου που τη δίνει.',
    'Articles (Fantasy each round, game previews, round in numbers) are written from the site’s data with the help of automated tools. Before they are published we check that every number exists in the data and that every player is on the right team. Where there is a personal opinion, it is signed by the person who gives it.',
    'Los artículos (Fantasy de cada jornada, análisis de partidos, la jornada en cifras) se escriben a partir de los datos de la web con ayuda de herramientas automatizadas. Antes de publicarlos comprobamos que cada cifra existe en los datos y que cada jugador está en el equipo correcto. Cuando hay una opinión personal, va firmada por quien la da.',
    'Članci (Fantasy za svako kolo, analize utakmica, kolo u brojkama) pišu se na osnovu podataka sajta uz pomoć automatizovanih alata. Pre objave proveravamo da svaki broj postoji u podacima i da je svaki igrač u pravom timu. Gde postoji lično mišljenje, potpisano je imenom osobe koja ga daje.',
    'Makaleler (her hafta Fantasy, maç analizleri, rakamlarla hafta) sitenin verilerinden, otomatik araçların yardımıyla yazılır. Yayınlanmadan önce her sayının verilerde olduğu ve her oyuncunun doğru takımda olduğu kontrol edilir. Kişisel bir görüş varsa, onu veren kişinin adıyla imzalanır.'))}</p>
<p>${esc(t('Αν βρεις λάθος, γράψε μας στο', 'If you spot a mistake, write to us at', 'Si ves un error, escríbenos a', 'Ako primetiš grešku, piši nam na', 'Bir hata görürsen bize yaz:'))} <a href="mailto:${esc(email)}">${esc(email)}</a>. ${esc(t('Διορθώνουμε και γράφουμε την ημερομηνία της διόρθωσης.', 'We fix it and note the date of the correction.', 'Lo corregimos e indicamos la fecha de la corrección.', 'Ispravljamo i navodimo datum ispravke.', 'Düzeltir ve düzeltme tarihini belirtiriz.'))}</p>

<h2>${esc(t('Ανεξαρτησία και υπεύθυνο στοίχημα', 'Independence and responsible gambling', 'Independencia y juego responsable', 'Nezavisnost i odgovorno klađenje', 'Bağımsızlık ve sorumlu bahis'))}</h2>
<p>${esc(t(
    `Δεν έχουμε σχέση με την EuroLeague, το EuroLeague Fantasy Challenge ή κάποια ομάδα. Τα ονόματα και τα στατιστικά χρησιμοποιούνται μόνο για ενημέρωση. Τα προγνωστικά είναι εκτιμήσεις και όχι συμβουλή: το στοίχημα επιτρέπεται μόνο σε άτομα άνω των ${age} ετών. Παίξε υπεύθυνα.`,
    `We are not affiliated with the EuroLeague, the EuroLeague Fantasy Challenge or any club. Names and statistics are used for information only. Predictions are estimates, not advice: betting is for adults aged ${age}+ only. Please gamble responsibly.`,
    `No tenemos relación con la EuroLeague, el EuroLeague Fantasy Challenge ni ningún club. Los nombres y estadísticas se usan solo a título informativo. Los pronósticos son estimaciones, no consejos: apostar solo está permitido a mayores de ${age} años. Juega con responsabilidad.`,
    `Nismo povezani sa Evroligom, EuroLeague Fantasy Challenge ni sa bilo kojim klubom. Imena i statistika koriste se samo informativno. Prognoze su procene, a ne savet: klađenje je dozvoljeno samo punoletnim osobama (${age}+). Kladi se odgovorno.`,
    `EuroLeague, EuroLeague Fantasy Challenge veya herhangi bir kulüple bağlantımız yoktur. İsimler ve istatistikler yalnızca bilgi amaçlıdır. Tahminler tavsiye değil, tahmindir: bahis yalnızca ${age} yaş üstü içindir. Sorumlu oyna.`))}</p>
<p>${A('legal', t('Πολιτική απορρήτου →', 'Privacy policy →', 'Política de privacidad →', 'Politika privatnosti →', 'Gizlilik politikası →'))}</p>
${social.length ? `<h2>${esc(t('Βρες μας', 'Find us', 'Encuéntranos', 'Pronađi nas', 'Bizi bul'))}</h2><p class="social">${social.map(x => `<a href="${esc(x.u)}" rel="me noopener" target="_blank">${esc(x.n)}</a>`).join(' · ')}</p>` : ''}
</article>`;

  const ld = [
    { '@context': 'https://schema.org', '@type': 'AboutPage', name: h1, url: siteUrl + url('about'), inLanguage: LG, mainEntity: { '@id': siteUrl + '/#org' } },
    { '@context': 'https://schema.org', '@type': 'Organization', '@id': siteUrl + '/#org', name: siteName, url: siteUrl + '/', logo: siteUrl + '/icon-512.png', email,
      parentOrganization: { '@type': 'Organization', name: owner, address: { '@type': 'PostalAddress', streetAddress: 'Ξανθίππου 7', postalCode: '15561', addressLocality: 'Χολαργός', addressCountry: 'GR' } },
      sameAs: social.map(x => x.u) },
  ];
  return { title, desc, main, ld };
}
