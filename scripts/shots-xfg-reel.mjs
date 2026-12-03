// Create an xFG-enriched vertical Reel HTML for one player.
// Render frames with the existing social/video pipeline and scripts/shot-reel.mjs.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitXfg, unpackShotRow } from '../src/shots/xfg.mjs';
import { shotReelHtml } from './shot-reel.mjs';
import { collectPlayerShots, buildPlayerReport } from './shots-xfg-player-report.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (key, fallback) => {
  const i = process.argv.indexOf(key);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
async function readSeason(season) {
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
}

const season = arg('--season', 'E2026');
const player = arg('--player', 'VEZENKOV');
const team = arg('--team', 'OLY');
const training = (await Promise.all(['E2023', 'E2024', 'E2025'].map(readSeason))).flat();
const model = fitXfg(training);
const data = await collectPlayerShots({ season, player });
if (!data.shots.length) throw new Error(`No coordinate shots found for ${player} in ${season}`);
const report = buildPlayerReport(data, model);
const teamName = team === 'OLY' ? 'OLYMPIACOS' : team;
const line = `Πραγματικό FG% ${(report.fgPct * 100).toFixed(1)}% · xFG% ${(report.xfgPct * 100).toFixed(1)}% · Διαφορά ${report.difference >= 0 ? '+' : ''}${(report.difference * 100).toFixed(1)} pp`;
const html = shotReelHtml({
  team: [teamName, '#e4572e'],
  player: report.player,
  who: `EUROLEAGUE · ${season}`,
  line,
  shots: report.shots,
  foot: 'Experimental xFG · BasketballStats'
});
const out = arg('--out', path.join(ROOT, 'social', 'experimental', 'xfg', `reel-${season}-${player.toLowerCase()}.html`));
await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(out, html);
console.log(JSON.stringify({ output: out, player: report.player, season, games: report.games, attempts: report.attempts, made: report.made, fgPct: report.fgPct, xfgPct: report.xfgPct, difference: report.difference }, null, 2));
