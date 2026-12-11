import { cardHead, brandMark, teamTag, C } from './brand-card.mjs';
// Κοινά για τα «data posts» (EuroLeague: data-posts.mjs, GBL: data-posts-gbl.mjs): η κάρτα 1080×1350 και μορφοποίηση αριθμών.
export const f1 = v => v.toFixed(1).replace('.', ','), pc = v => (100 * v).toFixed(1).replace('.', ',') + '%', sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f1(Math.abs(v));
// χρώμα ομάδας αν φαίνεται πάνω στην οθόνη, αλλιώς ουδέτερο (Hi-Fi: χρησιμοποιείται μόνο σε ετικέτες/μικρά σημάδια)
export const vis = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return C.dim; const n = parseInt(m[1], 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]; return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 70 ? '#' + m[1] : C.dim; };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** k = { tag, kicker, title, sub, body (html), note, team?: [όνομα, χρώμα] } — Hi-Fi: το k.col δεν χρωματίζει πλέον την κάρτα */
export function card(k) {
  return `<!doctype html><html lang="el"><head><meta charset="utf-8">${cardHead()}<style>
body{width:1080px;height:1350px;overflow:hidden;display:flex;flex-direction:column;padding:80px 72px 60px;position:relative}
.brand{font-size:40px}.tag{font-size:24px;padding:10px 20px}
.kick{margin-top:58px;font-size:28px;font-weight:800;color:${C.led};display:flex;gap:18px;align-items:center;flex-wrap:wrap}
h1{margin-top:14px;font-size:68px;line-height:1.05;font-weight:800;overflow-wrap:anywhere}.sub{margin-top:16px;font-size:32px;color:${C.muted};line-height:1.3}
.body{margin-top:44px;flex:1;display:flex;flex-direction:column}
.foot{display:flex;justify-content:space-between;align-items:flex-end;gap:30px;margin-top:24px}.site{font-size:32px;font-weight:700;white-space:nowrap}.note{font-size:22px;color:${C.muted};line-height:1.35;text-align:right}
table{width:100%;border-collapse:collapse}td{padding:15px 10px;font-size:32px;border-bottom:1px solid ${C.line}}td.n{text-align:right;font-weight:800;white-space:nowrap;font-family:'JetBrains Mono',monospace;letter-spacing:-.03em}
.rk{display:inline-block;min-width:76px;text-align:center;border-radius:4px;padding:4px 10px;font-size:26px;font-weight:800;font-family:'JetBrains Mono',monospace}
.trk{height:16px;background:${C.line};border-radius:2px;overflow:hidden;width:220px}.trk i{display:block;height:100%;border-radius:2px;background:${C.led}}
.muted{color:${C.muted}}.or{color:${C.led}}.gr{color:${C.led}}.rd{color:${C.bad}}
</style></head><body><div class="bar"></div>
<div class="top">${brandMark()}<div class="tag">${esc(k.tag)}</div></div>
<div class="kick">${k.team?.[0] ? teamTag(k.team[0], k.team[1]) : ''}<span>${esc(k.kicker)}</span></div><h1>${k.title}</h1>${k.sub ? `<div class="sub">${k.sub}</div>` : ''}
<div class="body">${k.body}</div>
<div class="foot"><div class="site">basketballstats.eu</div><div class="note">${k.note || 'Επίσημα στατιστικά EuroLeague'}</div></div></body></html>`;
}
