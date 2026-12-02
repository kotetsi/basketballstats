// Νέες καταχωρίσεις του traumaties.md → κανάλι #τραυματίες στο Discord (webhook DISCORD_WEBHOOK_INJURIES).
// Τρέχει στο τέλος κάθε build (update.yml)· χωρίς webhook δεν κάνει τίποτα. Κάθε γραμμή στέλνεται μία φορά
// (κλειδί: ημερομηνία|επώνυμο|ομάδα|επιστροφή, άρα μια αλλαγή κατάστασης, π.χ. «+» = επέστρεψε, στέλνεται ξανά).
// Στο πρώτο τρέξιμο (χωρίς data/discord-injuries.json) στέλνει μόνο όσες είναι των τελευταίων 2 ημερών.
// DISCORD_DRY=1: τυπώνει αντί να στέλνει.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOOK = String(process.env.DISCORD_WEBHOOK_INJURIES || '').replace(/\s+/g, '');
const DRY = process.env.DISCORD_DRY === '1';
if (!/^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(HOOK) && !DRY) { console.log('Discord τραυματίες: χωρίς DISCORD_WEBHOOK_INJURIES, παράλειψη.'); process.exit(0); }

if (!DRY) { try { const j = await (await fetch(HOOK)).json(); console.log(`Discord τραυματίες: webhook «${j.name}» → κανάλι ${j.channel_id}`); } catch (e) { console.error('Discord τραυματίες: έλεγχος webhook', e.message); } }
const readJ = async (f, d = null) => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } };
const STATE = path.join(ROOT, 'data', 'discord-injuries.json');
const first = !(await fs.stat(STATE).catch(() => null));
const state = await readJ(STATE, { posted: [] });
state.last ||= {};
// όσοι έχουν ήδη σταλεί (παλιό αρχείο χωρίς «last»): καταγράφονται με την τρέχουσα κατάστασή τους
for (const k of state.posted) { const [, n, t, r = '-'] = k.split('|'); const pk0 = `${n}|${t}`; if (!state.last[pk0]) state.last[pk0] = { kind: r === '+' ? 'back' : r.startsWith('?') ? 'doubt' : r.startsWith('!') ? 'other' : 'out', ret: r, ts: Date.now() }; }
const data = await readJ(path.join(ROOT, 'dist', 'assets', 'data.json'), {});
const tn = c => (data.teams?.[c]?.[0]) || c;

const md = await fs.readFile(path.join(ROOT, 'traumaties.md'), 'utf8');
const list = md.split(/^## Λίστα\s*$/m)[1] || '';
const rows = list.split('\n').map(l => l.trim()).filter(l => /^\d{4}-\d{2}-\d{2}\s*\|/.test(l)).map(l => l.split('|').map(s => s.trim()));
const MONTHS = ['Ιανουάριο', 'Φεβρουάριο', 'Μάρτιο', 'Απρίλιο', 'Μάιο', 'Ιούνιο', 'Ιούλιο', 'Αύγουστο', 'Σεπτέμβριο', 'Οκτώβριο', 'Νοέμβριο', 'Δεκέμβριο'];
const when = r => { if (/^\d{4}-\d{2}-\d{2}$/.test(r)) { const [y, m, d] = r.split('-'); return `έως ${+d}/${+m}/${y}`; } if (/^\d{4}-\d{2}$/.test(r)) { const [y, m] = r.split('-'); return `έως τον ${MONTHS[+m - 1]} ${y}`; } return 'άγνωστη επιστροφή'; };
const now = Date.now();
let sent = 0;
for (const [date, name, team, ret = '-', el = '', , , , src = ''] of rows) {
  const key = `${date}|${name}|${team}|${ret}`;
  if (state.posted.includes(key)) continue;
  if (first && now - Date.parse(date + 'T00:00:00Z') > 2 * 86400e3) { state.posted.push(key); continue; }
  // ίδιος παίκτης: ξανά ανάρτηση μόνο αν άλλαξε η κατάσταση (εκτός/αμφίβολος/όχι τραυματισμός/επέστρεψε)
  // ή αν άλλαξε η επιστροφή και έχουν περάσει 3 ημέρες· διορθώσεις ημερομηνίας/κειμένου δεν ξαναστέλνονται
  const kind = ret === '+' ? 'back' : ret.startsWith('?') ? 'doubt' : ret.startsWith('!') ? 'other' : 'out';
  const pk = `${name}|${team}`, prev = state.last[pk];
  if (prev && prev.kind === kind && (prev.ret === ret || now - prev.ts < 3 * 86400e3)) { state.posted.push(key); prev.ret = ret; continue; }
  let head, r = ret;
  if (r === '+') head = `✅ **${name}** (${tn(team)}) · επέστρεψε`;
  else {
    const q = r.startsWith('?'), x = r.startsWith('!'); r = r.replace(/^[?!]/, '');
    head = q ? `❓ **${name}** (${tn(team)}) · αμφίβολος${r && r !== '-' ? ', ' + when(r) : ''}`
      : x ? `⛔ **${name}** (${tn(team)}) · εκτός (όχι τραυματισμός), ${when(r)}`
      : `🚑 **${name}** (${tn(team)}) · εκτός, ${when(r)}`;
  }
  const text = [head, el, src && /^https?:\/\//.test(src) ? `Πηγή: <${src}>` : '', `📋 Όλοι οι τραυματίες: <https://basketballstats.eu/traumaties/>`].filter(Boolean).join('\n');
  if (DRY) { console.log('--- (δοκιμή)\n' + text); state.posted.push(key); state.last[pk] = { kind, ret, ts: now }; continue; }
  try {
    const res = await fetch(HOOK + '?wait=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text.slice(0, 2000), allowed_mentions: { parse: [] } }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.posted.push(key); state.last[pk] = { kind, ret, ts: now }; sent++; console.log('Discord τραυματίες: στάλθηκε', name, team);
    await new Promise(r => setTimeout(r, 1200));
  } catch (e) { console.error('Discord τραυματίες:', name, e.message); }
}
state.posted = state.posted.slice(-500);
if (!DRY) await fs.writeFile(STATE, JSON.stringify(state, null, 1));
console.log(`Discord τραυματίες: ${sent} νέες αναρτήσεις${first ? ' (πρώτο τρέξιμο: οι παλιότερες σημειώθηκαν ως σταλμένες)' : ''}.`);
