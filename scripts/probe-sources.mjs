const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const get = async u => { const r = await fetch(u, H); return [r.status, await r.text()]; };
const [s, t] = await get('https://www.eurobasket.com/Germany/basketball-BBL-Results.aspx');
const rows = [...t.matchAll(/<tr class="gamesschedulegames-[^"]*">([\s\S]*?)<\/tr>/g)].map(m => m[1].replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').replace(/\|+/g, '|'));
console.log('rows', rows.length, 'first', rows.slice(0, 6).join(' ## '), 'last', rows.slice(-4).join(' ## '));
console.log('seasonlinks', [...new Set([...t.matchAll(/href="([^"]*(?:Season|season|Year|year|20\d\d)[^"]*)"/g)].map(m => m[1]).filter(x => /BBL|Germany/.test(x)))].slice(0, 25).join(' '));
console.log('selects', (t.match(/<select[\s\S]{0,1500}?<\/select>/g) || []).map(x => x.replace(/\s+/g, ' ').slice(0, 700)).join(' ## '));
console.log('trclasses', [...new Set([...t.matchAll(/class="(gamesschedulegames-[^"]*)"/g)].map(m => m[1]))].slice(0, 30).join(' '));
