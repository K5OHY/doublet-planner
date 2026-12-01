const c=require('../src/core.js'); Object.assign(global,c);
const {wireZ}=require('../src/wire.js'); const {buildGeom}=require('./geom.js');
const ground={type:'real',er:13,sigma:0.002};
const fr=[7.05,10.12,14.07,18.12,21.09,24.94,28.5];
const geo=buildGeom({ht:25,radius:0.0008,tailRadius:0.0005,legA:{len:12,droop:0,tail:0,tailAng:0,whip:true},legB:{len:17,droop:0,tail:2,tailAng:90,whip:true}});
const ZA=fr.map(f=>wireZ(f*1e6,geo.pts,geo.radii,geo.feed,ground));
const cdiv=(a,b)=>{const d=b[0]*b[0]+b[1]*b[1];return[(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];};
for (const [nm,Rp,Lm] of [['ideal',1e12,1e12],['good Rp3000 L60',3000,60],['typical Rp1500 L30',1500,30],['lossy Rp800 L20',800,20]]) {
  const row=fr.map((f,i)=>{
    const r=c.lineXform(ZA[i],450,10,0.91,0.045*Math.sqrt(f)+0.0012*f,f*1e6);
    const Yl=cdiv([1,0],r.Z); const Gp=1/Rp, Bm=-1/(2*Math.PI*f*1e6*Lm*1e-6);
    const Y=[Yl[0]+Gp,Yl[1]+Bm]; const Zh=cdiv([1,0],Y); const zt=[Zh[0]/4,Zh[1]/4];
    const effBal=Yl[0]/(Yl[0]+Gp); // fraction delivered to the line
    const tot=-10*Math.log10(effBal)+r.lossDb;
    return `${f}: ${c.swrRef(zt,50).toFixed(1)}:1 loss ${tot.toFixed(1)}dB`;
  });
  console.log(nm.padEnd(20),row.join(' | '));
}
