const H = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; basketballstats.eu data bot; +https://basketballstats.eu)' } };
const t = await (await fetch('https://www.the-sports.org/ajax_php.php?majajax=resultats_manche_collectif&mancheid=599058&langage=en', H)).text();
console.log('LEN', t.length);
const marks = [...t.matchAll(/<(h[1-6]|table|div id|p class)[^>]*>([^<]{0,80})/g)].map(m => m.index + ':' + m[0].slice(0, 90).replace(/\s+/g, ' '));
console.log('MK', marks.slice(0, 80).join(' || '));
const i = t.indexOf('Celtics'); console.log('NBA', i, t.slice(Math.max(0, i - 1500), i).replace(/\s+/g, ' ').slice(-1500));
