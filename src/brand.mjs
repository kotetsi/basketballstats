// Ταυτότητα «Hi-Fi» του BasketballStats: μία πηγή για χρώματα και γραμματοσειρές.
// Από εδώ διαβάζουν το src/app.css (μέσω test που ελέγχει ότι ταιριάζουν) και όλα τα scripts καρτών/βίντεο.
// Κανόνας: το LED (#2BE36B) μόνο πάνω σε «οθόνη» ή ως τελεία/λωρίδα, ποτέ κείμενο πάνω σε αλουμίνιο (εκεί: ledInk).
import fs from 'node:fs';

export const BRAND = {
  light: {
    face: '#D8DBDE',        // πρόσοψη αλουμινίου: η κύρια επιφάνεια
    panel: '#E8EAEC',       // ανοιχτό πάνελ πάνω στην πρόσοψη (πίνακες, φόρμες)
    screen: '#111111',      // «οθόνη»: βαθμολογία, μεγάλα νούμερα, κάρτες
    ink: '#111111',         // κείμενο πάνω σε πρόσοψη/πάνελ
    inkOnScreen: '#E9ECEF', // κείμενο πάνω σε οθόνη
    muted: '#464B51',
    mutedOnScreen: '#9AA0A6',
    line: '#B3B8BE',
    led: '#2BE36B',
    ledInk: '#0B6B33',      // το «πράσινο» όταν πρέπει να γραφτεί πάνω σε αλουμίνιο
    bad: '#FF5A4E',         // κόκκινο ένδειξης (πάνω σε οθόνη)
    badInk: '#B3261E',      // κόκκινο πάνω σε αλουμίνιο
  },
  dark: {
    face: '#2A2D31',
    panel: '#33373C',
    screen: '#0B0C0D',
    ink: '#E9ECEF',
    inkOnScreen: '#E9ECEF',
    muted: '#AEB4BA',
    mutedOnScreen: '#9AA0A6',
    line: '#464B51',
    led: '#2BE36B',
    ledInk: '#2BE36B',
    bad: '#FF6B5E',
    badInk: '#FF8A80',
  },
  font: { text: 'Sofia Sans Semi Condensed', mono: 'JetBrains Mono' },
};

const RANGES = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  greek: 'U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
const FACES = [
  { family: BRAND.font.text, slug: 'sofia-sans-semi-condensed', weights: [500, 700, 800] },
  { family: BRAND.font.mono, slug: 'jetbrains-mono', weights: [500, 800] },
];
const FONT_DIR = new URL('./fonts/', import.meta.url);
export const fontFiles = () => FACES.flatMap(f => f.weights.flatMap(w => Object.keys(RANGES).map(s => `${f.slug}-${s}-${w}-normal.woff2`)));

/** @font-face κανόνες. embed:true → data: URIs (για σελίδες Playwright με setContent, χωρίς δίκτυο). */
export function fontFaceCss({ embed = false, base = '/assets/fonts/' } = {}) {
  const out = [];
  for (const f of FACES) for (const w of f.weights) for (const [s, r] of Object.entries(RANGES)) {
    const file = `${f.slug}-${s}-${w}-normal.woff2`;
    const src = embed ? `data:font/woff2;base64,${fs.readFileSync(new URL(file, FONT_DIR)).toString('base64')}` : base + file;
    out.push(`@font-face{font-family:'${f.family}';font-style:normal;font-weight:${w};font-display:swap;src:url(${src}) format('woff2');unicode-range:${r}}`);
  }
  return out.join('\n');
}

const lum = hex => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
};
/** Λόγος αντίθεσης WCAG 2. */
export function contrast(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
