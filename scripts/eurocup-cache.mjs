// EuroCup: φτιάχνει data/cache-eurocup.json στην ίδια μορφή με το data/cache.json (Ευρωλίγκα),
// ώστε το μοντέλο των props (src/odds/props.mjs) να δουλεύει και για την EuroCup.
// Πηγή: τα αρχεία data/pbp/U<σεζόν>/*.json (pl = λεπτά ανά παίκτη, ps = ατομικά splits ανά περίοδο).
// Γραμμή αγώνα: [αγωνιστική, ημερομηνία, αντίπαλος, εντός(1/0), πόντοι ομάδας, πόντοι αντιπάλου, 0, δευτ.,
//               πόντοι, 0, 0, τρίποντα, 0,0,0, ριμπάουντ, 0, ασίστ, κλεψίματα, κοψίματα, λάθη]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const base = path.join(ROOT, 'data/pbp');
const season = process.argv[2] || fs.readdirSync(base).filter(d => d.startsWith('U')).sort().pop();
const dir = path.join(base, season);

const players = new Map();
const games = fs.readdirSync(dir).map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
  .filter(j => j.hs != null && j.pl).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
for (const j of games) {
  const split = {};
  for (const tm of [j.h, j.a]) for (const [ix, q] of (j.ps?.[tm] || [])) {
    const s = [0, 0, 0, 0, 0, 0, 0];
    for (const p of q) for (let k = 0; k < 7; k++) s[k] += p[k + 1] || 0;
    split[j.ids[ix]] = s;
  }
  for (const [id, [name, tm, secs]] of Object.entries(j.pl)) {
    if (!secs) continue;
    const home = tm === j.h;
    const s = split[id] || [0, 0, 0, 0, 0, 0, 0];
    const row = [j.r, j.d, home ? j.a : j.h, home ? 1 : 0, home ? j.hs : j.as, home ? j.as : j.hs, 0, secs,
      s[0], 0, 0, s[3], 0, 0, 0, s[1], 0, s[2], s[4], s[5], s[6]];
    const key = id.replace(/^P/, '');
    if (!players.has(key)) players.set(key, { c: key, n: name, t: tm, g: [] });
    const p = players.get(key);
    p.t = tm; p.n = name;
    p.g.push(row);
  }
}
const out = [...players.values()].map(p => ({ ...p, g: p.g.sort((a, b) => a[0] - b[0]) }));
fs.writeFileSync(path.join(ROOT, 'data/cache-eurocup.json'), JSON.stringify({ season, generated: new Date().toISOString(), players: out }));
console.log(`EuroCup ${season}: ${out.length} παίκτες`);
