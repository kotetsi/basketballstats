"""Μοίρασμα λεπτών απουσιών (abs-min-1): σύγκριση μεθόδων ανά σεζόν και συντελεστές του src/engine/absence.mjs.
    python fantasy/perf/minutes_hurdle.py --seasons E2026 --out /tmp/hz26.csv.gz
    python scripts/absence-minutes-fit.py
Κάθε σεζόν δοκιμάζεται με εκπαίδευση μόνο στις προηγούμενες. Απών = τακτικός (≥10′) που δεν έπαιξε (προσέγγιση για το «γνωστό πριν»)."""
import json,gzip,pandas as pd,numpy as np
from collections import defaultdict
hz=pd.concat([pd.read_csv('data/fantasy/perf/minutes_hurdle.csv.gz',dtype={'c':str}).query("season!='E2026'"),pd.read_csv('/tmp/hz26.csv.gz',dtype={'c':str})])
rows=[]
for s,H in hz.groupby('season'):
    C=json.load(open('data/cache.json' if s=='E2026' else f'data/fantasy/hist/{s}.json'))
    opp={};tr=defaultdict(list)
    for g in C['league']['games']:
        if not g[6]: continue
        opp[(g[0],g[3])]=g[2];opp[(g[0],g[2])]=g[3];tr[g[2]].append(g[0]);tr[g[3]].append(g[0])
    for t in tr: tr[t].sort()
    P={p['c']:p for p in C['players']}
    pl={}  # c-> [(round,team,min,start)]
    for c,p in P.items():
        pl[c]=sorted((r[0],opp.get((r[0],r[2])),r[7]/60) for r in p['g'] if r[7]>0)
    for (R,c,p,cond,y) in H[['round','c','hz_p','hz_cond','y_min']].itertuples(index=False):
        L=[x for x in pl.get(c,[]) if x[0]<R]
        if not L: continue
        now=[x for x in pl[c] if x[0]==R]
        t=now[0][1] if now else L[-1][1]
        if t is None or R not in tr[t]: continue
        prev=[r for r in tr[t] if r<R]
        lastT=prev[-1] if prev else 0
        w=0.5**(np.arange(len(L))[::-1]/3); ew=float(np.dot(w,[x[2] for x in L])/w.sum())
        rows.append((s,R,t,c,(P[c].get('pos') or 'Forward')[0],p,cond,ew,y,L[-1][0]==lastT,len(L),np.mean([x[2] for x in L]), sum(1 for r in prev[-5:] if any(x[0]==r for x in L))/max(1,len(prev[-5:]))))
D=pd.DataFrame(rows,columns='s R t c pos p cond ew y fresh n avg pr5'.split())
D.to_pickle('/tmp/D.pkl');print(len(D),D.groupby('s').size())
g=D.groupby(['s','R','t']);print(g.y.sum().describe())

import pandas as pd,numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor as G
D=pd.read_pickle('/tmp/D.pkl')
D['out']=(D.y==0)&(D.avg>=10)&(D.pr5>0)
def cur(T,share=.45):
    M={i:(0 if o else e) for i,o,e in zip(T.index,T.out,T.ew)}
    pos=T.pos.to_dict();act=[i for i in T.index if not T.out[i] and T.ew[i]>0 and T.pr5[i]>0]
    for a in T.index[T.out&T.fresh]:
        same=[i for i in act if pos[i]==pos[a]] or act
        for pool,sh in((same,.75),(act,.25)):
            left=T.ew[a]*share*sh
            for _ in range(4):
                op=[i for i in pool if M[i]<36];tot=sum(M[i] for i in op)
                if left<.01 or not tot:break
                u=0
                for i in op:
                    ad=min(36-M[i],left*M[i]/tot);M[i]+=ad;u+=ad
                left-=u
    return M
out=[]
for k,T in D.groupby(['s','R','t']):
    M=cur(T);A=T[~T.out];tot=(A.p*A.cond).sum();o=T[T.out];of=o[o.fresh]
    X=T[['s','R','t','c','pos','p','cond','ew','y','out','fresh','n','avg','pr5']].copy()
    X['cur']=[M[i]/e*c if e>0 else c for i,e,c in zip(T.index,T.ew,T.cond)]
    X['def']=200-tot;X['vf']=(of.cond).sum();X['vo']=(o[~o.fresh].cond).sum();X['nf']=len(of)
    for p in 'GFC':
        a=(A.pos==p); X['s'+p]=(A.p*A.cond)[a].sum(); X['v'+p]=of.cond[of.pos==p].sum(); X['vs'+p]=o.cond[(o.pos==p)&~o.fresh].sum()
    # returning: played not last game, regular, not out
    ret=A[(~A.fresh)&(A.avg>=12)&(A.y>0)]; X['ret']=ret.cond.sum(); X['retS']=[ret.cond[(ret.pos==p)&(ret.index!=i)].sum() for i,p in zip(T.index,T.pos)]
    X['maxv']=of.cond.max() if len(of) else 0
    out.append(X)
X=pd.concat(out)
X['vsame']=[r['v'+r['pos']] for r in X[['pos','vG','vF','vC']].to_dict('records')]
X['ssame']=[r['s'+r['pos']] for r in X[['pos','sG','sF','sC']].to_dict('records')]
X['vssame']=[r['vs'+r['pos']] for r in X[['pos','vsG','vsF','vsC']].to_dict('records')]
X['act']=X.sG+X.sF+X.sC
X['room']=(36-X.cond).clip(lower=0)
X.to_pickle('/tmp/X.pkl')

import pandas as pd,numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor as G
X=pd.read_pickle('/tmp/X.pkl');X=X[(X.y>0)&(X.cond>=5)&(X.R>=3)].copy();X['d']=X.y-X.cond
def lin(X):
    c=X.cond;r=X.room/16
    return np.c_[X.vsame*c/X.ssame.clip(lower=20), X.vsame*X.room/ (X.ssame.clip(lower=20)), (X.vf-X.vsame)*c/X.act.clip(lower=100),(X.vf-X.vsame)*X.room/X.act.clip(lower=100), X['def']*c/200, X['def']*X.room/200]
def lin2(X):  # μόνο έλλειμμα
    c=X.cond; return np.c_[X['def']*c/200, X['def']*X.room/200]
F=['cond','ew','avg','p','n','def','vf','vo','nf','maxv','vsame','ssame','vssame','act','ret','retS','pr5','room']
ss=sorted(X.s.unique())
for s in ss[2:]:
    tr=X[X.s<s];te=X.s==s
    for nm,f in(('lin',lin),('def',lin2)):
        A=f(tr);A1=np.c_[A,np.ones(len(A))];b=np.linalg.solve(A1.T@A1+np.eye(A1.shape[1]),A1.T@tr.d);X.loc[te,nm]=(X[te].cond+np.c_[f(X[te]),np.ones(te.sum())]@b).clip(0,38)
    print(s,np.round(b,3))
    m=G(max_iter=200,learning_rate=.04,max_leaf_nodes=12,min_samples_leaf=150,l2_regularization=2,random_state=7,loss='squared_error').fit(tr[F],tr.d);X.loc[te,'gbm']=(X[te].cond+m.predict(X[te][F])).clip(0,38)
X.to_pickle('/tmp/X2.pkl');X=X[X.s>=ss[2]]
def rep(n,Z):
    print(f'\n{n} n={len(Z)}');
    for k in('cond','cur','lin','def','gbm'):print(f'  {k:5} MAE {abs(Z.y-Z[k]).mean():.3f} RMSE {((Z.y-Z[k])**2).mean()**.5:.3f} bias {(Z.y-Z[k]).mean():+.2f}')
rep('όλοι',X);rep('νέα απουσία ≥15',X[X.maxv>=15]);rep('ίδια θέση vsame>=15',X[X.vsame>=15]);rep('vsame>=15 & cond 10-20',X[(X.vsame>=15)&X.cond.between(10,20)]);rep('vsame>=30',X[X.vsame>=30]);rep('2026 vsame>=15',X[(X.vsame>=15)&(X.s=='E2026')]);rep('χωρίς απουσία',X[X.vf==0])

tr=pd.read_pickle('/tmp/X.pkl');tr=tr[(tr.y>0)&(tr.cond>=5)&(tr.R>=3)&(tr.s<'E2026')];A=np.c_[lin(tr),np.ones(len(tr))];b=np.linalg.solve(A.T@A+np.eye(7),A.T@(tr.y-tr.cond));print('COEF',[round(float(v),4) for v in b],len(tr))
