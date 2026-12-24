const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const links = new Map();
for (const p of ['basketball.html', 'basketball-competitions-sport-s3.html', 'basketball-s3.html']) {
  try { const r = await fetch(B + p, H); const t = await r.text(); console.log('IDX', p, r.status, t.length);
    for (const m of t.matchAll(/href="(basketball-[^"]*-epr\d+\.html)"[^>]*>([^<]+)</g)) links.set(m[1], m[2].trim()); } catch (e) { console.log('IDX', p, 'ERR'); }
  await sleep(2000);
}
console.log('EPR', [...links].filter(([h]) => /2026-2027|2025-2026/.test(h)).map(([h, x]) => x + ' => ' + h).join(' || ').slice(0, 9000));
