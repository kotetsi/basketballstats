// Prop Analyzer (browser): διαλέγεις παίκτη/στατιστικό/γραμμή → hit rates, γράφημα με τη γραμμή, φίλτρα, μοντέλο, αποδόσεις,
// ματσάρισμα. Από κάτω πίνακας όλων των props της αγωνιστικής. Δεδομένα: assets/props/data.json + γραμμές της σελίδας (#pactx).
import { VAL, MODEL_STATS, ALL_STATS, hits, filterGames, roundsWithout, median, summary, modelLine, mainLine, evaluate, board } from './calc.mjs';
import { fetchPremiumData, requirePremium } from '../account/premium-gate.mjs';

const CTX = JSON.parse(document.getElementById('pactx').textContent);
const X = CTX.X, LG = CTX.lg;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
const pc = x => (x == null ? '–' : Math.round(100 * x) + '%');
const f1 = x => (x == null || !Number.isFinite(x) ? '–' : x.toFixed(1));
const evs = x => (x == null ? '–' : (x >= 0 ? '+' : '−') + (100 * Math.abs(x)).toFixed(1) + '%');
const tn = c => CTX.teams[c] || c;
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nm = p => (LG === 'el' && p.gr) || p.n;
const when = t => { try { return new Date(t).toLocaleString(CTX.locale, { timeZone: 'Europe/Athens', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch { return ''; } };

const root = $('#pa'), boardEl = $('#paBoard');
let D, BY = {}, BYS = {}, ROWS = [];
// πύλη αξιοπιστίας (src/engine/betting.mjs): όσο είναι κλειστή, δεν εμφανίζεται EV ούτε «Αξίζει;» (μόνο πιθανότητες και δίκαιες αποδόσεις)
const gateOpen = () => !!D?.gate?.open;
const noEv = rows => (gateOpen() ? rows : rows.map(r => ({ ...r, ev: null })));
const S = { c: null, s: 'pts', line: null, src: 'model', side: 'over', range: 10, venue: 'all', role: 'all', mate: '' };
// ---------- αποθηκευμένα props (localStorage «bs-fav»· με σύνδεση συγχρονίζονται στον λογαριασμό και φέρνουν ειδοποιήσεις)
const FX = {
  el: { save: '☆ Αποθήκευση', saved: '★ Αποθηκευμένο', mine: 'Τα αποθηκευμένα μου', hint: 'Συνδέσου (👤 πάνω δεξιά) για ειδοποίηση στο Telegram όταν κάποιος από αυτούς βγει αμφίβολος ή εκτός.', rm: 'Αφαίρεση' },
  en: { save: '☆ Save', saved: '★ Saved', mine: 'My saved props', hint: 'Sign in (👤 top right) to get a Telegram alert when one of them is doubtful or out.', rm: 'Remove' },
  es: { save: '☆ Guardar', saved: '★ Guardado', mine: 'Mis props guardados', hint: 'Entra (👤 arriba a la derecha) para recibir un aviso en Telegram si alguno es duda o baja.', rm: 'Quitar' },
  sr: { save: '☆ Sačuvaj', saved: '★ Sačuvano', mine: 'Moji sačuvani propovi', hint: 'Prijavi se (👤 gore desno) za obaveštenje na Telegramu kad je neko od njih upitan ili van tima.', rm: 'Ukloni' },
  tr: { save: '☆ Kaydet', saved: '★ Kaydedildi', mine: 'Kaydettiğim proplar', hint: 'Biri şüpheli veya kadro dışı olduğunda Telegram bildirimi için giriş yap (sağ üstte 👤).', rm: 'Kaldır' },
}[LG] || null;
const FT = FX || { save: '☆ Save', saved: '★ Saved', mine: 'My saved props', hint: '', rm: 'Remove' };
const favs = () => { try { const v = JSON.parse(localStorage.getItem('bs-fav')); return Array.isArray(v) ? v : []; } catch { return []; } };
const setFavs = v => { try { localStorage.setItem('bs-fav', JSON.stringify(v.slice(0, 40))); } catch { } };
const isFav = () => favs().some(f => f.c === S.c && f.s === S.s);
function toggleFav() {
  const v = favs(), i = v.findIndex(f => f.c === S.c && f.s === S.s);
  if (i > -1) v.splice(i, 1); else v.unshift({ c: S.c, s: S.s, l: S.line, side: S.side });
  setFavs(v); render();
}
function favBar() {
  const v = favs().filter(f => BY[f.c]);
  if (!v.length) return '';
  return `<div class="pafav"><span>${esc(FT.mine)}</span>${v.map(f => `<button type="button" data-fc="${f.c}" data-fs="${f.s}" data-fl="${f.l}" class="${f.c === S.c && f.s === S.s ? 'on' : ''}">${esc(nm(BY[f.c]))} · ${esc(X.stats[f.s] || f.s)} ${f.side === 'under' ? 'U' : 'O'} ${f.l}${BY[f.c].out ? ' 🚑' : BY[f.c].st === 'doubtful' ? ' ⚠️' : ''}</button>`).join('')}${document.getElementById('acctx') && !localStorage.getItem('bsacc') ? `<small>${esc(FT.hint)}</small>` : ''}</div>`;
}

function linesOf(c, s) { return CTX.lines[`${c}|${s}`] || []; }
// πηγή αποδόσεων: ελληνικές (προεπιλογή) ή Superbet Σερβίας (ενδεικτικές), όταν υπάρχουν
const LN_GR = CTX.lines;
const SBX = { el: { lab: 'Αποδόσεις', gr: 'Ελλάδα (Stoiximan κ.ά.)', sb: 'Superbet Σερβίας (ενδεικτικές)', warn: '⚠️ Βλέπεις τιμές της Superbet Σερβίας. Είναι ενδεικτικές και μπορεί να διαφέρουν από τη superbet.gr: έλεγξε την τιμή πριν από οποιαδήποτε επιλογή. Το EV και το «Αξίζει;» υπολογίζονται με αυτές τις τιμές.' } }[LG] || null;
let SRCB = 'gr';
try { if (CTX.linesSb && localStorage.getItem('pa-src') === 'sb') { SRCB = 'sb'; CTX.lines = CTX.linesSb; } } catch { }
function defaultLine(p, s) {
  const m = MODEL_STATS.includes(s) ? mainLine(linesOf(p.c, s)) : null;
  if (m) return { line: m.l, src: 'book', book: m.o?.[1] || m.u?.[1] };
  const pj = p.pj?.[s]; if (pj) return { line: modelLine(pj[0]), src: 'model' };
  const v = p.g.map(VAL[s]); const a = v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0.5;
  return { line: modelLine(a), src: 'avg' };
}
function setPlayer(c, s = S.s, line = null) {
  const p = BY[c]; if (!p) return;
  S.c = c; S.s = s; S.mate = '';
  if (line == null) { const d = defaultLine(p, s); S.line = d.line; S.src = d.src; S.srcBook = d.book; }
  else { S.line = line; const m = linesOf(c, s).find(x => x.l === line); S.src = m ? 'book' : 'user'; S.srcBook = m ? m.o?.[1] || m.u?.[1] : null; }
  render(); hash();
}
function hash() {
  const p = BY[S.c]; if (!p) return;
  history.replaceState(null, '', `#p=${encodeURIComponent(p.s)}&s=${S.s}&l=${S.line}`);
}

// ---------- επάνω μέρος: επιλογές
function controls() {
  const p = BY[S.c];
  return `<div class="pactl">
<div class="pasearch"><input type="search" id="paQ" placeholder="${esc(X.search)}" aria-label="${esc(X.search)}" autocomplete="off" value="${esc(p ? nm(p) : '')}"><div class="sugg" id="paSugg" hidden></div></div>
<div class="seg pastat" role="group" aria-label="${esc(X.stat)}">${ALL_STATS.map(s => `<button type="button" data-s="${s}" class="${s === S.s ? 'on' : ''}">${esc(X.stats[s])}</button>`).join('')}</div>
<div class="paline"><span>${esc(X.line)}</span><button type="button" data-d="-1" aria-label="−1">−</button><input type="number" id="paL" step="0.5" min="0" inputmode="decimal" value="${S.line}" aria-label="${esc(X.line)}"><button type="button" data-d="1" aria-label="+1">+</button>
<div class="seg paside"><button type="button" data-side="over" class="${S.side === 'over' ? 'on' : ''}">Over</button><button type="button" data-side="under" class="${S.side === 'under' ? 'on' : ''}">Under</button></div>
<small class="pasrc">${esc(S.src === 'book' ? fill(X.srcBook, { b: S.srcBook || 'bookmaker' }) : S.src === 'user' ? X.srcUser : S.src === 'avg' ? X.srcAvg : X.srcModel)}</small>
<button type="button" class="pashare" id="paShare">🔗 ${esc(X.share)}</button></div></div>`;
}

function head(p) {
  const nx = D.next[p.t];
  const st = p.out ? `<span class="pabadge out">${esc(X.out)}</span>` : p.st === 'doubtful' ? `<span class="pabadge doubt">${esc(X.doubtful)}</span>` : '';
  return `<div class="pahead"><div><h2><a href="${CTX.plBase}${esc(p.s)}/">${esc(nm(p))}</a></h2><p class="sub">${esc(tn(p.t))} · ${esc(X.pos[p.pos] || p.pos)}${p.no !== '' ? ' · #' + esc(p.no) : ''} · ${p.g.length} ${esc(X.games.toLowerCase())}</p></div>
<div class="panext"><span>${esc(X.next)}</span>${nx ? `<b>${nx.home ? 'vs' : '@'} ${esc(tn(nx.opp))}</b><small>${esc(when(nx.t))} · ${esc(X.round)} ${nx.r}</small>` : `<b>${esc(X.noNext)}</b>`}${st}<button type="button" class="pafavbtn${isFav() ? ' on' : ''}" id="paFav" aria-pressed="${isFav()}">${esc(isFav() ? FT.saved : FT.save)}</button></div></div>`;
}

function card(label, h, extra = '') {
  const r = h.rate;
  const cls = r == null ? '' : r >= 0.6 ? 'pos' : r <= 0.4 ? 'neg' : '';
  return `<div class="am"><span>${esc(label)}</span><b class="${cls}">${pc(r)}</b><small>${h.n ? esc(fill(X.of, { w: h.win, n: h.n - h.push })) + (h.push ? ` · push ${h.push}` : '') : esc(X.noGames)}${extra}</small><i style="width:${r == null ? 0 : Math.round(100 * r)}%"></i></div>`;
}
function cards(p) {
  const nx = D.next[p.t], Sm = summary(p, S.s, S.line, { side: S.side, next: nx });
  return `<div class="anmetrics pahits">${card('L5', Sm.L5)}${card('L10', Sm.L10)}${card('L20', Sm.L20)}${card(X.season, Sm.all)}${nx ? card(nx.home ? X.home : X.away, Sm.venue) + card(fill(X.h2h, { o: tn(nx.opp) }), Sm.h2h) : ''}
<div class="am"><span>${esc(X.avg)} · ${esc(X.med)}</span><b>${f1(Sm.avg)}</b><small>${esc(X.med)} ${f1(Sm.med)} · ${esc(X.last5)} ${f1(Sm.l5avg)}</small></div>
<div class="am"><span>${esc(X.mins)}</span><b>${f1(Sm.min)}</b><small>${esc(X.last5)} ${f1(Sm.l5min)}</small></div></div>`;
}

// ---------- γράφημα αγώνα προς αγώνα
const MW = {
  el: { none: 'Ο {m} έχει παίξει σε όλους τους αγώνες του {p} ({n}), οπότε δεν υπάρχει ακόμα δείγμα «χωρίς». Ο αριθμός σε παρένθεση δείχνει σε πόσους αγώνες έλειπε ο καθένας.', model: 'Το μοντέλο όμως ήδη υπολογίζει την απουσία του {m} στον επόμενο αγώνα: εκτίμηση {v}.' },
  en: { none: '{m} has played in all of {p}’s games ({n}), so there is no “without” sample yet. The number in brackets shows how many games each one missed.', model: 'The model already accounts for {m}’s absence next game: projection {v}.' },
  es: { none: '{m} ha jugado todos los partidos de {p} ({n}), así que aún no hay muestra «sin». El número entre paréntesis indica cuántos partidos se perdió cada uno.', model: 'El modelo ya tiene en cuenta la baja de {m} en el próximo partido: estimación {v}.' },
  sr: { none: '{m} je igrao na svim utakmicama igrača {p} ({n}), pa još nema uzorka „bez”. Broj u zagradi pokazuje koliko utakmica je svaki propustio.', model: 'Model već uračunava odsustvo igrača {m} na sledećoj utakmici: projekcija {v}.' },
  tr: { none: '{m}, {p}’in tüm maçlarında oynadı ({n}); bu yüzden henüz “olmadan” örneği yok. Parantezdeki sayı her birinin kaç maç kaçırdığını gösterir.', model: 'Model, {m}’in sonraki maçtaki yokluğunu zaten hesaba katıyor: tahmin {v}.' },
}[LG] || null;
const MN = {
  el: { mins: 'Λεπτά του {p}: {w}′ χωρίς τον {m} ({n} αγ.), {a}′ μαζί του ({k} αγ.).', out: 'Ο {m} είναι ήδη εκτός για τον επόμενο αγώνα, οπότε το μοντέλο έχει ήδη μοιράσει τα λεπτά του: {p} από {b}′ σε {x}′ (κουτί «Μοντέλο»). Το φίλτρο εδώ αλλάζει μόνο ποιους παλιούς αγώνες βλέπεις.', in: 'Το φίλτρο αλλάζει μόνο ποιους παλιούς αγώνες βλέπεις· η εκτίμηση του μοντέλου μένει ίδια όσο ο {m} δηλώνεται διαθέσιμος. Αν βγει εκτός, το μοντέλο θα μοιράσει αυτόματα τα λεπτά του.' },
  en: { mins: '{p} minutes: {w}′ without {m} ({n} g), {a}′ with him ({k} g).', out: '{m} is already out for the next game, so the model has already redistributed his minutes: {p} from {b}′ to {x}′ (see “Model”). This filter only changes which past games you see.', in: 'This filter only changes which past games you see; the projection stays the same while {m} is listed as available. If he is ruled out, the model redistributes his minutes automatically.' },
  es: { mins: 'Minutos de {p}: {w}′ sin {m} ({n} p), {a}′ con él ({k} p).', out: '{m} ya es baja para el próximo partido, así que el modelo ya repartió sus minutos: {p} de {b}′ a {x}′ (ver «Modelo»). Este filtro solo cambia qué partidos pasados ves.', in: 'Este filtro solo cambia qué partidos pasados ves; la proyección no cambia mientras {m} esté disponible. Si causa baja, el modelo reparte sus minutos automáticamente.' },
  sr: { mins: 'Minuti igrača {p}: {w}′ bez {m} ({n} ut.), {a}′ sa njim ({k} ut.).', out: '{m} je već van tima za sledeću utakmicu, pa je model već raspodelio njegove minute: {p} sa {b}′ na {x}′ (vidi „Model”). Ovaj filter menja samo koje prošle utakmice vidiš.', in: 'Ovaj filter menja samo koje prošle utakmice vidiš; projekcija ostaje ista dok je {m} dostupan. Ako bude van tima, model automatski raspodeljuje njegove minute.' },
  tr: { mins: '{p} süreleri: {m} yokken {w}′ ({n} maç), onunla {a}′ ({k} maç).', out: '{m} sonraki maçta zaten yok; model süresini zaten dağıttı: {p} {b}′ → {x}′ (bkz. “Model”). Bu filtre yalnızca hangi geçmiş maçları gördüğünü değiştirir.', in: 'Bu filtre yalnızca hangi geçmiş maçları gördüğünü değiştirir; {m} müsait göründükçe tahmin değişmez. Kadro dışı kalırsa model süresini otomatik dağıtır.' },
}[LG] || null;
// ---------- splits από το play-by-play: με/χωρίς συμπαίκτη στο παρκέ και ανά δεκάλεπτο
const SPI = { pts: [1], reb: [2], ast: [3], fg3: [4], stl: [5], blk: [6], tov: [7], pr: [1, 2], pa: [1, 3], pra: [1, 2, 3], ar: [2, 3] };
const SPX = {
  el: { on: 'Με τον {m} στο παρκέ: {a} ανά 36′ ({ma}′ συνολικά).', off: 'Χωρίς τον {m} στο παρκέ: {b} ανά 36′ ({mb}′ συνολικά).', impl: 'Με τα {x}′ της εκτίμησης, ο ρυθμός «χωρίς» αντιστοιχεί σε ≈ {v} (με: ≈ {w}).', impl1: 'Με τα {x}′ της εκτίμησης, ο ρυθμός του αντιστοιχεί σε ≈ {v}.', never: 'Με τον {m} σχεδόν ποτέ μαζί στο παρκέ ({ma}′ συνολικά): παίζουν στην ίδια θέση, οπότε η απουσία του κρίνεται κυρίως από τα λεπτά.', small: 'λίγα λεπτά χωρίς αυτόν, προσοχή στο δείγμα', title: 'Ανά δεκάλεπτο (σεζόν)', q: ['1ο', '2ο', '3ο', '4ο', 'Παρ.'], mins: 'λεπτά/αγ.', per: '{s}/αγ.', share: 'μερίδιο', src: 'Από το play-by-play: μετράει τα λεπτά που ήταν μαζί ή όχι στο παρκέ, όχι μόνο ολόκληρους αγώνες.' },
  en: { on: 'With {m} on court: {a} per 36′ ({ma}′ in total).', off: 'With {m} off court: {b} per 36′ ({mb}′ in total).', impl: 'At the projected {x}′, the “without” rate means ≈ {v} (with: ≈ {w}).', impl1: 'At the projected {x}′, his rate means ≈ {v}.', never: 'Almost never on court with {m} ({ma}′ in total): same position, so his absence matters mainly through minutes.', small: 'few minutes without him, small sample', title: 'By quarter (season)', q: ['Q1', 'Q2', 'Q3', 'Q4', 'OT'], mins: 'min/g', per: '{s}/g', share: 'share', src: 'From play-by-play: counts the minutes they shared the floor or not, not only whole games.' },
}[LG === 'el' ? 'el' : 'en'];
function spRate(sp, ix, mateC) {
  if (!sp || !ix) return null;
  const tot = [0, 0, 0, 0, 0, 0, 0, 0]; sp.q.forEach(r => r.forEach((v, j) => (tot[j] += v)));
  const w = sp.w[mateC] || [0, 0, 0, 0, 0, 0, 0, 0], off = tot.map((v, j) => v - w[j]);
  const st = a => ix.reduce((x, k) => x + a[k], 0), per36 = a => (a[0] > 0 ? (st(a) / a[0]) * 2160 : null);
  return { onMin: w[0] / 60, offMin: off[0] / 60, on36: per36(w), off36: per36(off), onRate: w[0] ? st(w) / w[0] : null, offRate: off[0] ? st(off) / off[0] : null };
}
function spMate(p, mate) {
  const r = spRate(p.sp, SPI[S.s], mate.c); if (!r || (r.on36 == null && r.off36 == null)) return '';
  const nmM = nm(mate), x = p.min || null, rare = r.onMin < 30;
  let t = (rare ? fill(SPX.never, { m: nmM, ma: Math.round(r.onMin) }) : fill(SPX.on, { m: nmM, a: f1(r.on36), ma: Math.round(r.onMin) })) + ' ' + (r.off36 == null ? '' : fill(SPX.off, { m: nmM, b: f1(r.off36), mb: Math.round(r.offMin) }));
  if (x && r.offRate != null) t += ' ' + (rare ? fill(SPX.impl1, { x: f1(x), v: f1(r.offRate * x * 60) }) : fill(SPX.impl, { x: f1(x), v: f1(r.offRate * x * 60), w: f1(r.onRate * x * 60) }));
  if (r.offMin < 60) t += ` (${SPX.small})`;
  return `<p class="sub pamate"><b>${esc(t)}</b> <small>${esc(SPX.src)}</small></p>`;
}
function quarterBox(p) {
  const ix = SPI[S.s]; if (!p.sp || !ix) return '';
  const n = p.sp.n || 1, st = a => ix.reduce((x, k) => x + a[k], 0), all = p.sp.q.reduce((x, r) => x + st(r), 0) || 1;
  const rows = p.sp.q.map((r, i) => [SPX.q[i], r[0] / 60 / n, st(r) / n, st(r) / all]).filter((r, i) => i < 4 || r[1] > 0.05);
  return `<div class="paq"><h4>${esc(SPX.title)}</h4><table class="paqt"><thead><tr><th></th>${rows.map(r => `<th>${esc(r[0])}</th>`).join('')}</tr></thead><tbody>
<tr><td class="l">${esc(SPX.mins)}</td>${rows.map(r => `<td>${f1(r[1])}</td>`).join('')}</tr>
<tr><td class="l">${esc(fill(SPX.per, { s: X.stats[S.s] || S.s }))}</td>${rows.map(r => `<td>${f1(r[2])}</td>`).join('')}</tr>
<tr><td class="l">${esc(SPX.share)}</td>${rows.map(r => `<td>${Math.round(100 * r[3])}%</td>`).join('')}</tr></tbody></table></div>`;
}
function mateNote(p, mate) {
  if (!MN) return '';
  const wo = roundsWithout(p, mate), avgMin = gs => (gs.length ? gs.reduce((s, r) => s + r[6], 0) / gs.length : null);
  const w = p.g.filter(r => wo.has(r[0])), a = p.g.filter(r => !wo.has(r[0]));
  let t = fill(MN.mins, { p: nm(p), m: nm(mate), w: f1(avgMin(w)), n: w.length, a: f1(avgMin(a)), k: a.length });
  t += ' ' + (mate.out ? fill(MN.out, { m: nm(mate), p: nm(p), b: f1(p.base), x: f1(p.min) }) : fill(MN.in, { m: nm(mate) }));
  return `<p class="sub pamate">${esc(t)}</p>`;
}
function chartBox(p) {
  const mates = D.players.filter(q => q.t === p.t && q.c !== p.c && q.g.length >= 3).sort((a, b) => b.g.reduce((s, r) => s + r[6], 0) - a.g.reduce((s, r) => s + r[6], 0));
  const seg = (k, opts) => `<div class="seg" data-f="${k}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
  const mate = S.mate ? BY[S.mate] : null;
  const g = filterGames(p.g, { range: S.range, venue: S.venue, role: S.role, without: mate ? roundsWithout(p, mate) : null });
  const vals = g.map(VAL[S.s]), H = hits(vals, S.line, S.side);
  return `<section class="pachart"><h3>${esc(X.chart)}</h3><div class="pafil">${seg('range', [[5, 'L5'], [10, 'L10'], [20, 'L20'], [0, X.season]])}${seg('venue', [['all', X.all], ['home', X.home], ['away', X.away]])}${seg('role', [['all', X.all], ['start', X.start], ['bench', X.bench]])}
<select id="paMate" aria-label="${esc(X.without)}"><option value="">${esc(X.without)}</option>${mates.map(q => { const n = roundsWithout(p, q).size; return `<option value="${q.c}"${q.c === S.mate ? ' selected' : ''}${n || p.sp?.w?.[q.c] ? '' : ' disabled'}>${esc(fill(X.withoutN, { n: nm(q) }))} (${n})${q.out ? ' 🚑' : q.st === 'doubtful' ? ' ⚠️' : ''}</option>`; }).join('')}</select></div>
${mate ? spMate(p, mate) : ''}${mate && roundsWithout(p, mate).size ? mateNote(p, mate) : ''}${mate && !roundsWithout(p, mate).size ? `<p class="sub">${esc(fill((MW || { none: '{m}: 0', model: '' }).none, { p: nm(p), m: nm(mate), n: p.g.length }))}${p.pj?.[S.s] && mate.out ? ' ' + esc(fill((MW || { model: '' }).model, { m: nm(mate), v: f1(p.pj[S.s][0]) })) : ''}</p>` : g.length ? `<p class="sub"><b class="${H.rate >= 0.6 ? 'pos' : H.rate <= 0.4 ? 'neg' : ''}">${S.side === 'over' ? 'Over' : 'Under'} ${S.line}: ${pc(H.rate)}</b> (${esc(fill(X.of, { w: H.win, n: H.n - H.push }))}) · ${esc(X.avg)} ${f1(vals.reduce((a, b) => a + b, 0) / vals.length)} · ${esc(X.med)} ${f1(median(vals))}</p>${svg(g, vals)}` : `<p class="sub">${esc(X.noFilter)}</p>`}</section>`;
}
function svg(g, vals) {
  const W = 720, Ht = 250, top = 22, bot = 40, left = 8, n = g.length, bw = (W - left * 2) / Math.max(n, 5);
  const mx = Math.max(S.line * 1.25, ...vals, 1) * 1.1, y = v => top + (Ht - top - bot) * (1 - v / mx), yl = y(S.line);
  const bars = g.map((r, i) => {
    const v = vals[i], cls = v > S.line ? 'ov' : v < S.line ? 'un' : 'pu', x = left + i * bw + bw * 0.15, w = bw * 0.7, yy = y(v), h = Math.max(1.5, Ht - bot - yy);
    const tip = `${esc(X.round)} ${r[0]} · ${r[1]} · ${r[3] ? 'vs' : '@'} ${esc(tn(r[2]))} ${r[15]}-${r[16]} · ${f1(r[6])}′ · ${v}`;
    return `<g><rect class="${cls}" x="${x.toFixed(1)}" y="${(Ht - bot - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3"><title>${tip}</title></rect><text class="v" x="${(x + w / 2).toFixed(1)}" y="${(Ht - bot - h - 5).toFixed(1)}" text-anchor="middle">${v}</text><text x="${(x + w / 2).toFixed(1)}" y="${Ht - bot + 15}" text-anchor="middle">${r[3] ? '' : '@'}${esc(r[2])}</text><text class="r" x="${(x + w / 2).toFixed(1)}" y="${Ht - bot + 29}" text-anchor="middle">${esc(X.round)}${r[0]}</text></g>`;
  }).join('');
  return `<svg class="pasvg" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${esc(X.chart)}">${bars}<line class="ln" x1="0" x2="${W}" y1="${yl.toFixed(1)}" y2="${yl.toFixed(1)}"/><text class="lt" x="${W - 4}" y="${(yl - 5).toFixed(1)}" text-anchor="end">${S.line}</text></svg>`;
}

// ---------- μοντέλο, αποδόσεις, ματσάρισμα
function side(p) {
  const nx = D.next[p.t], pj = p.pj?.[S.s], hasModel = MODEL_STATS.includes(S.s), L = hasModel ? linesOf(p.c, S.s).slice().sort((a, b) => a.l - b.l) : [];
  const cur = L.find(x => x.l === S.line), E = evaluate(pj, S.line, cur, D.blend);
  let m = `<section class="pacard"><h3>${esc(X.model)}</h3>`;
  if (!hasModel) m += `<p class="sub">${esc(X.noModel)}</p>`;
  else if (!pj) m += `<p class="sub">${esc(X.noProj)}</p>`;
  else {
    const fo = q => (q > 0 ? (1 / q).toFixed(2) : '–');
    m += `<div class="parows"><div><span>${esc(X.proj)}</span><b>${pj[0].toFixed(1)}</b> <small>± ${Math.sqrt(pj[1]).toFixed(1)}</small></div>
<div><span>${esc(X.expMin)}</span><b>${f1(p.min)}′</b>${p.base != null && Math.abs(p.min - p.base) >= 1 ? `<small>${esc(fill(X.minAdj, { a: p.base.toFixed(0), b: p.min.toFixed(0) }))}</small>` : ''}</div>
<div><span>${esc(X.pOver)} ${S.line}</span><b>${pc(E.pm)}</b> <small>${esc(X.fair)} ${fo(E.pm)}</small></div>
<div><span>${esc(X.pUnder)} ${S.line}</span><b>${pc(1 - E.pm)}</b> <small>${esc(X.fair)} ${fo(1 - E.pm)}</small></div></div>`;
  }
  m += '</section>';
  let o = '';
  if (hasModel) {
    o = `<section class="pacard"><h3>${esc(X.book)} · ${esc(X.stats[S.s])}</h3>`;
    if (!L.length) o += `<p class="sub">${esc(X.noBook)}</p>`;
    else {
      if (cur && E.pb != null) o += `<div class="parows"><div><span>${esc(X.mkt)}</span><b>${pc(E.mk)}</b> <small>Over</small></div><div><span>${esc(X.blendP)}</span><b>${pc(S.side === 'over' ? E.pb : 1 - E.pb)}</b> <small>${S.side === 'over' ? 'Over' : 'Under'}</small></div></div>`;
      o += `<div class="tbl"><table class="antbl palines"><thead><tr><th>${esc(X.line)}</th><th>Over</th><th>Under</th><th>${esc(X.model)}</th><th>EV</th><th>${esc(WT.col)}</th><th></th></tr></thead><tbody>${L.map(x => {
        const e = evaluate(pj, x.l, x, D.blend), best = e.evO != null && (e.evU == null || e.evO >= e.evU) ? ['O', e.evO] : ['U', e.evU];
        if (!gateOpen()) best[1] = null;
        const bk = a => (a ? `<b>${a[0].toFixed(2)}</b><br><small>${esc(a[1])}</small>` : '–');
        return `<tr class="${x.l === S.line ? 'cur' : ''}"><td><b>${x.l}</b></td><td title="${esc((x.o?.[2] || []).map(([t, q]) => `${t} ${q.toFixed(2)}`).join(' · '))}">${bk(x.o)}</td><td title="${esc((x.u?.[2] || []).map(([t, q]) => `${t} ${q.toFixed(2)}`).join(' · '))}">${bk(x.u)}</td><td>${pc(e.pm)}</td><td class="${best[1] >= 0.08 ? 'pos' : best[1] < 0 ? 'neg' : ''}">${best[1] == null ? '–' : `${best[0] === 'O' ? 'O' : 'U'} ${evs(best[1])}`}</td><td class="l">${worthCell(best[1] == null ? null : worth(best[1], summary(p, S.s, x.l, { side: best[0] === 'O' ? 'over' : 'under', next: D.next[p.t] }).L10.rate, p.g.length, e.pm != null && e.mk != null ? (best[0] === 'O' ? e.pm - e.mk : e.mk - e.pm) : null))}</td><td><button type="button" class="pause" data-l="${x.l}">${esc(X.useLine)}</button></td></tr>`;
      }).join('')}</tbody></table></div>`;
    }
    o += '</section>';
  }
  let mu = '';
  const df = nx && D.def.teams[nx.opp]?.[p.pos]?.[S.s];
  if (df) {
    const n = D.def.n, cls = df[1] <= 5 ? 'pos' : df[1] > n - 5 ? 'neg' : '', lab = df[1] <= 5 ? X.easy : df[1] > n - 5 ? X.hard : X.neutral;
    mu = `<section class="pacard"><h3>${esc(X.matchup)} · <span class="${cls}">${esc(lab)}</span></h3><p>${esc(fill(X.defTxt, { o: tn(nx.opp), x: df[0].toFixed(1), s: X.stats[S.s].toLowerCase(), p: X.pos[p.pos] || p.pos, r: df[1], n, a: D.def.avg[p.pos][S.s].toFixed(1) }))}</p></section>`;
  }
  return `<div class="paside2">${m}${o}${mu}</div>`;
}

function render() {
  const p = BY[S.c];
  root.innerHTML = favBar() + controls() + (p ? head(p) + cards(p) + `<div class="pagrid">${chartBox(p)}${side(p)}</div>${quarterBox(p)}` : '');
  bind();
}

// ---------- συμβάντα
function bind() {
  const q = $('#paQ'), sg = $('#paSugg');
  const show = () => {
    const t = fold(q.value.trim()); if (t.length < 2) { sg.hidden = true; return; }
    const L = D.players.filter(p => fold(p.n).includes(t) || fold(p.gr).includes(t) || fold(tn(p.t)).includes(t)).slice(0, 12);
    sg.innerHTML = L.map(p => `<button type="button" data-c="${p.c}"><span>${esc(nm(p))}</span><small>${esc(tn(p.t))}</small></button>`).join('');
    sg.hidden = !L.length;
  };
  q.addEventListener('input', show);
  q.addEventListener('focus', () => q.select());
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = sg.querySelector('button'); if (b) { e.preventDefault(); setPlayer(b.dataset.c); } } if (e.key === 'Escape') sg.hidden = true; });
  sg.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) setPlayer(b.dataset.c); });
  root.querySelector('.pastat').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (b) setPlayer(S.c, b.dataset.s); });
  const L = $('#paL');
  const setLine = v => { if (!Number.isFinite(v) || v < 0) return; S.line = Math.round(v * 2) / 2; const m = linesOf(S.c, S.s).find(x => x.l === S.line); S.src = m ? 'book' : 'user'; S.srcBook = m ? m.o?.[1] || m.u?.[1] : null; render(); hash(); };
  L.addEventListener('change', () => setLine(parseFloat(String(L.value).replace(',', '.'))));
  root.querySelectorAll('.paline button[data-d]').forEach(b => b.addEventListener('click', () => setLine(S.line + +b.dataset.d)));
  root.querySelectorAll('.paside button').forEach(b => b.addEventListener('click', () => { S.side = b.dataset.side; render(); }));
  root.querySelectorAll('.pafil .seg').forEach(sgm => sgm.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = sgm.dataset.f; S[k] = k === 'range' ? +b.dataset.v : b.dataset.v; render(); }));
  const M = $('#paMate'); if (M) M.addEventListener('change', () => { S.mate = M.value; render(); });
  $('#paFav')?.addEventListener('click', toggleFav);
  root.querySelector('.pafav')?.addEventListener('click', e => { const b = e.target.closest('button[data-fc]'); if (!b) return; const f = favs().find(x => x.c === b.dataset.fc && x.s === b.dataset.fs); if (f) S.side = f.side || 'over'; setPlayer(b.dataset.fc, b.dataset.fs, +b.dataset.fl); });
  root.querySelectorAll('.pause').forEach(b => b.addEventListener('click', () => setLine(+b.dataset.l)));
  const sh = $('#paShare'); if (sh) sh.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); sh.textContent = '✓ ' + X.copied; } catch { } });
}
document.addEventListener('click', e => { const sg = $('#paSugg'); if (sg && !e.target.closest('.pasearch')) sg.hidden = true; });

// ---------- πίνακας
const B = { stat: '', gid: '', src: '', side: '', hit: 0, sort: 'p', dir: -1, lim: 50 };
// στήλη «Διαφορά»: πιθανότητα μοντέλου μείον πιθανότητα της αγοράς (χωρίς περιθώριο), σε ποσοστιαίες μονάδες
// «Αξίζει;»: αν η απόδοση δίνει περισσότερα από όσα «αξίζει» η πιθανότητα (EV μοντέλου+αγοράς), και αν συμφωνούν ιστορικό και δείγμα.
// Δεν λέει αν θα βγει: λέει αν η τιμή είναι καλή για την πιθανότητα που εκτιμάμε.
const WX = { el: { col: 'Αξίζει;', yes: 'Αξίζει', mid: 'Οριακό', no: 'Δεν αξίζει', why: { ev: 'EV κάτω από +5%', hist: 'το ιστορικό L10 δεν συμφωνεί', small: 'λίγοι αγώνες', gap: 'πολύ μεγάλη διαφορά από την αγορά: έλεγξε τη γραμμή' }, note: '«Αξίζει» = θετικό EV τουλάχιστον +5%, ιστορικό L10 τουλάχιστον 50% στην ίδια πλευρά και τουλάχιστον 6 αγώνες, χωρίς διαφορά πάνω από 25 μονάδες από την αγορά. «Οριακό» = θετικό EV αλλά κάποιο από αυτά λείπει. «Δεν αξίζει» = η απόδοση είναι χαμηλότερη από όσο αντιστοιχεί στην πιθανότητα. Δείχνει αν η τιμή είναι καλή, όχι ότι θα βγει.' },
  en: { col: 'Worth it?', yes: 'Worth it', mid: 'Borderline', no: 'Not worth it', why: { ev: 'EV below +5%', hist: 'L10 history disagrees', small: 'few games', gap: 'huge gap to the market: check the line' }, note: '“Worth it” = EV at least +5%, L10 hit rate at least 50% on the same side and at least 6 games. “Borderline” = positive EV but one of these is missing. “Not worth it” = the price is lower than the probability justifies. It says whether the price is good, not that it will win.' },
  es: { col: '¿Vale la pena?', yes: 'Vale la pena', mid: 'Dudoso', no: 'No vale la pena', why: { ev: 'EV por debajo de +5%', hist: 'el historial L10 no acompaña', small: 'pocos partidos', gap: 'diferencia enorme con el mercado: revisa la línea' }, note: '«Vale la pena» = EV de al menos +5%, acierto L10 de al menos 50% en el mismo lado y al menos 6 partidos. «Dudoso» = EV positivo pero falta algo de esto. «No vale la pena» = la cuota es menor de lo que justifica la probabilidad. Indica si el precio es bueno, no que vaya a salir.' },
  sr: { col: 'Isplati se?', yes: 'Isplati se', mid: 'Granično', no: 'Ne isplati se', why: { ev: 'EV ispod +5%', hist: 'istorija L10 se ne slaže', small: 'malo utakmica', gap: 'ogromna razlika od tržišta: proveri liniju' }, note: '„Isplati se” = EV najmanje +5%, L10 najmanje 50% na istoj strani i najmanje 6 utakmica. „Granično” = pozitivan EV, ali nešto od toga nedostaje. „Ne isplati se” = kvota je niža nego što verovatnoća opravdava. Govori da li je cena dobra, ne da će proći.' },
  tr: { col: 'Değer mi?', yes: 'Değer', mid: 'Sınırda', no: 'Değmez', why: { ev: 'EV +%5’in altında', hist: 'L10 geçmişi uyuşmuyor', small: 'az maç', gap: 'piyasayla çok büyük fark: çizgiyi kontrol et' }, note: '“Değer” = EV en az +%5, aynı tarafta L10 en az %50 ve en az 6 maç. “Sınırda” = EV pozitif ama bunlardan biri eksik. “Değmez” = oran olasılığın gerektirdiğinden düşük. Fiyatın iyi olup olmadığını söyler, kazanacağını değil.' } }[LG] || null;
const GN = { el: 'Δεν δείχνουμε EV ούτε «Αξίζει;»: το μοντέλο δεν έχει αποδείξει ακόμα ότι προβλέπει τα props καλύτερα από τις αποδόσεις των bookmakers. Θα εμφανιστούν αυτόματα μόνο αν αυτό αποδειχθεί με στατιστική βεβαιότητα. Οι πιθανότητες και οι δίκαιες αποδόσεις είναι στατιστικές εκτιμήσεις, όχι συμβουλή στοιχήματος.',
  en: 'We do not show EV or “Worth it?”: the model has not yet shown that it predicts props better than the bookmakers’ prices. They will appear automatically only if that is shown with statistical confidence. Probabilities and fair odds are statistical estimates, not betting advice.',
  es: 'No mostramos el EV ni «¿Vale la pena?»: el modelo aún no ha demostrado que prediga los props mejor que las cuotas de las casas. Aparecerán automáticamente solo si se demuestra con confianza estadística. Las probabilidades y cuotas justas son estimaciones estadísticas, no consejos de apuesta.',
  sr: 'Ne prikazujemo EV ni „Isplati se?”: model još nije pokazao da predviđa props bolje od kvota kladionica. Pojaviće se automatski samo ako se to pokaže sa statističkom sigurnošću. Verovatnoće i fer kvote su statističke procene, ne savet za klađenje.',
  tr: 'EV ve “Değer mi?” göstermiyoruz: model henüz prop’ları bahis şirketlerinin oranlarından daha iyi tahmin ettiğini göstermedi. Bu istatistiksel güvenle gösterilirse otomatik olarak görünecekler. Olasılıklar ve adil oranlar istatistiksel tahminlerdir, bahis tavsiyesi değildir.' }[LG] || '';
const WT = WX || { col: 'Worth it?', yes: 'Worth it', mid: 'Borderline', no: 'Not worth it', why: { ev: '', hist: '', small: '', gap: '' }, note: '' };
function worth(ev, l10, nGames, gap = null) {
  if (ev == null) return null;
  if (ev < 0) return { k: 'no', l: WT.no, why: '', score: ev };
  // διαφορά > 25 μονάδες από την αγορά: συνήθως λάθος γραμμή/παίκτης ή είδηση που δεν ξέρει το μοντέλο
  const miss = [ev < 0.05 && WT.why.ev, l10 != null && l10 < 0.5 && WT.why.hist, nGames < 6 && WT.why.small, gap != null && Math.abs(gap) > 0.25 && WT.why.gap].filter(Boolean);
  return miss.length ? { k: 'mid', l: WT.mid, why: miss.join(' · '), score: ev / 2 } : { k: 'yes', l: WT.yes, why: '', score: 1 + ev };
}
const worthCell = w => (w ? `<span class="pawz ${w.k}"${w.why ? ` title="${esc(w.why)}"` : ''}>${w.k === 'yes' ? '✅' : w.k === 'mid' ? '🟡' : '❌'} ${esc(w.l)}</span>${w.why ? `<br><small>${esc(w.why)}</small>` : ''}` : '–');
const DX = { el: { diff: 'Διαφορά', tip: 'μοντέλο / αγορά (χωρίς το περιθώριο του bookmaker)', note: 'Διαφορά = πιθανότητα μοντέλου μείον πιθανότητα που δίνει η απόδοση (χωρίς το περιθώριο του bookmaker), σε μονάδες. Θετική διαφορά σημαίνει ότι το μοντέλο βλέπει την επιλογή πιο πιθανή από την αγορά· EV είναι το αναμενόμενο αποτέλεσμα με μείξη μοντέλου και αγοράς 50/50. Στατιστική εκτίμηση, όχι σύσταση.' },
  en: { diff: 'Edge', tip: 'model / market (vig removed)', note: 'Edge = model probability minus the probability implied by the price (vig removed), in points. Positive means the model rates the pick likelier than the market; EV blends model and market 50/50. A statistical estimate, not a recommendation.' },
  es: { diff: 'Diferencia', tip: 'modelo / mercado (sin margen)', note: 'Diferencia = probabilidad del modelo menos la implícita en la cuota (sin margen), en puntos. Positiva: el modelo la ve más probable que el mercado; el EV mezcla modelo y mercado 50/50. Estimación estadística, no una recomendación.' },
  sr: { diff: 'Razlika', tip: 'model / tržište (bez marže)', note: 'Razlika = verovatnoća modela minus verovatnoća iz kvote (bez marže), u poenima. Pozitivna znači da model vidi ishod verovatnijim od tržišta; EV meša model i tržište 50/50. Statistička procena, ne preporuka.' },
  tr: { diff: 'Fark', tip: 'model / piyasa (marjsız)', note: 'Fark = model olasılığı eksi orandan çıkan olasılık (marjsız), puan olarak. Pozitif: model seçimi piyasadan daha olası görüyor; EV model ve piyasayı 50/50 karıştırır. İstatistiksel tahmin, öneri değildir.' } }[LG] || { diff: 'Edge', tip: '', note: '' };
// «Σκορ» (01/12/2026): ιστορικό L10 του παίκτη, συρρικνωμένο προς την πιθανότητα της αγοράς (λίγοι αγώνες → κοντά στην αγορά), × απόδοση.
// > 1 = το ιστορικό λέει ότι η απόδοση πληρώνει περισσότερο από όσο «αξίζει». Δεν είναι πρόβλεψη μοντέλου.
const SC_K = 4;
const scoreOf = r => { if (!r.price || r.mk == null || !r.L10?.n) return null; const d = r.L10.n - r.L10.push; return (r.L10.win + SC_K * r.mk) / (d + SC_K) * r.price; };
const SCX = { el: { col: 'Σκορ', tip: 'ιστορικό L10 × απόδοση', note: 'Σκορ = πόσο συχνά πέρασε τη γραμμή στους τελευταίους 10 αγώνες (με λίγους αγώνες «τραβιέται» προς την πιθανότητα της αγοράς) × την απόδοση. Πάνω από 1 σημαίνει ότι, αν επαναληφθεί το ιστορικό, η απόδοση πληρώνει περισσότερο από όσο αξίζει. Έλεγχος στις αγωνιστικές 12–14 (4.456 γραμμές, καλύτερη απόδοση ανά γραμμή): οι επιλογές με Σκορ ≥ 1,05 έδωσαν απόδοση −3% και όσες είχαν ≥ 1,20 −7%. Το ιστορικό μόνο του δεν έχει κερδίσει τις εταιρείες· δες το ως σημάδι για έλεγχο, όχι ως σίγουρο στοίχημα.', thin: 'λιγότεροι αγώνες από το διάστημα' },
  en: { col: 'Score', tip: 'L10 history × odds', note: 'Score = how often the line was beaten in the last 10 games (pulled towards the market probability when there are few games) × the odds. Above 1 means that if history repeats, the price pays more than it is worth. Checked on rounds 12–14 (4,456 lines, best price per line): picks with Score ≥ 1.05 returned −3% and those ≥ 1.20 −7%. History alone has not beaten the bookmakers; treat it as a flag to investigate, not a sure bet.', thin: 'fewer games than the window' } };
const SCT = SCX[LG] || SCX.en;
function boardHtml() {
  const games = [...new Set(Object.values(D.next).map(x => x.gid))].map(gid => { const [, r, h, a] = gid.split('-'); return { gid, h, a, t: D.next[h]?.t }; }).sort((x, y) => String(x.t).localeCompare(String(y.t)));
  let R = ROWS.filter(r => (!B.stat || r.s === B.stat) && (!B.gid || r.gid === B.gid) && (!B.src || r.src === B.src) && (!B.side || r.side === B.side) && (!B.hit || (r.L10.rate ?? 0) >= B.hit / 100));
  const key = { name: () => 0, score: r => scoreOf(r) ?? -9, p: r => r.p, ev: r => r.ev ?? -9, diff: r => (r.mk == null || r.pm == null ? -9 : r.pm - r.mk), worth: r => worth(r.ev, r.L10.rate, BY[r.c].g.length, r.pm != null && r.mk != null ? r.pm - r.mk : null)?.score ?? -9, L5: r => r.L5.rate ?? -1, L10: r => r.L10.rate ?? -1, all: r => r.all.rate ?? -1, h2h: r => r.h2h?.rate ?? -1, mu: r => r.mu ?? -1, price: r => r.price ?? 0, line: r => r.line }[B.sort];
  const nS = r => { const h = { L5: r.L5, L10: r.L10, all: r.all, h2h: r.h2h }[B.sort]; return h ? h.n - h.push : 0; };   // ισοβαθμία: πρώτα το μεγαλύτερο δείγμα
  R = B.sort === 'name' ? R.slice().sort((a, b) => -B.dir * nm(BY[a.c]).localeCompare(nm(BY[b.c]), LG) || b.p - a.p) : R.slice().sort((a, b) => B.dir * (key(a) - key(b)) || nS(b) - nS(a) || b.p - a.p);
  const sel = (id, opts, v) => `<select data-b="${id}">${opts.map(([k, l]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const th = (k, l) => `<th data-k="${k}" class="${B.sort === k ? (B.dir < 0 ? 'desc' : 'asc') : ''}" tabindex="0">${esc(l)}</th>`;
  const hr = h => (h && h.n ? `<span class="${h.rate >= 0.7 ? 'pos' : h.rate <= 0.3 ? 'neg' : ''}">${pc(h.rate)}</span><br><small>${h.win}/${h.n - h.push}</small>` : '–');
  const rows = R.slice(0, B.lim).map(r => { const p = BY[r.c], nx = D.next[r.t];
    return `<tr data-c="${r.c}" data-s="${r.s}" data-l="${r.line}" tabindex="0"><td class="l"><b>${esc(nm(p))}</b>${p.g.length < 6 ? ` <small class="neg" title="${esc(X.games)}">⚠️ ${p.g.length}</small>` : ''}<br><small>${esc(tn(r.t))} ${nx.home ? 'vs' : '@'} ${esc(tn(nx.opp))}</small></td><td class="l">${esc(X.stats[r.s])} <b>${r.side === 'over' ? 'Over' : 'Under'} ${r.line}</b><br><small class="src ${r.src}">${esc(r.src === 'book' ? r.book || 'bookmaker' : X.srcModel)}</small></td><td${r.L5.n < 5 ? ` class="thin" title="${esc(SCT.thin)}"` : ''}>${hr(r.L5)}${r.L5.n && r.L5.n < 5 ? ' ⚠' : ''}</td><td${r.L10.n < 10 ? ` class="thin" title="${esc(SCT.thin)}"` : ''}>${hr(r.L10)}${r.L10.n && r.L10.n < 10 ? ' ⚠' : ''}</td><td>${hr(r.all)}</td><td>${hr(r.h2h)}</td><td>${f1(r.mu)}</td><td><b>${pc(r.p)}</b></td><td>${r.price ? `${r.price.toFixed(2)}<br><small>${esc(r.book || '')}</small>` : '–'}</td>${(() => { const v = scoreOf(r); return `<td title="${esc(SCT.tip)}">${v == null ? '–' : `<b class="${v >= 1.05 ? 'pos' : v < 1 ? 'neg' : ''}">${v.toFixed(2)}</b>`}</td>`; })()}<td>${r.mk != null && r.pm != null ? `<b class="${r.pm - r.mk >= 0.05 ? 'pos' : r.pm - r.mk < 0 ? 'neg' : ''}">${r.pm >= r.mk ? '+' : '−'}${Math.round(100 * Math.abs(r.pm - r.mk))}</b><br><small title="${esc(DX.tip)}">${pc(r.pm)} / ${pc(r.mk)}</small>` : '–'}</td><td class="${r.ev >= 0.08 ? 'pos' : r.ev < 0 ? 'neg' : ''}">${evs(r.ev)}</td><td class="l">${worthCell(worth(r.ev, r.L10.rate, p.g.length, r.pm != null && r.mk != null ? r.pm - r.mk : null))}</td></tr>`; }).join('');
  return `${SRCB === 'sb' && SBX ? `<p class="sub pasbwarn">${esc(SBX.warn)}</p>` : ''}<div class="pafil">${CTX.linesSb && SBX ? sel('bsrc', [['gr', `${SBX.lab}: ${SBX.gr}`], ['sb', `${SBX.lab}: ${SBX.sb}`]], SRCB) : ''}${sel('stat', [['', X.fAllS], ...MODEL_STATS.map(s => [s, X.stats[s]])], B.stat)}${sel('gid', [['', X.fAllG], ...games.map(g => [g.gid, `${tn(g.h)} – ${tn(g.a)}`])], B.gid)}${sel('src', [['', `${X.fSrc}: ${X.all}`], ['book', X.fBook], ['model', X.fModel]], B.src)}${sel('side', [['', `${X.fSide}: ${X.all}`], ['over', 'Over'], ['under', 'Under']], B.side)}${sel('hit', [[0, `${X.fHit}: –`], ...[50, 60, 70, 80, 90].map(v => [v, `${X.fHit} ${v}%`])], B.hit)}<small>${esc(fill(X.rows, { n: R.length }))}</small></div>
${R.length ? `<div class="tbl"><table class="antbl paboardt"><thead><tr>${th('name', X.player).replace('<th ', '<th class="l" ').replace('class="l" data-k="name" class="', 'data-k="name" class="l ')}${th('line', X.market)}${th('L5', 'L5')}${th('L10', 'L10')}${th('all', X.season)}${th('h2h', 'H2H')}${th('mu', X.proj)}${th('p', X.prob)}${th('price', X.odds)}${th('score', SCT.col)}${th('diff', DX.diff)}${th('ev', 'EV')}${th('worth', WT.col)}</tr></thead><tbody>${rows}</tbody></table></div><p class="sub">${esc(DX.note)} ${esc(WT.note)}</p><p class="sub">${esc(SCT.note)}</p>${gateOpen() ? '' : `<p class="sub"><b>${esc(GN)}</b></p>`}${R.length > B.lim ? `<p><button type="button" class="pamore">${esc(X.more)}</button></p>` : ''}` : `<p class="sub">${esc(X.empty)}</p>`}`;
}
function renderBoard() {
  boardEl.innerHTML = boardHtml();
  boardEl.querySelectorAll('select[data-b]').forEach(s => s.addEventListener('change', () => { const k = s.dataset.b; if (k === 'bsrc') { SRCB = s.value; CTX.lines = SRCB === 'sb' ? CTX.linesSb : LN_GR; try { localStorage.setItem('pa-src', SRCB); } catch { } ROWS = noEv(board(D, CTX.lines)); B.lim = 50; if (S.c) render(); renderBoard(); return; } B[k] = k === 'hit' ? +s.value : s.value; B.lim = 50; renderBoard(); }));
  boardEl.querySelectorAll('th[data-k]').forEach(t => { const go = () => { const k = t.dataset.k; B.dir = B.sort === k ? -B.dir : -1; B.sort = k; renderBoard(); }; t.addEventListener('click', go); t.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
  const mo = boardEl.querySelector('.pamore'); if (mo) mo.addEventListener('click', () => { B.lim += 50; renderBoard(); });
  boardEl.querySelectorAll('tr[data-c]').forEach(tr => { const go = () => { const r = ROWS.find(x => x.c === tr.dataset.c && x.s === tr.dataset.s); S.side = r?.side || 'over'; setPlayer(tr.dataset.c, tr.dataset.s, +tr.dataset.l); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; tr.addEventListener('click', go); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
}

// ---------- εκκίνηση
(async () => {
  if (!await requirePremium(root, [boardEl])) return;
  try { D = await fetchPremiumData('props/data.json'); } catch { root.innerHTML = '<p class="sub">–</p>'; return; }
  for (const p of D.players) { BY[p.c] = p; BYS[p.s] = p; }
  ROWS = noEv(board(D, CTX.lines));
  if (ROWS.some(r => r.src === 'book')) { B.src = 'book'; B.sort = gateOpen() ? 'worth' : 'p'; }   // όταν υπάρχουν γραμμές bookmakers, πρώτα αυτές, κατά EV
  const h = new URLSearchParams(location.hash.slice(1)), hp = BYS[h.get('p')];
  if (hp) { const s = ALL_STATS.includes(h.get('s')) ? h.get('s') : 'pts', l = parseFloat(h.get('l')); setPlayer(hp.c, s, Number.isFinite(l) ? l : null); }
  else {
    const top = ROWS.filter(r => r.src === 'book').sort((a, b) => (b.ev ?? -9) - (a.ev ?? -9))[0] || ROWS.filter(r => r.s === 'pts').sort((a, b) => (b.mu ?? 0) - (a.mu ?? 0))[0];
    if (top) { S.side = top.side; S.c = top.c; S.s = top.s; S.line = top.line; S.src = top.src; S.srcBook = top.book; render(); }
    else if (D.players[0]) setPlayer(D.players[0].c);
  }
  renderBoard();
})();
