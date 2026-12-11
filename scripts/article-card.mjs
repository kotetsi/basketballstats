import { cardHead, brandMark, teamTag, C } from './brand-card.mjs';
// Κάρτα «Νέο άρθρο» για τα social (1080×1350, 4:5), στο ίδιο στιλ με την κάρτα του «Στατιστικού της ημέρας».
// Δείχνει τον παίκτη, τον τίτλο και την περιγραφή του άρθρου και καλεί τον αναγνώστη να το διαβάσει στο site.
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
  const t = String(a.title || ''), tSize = t.length > 70 ? 58 : t.length > 50 ? 66 : 74;
  return `<!doctype html><html lang="el"><head><meta charset="utf-8">${cardHead()}<style>
body{width:1080px;height:1350px;overflow:hidden;display:flex;flex-direction:column;padding:84px 80px 64px;position:relative}
.who{margin-top:90px;font-size:34px;color:${C.muted};display:flex;gap:18px;align-items:center;flex-wrap:wrap}.player{margin-top:12px;font-size:50px;font-weight:800;color:${C.led};overflow-wrap:anywhere}
.title{margin-top:36px;font-size:${tSize}px;font-weight:800;line-height:1.12;overflow-wrap:anywhere}
.desc{margin-top:44px;font-size:36px;color:#C9CED3;line-height:1.4;border-left:8px solid ${C.led};padding-left:30px}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;gap:24px}.site{font-size:36px;font-weight:700}
.cta{background:${C.face};color:${C.ink};border-radius:4px;padding:22px 32px;font-size:32px;font-weight:800;white-space:nowrap}
</style></head><body><div class="bar"></div>
<div class="top">${brandMark()}<div class="tag">Νέο άρθρο</div></div>
${a.who || a.team?.[0] ? `<div class="who">${a.team?.[0] ? teamTag(a.team[0], a.team[1]) : ''}${a.who ? `<span>${esc(a.who)}</span>` : ''}</div>` : ''}${a.player && !t.includes(a.player) ? `<div class="player">${esc(a.player)}</div>` : ''}
<div class="title">${esc(t)}</div>
<div class="desc">${esc(a.description || '')}</div>
<div class="foot"><div class="site">basketballstats.eu</div><div class="cta">Διάβασέ το →</div></div></body></html>`;
}
