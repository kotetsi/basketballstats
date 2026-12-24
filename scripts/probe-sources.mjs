const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const t = await (await fetch(B + 'basketball-germany-bbl-regular-season-2024-2025-results-eprd134769.html', H)).text();
const i = t.indexOf('function maj_rencontres');
console.log('FN', i, t.slice(i, i + 600).replace(/\s+/g, ' '));
const js = [...t.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
console.log('JS', js.join(' '));
for (const s of js.filter(x => !/google|ads|gpt|cookie/.test(x)).slice(0, 6)) {
  const u = s.startsWith('http') ? s : B + s.replace(/^\//, '');
  try { const c = await (await fetch(u, H)).text(); const k = c.indexOf('maj_rencontres'); if (k >= 0) console.log('FOUND', u, c.slice(k - 100, k + 700).replace(/\s+/g, ' ')); } catch {}
}
const ids = [...t.matchAll(/value="mancheid=(\d+)">([^<]+)</g)].map(m => m[1] + ':' + m[2]);
console.log('IDS', ids.length, ids.slice(0, 3).join(' '), ids.slice(-2).join(' '));
for (const p of ['ajax.php', 'majajax.php', 'maj_ajax.php', 'php/majajax.php']) {
  try { const r = await fetch(B + p + '?majajax=resultats_manche_collectif&mancheid=612977&langage=en', H); const c = await r.text(); console.log('TRY', p, r.status, c.length, c.slice(0, 200).replace(/\s+/g, ' ')); } catch (e) { console.log('TRY', p, 'ERR'); }
}
