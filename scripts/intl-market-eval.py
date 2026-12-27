"""Μοντέλο πόντων (ACB, LBA, BBL, LNB) απέναντι στην αγορά, σε όλη τη φετινή σεζόν.   python scripts/intl-market-eval.py
Αποδόσεις: data/odds/hist-intl/<λίγκα>.json (scripts/intl-odds-history.mjs). Προβλέψεις: <λίγκα>/model/backtest.json,
χωρίς διαρροή (κάθε αγώνας μόνο με ό,τι είχε παιχτεί πριν από τη μέρα του).
Μέτρο αγοράς: κλείσιμο Pinnacle χωρίς γκανιότα. Τιμή στοιχήματος: η καλύτερη ελληνική (Stoiximan/Superbet), άνοιγμα ή κλείσιμο.
Έξοδος: data/odds/hist-intl/market-eval.json"""
import collections, difflib, json, math, random, re, sys, unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path
R = Path(__file__).resolve().parents[1]; H = R / 'data/odds/hist-intl'
LG = {'acb': 'data/acb', 'lba': 'data/lba', 'bbl': 'data/ts/bbl', 'lnb': 'data/ts/lnb'}
MK = json.loads((R / 'data/odds/oddspapi_meta.json').read_text())['markets']
GR = ('stoiximan', 'superbet')
Phi = lambda x: .5 * (1 + math.erf(x / math.sqrt(2)))
STOP = {'basket', 'basketball', 'bc', 'cb', 'club', 'de', 'la', 'the', 'baskets', 'pallacanestro', 'bb', 'ig', 'jl', 'jda', 'en', 'e'}
ALIAS = {'barca': 'barcelona', 'braunschweig': 'braunschweig', 'milano': 'milan', 'roma': 'roma', 'virtus': 'bologna', 'venezia': 'venezia', 'reyer': 'venezia', 'mitteldeutscher': 'mbc', 'mitteldeutschen': 'mbc', 'syntainics': 'mbc', 'weissenfels': 'mbc', 'munchen': 'munich', 'unicaja': 'malaga', 'joventut': 'badalona', 'asvel': 'villeurbanne', 'lyon': 'villeurbanne', 'canarias': 'tenerife', 'reggiana': 'reggio', 'telekom': 'bonn', 'riesen': 'ludwigsburg'}
def toks(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return {ALIAS.get(t, t) for t in re.findall(r'[a-z]+', s) if t not in STOP and len(t) > 2}
def sim(a, b):
    A, B = toks(a), toks(b)
    return max((difflib.SequenceMatcher(None, x, y).ratio() * (1 if min(len(x), len(y)) > 3 else .8) for x in A for y in B), default=0) + .1 * len(A & B)
def nv(a, b): return (1 / a) / (1 / a + 1 / b)
def pair(o, m, i): 
    ks = [x['id'] for x in MK[m]['outcomes']]
    if not all(k in o[m] for k in ks): return None
    g = (lambda x: x[i]) if i < 10 else (lambda x: x[5][i - 10] if len(x) > 5 else None)      # i ≥ 10: τιμή στις SNAP[i-10] ώρες πριν
    a, b = g(o[m][ks[0]]), g(o[m][ks[1]])
    return (a, b) if a and b else None
def mainline(o, kind, i):
    """γραμμή με τις πιο ισορροπημένες τιμές → (line, p1 χωρίς γκανιότα, τιμή1, τιμή2)"""
    best = None
    for m in o:
        if not MK[m]['name'].lower().startswith(kind) or (pr := pair(o, m, i)) is None or not all(x[3] for x in o[m].values()): continue
        if best is None or abs(pr[0] - pr[1]) < abs(best[2] - best[3]): best = (MK[m]['line'], nv(*pr), *pr)
    return best
def boot(v, n=3000):
    if len(v) < 20: return None
    random.seed(5); s = sorted(sum(random.choices(v, k=len(v))) / len(v) for _ in range(n)); return [round(s[int(.025 * n)], 4), round(s[int(.975 * n)], 4)]
rows, rep, warn = [], {}, []
for lg, d in LG.items():
    if not (H / f'{lg}.json').exists(): continue
    O = json.loads((H / f'{lg}.json').read_text())['games']; D = R / d
    names, G = {}, {}
    for sd in sorted(D.glob('20*/games.json')):
        J = json.loads(sd.read_text()); 
        for k, v in J['teams'].items(): names[str(k)] = v
        for g in J['games']:
            if g.get('hs') is not None and g.get('date'): G.setdefault(g['date'], {}).setdefault((str(g['home']), str(g['away'])), g)
    P = {str(x['id']): x for x in json.loads((D / 'model/backtest.json').read_text())}
    S = json.loads((D / 'model/latest.json').read_text()); sm, stt = S['sigma_margin'], S['sigma_total']
    used, miss = set(), []
    for o in O:
        t = datetime.fromisoformat(o['start'].replace('Z', '+00:00')) + timedelta(hours=1)
        c = []
        for dd in (0, -1, 1):
            for (h, a), g in G.get((t + timedelta(days=dd)).strftime('%Y-%m-%d'), {}).items():
                sh, sa = sim(o['n1'], names[h]), sim(o['n2'], names[a]); c.append((min(sh, sa) - .15 * abs(dd), g, h, a))
        c.sort(key=lambda x: -x[0])
        if not c or c[0][0] < .72 or str(c[0][1]['id']) in used: miss.append((o['start'][:10], o['n1'], o['n2'], round(c[0][0], 2) if c else None)); continue
        g = c[0][1]; used.add(str(g['id'])); p = P.get(str(g['id']))
        if not p: miss.append((o['start'][:10], o['n1'], o['n2'], 'χωρίς πρόβλεψη')); continue
        rows.append(dict(lg=lg, fx=o['id'], id=str(g['id']), date=g['date'], m=p['m'], t=p['t'], pm=p['pm'], pt=p['pt'], pw=Phi(p['pm'] / sm), sm=sm, st=stt, odds=o['odds']))
    rep[lg] = {'fixtures': len(O), 'played': sum(len(v) for k, v in G.items() if k >= '2026-09-01'), 'matched': sum(r['lg'] == lg for r in rows), 'unmatched': miss}
def evalset(X):
    out = {'games': len(X)}
    W = [r for r in X if 'pinnacle' in r['odds'] and '111' in r['odds']['pinnacle'] and pair(r['odds']['pinnacle'], '111', 1)]
    if W:
        Y = [int(r['m'] > 0) for r in W]; pc = [nv(*pair(r['odds']['pinnacle'], '111', 1)) for r in W]; po = [nv(*pair(r['odds']['pinnacle'], '111', 0)) for r in W]; pm = [r['pw'] for r in W]
        B = lambda p: round(sum((a - y) ** 2 for a, y in zip(p, Y)) / len(Y), 4); A = lambda p: round(sum((a > .5) == bool(y) for a, y in zip(p, Y)) / len(Y), 3)
        out['winner'] = {'n': len(W), 'brier': {'model': B(pm), 'open': B(po), 'close': B(pc), 'blend30': B([.3 * a + .7 * b for a, b in zip(pm, pc)])}, 'acc': {'model': A(pm), 'close': A(pc)},
            'model_minus_close_ci95': boot([(a - y) ** 2 - (b - y) ** 2 for a, b, y in zip(pm, pc, Y)])}
    for kind, key, act, prd, sg in (('handicap (incl', 'spread', 'm', 'pm', 'sm'), ('over under (incl', 'total', 't', 'pt', 'st')):
        E = []
        for r in X:
            L = mainline(r['odds'].get('pinnacle', {}), kind, 1)
            if L: E.append((r[act], r[prd], -L[0] if key == 'spread' else L[0]))
        if E: out[key] = {'n': len(E), 'rmse_model': round(math.sqrt(sum((a - p) ** 2 for a, p, _ in E) / len(E)), 2), 'rmse_line': round(math.sqrt(sum((a - l) ** 2 for a, _, l in E) / len(E)), 2),
            'mean_abs_diff': round(sum(abs(p - l) for _, p, l in E) / len(E), 2), 'bias_model': round(sum(a - p for a, p, _ in E) / len(E), 2)}
    # στοιχήματα
    out['bets'] = {}
    # οι τιμές ανά ώρα είναι συγχρονισμένες (ίδια στιγμή σε κάθε book)· το «open» ΟΧΙ: η Pinnacle ανοίγει αργότερα, άρα βλέπει το μέλλον
    for when, i in [('close', 1)] + [(f'{h}h', 10 + k) for k, h in enumerate((72, 48, 24, 12, 6, 3, 1))]:
        for mode in ('model', 'blend30', 'pinnacle'):
            for th in (.03, .05, .08):
                res = collections.defaultdict(list)
                for r in X:
                    pin = r['odds'].get('pinnacle', {}); cand = collections.defaultdict(list)
                    for b in GR:
                        for m in r['odds'].get(b, {}):
                            nm = MK[m]['name'].lower(); k = 'winner' if m == '111' else 'spread' if nm.startswith('handicap (incl') else 'total' if nm.startswith('over under (incl') else None
                            pr = pair(r['odds'][b], m, i) if k else None
                            if not pr or (when == 'close' and not all(x[3] for x in r['odds'][b][m].values())): continue   # αποσυρμένη γραμμή: όχι παίξιμη τιμή
                            line = MK[m]['line']
                            p1 = r['pw'] if k == 'winner' else Phi((r['pm'] + line) / r['sm']) if k == 'spread' else 1 - Phi((line - r['pt']) / r['st'])
                            y = r['m'] if k == 'winner' else r['m'] + line if k == 'spread' else r['t'] - line
                            if mode != 'model':
                                ref = pair(pin, m, i) if m in pin else None
                                if not ref: continue
                                p1 = .3 * p1 + .7 * nv(*ref) if mode == 'blend30' else nv(*ref)
                            cl = nv(*pair(pin, m, 1)) if m in pin and pair(pin, m, 1) else None
                            for s, p, o in ((1, p1, pr[0]), (2, 1 - p1, pr[1])):
                                if 1.4 <= o <= 3 and p * o - 1 >= th: cand[k].append((abs(o - 1.9), o, 0 if y == 0 else o - 1 if (y > 0) == (s == 1) else -1, None if cl is None else o * (cl if s == 1 else 1 - cl) - 1))
                    for k, c in cand.items(): res[k].append(min(c, key=lambda x: x[0]))          # ένα στοίχημα ανά αγώνα και αγορά: η απόδοση πιο κοντά στο 1,90
                for k, v in list(res.items()) + [('all', [x for z in list(res.values()) for x in z])]:
                    clv = [x[3] for x in v if x[3] is not None]
                    out['bets'][f'{when}|{mode}|{th}|{k}'] = {'n': len(v), 'roi': round(sum(x[2] for x in v) / len(v), 3) if v else None, 'ci95': boot([x[2] for x in v]), 'clv': round(sum(clv) / len(clv), 4) if clv else None}
    return out
out = {'generated': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'match': rep, 'all': evalset(rows), 'by_league': {l: evalset([r for r in rows if r['lg'] == l]) for l in rep}}
(H / 'results-intl.json').write_text(json.dumps({r['fx']: [r['m'], r['t']] for r in rows}))
(H / 'market-eval.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
for l, x in rep.items(): print(l, x['fixtures'], 'με αποδόσεις ·', x['played'], 'παιγμένοι ·', x['matched'], 'ταίριαξαν', x['unmatched'][:12])
for l, x in [('ΟΛΕΣ', out['all'])] + list(out['by_league'].items()):
    print('==', l, {k: v for k, v in x.items() if k != 'bets'})
    for k, v in x['bets'].items():
        if (l == 'ΟΛΕΣ' and v['n']) or (k.endswith('all') and '|0.05|' in k and k[:3] in ('24h', '3h|', 'clo')): print('   ', k, v)
