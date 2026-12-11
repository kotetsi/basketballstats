// Rebranding Hi-Fi: κανένα παλιό χρώμα (πορτοκαλί, σκούρο μπλε, γκρι-μπλε) στο site, εκτός από τα χρώματα ομάδων
// (src/team-colors.mjs) και τα tokens στην αρχή του src/app.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BRAND } from '../src/brand.mjs';
const OURS = new Set(Object.values(BRAND).flatMap(o => Object.values(o)).filter(v => /^#/.test(v)).map(v => v.toLowerCase()));

const BANNED = ['#13161d', '#e9773f', '#f28c28', '#142a43', '#1d2331', '#e4572e', '#3a2419', '#fff0df', '#1b1f28', '#0b0d12', '#1d2330', '#262c3a', '#3a4152'];
const hsl = h => {
  h = h.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join('');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const H = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [H * 60, s, l];
};
export const legacyKind = hex => {
  const [H, S, L] = hsl(hex);
  if (OURS.has(hex.toLowerCase())) return null;
  if (BANNED.includes(hex.toLowerCase())) return 'banned';
  if (S > 0.45 && H >= 8 && H <= 38 && L >= 0.3 && L <= 0.8) return 'orange';
  if (H >= 200 && H <= 240 && L < 0.3 && S > 0.15) return 'navy';
  if (H >= 25 && H <= 60 && S >= 0.1 && L > 0.85) return 'cream';   // το μπεζ των προϊόντων AI
  if (H >= 205 && H <= 235 && S > 0.12 && S <= 0.45 && L > 0.2) return 'slate';
  return null;
};
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const FILES = ['build.mjs', 'scripts/portal-home.mjs', ...walk('src').filter(f => /\.(mjs|js|css|html)$/.test(f) && !/team-colors\.mjs$|brand\.mjs$/.test(f))];

test('legacyKind', () => {
  assert.equal(legacyKind('#E9773F'), 'banned');
  assert.equal(legacyKind('#ef6c00'), 'orange');
  assert.equal(legacyKind('#14202e'), 'navy');
  assert.equal(legacyKind('#dbe2ea'), 'slate');
  assert.equal(legacyKind('#f3f1ec'), 'cream');
  assert.equal(legacyKind('#D8DBDE'), null);
  assert.equal(legacyKind('#2BE36B'), null);
  assert.equal(legacyKind('#111111'), null);
});

test('no legacy colours', () => {
  const bad = [];
  for (const f of FILES) {
    let s = fs.readFileSync(f, 'utf8');
    if (f === 'src/app.css') s = s.slice(s.indexOf('*{box-sizing'));
    s = s.split('\n').filter(l => !/^\s*[A-Z]{3}: \['/.test(l) && !l.includes('team-colours')).join('\n');   // χρώματα ομάδων (TEAMS)
    for (const h of s.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []) { const k = legacyKind(h); if (k) bad.push(`${f} ${h} ${k}`); }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 30), [], `${bad.length} παλιά χρώματα`);
});
