import test from 'node:test';
import assert from 'node:assert/strict';
import { farFutureGame, FAR_DAYS } from '../src/game-index.mjs';

const now = Date.UTC(2026, 11, 7, 12);
const day = 864e5;

test('αγώνας που παίχτηκε μένει στο Google', () => {
  assert.equal(farFutureGame(now + 60 * day, true, now), false);
});
test('αγώνας μέσα στις επόμενες ημέρες μένει στο Google', () => {
  assert.equal(farFutureGame(now + 3 * day, false, now), false);
  assert.equal(farFutureGame(now + FAR_DAYS * day, false, now), false);
});
test('αγώνας μακριά στο μέλλον παίρνει noindex', () => {
  assert.equal(farFutureGame(now + FAR_DAYS * day + 1, false, now), true);
  assert.equal(farFutureGame(now + 90 * day, false, now), true);
});
test('αναβληθείς αγώνας με παλιά ημερομηνία μένει στο Google', () => {
  assert.equal(farFutureGame(now - 5 * day, false, now), false);
});
test('χωρίς ημερομηνία δεν κρύβεται', () => {
  assert.equal(farFutureGame(NaN, false, now), false);
});
