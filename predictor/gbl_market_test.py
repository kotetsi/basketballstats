"""Τεστ μοντέλου GBL απέναντι στην αγορά (2/1/2027): walk-forward προβλέψεις της τρέχουσας σεζόν (εκπαίδευση μόνο με
όσους αγώνες είχαν παιχτεί πριν, ανά αγωνιστική) + ιστορικές αποδόσεις OddsPapi (data/odds/hist-gbl, close, Betano/Stoiximan/Superbet).
Βγάζει Brier μοντέλου/αγοράς στη νίκη και ROI ανά κατηγορία (νίκη, χάντικαπ, σύνολο), χωρισμένα σε αγωνιστικές 1–7 και 8+.
Τρέξε: python3 predictor/gbl_market_test.py > /tmp/gbl-test.json"""
import json, math, statistics as st, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import gbl
from model import backtest

ROOT = Path(__file__).resolve().parents[1]
META = json.loads((ROOT / 'data/odds/oddspapi_meta.json').read_text())['markets']
Phi = lambda z: 0.5 * (1 + math.erf(z / math.sqrt(2)))
nv = lambda a, b: (1 / a) / (1 / a + 1 / b)


def market(h):
    """→ {ml:{book:(h,a)}, hc:{book:(line,h,a)}, tot:{book:(line,o,u)}} κύρια γραμμή ανά βιβλίο = πιο ισορροπημένες τιμές"""
    out = {'ml': {}, 'hc': {}, 'tot': {}}
    for bk, M in h['books'].items():
        c = lambda mid, oid: (M.get(mid, {}).get(oid, {}).get('0') or {}).get('close')
        a, b = c('111', '111'), c('111', '112')
        if a and b: out['ml'][bk] = (a, b)
        for kind, nm in (('hc', 'handicap (incl. overtime)'), ('tot', 'over under (incl. overtime)')):
            best = None
            for mid in M:
                m = META.get(mid)
                if not m or m['name'].lower() != nm or m.get('line') is None: continue
                o1, o2 = [c(mid, o['id']) for o in m['outcomes'][:2]]
                if not (o1 and o2): continue
                d = abs(1 / o1 - 1 / o2)
                if best is None or d < best[0]: best = (d, float(m['line']), o1, o2)
            if best: out[kind][bk] = best[1:]
    return out


def main():
    games, sched = gbl.load()
    season = sorted({g['season'] for g in sched})[-1]
    rows, _ = gbl.build_dataset(games)
    pre = gbl.build_dataset(games, known_lineups=False)[0]
    first = next(i for i, r in enumerate(rows) if r['_season'] == season)
    bt = backtest(rows, min_train=first, step=7, test_rows=pre)     # ~μία αγωνιστική τη φορά
    info = json.loads((ROOT / 'data/gbl/model/latest.json').read_text()).get('backtest', {})
    sdm, sdt = info.get('margin_rmse', 12.0), info.get('total_rmse', 15.0)
    byid = {int(g['id'], 16): g for g in sched if g['season'] == season}
    P = {}
    for x in bt:
        gc = int(str(x['key']).split('_')[-1])
        P[gc] = x
    recs = []
    for f in sorted((ROOT / 'data/odds/hist-gbl').glob('*.json')):
        if f.stem in ('fixtures', 'map', 'tournament') or f.stem.startswith('raw-'): continue
        h = json.loads(f.read_text()); gc = int(h['gid'], 16); g = byid.get(gc); x = P.get(gc)
        if not g or not x or not g.get('played'): continue
        mk = market(h); rd = int(h['round']); hs, as_ = int(g['hs']), int(g['as'])
        ml = list(mk['ml'].values())
        if len(ml) < 1: continue
        fair = st.median(nv(a, b) for a, b in ml)
        r = {'round': rd, 'game': f"{g['home']['name']} - {g['away']['name']}", 'p': x['p'], 'margin': x['margin'], 'total': x['total'],
             'fair': fair, 'y': 1 if hs > as_ else 0, 'hs': hs, 'as': as_, 'bets': []}
        # νίκη
        for side, pm, pf, price in (('1', x['p'], fair, max(a for a, _ in ml)), ('2', 1 - x['p'], 1 - fair, max(b for _, b in ml))):
            r['bets'].append({'kind': 'ml', 'side': side, 'price': price, 'pm': pm, 'pf': pf, 'win': (r['y'] == 1) == (side == '1')})
        # χάντικαπ (γραμμή γηπεδούχου, η πιο συχνή)
        if mk['hc']:
            line = st.mode([v[0] for v in mk['hc'].values()]); same = [v for v in mk['hc'].values() if v[0] == line]
            pf = st.median(nv(a, b) for _, a, b in same); pm = 1 - Phi((-line - x['margin']) / sdm); d = hs - as_ + line
            if d != 0:
                r['bets'] += [{'kind': 'hc', 'side': f'1 {line:+g}', 'price': max(a for _, a, _ in same), 'pm': pm, 'pf': pf, 'win': d > 0},
                              {'kind': 'hc', 'side': f'2 {-line:+g}', 'price': max(b for _, _, b in same), 'pm': 1 - pm, 'pf': 1 - pf, 'win': d < 0}]
        if mk['tot']:
            line = st.mode([v[0] for v in mk['tot'].values()]); same = [v for v in mk['tot'].values() if v[0] == line]
            pf = st.median(nv(a, b) for _, a, b in same); pm = 1 - Phi((line - x['total']) / sdt); t = hs + as_
            if t != line:
                r['bets'] += [{'kind': 'tot', 'side': f'over {line:g}', 'price': max(a for _, a, _ in same), 'pm': pm, 'pf': pf, 'win': t > line},
                              {'kind': 'tot', 'side': f'under {line:g}', 'price': max(b for _, _, b in same), 'pm': 1 - pm, 'pf': 1 - pf, 'win': t < line}]
        recs.append(r)

    def brier(rs, k): return round(sum((r[k] - r['y']) ** 2 for r in rs) / len(rs), 4) if rs else None
    def roi(bs):
        if not bs: return {'n': 0}
        pnl = [(b['price'] - 1) if b['win'] else -1 for b in bs]
        return {'n': len(bs), 'wins': sum(b['win'] for b in bs), 'units': round(sum(pnl), 2), 'roi': round(sum(pnl) / len(bs), 3)}
    halves = {'1-7': [r for r in recs if r['round'] <= 7], '8+': [r for r in recs if r['round'] >= 8], 'all': recs}
    out = {'games': len(recs), 'sd_margin': sdm, 'sd_total': sdt, 'halves': {}}
    for hn, rs in halves.items():
        H = {'games': len(rs), 'brier_model': brier(rs, 'p'), 'brier_market': brier(rs, 'fair'),
             'acc_model': round(sum((r['p'] > .5) == (r['y'] == 1) for r in rs) / len(rs), 3) if rs else None,
             'acc_market': round(sum((r['fair'] > .5) == (r['y'] == 1) for r in rs) / len(rs), 3) if rs else None, 'rules': {}}
        for kind in ('ml', 'hc', 'tot'):
            bs = [b for r in rs for b in r['bets'] if b['kind'] == kind]
            H['rules'][f'{kind} blend30/70 >=3%'] = roi([b for b in bs if (0.3 * b['pm'] + 0.7 * b['pf']) * b['price'] - 1 >= 0.03])
            H['rules'][f'{kind} model >=8%'] = roi([b for b in bs if b['pm'] * b['price'] - 1 >= 0.08])
            H['rules'][f'{kind} all (baseline)'] = roi(bs)
        out['halves'][hn] = H
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
