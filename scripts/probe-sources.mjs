const U = [
  'https://www.eurobasket.com/robots.txt',
  'https://www.eurobasket.com/Germany/basketball-BBL-Results.aspx',
  'https://www.eurobasket.com/Germany/basketball-BBL-Schedule.aspx',
  'https://www.eurobasket.com/France/basketball-LNB-Pro-A.aspx',
  'https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php?s=Basketball',
  'https://www.thesportsdb.com/api/v1/json/123/eventsseason.php?id=4422&s=2025-2026',
];
for (const u of U) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' }, signal: AbortSignal.timeout(20000) });
    const t = await r.text();
    console.log(`${r.status} ${t.length} ${u} :: ${u.includes('robots')||u.includes('sportsdb') ? t.slice(0, 1500).replace(/\s+/g, ' ') : (t.match(/<table[\s\S]{0,600}/)||[''])[0].replace(/\s+/g,' ')}`);
  } catch (e) { console.log(`ERR ${u} ${e.message}`); }
}
