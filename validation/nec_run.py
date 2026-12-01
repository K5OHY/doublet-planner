import PyNEC, math, json, sys
from cases import CASES
def nec(case, f, gtype):
    c=PyNEC.nec_context(); g=c.get_geometry(); pts=case['pts']; tag=0; feedtag=None
    for i in range(len(pts)-1):
        p,q=pts[i],pts[i+1]; L=math.dist(p,q); tag+=1
        n=max(1,round(L/0.12))
        if i==case['feed']-1 or i==case['feed']:
            pass
        g.wire(tag,n,*p,*q,case['radii'][i],1,1)
    c.geometry_complete(0 if gtype=='free' else 1)
    if gtype=='somm': c.gn_card(2,0,13.0,0.002,0,0,0,0)
    if gtype=='refl': c.gn_card(0,0,13.0,0.002,0,0,0,0)
    # feed: segment whose centre is nearest the feed vertex
    fx=pts[case['feed']]; best=None; tag=0
    for i in range(len(pts)-1):
        p,q=pts[i],pts[i+1]; L=math.dist(p,q); tag+=1; n=max(1,round(L/0.12))
        for k in range(n):
            t=(k+0.5)/n; m=[p[j]+(q[j]-p[j])*t for j in range(3)]; d=math.dist(m,fx)
            if best is None or d<best[0]: best=(d,tag,k+1)
    c.fr_card(0,1,f,0); c.ex_card(0,best[1],best[2],0,1.0,0,0,0,0,0); c.xq_card(0)
    return [c.get_impedance_real(0),c.get_impedance_imag(0)]
out={}
for name,(case,freqs) in CASES.items():
    out[name]={g:[nec(case,f,g) for f in freqs] for g in ('free','somm')}
json.dump(out,open('nec.json','w'))
print('done')
