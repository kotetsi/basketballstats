const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const u = 'https://www.the-sports.org/basketball-germany-bbl-regular-season-2024-2025-results-eprd134769.html';
const t = await (await fetch(u, H)).text();
const i = t.indexOf('Round 3');
console.log('AR', t.slice(i - 700, i + 300).replace(/\s+/g, ' '));
