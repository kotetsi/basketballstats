// Create an xFG-enriched vertical Reel HTML for one player.
// Render frames with the existing social/video pipeline and scripts/shot-reel.mjs.
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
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
const expectedMakes = report.attempts * report.xfgPct;
const aboveExpected = Math.round(report.made - expectedMakes);
const line = `+${(report.difference * 100).toFixed(1)} ποσοστιαίες μονάδες έναντι του xFG · FG ${(report.fgPct * 100).toFixed(1)}% vs xFG ${(report.xfgPct * 100).toFixed(1)}%`;
const html = shotReelHtml({
  team: [teamName, '#e4572e'],
  player: report.player,
  who: `EUROLEAGUE · ${season}`,
  line,
  hook: `${aboveExpected} ΕΥΣΤΟΧΑ ΠΑΝΩ ΑΠΟ ΤΟ xFG`,
  hookNote: `${report.made}/${report.attempts} εύστοχα · Αναμενόμενα περίπου ${expectedMakes.toFixed(0)}`,
  shots: report.shots,
  foot: 'Experimental xFG · BasketballStats'
});
const out = arg('--out', path.join(ROOT, 'social', 'experimental', 'xfg', `reel-${season}-${player.toLowerCase()}.mp4`));
const htmlOut = arg('--html-out', out.replace(/\.mp4$/i, '.html'));
const duration = 15, fps = 30, width = 1080, height = 1920;
await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(htmlOut, html);

// Render the animated HTML to a real vertical MP4 using the same Playwright + ffmpeg
// pipeline as the repository's existing social-video generator.
const { chromium } = await import('playwright');
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const tmp = out.replace(/\.mp4$/i, '.tmp.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < duration * fps; i++) {
    await page.evaluate(t => window.setT(t), i / fps);
    const frame = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(frame)) await new Promise(resolve => ff.stdin.once('drain', resolve));
  }
  ff.stdin.end();
  const code = await new Promise(resolve => ff.on('close', resolve));
  if (code !== 0) throw new Error(`ffmpeg failed with exit code ${code}`);
  await fs.rename(tmp, out);
} finally {
  await browser.close();
}
const stat = await fs.stat(out);
console.log(JSON.stringify({ output: out, html: htmlOut, bytes: stat.size, duration, fps, width, height, player: report.player, season, games: report.games, attempts: report.attempts, made: report.made, fgPct: report.fgPct, xfgPct: report.xfgPct, difference: report.difference }, null, 2));
