const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const seen = new Map();
for (const p of ['basketball-2026-2027-germany-bbl-epr138778.html', 'basketball-competitions-results-calendar-s3.html', 'basketball-competitions-s3.html', 'basketball-results-s3.html']) {
  try { const r = await fetch(B + p, H); const t = await r.text();
    const L = [...t.matchAll(/href=["']?([^"' >]+)["']?[^>]*>\s*([^<]{2,70})</g)].map(m => [m[1], m[2].trim()]);
    console.log('PG', p, r.status, L.length);
    for (const [h, x] of L) if (/epr\d+|eprd|sup\d+|-p\d+\.html|pays|country/.test(h)) seen.set(h, x);
  } catch (e) { console.log('PG', p, 'ERR'); }
  await sleep(2000);
}
console.log('LK', [...seen].map(([h, x]) => x + '=>' + h).join(' | ').slice(0, 10000));
