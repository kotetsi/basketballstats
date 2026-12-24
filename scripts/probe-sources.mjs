const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' }, redirect: 'follow' };
for (const u of ['https://www.the-sports.org/robots.txt', 'https://www.the-sports.org/basketball-germany-bbl-playoffs-2024-2025-table-of-the-cup-eprt134819.html',
  'https://www.the-sports.org/help-betting-germany-bbl-epra137064.html', 'https://www.betexplorer.com/robots.txt']) {
  try { const r = await fetch(u, H); const t = await r.text(); console.log('P', r.status, t.length, u, '::', u.endsWith('robots.txt') ? t.slice(0, 800).replace(/\s+/g, ' ') : t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(2000, 2600)); }
  catch (e) { console.log('P ERR', u, e.message); }
  await new Promise(r => setTimeout(r, 1500));
}
