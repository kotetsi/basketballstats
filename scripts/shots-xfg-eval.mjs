// Walk-forward evaluation of the experimental xFG model, plus a Sasha Vezenkov spot-check.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitXfg, evaluateXfg, predictXfg, unpackShotRow } from '../src/shots/xfg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readSeason = async season => {
  const dir = path.join(ROOT, 'data', 'shots', season);
  const files = (await fs.readdir(dir)).filter(f => f.endsWith('.json')).sort((a, b) => Number.parseInt(a) - Number.parseInt(b));
  const out = [];
  for (const file of files) {
    const game = JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'));
    for (const row of game.s || []) {
      const shot = unpackShotRow(row);
      if (shot.x != null && shot.y != null) out.push(shot);
    }
  }
  return out;
};
const [train23, train24, test25] = await Promise.all(['E2023', 'E2024', 'E2025'].map(readSeason));
const train = [...train23, ...train24];
const model = fitXfg(train);
const zoneRates = new Map();
for (const s of train) {
  const key = `${s.zone || 'unknown'}|${s.three ? 1 : 0}`;
  const v = zoneRates.get(key) || { made: 0, n: 0 };
  v.made += s.made ? 1 : 0; v.n++; zoneRates.set(key, v);
}
const baseline = s => {
  const v = zoneRates.get(`${s.zone || 'unknown'}|${s.three ? 1 : 0}`);
  return v ? v.made / v.n : null;
};
const result = evaluateXfg(model, test25, baseline);

// Use the PBP name map to identify Sasha, then join his shots to the compact shot files.
const readPlayerShots = async (season, playerName) => {
  const shotDir = path.join(ROOT, 'data', 'shots', season);
  const pbpDir = path.join(ROOT, 'data', 'pbp', season);
  const files = (await fs.readdir(shotDir)).filter(f => f.endsWith('.json'));
  const out = [];
  for (const file of files) {
    let pbp;
    try { pbp = JSON.parse(await fs.readFile(path.join(pbpDir, file), 'utf8')); } catch { continue; }
    const ids = Object.entries(pbp.pl || {}).filter(([, p]) => String(p?.[0] || '').toUpperCase().includes(playerName.toUpperCase())).map(([id]) => id.replace(/^P/, ''));
    if (!ids.length) continue;
    const game = JSON.parse(await fs.readFile(path.join(shotDir, file), 'utf8'));
    const playerIndexes = new Set((game.ids || []).map((id, i) => ids.includes(id) ? i : -1).filter(i => i >= 0));
    for (const row of game.s || []) {
      if (!playerIndexes.has(row[0])) continue;
      const shot = unpackShotRow(row);
      if (shot.x != null && shot.y != null) out.push(shot);
    }
  }
  return out;
};
const currentPlayerShots = await readPlayerShots('E2026', 'VEZENKOV');
const finalModel = fitXfg([...train23, ...train24, ...test25]);
const playerExpected = currentPlayerShots.reduce((sum, s) => sum + (predictXfg(finalModel, s) || 0), 0);
const playerMade = currentPlayerShots.filter(s => s.made).length;
const playerCheck = currentPlayerShots.length ? {
  player: 'Sasha Vezenkov',
  season: 'E2026',
  attempts: currentPlayerShots.length,
  made: playerMade,
  actualFgPct: playerMade / currentPlayerShots.length,
  expectedMakes: playerExpected,
  expectedFgPct: playerExpected / currentPlayerShots.length,
  fgMinusExpected: playerMade / currentPlayerShots.length - playerExpected / currentPlayerShots.length,
} : null;

console.log(JSON.stringify({
  model: { version: model.version, method: model.method, trainedShots: model.trainedShots, epochs: model.epochs },
  split: { trainSeasons: ['E2023', 'E2024'], validationSeason: 'E2025', trainShots: train.length, validationShots: test25.length },
  metrics: result,
  playerCheck,
}, null, 2));
if (result.n < 10000) process.exitCode = 1;
