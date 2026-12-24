const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.eurobasket.com/Germany/basketball-BBL-Results.aspx';
for (const q of ['?Season=2025', '?season=2025', '?Year=2025', '?year=2025', '?Season=2025-2026', '?SeasonYear=2025']) {
  const r = await fetch(B + q, H); const t = await r.text();
  const d = [...t.matchAll(/boxScores\/Germany\/(\d{4})\/(\d{4})_/g)].map(m => m[1] + '/' + m[2]);
  console.log('Q', q, r.status, t.length, 'first', d[0], 'last', d[d.length - 1], 'n', d.length);
  await new Promise(r => setTimeout(r, 1500));
}
const t = await (await fetch(B, H)).text();
console.log('ARCH', [...new Set([...t.matchAll(/href="([^"]*(?:Archive|archive|History|history|Season|Results)[^"]*)"/g)].map(m => m[1]))].slice(0, 30).join(' '));
