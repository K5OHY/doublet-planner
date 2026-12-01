# Common-mode study: OCF whip (uniform 3.2 mm equiv), 28 ft, 10 m of 450-ohm line modelled as two real wires.
import PyNEC, math, cmath
FT=0.3048; H=28*FT; r=0.0032; rw=0.0032; sp=0.025; rl=0.0006
A=12*FT; B=17*FT; hang=3*FT
Z0=120*math.acosh(sp/(2*rl))
def seg(L,s=0.075): return max(1,round(L/s))
def build(c,mode,f):
    g=c.get_geometry(); t=[0]
    def w(p,q,rad,n=None):
        t[0]+=1; L=math.dist(p,q); g.wire(t[0],n or seg(L),*p,*q,rad,1,1); return t[0]
    if mode=='alone':
        w([0,-A,H],[0,-0.05,H],r); fe=w([0,-0.05,H],[0,0.05,H],r,1); w([0,0.05,H],[0,B,H],r); w([0,B,H],[0,B,H-hang],rw)
        c.geometry_complete(1); c.gn_card(2,0,13.0,0.002,0,0,0,0); c.fr_card(0,1,f,0); c.ex_card(0,fe,1,0,1.0,0,0,0,0,0); c.xq_card(0)
        return complex(c.get_impedance_real(0),c.get_impedance_imag(0))
    # legs attach at y=-sp/2 and y=+sp/2
    y1,y2=-sp/2,sp/2; zb=1.0; xr=10-(H-zb)  # vertical drop then horizontal run to make 10 m total
    w([0,-A,H],[0,y1,H],r); w([0,y2,H],[0,B,H],r); w([0,B,H],[0,B,H-hang],rw)
    w([0,y1,H],[0,y1,zb],rl); w([0,y2,H],[0,y2,zb],rl)
    w([0,y1,zb],[xr,y1,zb],rl); w([0,y2,zb],[xr,y2,zb],rl)
    fe=w([xr,y1,zb],[xr,y2,zb],rl,1)
    if mode=='coax':  # Ruthroff-like: one side tied to a coax shield lying on the ground 
        w([xr,y1,zb],[xr+0.01,y1,0.3],rl); w([xr+0.01,y1,0.3],[xr+5,y1,0.1],0.003)
    c.geometry_complete(1); c.gn_card(2,0,13.0,0.002,0,0,0,0); c.fr_card(0,1,f,0); c.ex_card(0,fe,1,0,1.0,0,0,0,0,0); c.xq_card(0)
    return complex(c.get_impedance_real(0),c.get_impedance_imag(0))
def tl(ZL,f,L=10,vf=1.0):
    b=2*math.pi*f*1e6/(299792458*vf); t=cmath.tan(b*L)
    return Z0*(ZL+1j*Z0*t)/(Z0+1j*ZL*t)
def swr(Z,R0): g=abs((Z-R0)/(Z+R0)); return (1+g)/(1-g)
print(f"line Z0 {Z0:.0f}")
fmt=lambda z:f"{z.real:7.0f}{z.imag:+7.0f}j"
import json; res={}
for f in (7.15,10.12,14.175,18.118,21.225,24.94,28.5):
    za=PyNEC.nec_context(); za=build(za,'alone',f)
    zt=tl(za,f); zf=build(PyNEC.nec_context(),'float',f); zc=build(PyNEC.nec_context(),'coax',f)
    print(f"{f:7.3f} antenna {fmt(za)} | planner-style at line end {fmt(zt)} SWR4:1 {swr(zt/4,50):5.1f} | NEC real line, ideal choke {fmt(zf)} SWR {swr(zf/4,50):5.1f} | NEC + coax shield path {fmt(zc)} SWR {swr(zc/4,50):5.1f}")
    res[f]=[[za.real,za.imag],[zf.real,zf.imag],[zc.real,zc.imag]]
json.dump(res,open('feedline_nec.json','w'))
