"""Μοντέλο πόντων για λίγκες χωρίς box scores: Liga Endesa (ACB, data/acb από το scripts/acb.mjs) και
Lega Basket Serie A (LBA, data/lba από το scripts/lba.mjs).   python predictor/acb.py [acb|lba]

Δεν υπάρχουν δημόσια box scores (το API του live.acb.com θέλει κλειδί), οπότε το μοντέλο είναι ratings πόντων:
    πόντοι γηπεδούχου    = μ + έδρα + Επ(γηπ) − Άμ(φιλ)
    πόντοι φιλοξενούμενου = μ        + Επ(φιλ) − Άμ(γηπ)
λυμένο με σταθμισμένα ελάχιστα τετράγωνα (ridge), όπου κάθε αγώνας ζυγίζει 0.5^(ηλικία/τ) και οι αγώνες
προηγούμενων σεζόν επιπλέον × w_season. Οι ομάδες που ανέβηκαν (δεν υπήρχαν την προηγούμενη σεζόν) ξεκινούν από
χαμηλότερο prior. Διαφορά και σύνολο έχουν δικές τους παραμέτρους (επιλέγονται χωριστά στο backtest).

Backtest χωρίς διαρροή: κάθε μέρα αγώνων προβλέπεται μόνο με ό,τι είχε παιχτεί πριν από αυτήν.
Η πρώτη σεζόν μόνο εκπαιδεύει.

  python predictor/acb.py   → data/acb/model/latest.json (ratings, σ, backtest) και backtest.json (πρόβλεψη ανά αγώνα)
"""
from __future__ import annotations

import itertools
import json
import math
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ARG = (sys.argv[1] if len(sys.argv) > 1 else 'acb').rstrip('/')
DATA = ROOT / ARG if '/' in ARG else ROOT / 'data' / ARG.lower()   # «lba» ή διαδρομή «data/intl/15»
LEAGUE = ARG.lower() if '/' not in ARG else 'intl-' + Path(ARG).name
OUT = DATA / 'model'
MODEL_VERSION = f'{LEAGUE}-pts-2'
PROMOTED_PRIOR = 1.5          # πόντοι: επίθεση −1.5, άμυνα −1.5 για ομάδα που ανέβηκε
LAM_LEVEL = 30.0              # πόσο κρατά το επίπεδο πόντων της τρέχουσας σεζόν κοντά στο «πέρσι + τάση» (≈15 αγώνες)
GRID = {'tau': [30, 60, 120, 240], 'lam': [3.0, 8.0, 20.0], 'w_season': [0.25, 0.5, 1.0]}


def load(root: Path = DATA):
    """→ (αγώνες με σκορ, ονόματα, σεζόν). Οι αγώνες χωρίς σκορ μπαίνουν στο UPCOMING."""
    UPCOMING.clear()
    games, names, seasons = [], {}, []
    for sd in sorted(p for p in root.iterdir() if p.is_dir() and (p / 'games.json').exists()) if root.exists() else []:
        G = json.loads((sd / 'games.json').read_text())
        seasons.append(G['season'])
        for k, v in G.get('teams', {}).items():
            names[int(k) if str(k).isdigit() else k] = v                                     # το πιο πρόσφατο όνομα κερδίζει (χορηγοί αλλάζουν)
        for g in G['games']:
            if not g.get('date'):
                continue
            if g.get('hs') is None or g.get('as') is None:
                UPCOMING.append({**g, 'season': G['season']})
                continue
            games.append({**g, 'season': G['season'], 'd': date.fromisoformat(g['date'])})
    games.sort(key=lambda g: (g['d'], g.get('id') or 0))
    return games, names, seasons


UPCOMING: list = []


def team_sets(games):
    by = {}
    for g in games:
        by.setdefault(g['season'], set()).update([g['home'], g['away']])
    return by


class Ratings:
    """λύση του μοντέλου πόντων με όσους αγώνες δοθούν"""

    def __init__(self, teams, tau, lam, w_season):
        self.teams = sorted(teams)
        self.ix = {t: i for i, t in enumerate(self.teams)}
        self.tau, self.lam, self.w_season = tau, lam, w_season

    def fit(self, hist, today: date, season: str, promoted: set):
        """παράμετροι: έδρα, επίπεδο πόντων ανά σεζόν, Επ[n], Άμ[n].
        Το επίπεδο της τρέχουσας σεζόν τραβιέται (ridge LAM_LEVEL) προς «πέρσι + μέση ετήσια τάση»,
        γιατί η ACB ανεβαίνει σε πόντους κάθε χρόνο και στην αρχή της σεζόν υπάρχουν λίγοι αγώνες."""
        n = len(self.teams)
        past = sorted({g['season'] for g in hist if g['season'] != season})
        S = past + [season]
        si = {s: i for i, s in enumerate(S)}
        P = 1 + len(S) + 2 * n
        o0, d0 = 1 + len(S), 1 + len(S) + n
        self.o0, self.d0, self.cur = o0, d0, si[season]
        # μέσοι πόντοι ανά ομάδα-αγώνα κάθε παλιάς σεζόν → prior για την τρέχουσα
        lvl = {}
        for g in hist:
            lvl.setdefault(g['season'], []).append((g['hs'] + g['as']) / 2)
        lv = [float(np.mean(lvl[s])) for s in past if s in lvl]
        trend = float(np.mean(np.diff(lv))) if len(lv) >= 2 else 0.0
        cur_prior = (lv[-1] + trend) if lv else 82.0
        prior = np.zeros(P)
        prior[0] = 3.0
        for s in past:
            prior[1 + si[s]] = float(np.mean(lvl[s])) if s in lvl else cur_prior
        prior[1 + si[season]] = cur_prior
        for t in promoted:
            if t in self.ix:
                prior[o0 + self.ix[t]] = -PROMOTED_PRIOR; prior[d0 + self.ix[t]] = -PROMOTED_PRIOR
        L = np.full(P, self.lam); L[0] = 1e-6
        for s in past:
            L[1 + si[s]] = 1e-6
        L[1 + si[season]] = LAM_LEVEL
        if not hist:
            self.beta = prior.copy(); return self
        m = len(hist)
        X = np.zeros((2 * m, P)); y = np.zeros(2 * m); w = np.zeros(2 * m)
        for k, g in enumerate(hist):
            age = (today - g['d']).days
            wt = 0.5 ** (age / self.tau) * (1.0 if g['season'] == season else self.w_season)
            h, a, c = self.ix[g['home']], self.ix[g['away']], 1 + si[g['season']]
            r = 2 * k
            X[r, 0] = 1; X[r, c] = 1; X[r, o0 + h] = 1; X[r, d0 + a] = -1; y[r] = g['hs']; w[r] = wt
            X[r + 1, c] = 1; X[r + 1, o0 + a] = 1; X[r + 1, d0 + h] = -1; y[r + 1] = g['as']; w[r + 1] = wt
        XtW = X.T * w
        self.beta = np.linalg.solve(XtW @ X + np.diag(L), XtW @ y + L * prior)
        return self

    def predict(self, h, a):
        b = self.beta
        oh = b[self.o0 + self.ix[h]] if h in self.ix else 0.0
        oa = b[self.o0 + self.ix[a]] if a in self.ix else 0.0
        dh = b[self.d0 + self.ix[h]] if h in self.ix else 0.0
        da = b[self.d0 + self.ix[a]] if a in self.ix else 0.0
        mu = b[1 + self.cur]
        ph = mu + b[0] + oh - da
        pa = mu + oa - dh
        return ph - pa, ph + pa

    def level(self):
        return float(self.beta[1 + self.cur]), float(self.beta[0])

    def table(self):
        b = self.beta
        return {t: {'off': float(b[self.o0 + i]), 'def': float(b[self.d0 + i])} for t, i in self.ix.items()}


def walk_forward(games, seasons, prm, keep=False):
    """πρόβλεψη κάθε αγώνα (εκτός της πρώτης σεζόν) με τους προηγούμενους αγώνες"""
    sets = team_sets(games)
    allteams = set().union(*sets.values()) if sets else set()
    out = []
    dates = sorted({g['d'] for g in games})
    hist_end = 0
    for d in dates:
        while hist_end < len(games) and games[hist_end]['d'] < d:
            hist_end += 1
        today = [g for g in games if g['d'] == d]
        season = today[0]['season']
        if season == seasons[0]:
            continue
        prev = seasons[seasons.index(season) - 1]
        promoted = sets.get(season, set()) - sets.get(prev, set())
        R = Ratings(allteams, prm['tau'], prm['lam'], prm['w_season']).fit(games[:hist_end], d, season, promoted)
        for g in today:
            m, t = R.predict(g['home'], g['away'])
            out.append({'id': g['id'], 'season': season, 'date': g['date'], 'phase': g.get('phase'), 'pm': m, 'pt': t,
                        'm': g['hs'] - g['as'], 't': g['hs'] + g['as']})
    return out


def Phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def metrics(rows, sm=None, st=None):
    if not rows:
        return {}
    em = np.array([r['m'] - r['pm'] for r in rows]); et = np.array([r['t'] - r['pt'] for r in rows])
    sm = sm or float(np.sqrt(np.mean(em ** 2))); st = st or float(np.sqrt(np.mean(et ** 2)))
    y = [1 if r['m'] > 0 else 0 for r in rows]
    p = [min(max(Phi(r['pm'] / sm), 1e-4), 1 - 1e-4) for r in rows]
    return {
        'n': len(rows),
        'margin_mae': float(np.mean(np.abs(em))), 'margin_rmse': float(np.sqrt(np.mean(em ** 2))), 'margin_bias': float(np.mean(em)),
        'total_mae': float(np.mean(np.abs(et))), 'total_rmse': float(np.sqrt(np.mean(et ** 2))), 'total_bias': float(np.mean(et)),
        'accuracy': float(np.mean([(pi > 0.5) == bool(yi) for pi, yi in zip(p, y)])),
        'log_loss': float(-np.mean([yi * math.log(pi) + (1 - yi) * math.log(1 - pi) for pi, yi in zip(p, y)])),
        'home_win_rate': float(np.mean(y)),
    }


def baseline(games, seasons):
    """απλή σύγκριση: διαφορά = μέση διαφορά έδρας, σύνολο = μέσο σύνολο των 60 τελευταίων ημερών (χωρίς διαρροή)"""
    rows = []
    for i, g in enumerate(games):
        if g['season'] == seasons[0]:
            continue
        past = [x for x in games[:i] if x['d'] < g['d']]
        rec = [x for x in past if (g['d'] - x['d']).days <= 60] or past
        rows.append({'pm': float(np.mean([x['hs'] - x['as'] for x in past])), 'pt': float(np.mean([x['hs'] + x['as'] for x in rec])),
                     'm': g['hs'] - g['as'], 't': g['hs'] + g['as']})
    return rows


def main():
    games, names, seasons = load()
    if len(seasons) < 2:
        print('χρειάζονται τουλάχιστον 2 σεζόν στο data/acb'); return
    print(f'{len(games)} αγώνες, σεζόν {seasons}')

    # επιλογή παραμέτρων: χωριστά για διαφορά και σύνολο, μόνο σε σεζόν πριν από την τρέχουσα (η τρέχουσα μένει για έλεγχο)
    tune_seasons = seasons[:-1]
    tune = [g for g in games if g['season'] in tune_seasons]
    best_m = best_t = None
    for tau, lam, ws in itertools.product(GRID['tau'], GRID['lam'], GRID['w_season']):
        prm = {'tau': tau, 'lam': lam, 'w_season': ws}
        r = metrics(walk_forward(tune, tune_seasons, prm))
        if not r:
            continue
        if not best_m or r['margin_rmse'] < best_m[1]:
            best_m = (prm, r['margin_rmse'])
        if not best_t or r['total_rmse'] < best_t[1]:
            best_t = (prm, r['total_rmse'])
        print(f'τ={tau:>3} λ={lam:>4} w={ws:<4}  διαφορά RMSE {r["margin_rmse"]:.2f}  σύνολο RMSE {r["total_rmse"]:.2f}')
    pm, pt = best_m[0], best_t[0]
    print('καλύτερες: διαφορά', pm, ' σύνολο', pt)

    # πλήρες walk-forward με τις επιλεγμένες παραμέτρους (διαφορά από το ένα, σύνολο από το άλλο)
    wm = {r['id']: r for r in walk_forward(games, seasons, pm)}
    wt = {r['id']: r for r in walk_forward(games, seasons, pt)}
    rows = [{**wm[i], 'pt': wt[i]['pt']} for i in wm if i in wt]
    by = {}
    for r in rows:
        by.setdefault(r['season'], []).append(r)
    base = baseline(games, seasons)

    # τελικά ratings με όλους τους αγώνες, για τις επόμενες προβλέψεις
    sets = team_sets(games)
    cur, prev = seasons[-1], seasons[-2]
    promoted = sets[cur] - sets.get(prev, set())
    today = date.today()
    allteams = set().union(*sets.values())
    Rm = Ratings(allteams, pm['tau'], pm['lam'], pm['w_season']).fit(games, today, cur, promoted)
    Rt = Ratings(allteams, pt['tau'], pt['lam'], pt['w_season']).fit(games, today, cur, promoted)
    tm, tt = Rm.table(), Rt.table()
    played = {}
    for g in games:
        if g['season'] == cur:
            for t in (g['home'], g['away']):
                played[t] = played.get(t, 0) + 1
    teams = {str(t): {'name': names.get(t, str(t)), 'games': played.get(t, 0),
                      'net': round(tm[t]['off'] + tm[t]['def'], 2),
                      'm_off': round(tm[t]['off'], 3), 'm_def': round(tm[t]['def'], 3),
                      't_off': round(tt[t]['off'], 3), 't_def': round(tt[t]['def'], 3)}
             for t in sorted(sets[cur])}
    test_rows = by.get(cur, [])
    allm = metrics(rows)
    soon = sorted((g for g in UPCOMING if g['season'] == cur and 0 <= (date.fromisoformat(g['date']) - today).days <= 14),
                  key=lambda g: (g.get('time') or g['date'], g.get('id') or 0))
    upcoming = []
    for g in soon:
        m, _ = Rm.predict(g['home'], g['away']); _, t = Rt.predict(g['home'], g['away'])
        upcoming.append({'id': g['id'], 'date': g['date'], 'time': g.get('time'), 'home': g['home'], 'away': g['away'],
                         'home_name': names.get(g['home']), 'away_name': names.get(g['away']),
                         'margin': round(m, 2), 'total': round(t, 2), 'p_home': round(Phi(m / allm['margin_rmse']), 4)})
    res = {
        'generated_at': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'model': MODEL_VERSION,
        'games': len(games), 'seasons': seasons, 'current_season': cur,
        'params': {'margin': pm, 'total': pt},
        'margin': {'mu': round(Rm.level()[0], 3), 'home': round(Rm.level()[1], 3)},
        'total': {'mu': round(Rt.level()[0], 3), 'home': round(Rt.level()[1], 3)},
        # σ για πιθανότητες γραμμών: RMSE όλου του walk-forward (εκτός πρώτης σεζόν)
        'sigma_margin': round(allm['margin_rmse'], 2), 'sigma_total': round(allm['total_rmse'], 2),
        'backtest': {'all': allm, 'by_season': {s: metrics(v) for s, v in by.items()},
                     'current_season_untuned': metrics(test_rows),
                     'baseline': metrics(base)},
        'teams': teams,
        'upcoming': upcoming,
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'latest.json').write_text(json.dumps(res, ensure_ascii=False, indent=1) + '\n')
    (OUT / 'backtest.json').write_text(json.dumps([{k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items()} for r in rows],
                                                  ensure_ascii=False) + '\n')
    b = res['backtest']
    print('backtest όλο:', json.dumps(b['all']))
    print('τρέχουσα σεζόν (εκτός επιλογής παραμέτρων):', json.dumps(b['current_season_untuned']))
    print('baseline:', json.dumps(b['baseline']))


if __name__ == '__main__':
    main()
