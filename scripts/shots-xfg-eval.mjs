// Walk-forward evaluation of the experimental xFG model.
// Train on E2023-E2024 and evaluate on the later E2025 season; optionally report E2026 separately.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fitXfg, evaluateXfg, unpackShotRow } from '../src/shots/xfg.mjs';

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
console.log(JSON.stringify({
  model: { version: model.version, method: model.method, trainedShots: model.trainedShots, epochs: model.epochs },
  split: { trainSeasons: ['E2023', 'E2024'], validationSeason: 'E2025', trainShots: train.length, validationShots: test25.length },
  metrics: result,
}, null, 2));
if (result.n < 10000) process.exitCode = 1;
