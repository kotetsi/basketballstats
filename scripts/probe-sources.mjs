const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const u = 'https://www.the-sports.org/basketball-germany-bbl-regular-season-2024-2025-results-eprd134769.html';
const t = await (await fetch(u, H)).text();
const i = t.indexOf('Round 1'); 
console.log('LEN', t.length, 'rounds', (t.match(/Round \d+/g) || []).length, 'scores', (t.match(/\d{2,3}-\d{2,3}/g) || []).length);
console.log('SEG', t.slice(t.search(/<table/), t.search(/<table/) + 3000).replace(/\s+/g, ' '));
console.log('RL', [...new Set([...t.matchAll(/href="([^"]*(?:round|day|journee|eprd)[^"]*)"/gi)].map(m => m[1]))].slice(0, 15).join(' '));
