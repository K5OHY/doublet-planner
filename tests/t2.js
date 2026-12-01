const c=require('../src/core.js'); Object.assign(global,c);
const {wireZ}=require('../src/wire.js');
const V=__dirname+'/../validation/';
const cases=require(V+'cases.json'), nec=require(V+'nec.json');
const g={type:'real',er:13,sigma:0.002};
for (const [name,[cs,freqs]] of Object.entries(cases)) {
  console.log(name);
  freqs.forEach((f,i)=>{
    const zf=wireZ(f*1e6,cs.pts,cs.radii,cs.feed,{type:'free'}), zg=wireZ(f*1e6,cs.pts,cs.radii,cs.feed,g);
    const nf=nec[name].free[i], ns=nec[name].somm[i];
    const fmt=z=>`${z[0].toFixed(0)}${z[1]>=0?'+':''}${z[1].toFixed(0)}j`;
    console.log(`  ${f.toFixed(3)}  free: mine ${fmt(zf)} nec ${fmt(nf)}   ground: mine ${fmt(zg)} nec-somm ${fmt(ns)}`);
  });
}
