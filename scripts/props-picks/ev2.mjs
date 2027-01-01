import fs from 'node:fs';
import { project, pOver, noVig, leaguePriors, nameKey, STATS, PARAMS } from '/home/claude/basketballstats/src/odds/props.mjs';
const C=JSON.parse(fs.readFileSync(process.env.CACHE||'/home/claude/basketballstats/data/cache.json'));
const priors=leaguePriors(C.players);
const SM={'Πόντοι':'pts','Ριμπάουντ':'reb','Πόντοι + Ριμπάουντ':'pr'};
const inj=fs.readFileSync(process.env.INJ||'/home/claude/basketballstats/traumaties.md','utf8').split('\n').filter(l=>/^\d{4}-\d\d-\d\d \|/.test(l)).map(l=>l.split('|').map(s=>s.trim()));
let g=null;const out=[];
for(const l of fs.readFileSync(process.argv[2],'utf8').split('\n')){ if(!l.trim())continue; if(l.startsWith('##')){g=l.slice(2);continue}
 const [m,n,L,o,u]=l.split('|');const st=SM[m];const line=+L;const [h,a]=g.split('-');
 const sur=nameKey(n.split(',')[0]);const fn=nameKey(n.split(',')[1]||'').split(' ')[0];
 const cands=C.players.filter(p=>(p.t===h||p.t===a||(p.t||'').includes(h)||(p.t||'').includes(a))&&nameKey(p.n).replace(/ /g,'').startsWith(sur.replace(/ JR$/,'').replace(/ /g,'')));
 const p=cands.length===1&&!fn?cands[0]:(cands.find(p=>nameKey(p.n).includes(fn))||cands.find(p=>nameKey(p.n).split(",")[1]?.trim().slice(0,3)===fn.slice(0,3))); if(!p){out.push('NOFIND '+n);continue}
 const rows=p.g.filter(x=>x[7]>0).sort((x,y)=>x[0]-y[0]);
 const pr=project(rows,st,{prior:priors[st]});if(!pr)continue;
 const po0=Math.min(Math.max(pOver(pr.mu,pr.var,line),1e-4),1-1e-4);const po=1/(1+Math.exp(-(Math.log(po0/(1-po0))+PARAMS.calShift)));
 const nv=noVig(+o,+u);
 for(const side of ['under','over']){const pm=side==='over'?po:1-po,mk=side==='over'?nv.over:nv.under,pb=.5*pm+.5*mk,price=side==='over'?+o:+u,ev=pb*price-1;
  const vals=rows.map(STATS[st]);const l10=vals.slice(-10),l5=vals.slice(-5);const hit=v=>side==='over'?v>line:v<line;
  const h10=l10.filter(hit).length,h5=l5.filter(hit).length;const mins=rows.map(r=>r[7]/60);const mS=mins.reduce((a,b)=>a+b,0)/mins.length,m5=mins.slice(-5).reduce((a,b)=>a+b,0)/Math.min(5,mins.length);
  const exp5=pr.rate*m5;const minOk=side==='under'?m5<=mS+1.5:m5>=mS-1.5;const expOk=side==='under'?exp5<line-0.4:exp5>line+0.4;
  const pass=ev>=(side==='under'?0.07:0.05)&&!(side==='over'&&price>=3.5)&&h10>=6&&h5>=4&&minOk&&expOk;
  const ij=inj.filter(r=>r[2]===p.t).slice(-8).map(r=>r[1]+'('+r[3]+')').join(' ');
  if(ev>=0.04) out.push(`${pass?'PASS':'cut '} ${g} ${p.n} ${st} ${side} ${line} @${price} EV ${(ev*100).toFixed(1)} pm ${(pm*100).toFixed(0)} mk ${(mk*100).toFixed(0)} | 10:${h10}/${l10.length} 5:${l5.join(',')} | min ${mS.toFixed(1)}→${m5.toFixed(1)} exp5 ${exp5.toFixed(1)} | ${ij}`);
 }}
console.log(out.sort().join('\n'));
