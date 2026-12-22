// Μετατρέπει το κείμενο (props και κύριες γραμμές αγώνα: νίκη, χάντικαπ, σύνολο) που επιστρέφουν τα scripts/browser/*-props.js σε αρχεία δεδομένων.
//   node scripts/props-ingest.mjs --stx /tmp/stx.txt   → data/stoiximan-odds/latest.json
//   node scripts/props-ingest.mjs --sb  /tmp/sb.txt    → data/superbet-odds/props-latest.json
// Κρατά και αγώνες προηγούμενης λήψης που δεν έχουν αρχίσει (αν η νέα λήψη δεν τους έχει).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toLastFirst } from './stoiximan-odds.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Καθαρή συνάρτηση: κείμενο → { checked, events } */
export function parseDump(text, kind) {
  let T = new Date().toISOString(), cur = null;
  const events = {};
  for (const raw of String(text).split('\n')) {
    const l = raw.trim(); if (!l) continue;
    const f = l.split('|');
    if (f[0] === 'T') { T = f[1]; continue; }
    if (f[0] === 'E') {
      const [id, name, start] = kind === 'stx' ? [f[1], f[2], f[3]] : [f[1], f[1], f[2]];
      const [home, away] = name.split(kind === 'stx' ? ' - ' : '·');
      cur = events[id] = { id, name, home, away, start: new Date(start).toISOString(), seen: T, props: [] };
      continue;
    }
    if (f[0] === 'G' && cur) {
      const [, m, a, b, c] = f; cur.lines ||= {};
      if (m === 'ml' && +a > 1 && +b > 1) cur.lines.ml = [+a, +b];
      if (m === 'spread' && +b > 1 && +c > 1) cur.lines.spread = { line: +a, h: +b, a: +c };
      if (m === 'total' && +b > 1 && +c > 1) cur.lines.total = { line: +a, over: +b, under: +c };
      continue;
    }
    if (!cur || f.length < 5) continue;
    const [n, stat, line, over, under] = f;
    const name = kind === 'stx' ? toLastFirst(n.trim()) : n.trim();
    if (+over > 1 && +under > 1 && Number.isFinite(+line)) cur.props.push({ name, stat, line: +line, over: +over, under: +under });
  }
  for (const e of Object.values(events)) e.seen = T;
  return { checked: T, events };
}

async function main() {
  const a = process.argv.slice(2), out = [];
  for (let i = 0; i < a.length; i += 2) {
    const kind = a[i].replace(/^--/, ''), file = a[i + 1];
    const dest = kind === 'stx' ? path.join(ROOT, 'data', 'stoiximan-odds', 'latest.json') : kind === 'sb' ? path.join(ROOT, 'data', 'superbet-odds', 'props-latest.json') : null;
    if (!dest || !file) { console.log('χρήση: --stx αρχείο | --sb αρχείο'); return 1; }
    const fresh = parseDump(await fs.readFile(file, 'utf8'), kind);
    const old = JSON.parse(await fs.readFile(dest, 'utf8').catch(() => '{"events":{}}'));
    const now = Date.now(), events = {};
    for (const [k, e] of Object.entries(old.events || {})) if (Date.parse(e.start) > now) events[k] = e;
    for (const [k, e] of Object.entries(fresh.events)) {
      const o = events[k];
      if (o && !e.props.length && o.props?.length) e.props = o.props;          // κράτα τα props αν η νέα λήψη δεν τα έχει
      if (o?.lines && !e.lines) e.lines = o.lines;
      events[k] = e;
    }
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, JSON.stringify({ checked: fresh.checked, events }));
    const n = Object.values(fresh.events);
    out.push(`${kind}: ${n.length} αγώνες, ${n.reduce((s, e) => s + e.props.length, 0)} γραμμές`);
  }
  console.log(out.join(' · '));
  return 0;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main();
