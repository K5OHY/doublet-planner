import PyNEC, json, math
FT=0.3048;H=28*FT;r=0.0032;A=12*FT;B=17*FT;hang=3*FT
out={}
for f in (7.15,14.175,28.5):
  for gt in ('free','somm'):
    c=PyNEC.nec_context(); g=c.get_geometry()
    s=0.05
    g.wire(1,round((A-0.05)/s),0,-A,H,0,-0.05,H,r,1,1); g.wire(2,1,0,-0.05,H,0,0.05,H,r,1,1)
    g.wire(3,round((B-0.05)/s),0,0.05,H,0,B,H,r,1,1); g.wire(4,round(hang/s),0,B,H,0,B,H-hang,r,1,1)
    c.geometry_complete(0 if gt=='free' else 1)
    if gt=='somm': c.gn_card(2,0,13.0,0.002,0,0,0,0)
    c.fr_card(0,1,f,0); c.ex_card(0,2,1,0,1.0,0,0,0,0,0)
    # theta 0..90 step 10 (free: 0..180), phi 0,45,90
    nth=19 if gt=='free' else 10
    c.rp_card(0,nth,3,0,5,0,0,0,0,10,45,0,0)
    rp=c.get_radiation_pattern(0)
    gains=rp.get_gain().tolist()
    out[f"{f}|{gt}"]={'z':[c.get_impedance_real(0),c.get_impedance_imag(0)],'g':gains}
json.dump(out,open('rp_nec.json','w')); print('ok')
