"""Ιστορικά δεδομένα EuroLeague 2007-08 … 2022-23 από το FPM (github.com/filippospol/FPM, Apache-2.0).
Μετατρέπει τα αρχεία R (.rds) σε συμπιεσμένα CSV: data/history/fpm/<πίνακας>_<σεζόν>.csv.gz
Εκτός data/pbp και data/shots επίτηδες: το build και ο predictor διαβάζουν εκείνους τους φακέλους και δεν πρέπει να αλλάξουν.

  pip install rdata pyreadr pandas
  git clone --depth 1 https://github.com/filippospol/FPM /tmp/FPM
  python3 scripts/fpm-history.py /tmp/FPM            # σεζόν E2007–E2022
  python3 scripts/fpm-history.py /tmp/FPM --check    # σύγκριση E2023–E2025 με τα δικά μας data/pbp και data/shots
"""
import gzip, json, sys, warnings
from pathlib import Path
import pandas as pd
import pyreadr
import rdata
warnings.filterwarnings('ignore')
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'history' / 'fpm'
DROP = {'FIXTURE_ID', 'SEASON', 'SEASON_CODE', 'LEAGUE', 'MATCHUP', 'TEAM', 'TEAM_NAME', 'VENUE_ADDRESS', 'VENUE_CODE', 'ACTION', 'PLAYINFO', 'COMMENT', 'DORSAL', 'UTC', 'TYPENAME', 'MINUTE'}
DROP_PBP = {'PLAYER', 'NUMBEROFPLAY'}


def load(src, s):
    d = dict(rdata.read_rds(src / 'data' / f'el_{s}.rds'))
    d['stints'] = pyreadr.read_r(str(src / 'stints' / f'stints_{s}.rds'))[None]
    return d


def slim(k, v):
    return v.drop(columns=[c for c in v.columns if c in DROP or (k == 'pbp' and c in DROP_PBP)])


def write(src, seasons):
    OUT.mkdir(parents=True, exist_ok=True)
    idx = {}
    for s in seasons:
        idx[s] = {}
        for k, v in load(src, s).items():
            if not len(v):
                continue
            # ακέραιοι ως ακέραιοι (όχι 12.0), mtime=0 ώστε το ίδιο περιεχόμενο να δίνει το ίδιο αρχείο
            v = slim(k, v).convert_dtypes()
            (OUT / f'{k}_{s}.csv.gz').write_bytes(gzip.compress(v.to_csv(index=False).encode(), 9, mtime=0))
            idx[s][k] = len(v)
        fx = pd.read_csv(OUT / f'fixtures_{s}.csv.gz')
        idx[s]['games'] = len(fx)
        print(s, idx[s], flush=True)
    (OUT / 'index.json').write_text(json.dumps(idx, indent=1))


def check(src, seasons):
    """ίδιο σκορ, ίδιοι πόντοι/λεπτά παικτών με τα δικά μας αρχεία;"""
    for s in seasons:
        d = load(src, s)
        tb, bx = d['team_boxscores'], d['boxscores']
        r = dict(games=0, score_bad=0, players=0, secs_bad=0, pm_bad=0)
        for f in (ROOT / 'data' / 'pbp' / s).glob('*.json'):
            g = json.loads(f.read_text()); t = tb[tb.GAME_ID == g['gc']]
            if not len(t):
                continue
            r['games'] += 1
            pts = dict(zip(t.TEAM_CODE, t.PTS))
            r['score_bad'] += (pts.get(g['h']), pts.get(g['a'])) != (g['hs'], g['as'])
            b = bx[bx.GAME_ID == g['gc']].set_index('PLAYER_ID')
            for pid, v in g['pl'].items():
                if pid in b.index:
                    r['players'] += 1
                    r['secs_bad'] += abs(float(b.loc[pid, 'MIN_SEC'] or 0) - v[2]) > 1
                    r['pm_bad'] += float(b.loc[pid, 'PLUSMINUS']) != v[4]
        print(s, {k: int(v) for k, v in r.items()}, flush=True)


if __name__ == '__main__':
    src = Path(sys.argv[1])
    check(src, ['E2023', 'E2024', 'E2025']) if '--check' in sys.argv else write(src, [f'E{y}' for y in range(2007, 2023)])
