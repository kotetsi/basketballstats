// Ήχος Reels: δικό μας μείγμα από αρχεία με άδεια (social/audio/), με loop/fade στη διάρκεια του βίντεο και fallback
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { soundtrack, pickVariant } from '../scripts/soundtrack.mjs';

const ff = (...a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a]);
const dur = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'snd-'));
const kit = () => {
  const d = tmp();
  ff('-f', 'lavfi', '-i', 'sine=frequency=110:duration=5', '-ac', '2', path.join(d, 'base-1.wav'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=165:duration=5', '-ac', '2', path.join(d, 'base-2.wav'));
  ff('-f', 'lavfi', '-i', 'anoisesrc=d=2:a=0.05', '-ac', '2', path.join(d, 'crackle.wav'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=880:duration=0.2', '-ac', '2', path.join(d, 'needle.wav'));
  ff('-f', 'lavfi', '-i', 'sine=frequency=60:duration=1.5', '-ac', '2', path.join(d, 'sting-1.wav'));
  return d;
};

test('soundtrack duration', async () => {
  const d = kit(), o = tmp();
  for (const secs of [9, 12, 26]) {
    const out = path.join(o, `a${secs}.m4a`);
    await soundtrack(out, secs, { dir: d, seed: 'x' });
    assert.ok(Math.abs(dur(out) - secs) <= 0.1, `${secs}: ${dur(out)}`);
  }
});

test('soundtrack fallback', async () => {
  const out = path.join(tmp(), 'f.m4a');
  await soundtrack(out, 9, { dir: tmp() });
  assert.ok(Math.abs(dur(out) - 9) <= 0.1);
});

test('variant is stable', () => {
  assert.equal(pickVariant(['a', 'b', 'c'], 'stat:2026-12-10'), pickVariant(['a', 'b', 'c'], 'stat:2026-12-10'));
  assert.ok(['a', 'b', 'c'].includes(pickVariant(['a', 'b', 'c'], 'q')));
  const seen = new Set(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map(s => pickVariant(['a', 'b'], s)));
  assert.equal(seen.size, 2, 'και οι δύο παραλλαγές χρησιμοποιούνται');
});

test('licenses', () => {
  const dir = new URL('../social/audio/', import.meta.url);
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir).filter(f => /\.(wav|mp3|m4a|ogg|flac)$/i.test(f));
  const lic = fs.existsSync(new URL('LICENSES.md', dir)) ? fs.readFileSync(new URL('LICENSES.md', dir), 'utf8') : '';
  for (const f of files) {
    const row = lic.split('\n').find(l => l.includes('| ' + f + ' |'));
    assert.ok(row, f + ': λείπει από το LICENSES.md');
    assert.match(row, /CC0|Pixabay Content License|YouTube Audio Library \(χωρίς αναφορά\)|δική μας ηχογράφηση/, f);
  }
});

test('daily videos vary the track by day', () => {
  const s = fs.readFileSync(new URL('../scripts/daily-social.mjs', import.meta.url), 'utf8');
  const calls = [...s.matchAll(/soundtrack\(a, secs, \{ seed: ([^}]+)\}\)/g)].map(m => m[1]);
  assert.ok(calls.length >= 2);
  for (const c of calls) assert.match(c, /TODAY|today|day/, 'το seed περιέχει την ημέρα: ' + c);
});

test('a broken audio file falls back instead of crashing', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'base-1.mp3'), 'not audio');
  const out = path.join(tmp(), 'b.m4a');
  await soundtrack(out, 7, { dir: d });
  assert.ok(Math.abs(dur(out) - 7) <= 0.1);
});
