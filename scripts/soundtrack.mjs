// Ήχος για όλα τα Reels/Shorts (Hi-Fi): δικό μας μείγμα από αρχεία με άδεια στο social/audio/ (LICENSES.md):
//   sting-*.*  σύντομο «σήμα γηπέδου» στην αρχή (≤ 3΄΄: ντρίμπλα, παπούτσι, κόρνα)
//   needle.*   «κλικ» βελόνας μετά το σήμα
//   base-*.*   ζεστό loop (παίζει σε επανάληψη ως το τέλος)
//   crackle.*  τρίξιμο βινυλίου, χαμηλά, σε όλη τη διάρκεια
// Παραλλαγή ανά βίντεο από το seed (σταθερή). Αν λείπουν βάσεις, πέφτει στο παλιό συνθετικό beat (fallbackBeat).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'social', 'audio');
const AUD = /\.(wav|mp3|m4a|ogg|flac)$/i;
const probe = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString()) || 0;

/** Σταθερή επιλογή στοιχείου από το seed (FNV-1a). */
export function pickVariant(list, seed = '') {
  let h = 2166136261; for (const c of String(seed)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return list[h % list.length];
}

export async function soundtrack(out, secs, opts = {}) {
  try { await mix(out, secs, opts); }
  catch (e) { console.warn('soundtrack: σφάλμα στο μείγμα (' + String(e.message).split('\n')[0] + '), παλιό beat'); fallbackBeat(out, secs); }
}

async function mix(out, secs, { dir = DIR, seed = '' } = {}) {
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => AUD.test(f)).sort() : [];
  const of = p => files.filter(f => f.startsWith(p)).map(f => path.join(dir, f));
  const bases = of('base-');
  if (!bases.length) { console.warn('soundtrack: χωρίς αρχεία στο ' + dir + ', παλιό beat'); fallbackBeat(out, secs); return; }
  const base = pickVariant(bases, seed), sting = of('sting-').length ? pickVariant(of('sting-'), seed + 's') : null;
  const needle = of('needle')[0], crackle = of('crackle')[0];
  const S = sting ? Math.min(3, probe(sting)) : 0, N = needle ? Math.min(0.6, probe(needle)) : 0;
  const ins = [], f = [], mix = [];
  const add = (file, loop) => { if (loop) ins.push('-stream_loop', '-1'); ins.push('-i', file); return ins.filter(x => x === '-i').length - 1; };
  if (sting) { const k = add(sting); f.push(`[${k}:a]atrim=0:${S},afade=t=out:st=${Math.max(0, S - 0.4)}:d=0.4,aresample=44100,aformat=channel_layouts=stereo[st]`); mix.push('[st]'); }
  if (needle) { const k = add(needle); f.push(`[${k}:a]atrim=0:${N},adelay=${Math.round(S * 1000)}|${Math.round(S * 1000)},aresample=44100,aformat=channel_layouts=stereo[nd]`); mix.push('[nd]'); }
  { const k = add(base, true); const st = S + N * 0.5; f.push(`[${k}:a]atrim=0:${Math.max(0.1, secs - st)},afade=t=in:d=0.5,adelay=${Math.round(st * 1000)}|${Math.round(st * 1000)},aresample=44100,aformat=channel_layouts=stereo[bs]`); mix.push('[bs]'); }
  if (crackle) { const k = add(crackle, true); f.push(`[${k}:a]atrim=0:${secs},volume=0.35,aresample=44100,aformat=channel_layouts=stereo[cr]`); mix.push('[cr]'); }
  f.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,apad=whole_dur=${secs},atrim=0:${secs},alimiter=limit=0.9,afade=t=in:d=0.3,afade=t=out:st=${Math.max(0, secs - 0.6)}:d=0.6[a]`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...ins, '-filter_complex', f.join(';'), '-map', '[a]', '-t', String(secs), '-c:a', 'aac', '-b:a', '160k', out]);
}

export function fallbackBeat(out, secs) {   // παλιό δικό μας beat (kick, snare, hi-hat, μπάσο, χαλί), χωρίς δικαιώματα
  const d = secs;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'lavfi', '-i', `aevalsrc='0.9*sin(2*PI*(45+110*exp(-mod(t,1.25)*35))*mod(t,1.25))*exp(-mod(t,1.25)*9)':s=44100:d=${d}`,
    '-f', 'lavfi', '-i', `aevalsrc='0.35*(2*random(0)-1)*exp(-mod(t-0.625,1.25)*22)*gte(t,0.625)':s=44100:d=${d}`,
    '-f', 'lavfi', '-i', `aevalsrc='0.12*(2*random(1)-1)*exp(-mod(t,0.3125)*60)':s=44100:d=${d}`,
    '-f', 'lavfi', '-i', `aevalsrc='0.22*sin(2*PI*if(lt(mod(t,5),2.5),55,if(lt(mod(t,5),3.75),49,41.2))*t)*(0.6+0.4*exp(-mod(t,0.625)*4))':s=44100:d=${d}`,
    '-f', 'lavfi', '-i', `aevalsrc='0.06*(sin(2*PI*220*t)+sin(2*PI*277.2*t)+sin(2*PI*329.6*t))*(0.5+0.5*sin(2*PI*0.4*t))':s=44100:d=${d}`,
    '-filter_complex', `[1:a]highpass=f=1200[s];[2:a]highpass=f=7000[h];[4:a]lowpass=f=1500[p];[0:a][s][h][3:a][p]amix=inputs=5:normalize=0,alimiter=limit=0.9,afade=t=in:d=0.3,afade=t=out:st=${d - 1}:d=1,aformat=channel_layouts=stereo[a]`,
    '-map', '[a]', '-c:a', 'aac', '-b:a', '160k', out]);
}
