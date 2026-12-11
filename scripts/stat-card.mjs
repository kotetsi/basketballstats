// Κάρτα «Στατιστικό της ημέρας» για Instagram/Facebook (1080×1350, 4:5), στο ίδιο στιλ με τις κάρτες των picks.
// Χωρίς σημείο και αποδόσεις: είναι περιεχόμενο μόνο με στατιστικά (κατάλληλο και για TikTok).
// Hi-Fi: «οθόνη» σε πλαίσιο αλουμινίου, νούμερα σε JetBrains Mono, LED για το μεγάλο νούμερο και τις μπάρες·
// το χρώμα ομάδας μόνο στην ετικέτα ομάδας (scripts/brand-card.mjs).
import { cardHead, brandMark, teamTag, C } from './brand-card.mjs';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * s = { team: [όνομα, χρώμα], player, big, bigLabel, line, bars: [[ετικέτα, τιμή]], foot }
 */
export function statCardHtml(s) {
  const max = Math.max(...(s.bars || []).map(b => b[1]), 1);
  return `<!doctype html><html lang="el"><head><meta charset="utf-8">${cardHead()}<style>
body{width:1080px;height:1350px;overflow:hidden;display:flex;flex-direction:column;padding:84px 80px 64px;position:relative}
.who{margin-top:80px;font-size:34px;color:${C.muted};display:flex;gap:18px;align-items:center;flex-wrap:wrap}.player{margin-top:14px;font-size:76px;font-weight:800;line-height:1.05;overflow-wrap:anywhere}
.big{margin-top:46px;display:flex;align-items:baseline;gap:28px}.big b{font-family:'JetBrains Mono',monospace;font-size:200px;line-height:.9;color:${C.led};font-weight:800;letter-spacing:-.06em}.big span{font-size:48px;font-weight:700;line-height:1.15}
.line{margin-top:40px;font-size:38px;color:#C9CED3;line-height:1.35}
.bars{margin-top:50px;display:flex;gap:22px;align-items:flex-end;height:230px}
.bars div{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.bars i{display:block;width:100%;background:${C.led};border-radius:2px}.bars em{font-family:'JetBrains Mono',monospace;font-style:normal;font-size:40px;font-weight:800;margin-bottom:10px}.bars small{margin-top:12px;font-size:24px;color:${C.muted};text-align:center;line-height:1.2}
.foot{margin-top:auto}.site{font-size:36px;font-weight:700}.note{margin-top:14px;font-size:28px;color:${C.muted};line-height:1.35}
</style></head><body><div class="bar"></div>
<div class="top">${brandMark()}<div class="tag">Στατιστικό της ημέρας</div></div>
<div class="who">${s.team?.[0] ? teamTag(String(s.who || '').includes(s.team[0]) ? '' : s.team[0], s.team[1]) : ''}<span>${esc(s.who)}</span></div><div class="player">${esc(s.player)}</div>
<div class="big"><b>${esc(s.big)}</b><span>${s.bigLabel}</span></div>
<div class="line">${s.line}</div>
${s.bars?.length ? `<div class="bars">${s.bars.map(([l, v]) => `<div><em>${esc(v)}</em><i style="height:${Math.round(150 * v / max)}px"></i><small>${esc(l)}</small></div>`).join('')}</div>` : ''}
<div class="foot"><div class="site">basketballstats.eu</div><div class="note">${esc(s.foot || 'Επίσημα στατιστικά EuroLeague')}</div></div></body></html>`;
}

/**
 * Κάθετη έκδοση 1080×1920 (Reel / Story) με κίνηση. Το window.setT(t) (t σε δευτερόλεπτα) ζωγραφίζει το καρέ τη στιγμή t,
 * ώστε να βγαίνουν καρέ ένα-ένα με screenshot και μετά MP4 με ffmpeg. Διάρκεια: STAT_VIDEO_SECS.
 */
export const STAT_VIDEO_SECS = 9;
export function statStoryHtml(s) {
  const bars = s.bars || [], max = Math.max(...bars.map(b => b[1]), 1);
  return `<!doctype html><html lang="el"><head><meta charset="utf-8">${cardHead({ frame: 28 })}<style>
body{width:1080px;height:1920px;overflow:hidden;position:relative}
.wrap{position:absolute;inset:0;padding:190px 84px 260px;display:flex;flex-direction:column}
.brand{font-size:52px}
.tag{margin-top:30px;font-size:32px;padding:14px 26px}
.who{margin-top:80px;font-size:38px;color:${C.muted};display:flex;gap:18px;align-items:center;flex-wrap:wrap}.player{margin-top:16px;font-size:92px;font-weight:800;line-height:1.05;overflow-wrap:anywhere}
.big{margin-top:40px;display:flex;align-items:baseline;gap:30px}.big b{font-family:'JetBrains Mono',monospace;font-size:280px;line-height:.85;color:${C.led};font-weight:800;letter-spacing:-.06em}.big span{font-size:58px;font-weight:700;line-height:1.15}
.line{margin-top:44px;font-size:46px;color:#C9CED3;line-height:1.35}
.bars{margin-top:50px;display:flex;gap:24px;align-items:flex-end;height:330px}
.bars div{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.bars i{display:block;width:100%;background:${C.led};border-radius:2px}.bars em{font-family:'JetBrains Mono',monospace;font-style:normal;font-size:50px;font-weight:800;margin-bottom:12px}.bars small{margin-top:14px;font-size:28px;color:${C.muted};text-align:center;line-height:1.2}
.foot{margin-top:auto;padding-top:60px}.site{font-size:48px;font-weight:700}.note{margin-top:14px;font-size:32px;color:${C.muted}}
.f{opacity:0}
</style></head><body><div class="bar" id="bar"></div><div class="wrap">
<div class="f" id="hd">${brandMark()}<div class="tag">Στατιστικό της ημέρας</div></div>
<div class="f" id="pl"><div class="who">${s.team?.[0] ? teamTag(String(s.who || '').includes(s.team[0]) ? '' : s.team[0], s.team[1]) : ''}<span>${esc(s.who)}</span></div><div class="player">${esc(s.player)}</div></div>
<div class="big f" id="bg"><b id="num">0</b><span>${s.bigLabel}</span></div>
<div class="line f" id="ln">${s.line}</div>
${bars.length ? `<div class="bars">${bars.map(([l, v], k) => `<div><em class="f" id="e${k}">${esc(v)}</em><i id="b${k}" style="height:0"></i><small class="f" id="s${k}">${esc(l)}</small></div>`).join('')}</div>` : ''}
<div class="foot f" id="ft"><div class="site">basketballstats.eu</div><div class="note">${esc(s.foot || 'Επίσημα στατιστικά EuroLeague')}</div></div>
</div><script>
const BIG=${JSON.stringify(Number(s.big) || 0)}, BIGS=${JSON.stringify(String(s.big))}, V=${JSON.stringify(bars.map(b => b[1]))}, MAX=${max};
const $=id=>document.getElementById(id), cl=x=>Math.max(0,Math.min(1,x)), ez=x=>1-Math.pow(1-cl(x),3);
const fade=(id,t0,t,d=.5)=>{const e=$(id); if(!e) return; const p=ez((t-t0)/d); e.style.opacity=p; e.style.transform='translateY('+(30*(1-p))+'px)';};
window.setT=t=>{
  $('bar').style.width=(100*ez(t/.8))+'%';
  fade('hd',.1,t); fade('pl',.6,t); fade('bg',1.2,t);
  $('num').textContent=BIG?Math.round(BIG*ez((t-1.2)/1.2)):BIGS;
  fade('ln',2.4,t,.7);
  V.forEach((v,k)=>{const t0=3.4+k*.45,p=ez((t-t0)/.6); $('b'+k).style.height=Math.round(220*v/MAX*p)+'px'; fade('e'+k,t0+.3,t,.4); fade('s'+k,t0,t,.4);});
  fade('ft',3.4+V.length*.45+.4,t,.6);
};
setT(0);
</script></body></html>`;
}
