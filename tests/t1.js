const c=require('../src/core.js'); Object.assign(global,c);
const {wireZ}=require('../src/wire.js');
const FT=c.FT, g={type:'real',er:13,sigma:0.002};
const t0=Date.now();
// straight OCF 12+20 at 25 ft
for (const f of [14.175e6,18.118e6,28.5e6,7.15e6]) {
  const H=25*FT, a=12*FT, b=20*FT;
  const zw=wireZ(f,[[0,-a,H],[0,0,H],[0,b,H]],[0.004,0.004],1,g);
  const zo=c.ocfZ(f,a,b,0.004,H,g);
  console.log((f/1e6).toFixed(3),'wire',zw.map(v=>v.toFixed(1)).join(' '),' ocf',zo.map(v=>v.toFixed(1)).join(' '));
}
// free-space half-wave dipole
const f=14.2e6, lam=c.C0/f;
console.log('halfwave free', wireZ(f,[[0,-lam/4,10],[0,0,10],[0,lam/4,10]],[1e-3,1e-3],1,{type:'free'}).map(v=>v.toFixed(1)).join(' '), c.ocfZ(f,lam/4,lam/4,1e-3,10,{type:'free'}).map(v=>v.toFixed(1)).join(' '));
console.log('ms',Date.now()-t0);
