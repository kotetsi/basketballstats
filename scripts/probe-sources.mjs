const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const t = await (await fetch(B + 'basketball.html', H)).text();
const L = [...t.matchAll(/href="([^"]+\.html)"[^>]*>([^<]{2,60})</g)].map(m => [m[1], m[2].trim()]);
console.log('ALL', L.length, L.filter(([h]) => /basketball/.test(h)).map(([h, x]) => x + '=>' + h).slice(0, 400).join(' | ').slice(0, 12000));
