// Κάρτα «Νέο άρθρο» για τα social (1080×1350, 4:5), στο ίδιο στιλ με την κάρτα του «Στατιστικού της ημέρας».
// Δείχνει τον παίκτη, τον τίτλο και την περιγραφή του άρθρου και καλεί τον αναγνώστη να το διαβάσει στο site.
const vis = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return '#e4572e'; const n = parseInt(m[1], 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]; return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 70 ? '#' + m[1] : '#e4572e'; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Διαβάζει ένα articles/*.md: { title, slug, date, description, body, players: [[όνομα, slug παίκτη]] } */
export function parseArticle(txt) {
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/); if (!m) return null;
  const meta = {}; for (const line of m[1].split(/\r?\n/)) { const k = line.match(/^(\w+):\s*(.*)$/); if (k) meta[k[1]] = k[2].replace(/^["']|["']$/g, '').trim(); }
  const body = m[2].split(/^\s*={3,}\s*\S+\s*={3,}\s*$/m)[0];
  const players = [...body.matchAll(/\[([^\]]+)\]\(https:\/\/basketballstats\.eu\/paiktis\/([^/)]+)\/?\)/g)].map(x => [x[1], x[2]]);
  const heads = [...body.matchAll(/^##\s+(.+)$/gm)].map(x => x[1].trim());
  return { ...meta, body, players, heads };
}

/** a = { title, description, player, who, team: [όνομα, χρώμα] } */
export function articleCardHtml(a) {
  const col = vis(a.team?.[1]);
  const t = String(a.title || ''), tSize = t.length > 70 ? 58 : t.length > 50 ? 66 : 74;
  return `<!doctype html><html lang="el"><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;background:#1d2331;color:#fff;font-family:'Liberation Sans','DejaVu Sans',Arial,sans-serif;overflow:hidden;display:flex;flex-direction:column;padding:80px 80px 60px;position:relative}
.bar{position:absolute;left:0;right:0;top:0;height:18px;background:${col}}
.top{display:flex;justify-content:space-between;align-items:center}.brand{font-size:46px;font-weight:800;letter-spacing:1px}.brand i{font-style:normal;color:#e4572e}
.tag{background:#e4572e;border-radius:40px;padding:12px 26px;font-size:28px;font-weight:700}
.who{margin-top:90px;font-size:36px;color:#aeb6c8}.player{margin-top:12px;font-size:52px;font-weight:800;color:${col}}
.title{margin-top:36px;font-size:${tSize}px;font-weight:800;line-height:1.12}
.desc{margin-top:44px;font-size:36px;color:#cfd5e2;line-height:1.4;border-left:8px solid ${col};padding-left:30px}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}.site{font-size:38px;font-weight:700}
.cta{background:#fff;color:#1d2331;border-radius:18px;padding:22px 32px;font-size:34px;font-weight:800}
</style></head><body><div class="bar"></div>
<div class="top"><div class="brand">BASKETBALL<i>STATS</i></div><div class="tag">ΝΕΟ ΑΡΘΡΟ</div></div>
${a.who ? `<div class="who">${esc(a.who)}</div>` : ''}${a.player && !t.includes(a.player) ? `<div class="player">${esc(a.player)}</div>` : ''}
<div class="title">${esc(t)}</div>
<div class="desc">${esc(a.description || '')}</div>
<div class="foot"><div class="site">basketballstats.eu</div><div class="cta">Διάβασέ το →</div></div></body></html>`;
}
