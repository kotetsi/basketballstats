// Build a standalone, data-backed player shot report with experimental xFG.
// Usage: node scripts/shots-xfg-player-report.mjs [--season E2026] [--player VEZENKOV] [--out /tmp/vezenkov-xfg.html]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitXfg, predictXfg, unpackShotRow } from '../src/shots/xfg.mjs';
import { W, Y0, Y1, sy, courtSVG } from '../src/shots/court.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (key, fallback) => {
  const i = process.argv.indexOf(key);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const readSeason = async season => {
  const dir = path.join(ROOT, 'data', 'shots', season);
  const files = (await fs.readdir(dir)).filter(f => f.endsWith('.json')).sort((a, b) => Number(a.slice(0, -5)) - Number(b.slice(0, -5)));
  const shots = [];
  for (const file of files) {
    const game = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
    for (const row of game.s || []) {
      const shot = unpackShotRow(row);
      if (shot.x != null && shot.y != null) shots.push(shot);
    }
  }
  return shots;
};

export async function collectPlayerShots({ season = 'E2026', player = 'VEZENKOV' } = {}) {
  const shotDir = path.join(ROOT, 'data', 'shots', season);
  const pbpDir = path.join(ROOT, 'data', 'pbp', season);
  const files = (await fs.readdir(shotDir)).filter(f => f.endsWith('.json')).sort((a, b) => Number(a.slice(0, -5)) - Number(b.slice(0, -5)));
  const shots = [];
  let displayName = player;
  const games = [];
  for (const file of files) {
    let pbp;
    try { pbp = JSON.parse(await fs.readFile(path.join(pbpDir, file), 'utf8')); } catch { continue; }
    const matches = Object.entries(pbp.pl || {}).filter(([, p]) => String(p?.[0] || '').toUpperCase().includes(player.toUpperCase()));
    if (!matches.length) continue;
    const ids = new Set(matches.map(([id]) => id.replace(/^P/, '')));
    displayName = matches[0][1][0].split(',').reverse().join(' ').trim().replace(/\\s+/g, ' ');
    const game = JSON.parse(await fs.readFile(path.join(shotDir, file), 'utf8'));
    const indexes = new Set((game.ids || []).map((id, i) => ids.has(id) ? i : -1).filter(i => i >= 0));
    const gameShots = (game.s || []).filter(row => indexes.has(row[0])).map(unpackShotRow).filter(s => s.x != null && s.y != null);
    if (gameShots.length) {
      shots.push(...gameShots);
      games.push({ date: game.d, home: game.h, away: game.a, homeScore: game.hs, awayScore: game.as, attempts: gameShots.length });
    }
  }
  return { player: displayName, playerQuery: player, season, shots, games };
}

export function buildPlayerReport(data, model) {
  const scored = data.shots.map(s => ({ ...s, xfg: predictXfg(model, s) })).filter(s => s.xfg != null);
  const attempts = scored.length;
  const made = scored.filter(s => s.made).length;
  const expectedMakes = scored.reduce((sum, s) => sum + s.xfg, 0);
  const byType = type => {
    const list = scored.filter(s => type === '3PT' ? s.three : !s.three);
    return { attempts: list.length, made: list.filter(s => s.made).length, fgPct: list.length ? list.filter(s => s.made).length / list.length : null, xfgPct: list.length ? list.reduce((sum, s) => sum + s.xfg, 0) / list.length : null };
  };
  const zones = {};
  for (const s of scored) {
    const z = s.zone || 'unknown';
    const v = zones[z] || (zones[z] = { attempts: 0, made: 0, expectedMakes: 0 });
    v.attempts++;
    v.made += s.made ? 1 : 0;
    v.expectedMakes += s.xfg;
  }
  for (const z of Object.values(zones)) {
    z.fgPct = z.made / z.attempts;
    z.xfgPct = z.expectedMakes / z.attempts;
    z.difference = z.fgPct - z.xfgPct;
  }
  return {
    player: data.player, season: data.season, games: data.games.length, attempts,
    made, fgPct: attempts ? made / attempts : null, expectedMakes,
    xfgPct: attempts ? expectedMakes / attempts : null,
    difference: attempts ? made / attempts - expectedMakes / attempts : null,
    twoPt: byType('2PT'), threePt: byType('3PT'), zones,
    shots: scored.map(s => ({ x: s.x, y: s.y, made: !!s.made, three: !!s.three, zone: s.zone, xfg: s.xfg })),
    gameLog: data.games,
    caveat: 'Experimental league-average shot-quality estimate using location, shot type, fastbreak and second-chance flags. It does not account for defender distance or individual shooter skill.'
  };
}

const pct = n => n == null ? '—' : `${(n * 100).toFixed(1)}%`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function renderPlayerReportHtml(report) {
  const dots = report.shots.map(s => {
    const cy = sy(s.y);
    return s.made
      ? `<circle cx="${s.x}" cy="${cy}" r="22" class="made" />`
      : `<path d="M ${s.x - 15} ${cy - 15} L ${s.x + 15} ${cy + 15} M ${s.x - 15} ${cy + 15} L ${s.x + 15} ${cy - 15}" class="miss"/>`;
  }).join('');
  const zones = Object.entries(report.zones).sort((a, b) => b[1].attempts - a[1].attempts).map(([name, z]) =>
    `<tr><td>${esc(name)}</td><td>${z.made}/${z.attempts}</td><td>${pct(z.fgPct)}</td><td>${pct(z.xfgPct)}</td><td>${z.difference >= 0 ? '+' : ''}${(z.difference * 100).toFixed(1)} pp</td></tr>`
  ).join('');
  const sign = report.difference >= 0 ? '+' : '';
  return `<!doctype html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(report.player)} — xFG report</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#111827;color:#f8fafc;font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}.page{max-width:980px;margin:auto;padding:28px 20px 50px}.brand{font-weight:900;letter-spacing:.08em;font-size:18px}.brand b{color:#e4572e}.eyebrow{color:#aeb6c8;margin:34px 0 4px}.name{font-size:clamp(34px,7vw,60px);font-weight:850;line-height:1.05;margin:0}.sub{color:#aeb6c8;margin:10px 0 24px}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.stat{background:#202a3b;padding:16px;border-radius:14px}.stat strong{display:block;font-size:clamp(24px,4vw,36px)}.stat span{color:#aeb6c8;font-size:13px}.court{margin:24px auto 10px;max-width:600px;background:#202a3b;border-radius:18px;padding:12px}.court svg{display:block;width:100%;height:auto}.court .court rect,.court .court path,.court .court circle,.court .court line{stroke:#65718a;stroke-width:6;fill:none}.court .court .rimc{stroke:#e4572e;stroke-width:8}.made{fill:#2fbf71;stroke:#0e1726;stroke-width:5}.miss{stroke:#f05252;stroke-width:12;stroke-linecap:round}.legend{display:flex;justify-content:center;gap:22px;color:#aeb6c8;font-size:13px}.dot{display:inline-block;width:11px;height:11px;border-radius:50%;background:#2fbf71;margin-right:6px}.cross{color:#f05252;font-weight:900;margin-right:6px}h2{font-size:20px;margin:28px 0 12px}.split{display:grid;grid-template-columns:1fr 1fr;gap:12px}.panel{background:#202a3b;border-radius:14px;padding:16px}.panel h3{margin:0 0 8px;color:#aeb6c8;font-size:14px}.panel strong{font-size:30px}.panel p{margin:2px 0;color:#aeb6c8;font-size:13px}table{width:100%;border-collapse:collapse;background:#202a3b;border-radius:12px;overflow:hidden;font-size:14px}th,td{text-align:left;padding:11px 12px;border-bottom:1px solid #354155}th{color:#aeb6c8;font-weight:600}tr:last-child td{border:0}.note{margin-top:22px;color:#9ca8bc;font-size:12px;line-height:1.6}.delta{color:${report.difference >= 0 ? '#2fbf71' : '#f59e0b'}}@media(max-width:600px){.page{padding:20px 14px}.stats{grid-template-columns:repeat(2,1fr)}.split{grid-template-columns:1fr}table{font-size:12px}th,td{padding:9px 7px}}
</style></head><body><main class="page">
<div class="brand">BASKETBALL<b>STATS</b></div><p class="eyebrow">EUROLEAGUE · ${esc(report.season)}</p><h1 class="name">${esc(report.player)}</h1><p class="sub">${report.games} αγώνες με καταγεγραμμένες προσπάθειες · ${report.attempts} σουτ με συντεταγμένες</p>
<section class="stats">
<div class="stat"><strong>${pct(report.fgPct)}</strong><span>Πραγματικό FG%</span></div>
<div class="stat"><strong>${pct(report.xfgPct)}</strong><span>Αναμενόμενο xFG%</span></div>
<div class="stat"><strong class="delta">${sign}${(report.difference * 100).toFixed(1)} pp</strong><span>FG% − xFG%</span></div>
<div class="stat"><strong>${report.made}/${report.attempts}</strong><span>Εύστοχα / προσπάθειες</span></div>
</section>
<div class="court"><svg viewBox="${-W} ${Y0} ${2 * W} ${Y1 - Y0}" role="img" aria-label="Χάρτης σουτ">${courtSVG()}<g>${dots}</g></svg><div class="legend"><span><i class="dot"></i>Εύστοχο</span><span><b class="cross">×</b>Άστοχο</span></div></div>
<h2>Ανά τύπο σουτ</h2><section class="split">
<div class="panel"><h3>Δίποντα</h3><strong>${pct(report.twoPt.fgPct)}</strong><p>FG% · xFG% ${pct(report.twoPt.xfgPct)} · ${report.twoPt.made}/${report.twoPt.attempts}</p></div>
<div class="panel"><h3>Τρίποντα</h3><strong>${pct(report.threePt.fgPct)}</strong><p>FG% · xFG% ${pct(report.threePt.xfgPct)} · ${report.threePt.made}/${report.threePt.attempts}</p></div>
</section>
<h2>Αποδοτικότητα ανά ζώνη</h2><table><thead><tr><th>Ζώνη</th><th>Εύστοχα/σουτ</th><th>FG%</th><th>xFG%</th><th>Διαφορά</th></tr></thead><tbody>${zones}</tbody></table>
<p class="note">${esc(report.caveat)}<br>Το xFG είναι πειραματική εκτίμηση και όχι επίσημο στατιστικό της EuroLeague. Δεν περιλαμβάνει απόσταση αμυντικού ή ξεχωριστή ικανότητα σουτέρ.</p>
</main></body></html>`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const season = arg('--season', 'E2026');
  const player = arg('--player', 'VEZENKOV');
  const train = (await Promise.all(['E2023', 'E2024', 'E2025'].map(readSeason))).flat();
  const model = fitXfg(train);
  const data = await collectPlayerShots({ season, player });
  if (!data.shots.length) throw new Error(`No coordinate shots found for ${player} in ${season}`);
  const report = buildPlayerReport(data, model);
  const out = arg('--out', path.join(ROOT, 'social', 'experimental', 'xfg', `${season}-${player.toLowerCase()}.html`));
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, renderPlayerReportHtml(report));
  await fs.writeFile(out.replace(/\.html$/i, '.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ output: out, player: report.player, season, games: report.games, attempts: report.attempts, fgPct: report.fgPct, xfgPct: report.xfgPct, difference: report.difference }, null, 2));
}
