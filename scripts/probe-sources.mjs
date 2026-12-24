const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const t = await (await fetch(B + 'basketball.html', H)).text();
const i = t.indexOf('Germany');
console.log('RAW', t.slice(i - 400, i + 1200).replace(/\s+/g, ' '));
const L = [...t.matchAll(/href=["']?([^"' >]+)["']?[^>]*>\s*([^<]{2,70})</g)].map(m => [m[1], m[2].trim()]);
console.log('ALL', L.length, L.filter(([h]) => /epr|sup|basketball-/.test(h)).map(([h, x]) => x + '=>' + h).join(' | ').slice(0, 12000));
