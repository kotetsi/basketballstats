"""Εκπαίδευση, backtest και προβλέψεις για τους επερχόμενους αγώνες.

  python predictor/run.py            κανονική εκτέλεση (CI)
  python predictor/run.py --no-bt    χωρίς walk-forward backtest (γρήγορο)

Γράφει: data/matchups/latest.json (προβλέψεις), data/matchups/backtest.json (αξιολόγηση), data/matchups/runs.jsonl (model_runs).
"""
from __future__ import annotations

import csv
import json
import math
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from features import load_games, build_dataset, Builder  # noqa: E402
from model import Predictor, backtest, summarize, confidence, total_shift, MODEL_VERSION, ENGINE  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'matchups'
HORIZON_DAYS = 16


def ncdf(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def unavailable_set():
    s = set()
    try:
        fx = json.loads((OUT / 'fixtures.json').read_text())
        s |= {c for c, m in fx.get('avail', {}).items()}
    except Exception:
        pass
    try:
        for row in csv.reader((ROOT / 'data' / 'fantasy' / 'status.csv').read_text().splitlines()):
            if row and not row[0].startswith('#') and len(row) >= 2 and row[1].strip() in ('injured', 'rest'):
                s.add(row[0].strip())
    except Exception:
        pass
    # αυτόματες πηγές του Fantasy (λίστα τραυματιών, ειδήσεις, πρωτάθλημα): όποιος είναι injured/out για την επόμενη αγωνιστική
    try:
        fl = json.loads((ROOT / 'data' / 'fantasy' / 'latest.json').read_text())
        s |= {str(p['c']) for p in fl.get('players', []) if p.get('status') in ('injured', 'out', 'rest')}
    except Exception:
        pass
    # λίστα τραυματιών του site (traumaties.md): σίγουρες απουσίες (όχι οι αμφίβολοι με «?»), μέχρι την ημερομηνία επιστροφής
    try:
        import unicodedata
        norm = lambda x: ''.join(c for c in unicodedata.normalize('NFD', x) if unicodedata.category(c) != 'Mn').upper().strip()
        C = json.loads((ROOT / 'data' / 'cache.json').read_text())
        roster = [(p['c'], norm(p['n'].split(',')[0]), p['t'].split(';')[-1]) for p in C.get('players', [])]
        today = datetime.now(timezone.utc).date().isoformat()
        for line in (ROOT / 'traumaties.md').read_text().splitlines():
            parts = [x.strip() for x in line.split('|')]
            if len(parts) < 4 or not parts[0][:4].isdigit():
                continue
            ret = parts[3].lstrip('!')
            if ret.startswith('?') or (ret not in ('-', '') and ret < today[:len(ret)]):
                continue
            ids = [c for c, ln, t in roster if ln == norm(parts[1]) and t == parts[2]]
            if len(ids) == 1:
                s.add(ids[0])
    except Exception:
        pass
    # EuroCup: traumaties-eurocup.md (ίδια μορφή), ρόστερ από τα box scores της τρέχουσας σεζόν (data/pbp/U…)
    try:
        s |= injury_ids(ROOT / 'traumaties-eurocup.md', eurocup_roster())
    except Exception:
        pass
    return s


def _norm(x: str) -> str:
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', x) if unicodedata.category(c) != 'Mn').upper().strip()


def eurocup_roster(season: str | None = None) -> list:
    """[(κωδικός, ΕΠΩΝΥΜΟ, ομάδα)] από τα box scores EuroCup της τελευταίας σεζόν (τελευταία ομάδα του παίκτη)"""
    base = ROOT / 'data' / 'pbp'
    if season is None:
        ss = sorted(p.name for p in base.iterdir() if p.is_dir() and p.name.startswith('U'))
        if not ss:
            return []
        season = ss[-1]
    last = {}
    for f in (base / season).glob('*.json'):
        try:
            g = json.loads(f.read_text())
        except Exception:
            continue
        for pid, v in (g.get('pl') or {}).items():
            code = pid.strip().lstrip('P')
            d = g.get('d') or ''
            if code not in last or d >= last[code][0]:
                last[code] = (d, _norm(str(v[0]).split(',')[0]), v[1])
    return [(c, ln, t) for c, (d, ln, t) in last.items()]


def injury_ids(path: Path, roster: list, today: str | None = None) -> set:
    """Σίγουρες απουσίες από αρχείο τύπου traumaties.md (όχι αμφίβολοι «?», όχι επιστροφή «+», όχι παλιές ημερομηνίες επιστροφής).
    roster: [(κωδικός, ΕΠΩΝΥΜΟ, ομάδα)]. Επώνυμο + ομάδα πρέπει να ταιριάζουν σε ακριβώς έναν παίκτη."""
    out = set()
    if not path.exists():
        return out
    today = today or datetime.now(timezone.utc).date().isoformat()
    for line in path.read_text().splitlines():
        parts = [x.strip() for x in line.split('|')]
        if len(parts) < 4 or not parts[0][:4].isdigit():
            continue
        ret = parts[3].lstrip('!')
        if ret.startswith('?') or ret.startswith('+') or (ret not in ('-', '') and ret < today[:len(ret)]):
            continue
        ids = [c for c, ln, t in roster if ln == _norm(parts[1]) and _norm(t) == _norm(parts[2])]
        if len(ids) == 1:
            out.add(ids[0])
    return out


def main():
    games = load_games(ROOT)
    if len(games) < 120:
        print(f'Game Predictor: μόνο {len(games)} αγώνες, παραλείπεται')
        return
    rows, B = build_dataset(games)
    # οι πρώτοι αγώνες κάθε σεζόν χωρίς κανένα δεδομένο ομάδας είναι θόρυβος για την εκπαίδευση
    keep = lambda r: (r.get('h_n_games') or 0) + (r.get('a_n_games') or 0) >= 2 or r.get('h_ortg') is not None
    rows = [r for r in rows if keep(r)]
    bt = []
    if '--no-bt' not in sys.argv:
        # backtest με features όπως πριν από τον αγώνα: χωρίς να ξέρει ποιοι τελικά έπαιξαν (έλεγχος 27/11/2026)
        keys = {r['_key'] for r in rows}
        pre = [r for r in build_dataset(games, known_lineups=False)[0] if r['_key'] in keys]
        bt = backtest(rows, min_train=max(200, len(rows) // 3), step=80, test_rows=pre)
    summ = summarize(bt)
    if bt:
        idx = {r['_key']: r for r in rows}
        calib_rows, calib_pred = [idx[x['key']] for x in bt], [x['p'] for x in bt]
    else:
        calib_rows, calib_pred = None, None
    P = Predictor().fit(rows, calib_rows, calib_pred)
    sigma = summ.get('margin_rmse') or 12.0
    TSHIFT = {c: total_shift(bt, c) for c in ('E', 'U')}   # παράταση/συστηματική απόκλιση συνόλου ανά διοργάνωση
    P.sigma = sigma

    fx = json.loads((OUT / 'fixtures.json').read_text())
    unav = unavailable_set()
    now = datetime.now(timezone.utc)
    cur = {'E': fx['season'], 'U': 'U' + fx['season'][1:]}
    preds = []
    for f in fx['fixtures']:
        t = datetime.fromisoformat(f['t'].replace('Z', '+00:00').replace('.000', ''))
        if t < now - timedelta(hours=3) or t > now + timedelta(days=HORIZON_DAYS):
            continue
        season, h, a, d = cur[f['comp']], f['h'], f['a'], t.date().isoformat()
        if (season, h) not in B.teams or (season, a) not in B.teams:
            continue   # λείπουν κρίσιμα δεδομένα: καμία πρόβλεψη
        base = B.features_for(season, h, a, d, unavailable=unav)
        if base.get('h_ortg') is None or base.get('a_ortg') is None:
            continue
        variants = [base]
        # ίδιος αγώνας σε ανεστραμμένη έδρα (για τον simulator)
        swap = B.features_for(season, a, h, d, unavailable=unav)
        variants.append(swap)
        # ευαισθησία στις μέρες ξεκούρασης
        rest_grid = [1, 2, 3, 5, 7]
        for side in ('h', 'a'):
            for rd in rest_grid:
                v = dict(base)
                v[f'{side}_rest'] = rd
                v[f'{side}_b2b'] = int(rd <= 1)
                v['d_rest'] = v['h_rest'] - v['a_rest']
                variants.append(v)
        # επίδραση απουσίας κάθε βασικού παίκτη (8 με τα περισσότερα πρόσφατα λεπτά ανά ομάδα)
        keyp = []
        for side, tm in (('h', h), ('a', a)):
            T = B.teams[(season, tm)]
            rm = T.recent_minutes()
            tot = sum(rm.values()) or 1
            for pid, m in sorted(rm.items(), key=lambda x: -x[1])[:8]:
                out_now = pid in unav
                # ο ίδιος αγώνας με τον παίκτη διαθέσιμο/εκτός: ξαναϋπολογίζονται όλα τα features
                # (και η δύναμη της πεντάδας από τα ratings παικτών), όχι μόνο το ποσοστό απουσίας
                v = B.features_for(season, h, a, d, unavailable=(unav - {pid}) if out_now else (unav | {pid}))
                variants.append(v)
                keyp.append({'side': side, 'id': pid, 'min': round(m, 1), 'out': out_now})
        o = P.predict(variants)
        p0, m0, tot0, pos0 = float(o['p'][0]), float(o['y_margin'][0]), float(o['y_total'][0]), float(o['y_poss'][0])
        tot0 += TSHIFT[f['comp']]
        k = 2
        rest = {}
        for side in ('h', 'a'):
            rest[side] = {str(rd): round(float(o['y_margin'][k + i]) - m0, 2) for i, rd in enumerate(rest_grid)}
            k += len(rest_grid)
        for j, kp in enumerate(keyp):
            dm = float(o['y_margin'][k + j]) - m0
            kp['dm'] = round(dm if not kp['out'] else -dm, 2)   # πάντα: πόσο αλλάζει η διαφορά αν ο παίκτης ΛΕΙΠΕΙ (θετικό = υπέρ γηπεδούχου)
        hs, as_ = (tot0 + m0) / 2, (tot0 - m0) / 2
        preds.append({
            'comp': f['comp'], 'season': season, 'r': f['r'], 'h': h, 'a': a, 't': f['t'],
            'p_home': round(p0, 4), 'p_away': round(1 - p0, 4),
            'hs': round(hs, 1), 'as': round(as_, 1), 'margin': round(m0, 1), 'total': round(tot0, 1), 'pace': round(pos0, 1), 'poss': round(pos0, 1),
            'conf': confidence(p0, base.get('h_n_games') or 0, base.get('a_n_games') or 0),
            'n_h': base.get('h_n_games'), 'n_a': base.get('a_n_games'),
            'h_rest': base['h_rest'], 'a_rest': base['a_rest'], 'h_absent': round(base['h_absent'], 3), 'a_absent': round(base['a_absent'], 3),
            'sim': {'sigma': round(sigma, 2), 'swap': {'p_home': round(1 - float(o['p'][1]), 4), 'margin': round(-float(o['y_margin'][1]), 1), 'total': round(float(o['y_total'][1]) + TSHIFT[f['comp']], 1)},
                    'rest': rest, 'players': keyp},
        })
    gen = now.isoformat(timespec='seconds')
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {'model_version': MODEL_VERSION, 'engine': ENGINE, 'generated_at': gen, 'train_games': len(rows), 'features': len(P.names), 'total_shift': {c: round(v, 2) for c, v in TSHIFT.items()}}
    # ratings παικτών του RAPM πεντάδων (EuroLeague) για τη σελίδα On/Off του site: o = επίθεση, d = άμυνα (θετικό = καλή άμυνα),
    # σε πόντους ανά 100 κατοχές σε σχέση με τον μέσο παίκτη· ίδιο fit με αυτό που χρησιμοποιούν οι προβλέψεις
    try:
        RP = B.rapm['E']
        RP._fit = None                                   # φρέσκο fit με όλους τους αγώνες ως τώρα
        mu_p, hadv, PR = RP.ratings(B._featfn(cur['E']))
        if mu_p is not None:
            from lineups import LAMBDA, HALF_LIFE_DAYS, USE_MU
            (OUT / 'rapm.json').write_text(json.dumps({'season': cur['E'], 'generated_at': now.isoformat(timespec='seconds'), 'lambda': LAMBDA,
                'half_life_days': HALF_LIFE_DAYS, 'exact_pairs': USE_MU, 'mu': round(mu_p, 2), 'home': round(hadv, 2),
                'players': {p: [round(o, 2), round(-d, 2)] for p, (o, d) in PR.items()}}))
    except Exception as e:
        print('RAPM ratings: σφάλμα', e)
    (OUT / 'latest.json').write_text(json.dumps({**meta, 'sigma': sigma, 'home_adv': P.home_adv, 'games': preds}, ensure_ascii=False))
    if bt:
        (OUT / 'backtest.json').write_text(json.dumps({**meta, 'summary': summ, 'by_season': {s: summarize([x for x in bt if x['season'] == s]) for s in sorted({x['season'] for x in bt})}}, ensure_ascii=False))
    # ιστορικό προβλέψεων ανά αγώνα (για Closing Line Value): πρώτη και τελευταία πρόβλεψη πριν από το τζάμπολ
    logf = OUT / 'pred_log.json'
    try:
        plog = json.loads(logf.read_text())
    except Exception:
        plog = {}
    for p in preds:
        gid = f"{p['comp']}-{p['r']}-{p['h']}-{p['a']}"
        if datetime.fromisoformat(p['t'].replace('Z', '+00:00').replace('.000', '')) < now:
            continue
        e = plog.setdefault(gid, {'first': {'p': p['p_home'], 't': gen, 'margin': p['margin'], 'total': p['total']}})
        e['last'] = {'p': p['p_home'], 't': gen, 'margin': p['margin'], 'total': p['total'], 'model_version': MODEL_VERSION}
    logf.write_text(json.dumps(plog))
    with open(OUT / 'runs.jsonl', 'a') as fh:
        fh.write(json.dumps({**meta, 'predictions': len(preds), **{k: summ.get(k) for k in ('n', 'log_loss', 'brier', 'accuracy', 'margin_mae', 'total_mae')}}) + '\n')
    print(f"Game Predictor ({ENGINE}): {len(rows)} αγώνες εκπαίδευσης, {len(preds)} προβλέψεις"
          + (f", backtest n={summ['n']} logloss={summ['log_loss']:.3f} brier={summ['brier']:.3f} acc={summ['accuracy']:.3f} MAE margin={summ['margin_mae']:.1f} total={summ['total_mae']:.1f}" if summ else ''))


if __name__ == '__main__':
    main()
