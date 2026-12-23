// «Πόσο σίγουροι είμαστε»: διάστημα ROI, πιθανότητα τύχης, CLV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { recordStats, zeroEdgeProb, clvStats } from '../src/tipsters/honesty.mjs';

test('ρεκόρ με διάστημα ROI και σταθερή πιθανότητα «τύχης»', () => {
  const picks = [...Array(30).fill({ res: 'W', odds: 1.86 }), ...Array(19).fill({ res: 'L', odds: 1.86 }), { res: 'P', odds: 1.9 }, { res: 'pending', odds: 1.9 }];
  const r = recordStats(picks);
  assert.equal(r.n, 49); assert.equal(r.W, 30); assert.ok(r.lo < 0 && r.hi > r.roi);
  assert.equal(zeroEdgeProb(Array(49).fill(1.86), r.units), r.zeroEdge);   // ίδιο seed → ίδιο νούμερο
  assert.ok(r.zeroEdge > 0.03 && r.zeroEdge < 0.3);
  assert.equal(recordStats([]), null);
});

test('CLV ανά είδος από το hf-clv.json', () => {
  const c = clvStats({ all: { n: 21, better: 17, worse: 4, avgClv: 0.0666 }, byKind: { ml: { n: 0 }, hc: { n: 9, better: 8, avgClv: 0.1 }, tot: { n: 5, better: 5, avgClv: 0.09 }, prop: { n: 7, better: 4, avgClv: -0.04 } } });
  assert.equal(c.team.n, 14); assert.equal(c.team.better, 13); assert.ok(Math.abs(c.team.avg - 0.0964) < 1e-3); assert.equal(c.prop.avg, -0.04);
  assert.equal(clvStats(null), null);
});
