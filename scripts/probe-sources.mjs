// δοκιμή: ποιες πηγές δεδομένων απαντούν από τους servers του GitHub
const U = [
  'https://basketball.realgm.com/international/scores/2026-12-20',
  'https://www.thesportsdb.com/api/v1/json/3/search_all_leagues.php?s=Basketball',
  'https://www.thesportsdb.com/api/v1/json/3/eventspastleague.php?id=4422',
  'https://www.lnb.fr/elite/calendrier',
  'https://www.lnb.fr',
  'https://www.easycredit-bbl.de/saison/spielplaene_liga-pokalspiele/hauptrunde',
  'https://www.aba-liga.com/calendar/',
  'https://www.tbf.org.tr/ligler/bsl-2026-2027/fikstur',
  'https://lkl.lt/tvarkarastis',
  'https://basket.co.il/',
  'https://www.flashscore.com/basketball/',
  'https://www.proballers.com/basketball/league/24/germany-bbl/schedule',
  'https://www.eurobasket.com/Germany/basketball-BBL.aspx',
  'https://www.basketball-reference.com/international/',
  'https://www.espn.com/',
];
for (const u of U) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log(`${r.status} ${t.length} ${u} :: ${t.slice(0, 120).replace(/\s+/g, ' ')}`);
  } catch (e) { console.log(`ERR ${u} ${e.message}`); }
}
