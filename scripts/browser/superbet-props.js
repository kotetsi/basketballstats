// Τρέχει στον browser, σε καρτέλα του https://superbet.gr. Player props (over/under) EuroLeague των επόμενων 60 ωρών.
// Επιστρέφει κείμενο: «E|Γηπεδούχος·Φιλοξενούμενη|ISO», «G|ml|1|2», «G|spread|γραμμή γηπεδούχου|1|2», «G|total|γραμμή|over|under»
// (κύρια γραμμή = πιο ισορροπημένες τιμές) και «Επώνυμο, Όνομα|stat|γραμμή|over|under».
// Μετά: node scripts/props-ingest.mjs --sb <αρχείο>
(async () => {
  const B = 'https://production-superbet-offer-gr.freetls.fastly.net', HOURS = 60;
  const M = { 'Παίκτης - Συνολικοί Πόντοι (Συμπ. Παράταση)': 'pts', 'Παίκτης - Συνολικές Ασίστ (Συμπ. Παράταση)': 'ast',
    'Παίκτης - Συνολικά Ριμπάουντ (Συμπ. Παράταση)': 'reb', 'Παίκτης - Συνολικά Εύστοχα Τρίποντα (Συμπ. Παράταση)': 'fg3',
    'Παίκτης - Συνολικοί Πόντοι + Ασίστ (Συμπ. Παράταση)': 'pa', 'Παίκτης - Συνολικοί Πόντοι + Ριμπάουντ (Συμπ. Παράταση)': 'pr' };
  const iso = d => d.toISOString().slice(0, 19) + 'Z', now = new Date();
  const start = new Date(now); start.setUTCHours(0, 0, 0, 0);
  const end = new Date(now.getTime() + (HOURS + 24) * 3600e3); end.setUTCHours(0, 0, 0, 0);
  const r = await (await fetch(`${B}/v3/el-GR/events?startDate=${iso(start)}&endDate=${iso(end)}&index=active-prematch&tournaments=19114`)).json();
  const L = ['T|' + now.toISOString()];
  for (const ev of r.events || []) {
    const t = new Date(ev.fixture.utc_date), h = (t - now) / 3600e3; if (h <= 0 || h > HOURS) continue;
    const d = await (await fetch(`${B}/v2/el-GR/events/${ev.event_id}`)).json();
    const g = {}, ml = [0, 0], hc = {}, tt = {};
    for (const x of d.data?.[0]?.odds || []) {
      if (x.status === 'active' && x.marketId === 759) { if (x.outcomeId === 2182) ml[0] = x.price; if (x.outcomeId === 2183) ml[1] = x.price; }
      if (x.status === 'active' && x.marketId === 768 && x.specifiers?.hcp != null) { const k = +x.specifiers.hcp; hc[k] ||= [0, 0]; if (x.outcomeId === 2202) hc[k][0] = x.price; if (x.outcomeId === 2203) hc[k][1] = x.price; }
      if (x.status === 'active' && x.marketId === 753 && x.specifiers?.total != null) { const k = +x.specifiers.total; tt[k] ||= [0, 0]; if (x.outcomeId === 2170) tt[k][0] = x.price; if (x.outcomeId === 2169) tt[k][1] = x.price; }
      const s = M[x.marketName]; if (!s || x.status !== 'active' || !x.specifiers) continue;
      const k = String(x.specifiers.player).trim() + '|' + s + '|' + x.specifiers.total; g[k] = g[k] || [0, 0];
      if (/ Over /.test(x.name)) g[k][0] = x.price; else if (/ Under /.test(x.name)) g[k][1] = x.price;
    }
    L.push(['E', ev.fixture.event_name, ev.fixture.utc_date].join('|'));
    const main = o => Object.entries(o).filter(([, v]) => v[0] > 1 && v[1] > 1).sort((a, b) => Math.abs(a[1][0] - a[1][1]) - Math.abs(b[1][0] - b[1][1]))[0];
    if (ml[0] > 1 && ml[1] > 1) L.push(['G', 'ml', ml[0], ml[1]].join('|'));
    const sp = main(hc); if (sp) L.push(['G', 'spread', sp[0], sp[1][0], sp[1][1]].join('|'));
    const to = main(tt); if (to) L.push(['G', 'total', to[0], to[1][0], to[1][1]].join('|'));
    for (const [k, v] of Object.entries(g)) if (v[0] > 1 && v[1] > 1) L.push(k + '|' + v[0] + '|' + v[1]);
  }
  return L.join('\n');
})()
