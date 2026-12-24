# Έρευνα μοτίβων props EuroLeague (24/12/2026): ROI ανά κατηγορία με backtest 14η–19η. Βλ. claude/props-motivo-2026-12-24 στο project.
# Τρέξε: python3 scripts/props-patterns.py (γράφει /tmp/props-rows.json)
import json,collections,statistics as st,math,re,unicodedata
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
C=json.load(open(R+'data/cache.json'))
def norm(n):
    n=unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().upper()
    n=re.sub(r'[^A-Z, ]','',n); p=[x.strip() for x in n.split(',')]
    return (p[0]+','+p[1].split()[0]) if len(p)>1 and p[1] else p[0]
P={}
for p in C['players']:
    P.setdefault((norm(p['n']),p['t']),p); P.setdefault((norm(p['n']),None),p)
SV={'pts':lambda r:r[8],'reb':lambda r:r[15]+r[16],'ast':lambda r:r[17],'fg3':lambda r:r[11],
    'pr':lambda r:r[8]+r[15]+r[16],'pa':lambda r:r[8]+r[17],'ar':lambda r:r[17]+r[15]+r[16],'pra':lambda r:r[8]+r[15]+r[16]+r[17]}
GREEK={'stoiximan','superbet','pamestoixima.gr','betano'}
# collect last price per (event,player,stat,line,book,sel), prefer close then mid
best={}
rank={'open':0,'mid':1,'close':2}
for l in open(R+'data/odds/props-history.jsonl'):
    x=json.loads(l); m=x['market'].split(':')[1]
    if m not in SV: continue
    k=(x['event'],x['player'],m,x['line'],x['book'],x['sel'])
    v=(rank.get(x['window'],0),x['t'],x['price'])
    if k not in best or v>best[k]: best[k]=v
grp=collections.defaultdict(dict)
for (e,pl,m,line,book,sel),v in best.items():
    grp[(e,pl,m,line)].setdefault(book,{})[sel]=v[2]
import glob,os
M={}
for f in glob.glob(R+'data/predictions/E2026/r*.jsonl'):
    for l in open(f):
        x=json.loads(l)
        if x['tip']<=x['predicted_at']: continue
        k=(x['round'],x['player_id'])
        if k not in M or x['predicted_at']>M[k]['predicted_at']: M[k]=x
def pmodel(rd,pid,m,line):
    x=M.get((rd,pid))
    if not x or m not in x['stats']: return None
    s=x['stats'][m]; o=s.get('over',{})
    if str(line) in o: return o[str(line)]
    mu,sd=s['mean'],max(s['sd'],0.5)
    return 0.5*(1-math.erf((line-mu)/sd/math.sqrt(2)))
rows=[];miss=0
for (e,pl,m,line),books in grp.items():
    _,rd,h,a=e.split('-'); rd=int(rd)
    p=None
    for t in (h,a):
        p=P.get((norm(pl),t))
        if p: break
    if not p: miss+=1; continue
    g=[r for r in p['g'] if r[0]==rd]
    if not g or g[0][7]<=0: continue  # DNP -> void
    y=SV[m](g[0])
    if y==line: continue
    prev=sorted([r for r in p['g'] if r[0]<rd and r[7]>0],key=lambda r:r[0])
    if len(prev)<5: continue
    vals=[SV[m](r) for r in prev]
    # fair: no-vig from all two-sided books
    fair=[]
    for b,s in books.items():
        if 'over' in s and 'under' in s and s['over']>1 and s['under']>1:
            io,iu=1/s['over'],1/s['under']; fair.append(io/(io+iu))
    if len(fair)<2: continue
    pf=st.median(fair)
    gk={b:s for b,s in books.items() if b in GREEK and 'over' in s and 'under' in s}
    if not gk: continue
    for side in ('over','under'):
        pr=max(s[side] for s in gk.values())
        win=(y>line) if side=='over' else (y<line)
        pfs=pf if side=='over' else 1-pf
        l10=vals[-10:]; hit=sum((v>line) if side=='over' else (v<line) for v in l10)/len(l10)
        avg=sum(vals)/len(vals); l5=sum(vals[-5:])/5
        mins=sum(r[7] for r in prev[-5:])/5/60
        pmo=pmodel(rd,p['c'],m,line)
        rows.append(dict(pm=None if pmo is None else (pmo if side=='over' else 1-pmo),rd=rd,stat=m,side=side,line=line,price=pr,win=win,pfair=pfs,edge=pfs*pr-1,
            hit10=hit,avg=avg,l5=l5,rel=(l5-line)/max(line,1),mins=mins,home=(p['t']==h),n=len(prev)))
print('rows',len(rows),'unmatched groups',miss)
json.dump(rows,open('/tmp/props-rows.json','w'))
