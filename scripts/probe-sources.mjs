const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const u = 'https://www.the-sports.org/basketball-germany-bbl-playoffs-2024-2025-table-of-the-cup-eprt134819.html';
const t = await (await fetch(u, H)).text();
const links = [...t.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([^<]{1,60})<\/a>/g)].map(m => [m[1], m[2].trim()]);
console.log('L', links.filter(([h, x]) => /bbl/i.test(h)).map(([h, x]) => x + ' => ' + h).slice(0, 80).join(' || '));
