import math, json
FT=0.3048
def taper_leg(start, direction, L, r0=0.005, r1=0.0015, n=5):
    pts=[]; radii=[]
    for i in range(1,n+1):
        pts.append([start[j]+direction[j]*L*i/n for j in range(3)])
        radii.append(r0+(r1-r0)*(i-0.5)/n)
    return pts, radii
def whip_case(hang_ft=3, H_ft=25, short_ft=12):
    H=H_ft*FT; g=0.1
    # short leg (reverse order from tip to feed)
    sp, sr = taper_leg([0,-g/2,H],[0,-1,0], short_ft*FT-g/2)
    lp, lr = taper_leg([0,g/2,H],[0,1,0], 5.2-g/2)
    pts=list(reversed(sp))+[[0,-g/2,H],[0,0,H],[0,g/2,H]]+lp
    radii=list(reversed(sr))+[0.005,0.005,0.005]+lr
    if hang_ft>0:
        e=lp[-1]; pts.append([e[0],e[1],e[2]-hang_ft*FT]); radii.append(0.0005)
    return dict(pts=pts,radii=radii,feed=len(sp)+1)
