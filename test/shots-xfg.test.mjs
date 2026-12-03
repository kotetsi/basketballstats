import test from 'node:test';
import assert from 'node:assert/strict';
import { xfgFeatures, fitXfg, predictXfg, evaluateXfg, unpackShotRow } from '../src/shots/xfg.mjs';

test('xFG features reject missing coordinates and encode shot context', () => {
  assert.equal(xfgFeatures({ made: 1, three: 0, x: null, y: 100 }), null);
  const f = xfgFeatures({ x: 375, y: 700, three: 1, fb: 1, sc: 0 });
  assert.equal(f.length, 14);
  assert.equal(f[1], 0.5);
  assert.equal(f[2], 0.5);
  assert.equal(f[6], 1);
  assert.equal(f[12], 1);
  assert.equal(f[13], 0);
});

test('xFG fit is deterministic and returns bounded probabilities', () => {
  const shots = [];
  for (let i = 0; i < 500; i++) {
    const near = i % 2 === 0;
    shots.push({ x: near ? (i % 80) - 40 : (i % 600) - 300, y: near ? 100 + (i % 50) : 650 + (i % 250), three: !near && i % 3 === 0, made: near ? i % 5 !== 0 : i % 4 === 0, fb: i % 7 === 0, sc: i % 11 === 0 });
  }
  const a = fitXfg(shots, { epochs: 8 });
  const b = fitXfg(shots, { epochs: 8 });
  assert.deepEqual(a.weights, b.weights);
  const p = predictXfg(a, shots[0]);
  assert.ok(p > 0 && p < 1);
  assert.equal(predictXfg(a, { x: null, y: 0, made: 0 }), null);
  assert.equal(evaluateXfg(a, shots).n, shots.length);
});

test('xFG validates training sample size and unpacks official compact rows', () => {
  assert.throws(() => fitXfg([{ x: 0, y: 0, made: 1 }]), /at least 100/);
  assert.deepEqual(unpackShotRow([0, 0, 1, '09:45', 1, 1, -6, 740, 'top3', 1, 0, 0, 1, 0]), {
    made: true, three: true, x: -6, y: 740, fb: true, sc: false, zone: 'top3',
  });
});
