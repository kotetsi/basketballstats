// Hi-Fi: (1) κάθε κανόνας του app.css που ορίζει και χρώμα κειμένου και φόντο έχει αντίθεση ≥ 4.5 στο φωτεινό και στο σκοτεινό θέμα,
// (2) οι ενδείξεις «προειδοποίηση/κακό» δεν χρησιμοποιούν το πράσινο του brand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { contrast } from '../src/brand.mjs';

const css = fs.readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
const vars = re => Object.fromEntries([...(re.exec(css)?.[1] || '').matchAll(/(--[\w-]+):\s*([^;]+);?/g)].map(m => [m[1], m[2].trim()]));
const LIGHT = vars(/(?:^|\n):root\{([^}]*)\}/), DARK = { ...LIGHT, ...vars(/:root\[data-theme="dark"\]\{([^}]*)\}/) };
const NAMED = { white: '#ffffff', black: '#000000' };
function resolve(v, T, depth = 0) {
  if (!v || depth > 8) return null;
  v = v.replace(/!important/, '').trim();
  const m = /^var\((--[\w-]+)(?:,\s*([^)]+))?\)$/.exec(v);
  if (m) return resolve(T[m[1]] ?? m[2], T, depth + 1);
  if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + [...v.slice(1)].map(c => c + c).join('');
  if (/^#[0-9a-f]{6}$/i.test(v)) return v;
  return NAMED[v.toLowerCase()] || null;
}
// μόνο κανόνες στο πρώτο επίπεδο (όχι μέσα σε @media), σπασμένοι σε selector{decl}
const top = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').replace(/@font-face\{[^}]*\}/g, '');
const RULES = [...top.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
const decl = (d, p) => { const all = [...d.matchAll(new RegExp('(?:^|;)\\s*' + p + '\\s*:\\s*([^;]+)', 'g'))]; return all.length ? all[all.length - 1][1].trim() : null; };

test('text/background contrast in both themes', () => {
  const bad = [];
  const darkOverride = new Set(RULES.filter(([sel]) => sel.startsWith(':root[data-theme="dark"] ')).flatMap(([sel]) => sel.split(',').map(x => x.trim().replace(':root[data-theme="dark"] ', ''))));
  for (const [sel, d] of RULES) {
    if (sel.startsWith(':root') || sel.startsWith('@')) continue;
    const fg = decl(d, 'color'), bg = decl(d, 'background(?:-color)?');
    if (!fg || !bg) continue;
    for (const [name, T] of [['light', LIGHT], ['dark', DARK]]) {
      if (name === 'dark' && sel.split(',').every(x => darkOverride.has(x.trim()))) continue;
      const a = resolve(fg, T), b = resolve(bg, T);
      if (!a || !b) continue;
      const c = contrast(a, b);
      if (c < 4.5) bad.push(`${sel.slice(0, 60)} [${name}] ${a} on ${b} = ${c.toFixed(2)}`);
    }
  }
  assert.deepEqual(bad, [], bad.length + ' κανόνες κάτω από 4.5');
});

test('warnings are not brand green', () => {
  const W = ['.tmf.d4', '.tmf.d5', '.fmrec.strong_avoid', '.fmrec.avoid', '.inj', '.injm.o', '.fxst-doubtful', '.risk.medium', '.sev-warning .sev', '.optst.feasible_timeout', 'b.warn', '.cmpd.d4', '.tmb2b', '.tmsmall', '.asneed', '.fds-estimate', '.nk-doubtful'];
  const green = new Set(['--accent', '--led', '--led-ink', '--good']);
  for (const s of W) {
    const r = RULES.find(([sel]) => sel.split(',').map(x => x.trim()).includes(s));
    assert.ok(r, 'λείπει ο κανόνας ' + s);
    for (const p of ['color', 'background(?:-color)?', 'border-left-color']) {
      const v = decl(r[1], p) || '';
      for (const g of green) assert.ok(!v.includes('var(' + g + ')'), `${s} ${p}: ${v}`);
    }
  }
});
