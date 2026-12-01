import math, json
FT=0.3048
def inv_v(total_ft, apex_ft, droop_deg, r=0.0008):
    L=total_ft/2*FT; H=apex_ft*FT; g=0.1
    c=math.cos(math.radians(droop_deg)); s=math.sin(math.radians(droop_deg))
    pts=[[0,-g/2-L*c,H-L*s],[0,-g/2,H],[0,0,H],[0,g/2,H],[0,g/2+L*c,H-L*s]]
    return dict(pts=pts, radii=[r]*4, feed=2)
def whip_ocf(H_ft=25, hang_ft=3, r=0.004, rw=0.0005):
    H=H_ft*FT; g=0.1
    pts=[[0,-12*FT,H],[0,-g/2,H],[0,0,H],[0,g/2,H],[0,5.2,H],[0,5.2,H-hang_ft*FT]]
    return dict(pts=pts, radii=[r,r,r,r,rw], feed=2)
def forty(H_ft=25, ext_ft=40):
    H=H_ft*FT; g=0.1; L=ext_ft*FT; d=min(L/math.sqrt(2),H-0.8); hz=math.sqrt(L*L-d*d)
    pts=[[0,-5.2,H-3*FT],[0,-5.2,H],[0,-g/2,H],[0,0,H],[0,g/2,H],[0,5.2,H],[0,5.2+hz,H-d]]
    return dict(pts=pts, radii=[0.0005,0.004,0.004,0.004,0.004,0.0005], feed=3)
CASES={
 'invV88_40ft_30deg': (inv_v(88,40,30), [3.6,7.15,14.2,21.2,28.5]),
 'invV44_30ft_40deg': (inv_v(44,30,40), [7.15,14.2,21.2,28.5]),
 'whip12_17+3hang_25ft': (whip_ocf(), [14.175,18.118,21.225,24.94,28.5]),
 'forty_17+3 / 17+40slope': (forty(), [7.15,10.12,14.175]),
}
