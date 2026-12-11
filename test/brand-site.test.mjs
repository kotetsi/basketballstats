// Site Hi-Fi: τα tokens του src/app.css βγαίνουν από το src/brand.mjs, τρία θέματα, τοπικές γραμματοσειρές
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BRAND, fontFaceCss } from '../src/brand.mjs';

const css = fs.readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
const block = re => { const m = re.exec(css); assert.ok(m, 'λείπει μπλοκ ' + re); return m[1]; };
const LIGHT = block(/(?:^|\n):root\{([^}]*)\}/);
const DARK_MQ = block(/@media \(prefers-color-scheme: dark\)\{:root:not\(\[data-theme="light"\]\)\{([^}]*)\}\}/);
const DARK = block(/:root\[data-theme="dark"\]\{([^}]*)\}/);
const VARS = { face: '--face', panel: '--panel', screen: '--screen', ink: '--ink', inkOnScreen: '--ink-screen', muted: '--muted', mutedOnScreen: '--muted-screen', line: '--line', led: '--led', ledInk: '--led-ink', bad: '--bad', badInk: '--bad-ink' };
const val = (b, v) => (new RegExp(v + ':\\s*(#[0-9A-Fa-f]{6})').exec(b) || [])[1]?.toUpperCase();

test('tokens from brand', () => {
  for (const [k, v] of Object.entries(VARS)) {
    assert.equal(val(LIGHT, v), BRAND.light[k], 'light ' + v);
    assert.equal(val(DARK, v), BRAND.dark[k], 'dark ' + v);
  }
});

test('theme blocks', () => {
  assert.equal(DARK_MQ.replace(/\s/g, ''), DARK.replace(/\s/g, ''), 'τα δύο σκοτεινά μπλοκ ίδια');
  assert.match(css, /:root\[data-theme="light"\]/);
});

test('no google fonts', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  const files = ['build.mjs', ...walk('src').filter(f => /\.(mjs|js|css|html)$/.test(f))];
  for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /fonts\.(googleapis|gstatic)\.com/, f);
});

test('fonts in css', () => {
  assert.match(css, /--body:\s*"Sofia Sans Semi Condensed"/);
  assert.match(css, /--display:\s*"Sofia Sans Semi Condensed"/);
  assert.match(css, /--mono:\s*"JetBrains Mono"/);
  assert.ok(css.startsWith(fontFaceCss() + '\n'), 'το app.css αρχίζει με το fontFaceCss()');
});

test('no old font names', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
  for (const f of ['build.mjs', ...walk('src')].filter(f => /\.(mjs|js|css|html)$/.test(f)))
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /Fira Sans|Liberation Sans/, f);
});

test('links and announcement bar on brand', () => {
  assert.match(css, /:where\(a\)\{color:var\(--accent\)\}/, 'κανένα link στο μπλε του browser');
  assert.match(css, /\.annbar\{[^}]*background:var\(--screen\)/);
  assert.doesNotMatch(/\.annbar\{[^}]*\}/.exec(css)[0], /#229ed9/i);
});

test('first chart series follows the theme ink', () => {
  for (const f of ['src/compare/ui.js', 'src/fantasy/manager.js']) {
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /(COLORS = |cols = )\['#111111'/, f + ': το #111111 χάνεται στο σκοτεινό θέμα');
    assert.match(s, /getPropertyValue\('--ink'\)/, f);
  }
});

test('buttons on accent use on-accent text', () => {
  const b = fs.readFileSync('build.mjs', 'utf8');
  assert.doesNotMatch(b, /background:var\(--accent\);color:#fff/);
});
