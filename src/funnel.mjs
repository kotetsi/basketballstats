// Μέτρηση της διαδρομής «παίκτης Fantasy → picks → PRO» στο GA4 (23/12/2026).
// Γράφει ένα μικρό inline script για το <head>, μετά το gtag('config').
// Events: fantasy_tool_view / fantasy_tool_use (εργαλεία Fantasy), fantasy_team_saved (10άδα στον Manager),
// picks_view (σελίδες στοιχήματος/προγνωστικών/tipsters), push_enabled (notify.js), bridge_click / pro_checkout_click
// (κάθε στοιχείο με data-ev). User property fantasy_player = yes από τη στιγμή που κάποιος χρησιμοποιήσει εργαλείο Fantasy.
// Εσωτερική κίνηση: ?bs_internal=1 στη διεύθυνση → localStorage bsInternal=1 → traffic_type=internal (το φίλτρο του GA4 την αφαιρεί).

export const FX_TOOLS = ['optimizer', 'assistant', 'manager', 'captain-advisor', 'trade-simulator', 'what-if', 'transfer-market', 'value-board', 'projections', 'sygkrisi-paikton', 'compare-players', 'comparar-jugadores', 'poredjenje-igraca', 'oyuncu-karsilastirma'];

// Ταξινόμηση μιας διεύθυνσης σελίδας (ίδια λογική με το script, για τα tests)
export function classify(path, P) {
  if (path.startsWith(P.fx)) {
    const seg = path.slice(P.fx.length).split('/')[0];
    return FX_TOOLS.includes(seg) ? { step: 'fantasy_tool', tool: seg } : { step: 'fantasy' };
  }
  if (P.picks.some(p => path.startsWith(p)) || P.pickWords.some(w => path.includes(w))) return { step: 'picks' };
  return null;
}

// P: { fx: '/fantasy/', picks: ['/stoixima/', …], pickWords: ['prognostika', …] }
export function funnelScript(P) {
  return `(function(){var P=${JSON.stringify({ ...P, tools: FX_TOOLS })};
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){return null;}}
function ss(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v);}catch(e){return null;}}
function ev(n,p){try{gtag('event',n,p||{});}catch(e){}}
window.bsEv=ev;
var path=location.pathname,cls=null;
if(path.indexOf(P.fx)===0){var seg=path.slice(P.fx.length).split('/')[0];cls=P.tools.indexOf(seg)>=0?{step:'fantasy_tool',tool:seg}:{step:'fantasy'};}
else if(P.picks.some(function(p){return path.indexOf(p)===0;})||P.pickWords.some(function(w){return path.indexOf(w)>=0;}))cls={step:'picks'};
function fxUser(){if(ls('bsFx')!=='1'){ls('bsFx','1');}try{gtag('set','user_properties',{fantasy_player:'yes'});}catch(e){}}
if(ls('bsFx')==='1')fxUser();
if(cls&&cls.step==='fantasy_tool'){ev('fantasy_tool_view',{tool:cls.tool});
 var used=false;function use(e){if(used)return;var t=e.target;if(t&&t.closest&&t.closest('header,nav,footer,#ccb,.langs'))return;used=true;fxUser();ev('fantasy_tool_use',{tool:cls.tool});}
 ['click','change','input'].forEach(function(n){document.addEventListener(n,use,true);});}
if(cls&&cls.step==='picks')ev('picks_view',{page:path,fantasy_player:ls('bsFx')==='1'?'yes':'no'});
try{var si=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){si.apply(this,arguments);
 if(k==='fmt-v1'&&ss('bsFxTeam')!=='1'){try{var S=JSON.parse(v),t=S&&S.teams&&S.teams[S.active||0];if(t&&t.roster&&t.roster.length===10){ss('bsFxTeam','1');fxUser();ev('fantasy_team_saved',{});}}catch(e){}}};}catch(e){}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-ev]');if(a)ev(a.getAttribute('data-ev'),{from:a.getAttribute('data-evp')||path});},true);
})();`;
}

// Πριν το gtag('config'): ?bs_internal=1 / 0 και επιστροφή του αντικειμένου ρυθμίσεων
export const internalScript = `var bsCfg={};try{var q=new URLSearchParams(location.search).get('bs_internal');if(q==='1')localStorage.setItem('bsInternal','1');if(q==='0')localStorage.removeItem('bsInternal');if(localStorage.getItem('bsInternal')==='1')bsCfg.traffic_type='internal';}catch(e){}`;
