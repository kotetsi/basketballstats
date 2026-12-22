// Τρέχει στον browser, σε καρτέλα του https://www.stoiximan.gr (το GitHub παίρνει 403).
// Επιστρέφει κείμενο: «E|id|Γηπεδούχος - Φιλοξενούμενη|ISO», μετά «G|ml|1|2», «G|spread|γραμμή γηπεδούχου|1|2», «G|total|γραμμή|over|under»
// (κύριες γραμμές) και «Όνομα Παίκτη|stat|γραμμή|over|under».
// Μετά: node scripts/props-ingest.mjs --stx <αρχείο>
(async () => {
  const HOURS = 60;
  const STAT = { 'Πόντοι': 'pts', 'Ασίστ': 'ast', 'Ριμπάουντ': 'reb', 'Εύστοχα Τρίποντα': 'fg3',
    'Άθροισμα Πόντων, Ριμπάουντ και Ασίστ': 'pra', 'Άθροισμα Ριμπάουντ και Ασίστ': 'ar',
    'Άθροισμα Πόντων και Ριμπάουντ': 'pr', 'Άθροισμα Πόντων & Ασίστ': 'pa' };
  const j = await (await fetch('/api/sport/basket/euroleague/euroleague/439g/')).json();
  const s = JSON.stringify(j), re = /"id":"(\d+)","name":"([^"]+)","startTime":(\d+),"url":"(\/apodoseis\/[^"]+)"/g;
  const evs = new Map(); let m;
  while ((m = re.exec(s))) evs.set(m[1], { id: m[1], name: m[2], start: +m[3], url: m[4] });
  // κύριες αγορές αγώνα από τη λίστα της λίγκας
  const G = {};
  (function walk(o) { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk);
    if (o.id && o.startTime && Array.isArray(o.markets)) {
      const L = [];
      for (const mk of o.markets) { const sl = mk.selections || [];
        if (sl.length !== 2 || !(sl[0].price > 1 && sl[1].price > 1)) continue;
        if (mk.name === 'Νικητής') L.push(['G', 'ml', sl[0].price, sl[1].price].join('|'));
        else if (mk.name === 'Χάντικαπ') L.push(['G', 'spread', sl[0].handicap, sl[0].price, sl[1].price].join('|'));
        else if (mk.name === 'Πόντοι') { const o2 = sl.find(x => /^Over/i.test(x.name)), u = sl.find(x => /^Under/i.test(x.name)); if (o2 && u) L.push(['G', 'total', mk.handicap, o2.price, u.price].join('|')); } }
      G[o.id] = L; }
    for (const v of Object.values(o)) walk(v); })(j);
  const now = Date.now(), L = ['T|' + new Date().toISOString()];
  for (const e of evs.values()) {
    const h = (e.start - now) / 3600e3; if (h <= 0 || h > HOURS) continue;
    const d = await (await fetch('/api' + e.url + (e.url.includes('?') ? '&' : '?') + 'bt=1')).json();
    const out = [], seen = new Set();
    for (const mk of d?.data?.event?.markets || []) {
      const stat = STAT[String(mk.name || '').replace(/\s*\[.*\]\s*$/, '').trim()];
      if (!stat || !mk.tableLayout?.rows) continue;
      for (const row of mk.tableLayout.rows) for (const gs of row.groupSelections || []) {
        const ov = (gs.selections || []).find(x => /^Over/i.test(x.name)), un = (gs.selections || []).find(x => /^Under/i.test(x.name));
        const line = Number(gs.handicap ?? ov?.handicap), k = row.title + '|' + stat + '|' + line;
        if (!(ov?.price > 1 && un?.price > 1) || !Number.isFinite(line) || seen.has(k)) continue;
        seen.add(k); out.push([row.title, stat, line, ov.price, un.price].join('|'));
      }
    }
    L.push(['E', e.id, e.name, new Date(e.start).toISOString()].join('|'), ...(G[e.id] || []), ...out);
  }
  return L.join('\n');
})()
