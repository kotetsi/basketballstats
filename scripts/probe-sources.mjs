const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const B = 'https://www.the-sports.org/';
const c = await (await fetch(B + 'js/fonctions_ajax.js', H)).text();
const k = c.indexOf('maj_rencontres');
console.log('AJ', c.length, c.slice(Math.max(0, k - 200), k + 900).replace(/\s+/g, ' '));
