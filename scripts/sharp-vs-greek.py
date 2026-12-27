"""Κανόνας χωρίς μοντέλο: η καλύτερη ελληνική τιμή (Stoiximan/Superbet) απέναντι στη δίκαιη τιμή της Pinnacle ΤΗΝ ΙΔΙΑ ΩΡΑ.
   python3 scripts/intl-market-eval.py && node scripts/sharp-results.mjs && python3 scripts/sharp-vs-greek.py
Κύριος κανόνας (κλειδωμένος 28/12/2026 πριν από τα αποτελέσματα EuroLeague/GBL): αξία ≥ 5%, απόδοση 1,40–3,00, έλεγχος 24/12/6/3/1 ώρες πριν,
ένα στοίχημα ανά αγώνα και αγορά την ΠΡΩΤΗ φορά που ισχύει (γραμμή πιο κοντά στο 1,90). «φρέσκο» = και τα δύο books άλλαξαν κάποια τιμή του αγώνα
την τελευταία ώρα. «κρατάει» = η ίδια τιμή (ή καλύτερη) υπήρχε και στον επόμενο έλεγχο."""
import collections, json, random
from pathlib import Path
R = Path(__file__).resolve().parents[1]; H = R / 'data/odds/hist-intl'
MK = json.loads((R / 'data/odds/oddspapi_meta.json').read_text())['markets']
RES = {**json.loads((H / 'results-intl.json').read_text()), **json.loads((H / 'results-el-gbl.json').read_text())}
SNAP = (72, 48, 24, 12, 6, 3, 1); USE = (24, 12, 6, 3, 1); GR = ('stoiximan', 'superbet')
nv = lambda a, b: (1 / a) / (1 / a + 1 / b)
def at(o, m, h):
    if m not in o: return None
    v = [o[m].get(x['id']) for x in MK[m]['outcomes']]
    if not all(v): return None
    p = [x[1] if h == 0 else x[5][SNAP.index(h)] for x in v]
    if h == 0 and not all(x[3] for x in v): return None
    return p if all(p) else None
kind = lambda m: 'νικητής' if m == '111' else 'χάντικαπ' if MK[m]['name'].lower().startswith('handicap (incl') else 'σύνολο' if MK[m]['name'].lower().startswith('over under (incl') else None
def cands(o, h, th):
    pin = o['odds'].get('pinnacle', {}); out = collections.defaultdict(list)
    for b in GR:
        for m in o['odds'].get(b, {}):
            k = kind(m); g = at(o['odds'][b], m, h) if k else None; p = at(pin, m, h) if g else None
            if not p: continue
            f = nv(*p)
            for s, q, pr in ((0, f, g[0]), (1, 1 - f, g[1])):
                if 1.4 <= pr <= 3 and q * pr - 1 >= th: out[k].append((abs(pr - 1.9), pr, m, s, b, q * pr - 1))
    return {k: min(v, key=lambda x: x[0]) for k, v in out.items()}
def settle(o, m, s, pr):
    r = RES[o['id']]; y = r[0] if m == '111' else r[0] + MK[m]['line'] if kind(m) == 'χάντικαπ' else r[1] - MK[m]['line']
    return 0 if y == 0 else pr - 1 if (y > 0) == (s == 0) else -1
def bets(G, th, hours=USE):
    B = []
    for o in G:
        done = set()
        for h in hours:
            for k, (_, pr, m, s, b, e) in cands(o, h, th).items():
                if k in done: continue
                done.add(k); fd = o.get('feed', {}); i = SNAP.index(h); ag = [fd.get(x, [None] * 7)[i] for x in (b, 'pinnacle')]
                nx = at(o['odds'][b], m, USE[USE.index(h) + 1] if h != 1 else 0); cl = at(o['odds'].get('pinnacle', {}), m, 0)
                B.append(dict(g=o['id'], lg=o['lg'], k=k, h=h, b=b, pr=pr, e=e, v=settle(o, m, s, pr), fresh=all(a is not None and a <= 60 for a in ag), hold=bool(nx and nx[s] >= pr - .001),
                    clv=None if not cl else pr * (nv(*cl) if s == 0 else 1 - nv(*cl)) - 1))
    return B
def summ(B):
    if not B: return {'n': 0}
    by = collections.defaultdict(list)
    for x in B: by[x['g']].append(x['v'])
    A = [(sum(v), len(v)) for v in by.values()]; random.seed(4); z = []
    for _ in range(3000):
        s = random.choices(A, k=len(A)); z.append(sum(a for a, _ in s) / sum(b for _, b in s))
    z.sort(); c = [x['clv'] for x in B if x['clv'] is not None]
    return {'n': len(B), 'games': len(A), 'hit': round(sum(x['v'] > 0 for x in B) / len(B), 3), 'units': round(sum(x['v'] for x in B), 1), 'roi': round(sum(x['v'] for x in B) / len(B), 3), 'ci95': [round(z[75], 3), round(z[2925], 3)] if len(A) >= 15 else None, 'clv': round(sum(c) / len(c), 3) if c else None}
G = []
for l in ('el', 'gbl', 'acb', 'lba', 'bbl', 'lnb'):
    F = H / f'{l}.json'
    if F.exists():
        g = [{**x, 'lg': l} for x in json.loads(F.read_text())['games'] if x['id'] in RES]; G += g
        print(l, len(g), 'αγώνες με αποτέλεσμα · με Pinnacle', sum('pinnacle' in x['odds'] for x in g))
new, old = [x for x in G if x['lg'] in ('el', 'gbl')], [x for x in G if x['lg'] not in ('el', 'gbl')]
out = {}
def show(n, B): out[n] = summ(B); print(f'{n:44s}', out[n])
for nm, X in (('EL+GBL (νέος έλεγχος)', new), ('ACB/LBA/BBL/LNB', old), ('ΟΛΑ', G)):
    for th in (.03, .05, .08):
        B = bets(X, th); show(f'{nm} ≥{th:.0%}', B)
        if th == .05:
            show(f'{nm} ≥5% φρέσκο', [b for b in B if b['fresh']]); show(f'{nm} ≥5% όχι φρέσκο', [b for b in B if not b['fresh']])
            show(f'{nm} ≥5% κρατάει', [b for b in B if b['hold']]); show(f'{nm} ≥5% χάνεται', [b for b in B if not b['hold']])
            show(f'{nm} ≥5% φρέσκο+κρατάει', [b for b in B if b['fresh'] and b['hold']])
B = bets(G, .05)
for key in ('lg', 'k', 'h', 'b'):
    for v in sorted({b[key] for b in B}, key=str): show(f'  {key}={v}', [b for b in B if b[key] == v])
B3 = bets(G, .03)
for v in ('el', 'gbl', 'acb', 'lba', 'bbl', 'lnb'): show(f'  ≥3% {v}', [b for b in B3 if b['lg'] == v])
(H / 'sharp-eval.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
