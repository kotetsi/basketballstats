// Στιγμιότυπο SEO: για κάθε dist/**/index.html κρατά title, meta description, canonical, hreflang και JSON-LD.
// Χρήση: node scripts/seo-snapshot.mjs [dist] > αρχείο.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const one = (re, s) => (re.exec(s) || [])[1] ?? '';
export function pageSeo(html) {
  const head = html.split('</head>')[0];
  return {
    title: one(/<title>([\s\S]*?)<\/title>/, head),
    description: one(/<meta name="description" content="([^"]*)"/, head),
    canonical: one(/<link rel="canonical" href="([^"]*)"/, head),
    hreflang: [...head.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]*)"/g)].map(m => m[1] + ' ' + m[2]),
    jsonld: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n'),
    links: [...html.matchAll(/<nav class="(?:nav|foot)[^"]*"[\s\S]*?<\/nav>/g)].flatMap(m => [...m[0].matchAll(/href="([^"]*)"/g)].map(x => x[1])),
  };
}
export function seoSnapshot(dist) {
  const out = {};
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'index.html') out[path.relative(dist, p).split(path.sep).join('/')] = pageSeo(fs.readFileSync(p, 'utf8'));
    }
  };
  walk(dist);
  return Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(JSON.stringify(seoSnapshot(process.argv[2] || 'dist')));
