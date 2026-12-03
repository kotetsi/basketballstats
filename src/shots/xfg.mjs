// Experimental league-average expected FG% model for EuroLeague shot charts.
// Inputs are the official shot coordinates plus event flags already present in data/shots.
// This estimates shot quality for an average league shooter; it is not a player-skill model.

const EPS = 1e-7;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const sigmoid = x => x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x));

export function xfgFeatures(shot) {
  if (shot?.x == null || shot?.y == null || !Number.isFinite(+shot.x) || !Number.isFinite(+shot.y)) return null;
  const x = clamp(+shot.x / 750, -1, 1);
  const y = clamp(+shot.y / 1400, -1, 1);
  const three = shot.three ? 1 : 0;
  const x2 = x * x, y2 = y * y, xy = x * y;
  return [1, x, y, x2, y2, xy, three, three * x, three * y, three * x2, three * y2, three * xy, shot.fb ? 1 : 0, shot.sc ? 1 : 0];
}

export function fitXfg(shots, { epochs = 12, learningRate = 0.035, l2 = 0.001, seed = 20261203 } = {}) {
  const rows = shots.map(s => ({ x: xfgFeatures(s), y: s.made ? 1 : 0 })).filter(r => r.x && Number.isFinite(r.y));
  if (rows.length < 100) throw new Error(`xFG needs at least 100 coordinate shots; received ${rows.length}`);
  const w = Array(14).fill(0);
  // Deterministic shuffle keeps the fit reproducible across local runs and CI.
  let state = seed >>> 0;
  const random = () => { state = (1664525 * state + 1013904223) >>> 0; return state / 4294967296; };
  const order = rows.map((_, i) => i);
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const rate = learningRate / (1 + epoch * 0.08);
    for (const index of order) {
      const row = rows[index];
      let z = 0;
      for (let j = 0; j < w.length; j++) z += w[j] * row.x[j];
      const error = sigmoid(z) - row.y;
      for (let j = 0; j < w.length; j++) {
        const penalty = j === 0 ? 0 : l2 * w[j];
        w[j] -= rate * (error * row.x[j] + penalty);
      }
    }
  }
  return { version: 1, method: 'regularized-logistic-polynomial', features: ['intercept','x','y','x2','y2','xy','three','three_x','three_y','three_x2','three_y2','three_xy','fastbreak','second_chance'], weights: w, trainedShots: rows.length, epochs, l2 };
}

export function predictXfg(model, shot) {
  const x = xfgFeatures(shot);
  if (!x || !Array.isArray(model?.weights) || model.weights.length !== 14) return null;
  let z = 0;
  for (let i = 0; i < x.length; i++) z += model.weights[i] * x[i];
  return clamp(sigmoid(z), EPS, 1 - EPS);
}

export function evaluateXfg(model, shots, baseline = null) {
  const rows = shots.map(s => ({ p: predictXfg(model, s), y: s.made ? 1 : 0, b: baseline?.(s) })).filter(r => r.p != null);
  if (!rows.length) return { n: 0, brier: null, logLoss: null, baselineBrier: null, calibration: [] };
  const brier = rows.reduce((a, r) => a + (r.p - r.y) ** 2, 0) / rows.length;
  const logLoss = -rows.reduce((a, r) => a + r.y * Math.log(r.p) + (1 - r.y) * Math.log(1 - r.p), 0) / rows.length;
  const baseRows = rows.filter(r => Number.isFinite(r.b));
  const baselineBrier = baseRows.length ? baseRows.reduce((a, r) => a + (r.b - r.y) ** 2, 0) / baseRows.length : null;
  const calibration = Array.from({ length: 10 }, (_, i) => {
    const bin = rows.filter(r => r.p >= i / 10 && (i === 9 ? r.p <= 1 : r.p < (i + 1) / 10));
    return { from: i / 10, to: (i + 1) / 10, n: bin.length, predicted: bin.length ? bin.reduce((a, r) => a + r.p, 0) / bin.length : null, actual: bin.length ? bin.reduce((a, r) => a + r.y, 0) / bin.length : null };
  });
  return { n: rows.length, brier, logLoss, baselineBrier, calibration };
}

// Compact repository shot row -> model input.
export function unpackShotRow(row) {
  return { made: !!row[4], three: !!row[5], x: row[6], y: row[7], fb: !!row[12], sc: !!row[13], zone: row[8] };
}
